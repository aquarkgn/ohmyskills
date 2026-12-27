use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::{clean_prompt_full, clean_prompt_text, derive_session_title, format_unix_timestamp, normalize_session_title, parse_iso_timestamp};
use serde_json::Value;
use std::collections::HashSet;
use std::fs::File;
use std::io::{BufRead, BufReader};
use std::path::Path;

struct ClaudeTurn {
    user_input: String,
    prompt_snippet: String,
    ts: i64,
    time_str: String,
    matched_skills: Vec<String>,
    assistant_response: String,
}

fn extract_claude_text_blocks(content_val: &Value) -> String {
    if let Some(s) = content_val.as_str() {
        return s.to_string();
    }
    if let Some(arr) = content_val.as_array() {
        let mut parts = Vec::new();
        for item in arr {
            if item.get("type").and_then(|v| v.as_str()) == Some("text") {
                if let Some(t) = item.get("text").and_then(|v| v.as_str()) {
                    if !t.trim().is_empty() {
                        parts.push(t.trim());
                    }
                }
            }
        }
        return parts.join("\n");
    }
    String::new()
}

fn extract_xml_tag_inner<'a>(text: &'a str, tag: &str) -> Option<&'a str> {
    let open = format!("<{}>", tag);
    let close = format!("</{}>", tag);
    let start = text.find(&open)? + open.len();
    let end = text[start..].find(&close)? + start;
    Some(text[start..end].trim())
}

fn clean_claude_command_tags(raw: &str) -> String {
    if let Some(cmd_name) = extract_xml_tag_inner(raw, "command-name") {
        let args = extract_xml_tag_inner(raw, "command-args").unwrap_or("");
        if args.is_empty() {
            return cmd_name.to_string();
        }
        return format!("{} {}", cmd_name, args);
    }
    raw.to_string()
}

fn append_response_text(target: &mut String, text: &str) {
    if text.trim() == "No response requested." {
        return;
    }
    crate::scanner::append_truncated_response(target, text, 30000);
}

pub fn scan_claude(known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let mut results = Vec::new();
    let mut seen_project_sessions: HashSet<String> = HashSet::new();
    let claude_dir = dirs_home().join(".claude");
    if !claude_dir.exists() {
        return results;
    }

    // 1. Scan projects/*/*.jsonl (contains full user & assistant turns)
    let projects_dir = claude_dir.join("projects");
    if projects_dir.exists() {
        if let Ok(entries) = std::fs::read_dir(&projects_dir) {
            for entry in entries.flatten() {
                let p = entry.path();
                if p.is_dir() {
                    scan_claude_project_dir(&p, known_skills, &mut results, &mut seen_project_sessions);
                }
            }
        }
    }

    // 2. Scan history.jsonl (fallback only for sessions not present in projects/*/*.jsonl)
    let history_file = claude_dir.join("history.jsonl");
    if history_file.exists() {
        if let Ok(file) = File::open(&history_file) {
            let reader = BufReader::new(file);
            for line in reader.lines().map_while(Result::ok) {
                if line.trim().is_empty() {
                    continue;
                }
                if let Ok(val) = serde_json::from_str::<Value>(&line) {
                    let display = val.get("display").and_then(|v| v.as_str()).unwrap_or("");
                    if display.trim().is_empty() {
                        continue;
                    }
                    let session_id = val.get("sessionId").and_then(|v| v.as_str()).unwrap_or("claude-history");
                    if seen_project_sessions.contains(session_id) {
                        continue;
                    }
                    let ts_ms = val.get("timestamp").and_then(|v| v.as_i64()).unwrap_or(0);
                    let ts = if ts_ms > 1000000000000 { ts_ms / 1000 } else { ts_ms };
                    let formatted_time = format_unix_timestamp(ts);
                    let full = clean_prompt_full(display);
                    let snip = clean_prompt_text(display);

                    let mut matched = Vec::new();
                    for skill in known_skills {
                        let slash_cmd = format!("/{}", skill);
                        if (display.contains(&slash_cmd) || display.contains(skill)) && !matched.contains(skill) {
                            matched.push(skill.clone());
                        }
                    }

                    let explicit_title = val
                        .get("title")
                        .or_else(|| val.get("summary"))
                        .and_then(|v| v.as_str());
                    let session_title = derive_session_title(explicit_title, &full);

                    if matched.is_empty() {
                        results.push(SessionInvocation {
                            id: format!("claude-hist-{}-{}", session_id, ts),
                            editor: "claude".to_string(),
                            session_id: session_id.to_string(),
                            session_title,
                            timestamp: ts,
                            formatted_time,
                            user_input: full,
                            matched_skill: String::new(),
                            prompt_snippet: snip,
                            assistant_response: String::new(),
                            images: Vec::new(),
                            source_app: None,
                        });
                    } else {
                        for skill in matched {
                            results.push(SessionInvocation {
                                id: format!("claude-hist-{}-{}-{}", session_id, skill, ts),
                                editor: "claude".to_string(),
                                session_id: session_id.to_string(),
                                session_title: session_title.clone(),
                                timestamp: ts,
                                formatted_time: formatted_time.clone(),
                                user_input: full.clone(),
                                matched_skill: skill,
                                prompt_snippet: snip.clone(),
                                assistant_response: String::new(),
                                images: Vec::new(),
                                source_app: None,
                            });
                        }
                    }
                }
            }
        }
    }

    results
}

fn is_random_claude_slug(s: &str) -> bool {
    let parts: Vec<&str> = s.trim().split('-').collect();
    parts.len() == 3
        && parts
            .iter()
            .all(|p| p.len() >= 3 && p.bytes().all(|b| b.is_ascii_lowercase()))
}

fn update_claude_title(
    val: &Value,
    msg_type: &str,
    session_title: &mut String,
    title_priority: &mut u8,
) {
    // 优先级：custom-title / customTitle (3) > ai-title / aiTitle (2) > summary (1)
    // 绝不采纳随机 3 段小写连字符 slug（如 dazzling-yawning-dragonfly）
    if msg_type == "custom-title" {
        if let Some(s) = val
            .get("customTitle")
            .or_else(|| val.get("title"))
            .and_then(|v| v.as_str())
        {
            let cleaned = normalize_session_title(s);
            if !cleaned.is_empty() && !is_random_claude_slug(&cleaned) {
                *session_title = cleaned;
                *title_priority = 3;
            }
        }
        return;
    }
    if let Some(s) = val.get("customTitle").and_then(|v| v.as_str()) {
        let cleaned = normalize_session_title(s);
        if !cleaned.is_empty() && !is_random_claude_slug(&cleaned) {
            *session_title = cleaned;
            *title_priority = 3;
            return;
        }
    }

    if msg_type == "ai-title" {
        if *title_priority <= 2 {
            if let Some(s) = val
                .get("aiTitle")
                .or_else(|| val.get("title"))
                .and_then(|v| v.as_str())
            {
                let cleaned = normalize_session_title(s);
                if !cleaned.is_empty() && !is_random_claude_slug(&cleaned) {
                    *session_title = cleaned;
                    *title_priority = 2;
                }
            }
        }
        return;
    }
    if *title_priority <= 2 {
        if let Some(s) = val.get("aiTitle").and_then(|v| v.as_str()) {
            let cleaned = normalize_session_title(s);
            if !cleaned.is_empty() && !is_random_claude_slug(&cleaned) {
                *session_title = cleaned;
                *title_priority = 2;
                return;
            }
        }
    }

    if msg_type == "summary" && *title_priority <= 1 {
        if let Some(s) = val.get("summary").and_then(|v| v.as_str()) {
            let cleaned = normalize_session_title(s);
            if !cleaned.is_empty() && !is_random_claude_slug(&cleaned) {
                *session_title = cleaned;
                *title_priority = 1;
            }
        }
    }
}

fn scan_claude_project_dir(
    dir: &Path,
    known_skills: &HashSet<String>,
    results: &mut Vec<SessionInvocation>,
    seen_sessions: &mut HashSet<String>,
) {
    let entries = match std::fs::read_dir(dir) {
        Ok(e) => e,
        Err(_) => return,
    };

    for entry in entries.flatten() {
        let p = entry.path();
        if p.extension().map(|s| s == "jsonl").unwrap_or(false) {
            let session_id = p.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
            if let Ok(file) = File::open(&p) {
                let reader = BufReader::new(file);
                let mut current_turn: Option<ClaudeTurn> = None;
                let mut had_turns = false;
                let mut session_title = String::new();
                let mut title_priority: u8 = 0;
                let start_idx = results.len();

                let mut commit_turn = |turn_opt: Option<ClaudeTurn>, title_hint: &str, out: &mut Vec<SessionInvocation>| {
                    if let Some(t) = turn_opt {
                        if t.user_input.trim().is_empty() {
                            return;
                        }
                        had_turns = true;
                        let title = if !title_hint.is_empty() {
                            title_hint.to_string()
                        } else {
                            derive_session_title(None, &t.user_input)
                        };
                        if t.matched_skills.is_empty() {
                            out.push(SessionInvocation {
                                id: format!("claude-{}-{}", session_id, t.ts),
                                editor: "claude".to_string(),
                                session_id: session_id.clone(),
                                session_title: title,
                                timestamp: t.ts,
                                formatted_time: t.time_str.clone(),
                                user_input: t.user_input,
                                matched_skill: String::new(),
                                prompt_snippet: t.prompt_snippet,
                                assistant_response: t.assistant_response.clone(),
                                images: Vec::new(),
                                source_app: None,
                            });
                        } else {
                            for skill in &t.matched_skills {
                                out.push(SessionInvocation {
                                    id: format!("claude-{}-{}-{}", session_id, skill, t.ts),
                                    editor: "claude".to_string(),
                                    session_id: session_id.clone(),
                                    session_title: title.clone(),
                                    timestamp: t.ts,
                                    formatted_time: t.time_str.clone(),
                                    user_input: t.user_input.clone(),
                                    matched_skill: skill.clone(),
                                    prompt_snippet: t.prompt_snippet.clone(),
                                    assistant_response: t.assistant_response.clone(),
                                    images: Vec::new(),
                                    source_app: None,
                                });
                            }
                        }
                    }
                };

                for line in reader.lines().map_while(Result::ok) {
                    if line.trim().is_empty() {
                        continue;
                    }
                    if let Ok(val) = serde_json::from_str::<Value>(&line) {
                        if val.get("isSidechain").and_then(|v| v.as_bool()).unwrap_or(false) {
                            continue;
                        }

                        let msg_type = val.get("type").and_then(|v| v.as_str()).unwrap_or("");
                        let op = val.get("operation").and_then(|v| v.as_str()).unwrap_or("");
                        let ts_str = val.get("timestamp").and_then(|v| v.as_str()).unwrap_or("");

                        // 0. 提取 Claude 会话级标题（customTitle > aiTitle > summary，跳过随机 slug）
                        update_claude_title(&val, msg_type, &mut session_title, &mut title_priority);
                        if matches!(msg_type, "summary" | "custom-title" | "ai-title") {
                            continue;
                        }

                        // 1. User prompt: legacy queue-operation enqueue OR standard type == "user"
                        let mut new_user_raw: Option<String> = None;
                        if op == "enqueue" {
                            let content = val.get("content").and_then(|v| v.as_str()).unwrap_or("");
                            if !content.trim().is_empty() {
                                new_user_raw = Some(content.to_string());
                            }
                        } else if msg_type == "user" {
                            let is_meta = val.get("isMeta").and_then(|v| v.as_bool()).unwrap_or(false);
                            if !is_meta {
                                if let Some(content_val) = val.get("message").and_then(|m| m.get("content")) {
                                    let extracted = extract_claude_text_blocks(content_val);
                                    let cleaned = clean_claude_command_tags(&extracted);
                                    let trimmed = cleaned.trim();
                                    if !trimmed.is_empty()
                                        && !trimmed.starts_with("<local-command-")
                                        && !trimmed.starts_with("<system-reminder>")
                                        && !trimmed.starts_with("<task-notification>")
                                    {
                                        new_user_raw = Some(cleaned);
                                    }
                                }
                            }
                        }

                        if let Some(raw_prompt) = new_user_raw {
                            commit_turn(current_turn.take(), &session_title, results);

                            let ts = parse_iso_timestamp(ts_str).unwrap_or(0);
                            let time_str = format_unix_timestamp(ts);
                            let full = clean_prompt_full(&raw_prompt);
                            let snip = clean_prompt_text(&raw_prompt);

                            let mut matched = Vec::new();
                            for skill in known_skills {
                                let slash_cmd = format!("/{}", skill);
                                if raw_prompt.contains(&slash_cmd) && !matched.contains(skill) {
                                    matched.push(skill.clone());
                                }
                            }

                            current_turn = Some(ClaudeTurn {
                                user_input: full,
                                prompt_snippet: snip,
                                ts,
                                time_str,
                                matched_skills: matched,
                                assistant_response: String::new(),
                            });
                            continue;
                        }

                        // 2. Assistant response text extraction
                        if msg_type == "assistant" {
                            if let Some(ref mut turn) = current_turn {
                                if let Some(content_val) = val.get("message").and_then(|m| m.get("content")) {
                                    let text = extract_claude_text_blocks(content_val);
                                    append_response_text(&mut turn.assistant_response, &text);
                                }
                                if let Some(attr_skill) = val.get("attributionSkill").and_then(|v| v.as_str()) {
                                    let skill_name = attr_skill.trim().to_string();
                                    if !skill_name.is_empty()
                                        && known_skills.contains(&skill_name)
                                        && !turn.matched_skills.contains(&skill_name)
                                    {
                                        turn.matched_skills.push(skill_name);
                                    }
                                }
                            }
                        }

                        // 3. Skill matching across turn events
                        if let Some(ref mut turn) = current_turn {
                            let line_str = line.as_str();
                            for skill in known_skills {
                                let slash_cmd = format!("/{}", skill);
                                let pattern1 = format!("skills/{}/SKILL.md", skill);
                                let pattern2 = format!("load {} ", skill);

                                if (line_str.contains(&slash_cmd) || line_str.contains(&pattern1) || line_str.contains(&pattern2))
                                    && !turn.matched_skills.contains(skill)
                                {
                                    turn.matched_skills.push(skill.clone());
                                }
                            }
                        }
                    }
                }

                commit_turn(current_turn.take(), &session_title, results);
                if !session_title.is_empty() {
                    for inv in results[start_idx..].iter_mut() {
                        inv.session_title = session_title.clone();
                    }
                }
                if had_turns && !session_id.is_empty() {
                    seen_sessions.insert(session_id);
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn claude_title_priority_prefers_custom_over_ai_over_summary_and_ignores_slug() {
        let mut title = String::new();
        let mut prio = 0u8;

        let slug_line: Value =
            serde_json::from_str(r#"{"type":"user","slug":"dazzling-yawning-dragonfly"}"#).unwrap();
        update_claude_title(&slug_line, "user", &mut title, &mut prio);
        assert_eq!(title, "");
        assert_eq!(prio, 0);

        let sum_line: Value =
            serde_json::from_str(r#"{"type":"summary","summary":"旧摘要标题"}"#).unwrap();
        update_claude_title(&sum_line, "summary", &mut title, &mut prio);
        assert_eq!(title, "旧摘要标题");
        assert_eq!(prio, 1);

        let ai_line: Value =
            serde_json::from_str(r#"{"type":"ai-title","aiTitle":"独立 CLI 启动失败原因与修复"}"#)
                .unwrap();
        update_claude_title(&ai_line, "ai-title", &mut title, &mut prio);
        assert_eq!(title, "独立 CLI 启动失败原因与修复");
        assert_eq!(prio, 2);

        let custom_line: Value =
            serde_json::from_str(r#"{"type":"custom-title","customTitle":"独立 CLI 启动失败与代理配置"}"#)
                .unwrap();
        update_claude_title(&custom_line, "custom-title", &mut title, &mut prio);
        assert_eq!(title, "独立 CLI 启动失败与代理配置");
        assert_eq!(prio, 3);

        // 低优先级 ai-title 不得覆盖 custom-title
        let ai_line_2: Value =
            serde_json::from_str(r#"{"type":"ai-title","aiTitle":"被覆盖的AI标题"}"#).unwrap();
        update_claude_title(&ai_line_2, "ai-title", &mut title, &mut prio);
        assert_eq!(title, "独立 CLI 启动失败与代理配置");
    }
}
