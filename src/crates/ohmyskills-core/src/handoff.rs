//! Cross-tool Context Handoff Card generation with mandatory secret redaction and token budgeting.

use crate::models::{AnalyticsReport, SessionGroup};
use crate::parser::estimate_tokens;
use crate::scanner::clean_prompt_full;
use crate::security::redact_sensitive_text;
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::fs;
use std::path::Path;

pub const HANDOFF_SCHEMA_VERSION: u32 = 1;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct HandoffOptions {
    pub max_tokens: usize,
    pub max_messages: usize,
    pub include_assistant_summary: bool,
}

impl Default for HandoffOptions {
    fn default() -> Self {
        Self {
            max_tokens: 1200,
            max_messages: 6,
            include_assistant_summary: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct HandoffTurn {
    pub step_index: usize,
    pub formatted_time: String,
    pub user_prompt: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub assistant_summary: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub matched_skill: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct HandoffCard {
    pub schema_version: u32,
    pub session_id: String,
    pub editor: String,
    pub session_title: String,
    pub source_time_range: String,
    pub goal: String,
    pub skills_used: Vec<String>,
    pub constraints: Vec<String>,
    pub recent_turns: Vec<HandoffTurn>,
    pub open_questions: Vec<String>,
    pub redacted_count: usize,
    pub estimated_tokens: usize,
    pub truncated: bool,
}

fn truncate_chars(s: &str, max_chars: usize) -> (String, bool) {
    let mut chars = s.chars();
    let collected: String = chars.by_ref().take(max_chars).collect();
    let was_truncated = chars.next().is_some();
    if was_truncated {
        (format!("{}...", collected.trim_end()), true)
    } else {
        (collected, false)
    }
}

fn clean_and_redact(raw: &str, max_chars: usize) -> (String, usize, bool) {
    let cleaned = clean_prompt_full(raw);
    let source = if cleaned.trim().is_empty() {
        raw.trim().to_string()
    } else {
        cleaned
    };
    let (redacted, count) = redact_sensitive_text(&source);
    let compact = redacted.split_whitespace().collect::<Vec<_>>().join(" ");
    let (text, cut) = truncate_chars(&compact, max_chars);
    (text, count, cut)
}

/// Build a redacted, token-budgeted `HandoffCard` from a parsed `SessionGroup`.
pub fn build_handoff_card(session: &SessionGroup, opts: &HandoffOptions) -> HandoffCard {
    let max_messages = opts.max_messages.clamp(1, 20);
    let max_tokens = opts.max_tokens.clamp(150, 8000);
    let mut redacted_count = 0usize;
    let mut truncated = false;

    let (title, r_title, cut_title) = clean_and_redact(
        if session.session_title.trim().is_empty() {
            &session.session_id
        } else {
            &session.session_title
        },
        120,
    );
    redacted_count += r_title;
    truncated |= cut_title;

    let first_prompt = session
        .messages
        .first()
        .map(|m| m.user_prompt.as_str())
        .unwrap_or("");
    let (goal, r_goal, cut_goal) = clean_and_redact(first_prompt, 260);
    redacted_count += r_goal;
    truncated |= cut_goal;

    let mut skill_set: BTreeSet<String> = session
        .skills_used
        .iter()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect();

    let mut constraints = Vec::new();
    let mut open_questions = Vec::new();

    for msg in &session.messages {
        if !msg.matched_skill.trim().is_empty() {
            skill_set.insert(msg.matched_skill.trim().to_string());
        }
        let lower = msg.user_prompt.to_ascii_lowercase();
        let has_constraint = lower.contains("must ")
            || lower.contains("do not ")
            || lower.contains("don't ")
            || msg.user_prompt.contains("禁止")
            || msg.user_prompt.contains("严禁")
            || msg.user_prompt.contains("必须")
            || msg.user_prompt.contains("不要");
        if has_constraint && constraints.len() < 5 {
            let (snippet, r, cut) = clean_and_redact(&msg.user_prompt, 180);
            redacted_count += r;
            truncated |= cut;
            if !snippet.is_empty() && !constraints.contains(&snippet) {
                constraints.push(snippet);
            }
        }
    }

    if let Some(last) = session.messages.last() {
        let q = last.user_prompt.trim();
        if (q.contains('?') || q.contains('？') || q.contains("待确认") || q.contains("TODO"))
            && open_questions.len() < 3
        {
            let (snippet, r, cut) = clean_and_redact(q, 200);
            redacted_count += r;
            truncated |= cut;
            if !snippet.is_empty() {
                open_questions.push(snippet);
            }
        }
    }

    let start_idx = session.messages.len().saturating_sub(max_messages);
    if start_idx > 0 {
        truncated = true;
    }

    let mut recent_turns = Vec::new();
    for msg in &session.messages[start_idx..] {
        let (user_prompt, r_u, cut_u) = clean_and_redact(&msg.user_prompt, 280);
        redacted_count += r_u;
        truncated |= cut_u;

        let (assistant_summary, r_a, cut_a) = if opts.include_assistant_summary
            && !msg.assistant_response.trim().is_empty()
        {
            clean_and_redact(&msg.assistant_response, 240)
        } else {
            (String::new(), 0, false)
        };
        redacted_count += r_a;
        truncated |= cut_a;

        recent_turns.push(HandoffTurn {
            step_index: msg.step_index,
            formatted_time: msg.formatted_time.clone(),
            user_prompt,
            assistant_summary,
            matched_skill: msg.matched_skill.clone(),
        });
    }

    let source_time_range = if !session.formatted_start_time.is_empty()
        || !session.formatted_last_time.is_empty()
    {
        format!("{} -> {}", session.formatted_start_time, session.formatted_last_time)
    } else {
        String::new()
    };

    let mut card = HandoffCard {
        schema_version: HANDOFF_SCHEMA_VERSION,
        session_id: session.session_id.clone(),
        editor: session.editor.clone(),
        session_title: title,
        source_time_range,
        goal,
        skills_used: skill_set.into_iter().collect(),
        constraints,
        recent_turns,
        open_questions,
        redacted_count,
        estimated_tokens: 0,
        truncated,
    };

    // Enforce token budget by trimming oldest recent turns first.
    loop {
        let md = render_handoff_markdown(&card);
        let tokens = estimate_tokens(&md);
        card.estimated_tokens = tokens;
        if tokens <= max_tokens || card.recent_turns.len() <= 1 {
            break;
        }
        card.recent_turns.remove(0);
        card.truncated = true;
    }

    card
}

/// Render a `HandoffCard` into a concise, paste-ready Markdown brief for another AI tool.
pub fn render_handoff_markdown(card: &HandoffCard) -> String {
    let mut lines = vec![
        format!("# Context Handoff: {}", card.session_title),
        String::new(),
        format!("- Source: `{}` / session `{}`", card.editor, card.session_id),
    ];
    if !card.source_time_range.is_empty() {
        lines.push(format!("- Time Range: {}", card.source_time_range));
    }
    if !card.skills_used.is_empty() {
        lines.push(format!("- Skills Used: {}", card.skills_used.join(", ")));
    }
    if card.redacted_count > 0 {
        lines.push(format!(
            "- Security Redaction: {} secret pattern(s) stripped",
            card.redacted_count
        ));
    }
    lines.push(String::new());
    lines.push("## Goal".to_string());
    lines.push(if card.goal.is_empty() {
        "(not captured)".to_string()
    } else {
        card.goal.clone()
    });

    if !card.constraints.is_empty() {
        lines.push(String::new());
        lines.push("## Constraints".to_string());
        for c in &card.constraints {
            lines.push(format!("- {}", c));
        }
    }

    if !card.recent_turns.is_empty() {
        lines.push(String::new());
        lines.push("## Recent Turns".to_string());
        for turn in &card.recent_turns {
            let skill_note = if turn.matched_skill.is_empty() {
                String::new()
            } else {
                format!(" [skill: {}]", turn.matched_skill)
            };
            lines.push(format!(
                "- Step {} ({}){}: {}",
                turn.step_index, turn.formatted_time, skill_note, turn.user_prompt
            ));
            if !turn.assistant_summary.is_empty() {
                lines.push(format!("  - Outcome: {}", turn.assistant_summary));
            }
        }
    }

    if !card.open_questions.is_empty() {
        lines.push(String::new());
        lines.push("## Open Questions".to_string());
        for q in &card.open_questions {
            lines.push(format!("- {}", q));
        }
    }

    lines.join("\n")
}

/// Look up a `SessionGroup` inside an `analytics.json` report by session ID (optionally filtered by editor).
pub fn load_session_for_handoff(
    analytics_path: &Path,
    session_id: &str,
    editor: Option<&str>,
) -> Result<SessionGroup, String> {
    let raw = fs::read_to_string(analytics_path)
        .map_err(|e| format!("Failed reading analytics file {}: {e}", analytics_path.display()))?;
    let report: AnalyticsReport = serde_json::from_str(&raw)
        .map_err(|e| format!("Invalid analytics JSON ({}): {e}", analytics_path.display()))?;
    let target_id = session_id.trim();
    let editor_filter = editor.map(|e| e.trim().to_ascii_lowercase());
    report
        .sessions_tree
        .into_iter()
        .find(|s| {
            s.session_id == target_id
                && editor_filter
                    .as_deref()
                    .map(|ed| s.editor.eq_ignore_ascii_case(ed))
                    .unwrap_or(true)
        })
        .ok_or_else(|| format!("Session '{}' not found in {}", target_id, analytics_path.display()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::SessionMessageItem;

    #[test]
    fn build_handoff_redacts_secrets_and_respects_token_budget() {
        let leaked_gh = ["ghp", "_", "AbCdEfGhIjKlMnOpQrStUvWx"].concat();
        let leaked_sk = ["sk", "-", "1234567890abcdefghijklmnop"].concat();
        let session = SessionGroup {
            session_id: "sess-001".to_string(),
            session_title: "Fix auth redirect".to_string(),
            editor: "codex".to_string(),
            start_time: 100,
            formatted_start_time: "2026-12-27 10:00:00".to_string(),
            last_time: 200,
            formatted_last_time: "2026-12-27 10:15:00".to_string(),
            message_count: 5,
            skills_used: vec!["security-check".to_string()],
            messages: (0..5)
                .map(|i| SessionMessageItem {
                    step_index: i + 1,
                    timestamp: 100 + i as i64 * 10,
                    formatted_time: format!("2026-12-27 10:0{i}:00"),
                    user_prompt: if i == 0 {
                        format!("必须修复认证跳转，不要暴露 token={leaked_gh}")
                    } else if i == 4 {
                        "待确认：是否需要保留旧回调地址？".to_string()
                    } else {
                        "检查路由守卫与测试覆盖，".repeat(15)
                    },
                    matched_skill: if i == 0 { "security-check".to_string() } else { String::new() },
                    assistant_response: format!("已处理并使用 Bearer {leaked_sk} 验证完成"),
                    images: Vec::new(),
                })
                .collect(),
            source_app: None,
        };

        let card = build_handoff_card(
            &session,
            &HandoffOptions {
                max_tokens: 260,
                max_messages: 4,
                include_assistant_summary: true,
            },
        );
        let md = render_handoff_markdown(&card);
        assert_eq!(card.schema_version, HANDOFF_SCHEMA_VERSION);
        assert!(card.redacted_count >= 2);
        assert!(!md.contains(&leaked_gh));
        assert!(!md.contains(&leaked_sk));
        assert!(md.contains("[REDACTED_SECRET]"));
        assert!(md.contains("[REDACTED_TOKEN]"));
        assert!(card.truncated);
        assert!(!card.constraints.is_empty());
        assert!(!card.open_questions.is_empty());
    }
}
