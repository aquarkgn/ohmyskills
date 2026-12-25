use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::{
    append_truncated_response, clean_prompt_full, clean_prompt_text, derive_session_title,
    format_unix_timestamp, normalize_session_title,
};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::process::Command;

const MAX_ASSISTANT_RESPONSE_BYTES: usize = 16 * 1024;

pub(crate) fn candidate_opencode_dbs() -> Vec<PathBuf> {
    let home = dirs_home();
    #[allow(unused_mut)]
    let mut paths = vec![home
        .join(".local")
        .join("share")
        .join("opencode")
        .join("opencode.db")];
    if let Ok(xdg) = std::env::var("XDG_DATA_HOME") {
        let trimmed = xdg.trim();
        if !trimmed.is_empty() {
            paths.push(PathBuf::from(trimmed).join("opencode").join("opencode.db"));
        }
    }
    #[cfg(target_os = "windows")]
    {
        paths.push(crate::paths::resolve_platform_path(
            "%LOCALAPPDATA%/opencode/opencode.db",
        ));
    }
    let mut seen = HashSet::new();
    paths.retain(|p| seen.insert(p.clone()));
    paths
}

fn query_sqlite_json(db_path: &Path, sql: &str) -> Option<Vec<Value>> {
    if !db_path.exists() {
        return None;
    }
    let db_str = db_path.to_string_lossy().replace('\\', "/");
    let uri = if db_str.starts_with('/') {
        format!("file:{}?mode=ro&immutable=1", db_str)
    } else {
        format!("file:///{}?mode=ro&immutable=1", db_str)
    };
    let run = |target: &str, readonly_flag: bool| -> Option<Vec<Value>> {
        let mut cmd = Command::new("sqlite3");
        crate::paths::hide_console_window(&mut cmd);
        if readonly_flag {
            cmd.arg("-readonly");
        }
        let out = cmd.arg("-json").arg(target).arg(sql).output().ok()?;
        if !out.status.success() {
            return None;
        }
        let text = String::from_utf8_lossy(&out.stdout);
        let trimmed = text.trim();
        if trimmed.is_empty() {
            return Some(Vec::new());
        }
        serde_json::from_str::<Vec<Value>>(trimmed).ok()
    };
    run(&uri, false).or_else(|| run(&db_path.to_string_lossy(), true))
}

fn normalize_ms_ts(ts: i64) -> i64 {
    if ts > 1_000_000_000_000 {
        ts / 1000
    } else {
        ts
    }
}

fn extract_skills_from_text(text: &str, known_skills: &HashSet<String>, out: &mut Vec<String>) {
    if text.is_empty() || known_skills.is_empty() {
        return;
    }
    let lower = text.to_lowercase();
    if lower.contains("skill.md") {
        for skill in known_skills {
            let needle = format!("/{}/skill.md", skill.to_lowercase());
            let needle_win = format!("\\{}\\skill.md", skill.to_lowercase());
            if (lower.contains(&needle) || lower.contains(&needle_win)) && !out.contains(skill) {
                out.push(skill.clone());
            }
        }
    }
    for word in text.split_whitespace() {
        let candidate =
            word.trim_matches(|c: char| matches!(c, '`' | '"' | '\'' | ',' | ';' | ':' | '(' | ')'));
        if let Some(name) = candidate.strip_prefix('/') {
            if known_skills.contains(name) && !out.iter().any(|s| s == name) {
                out.push(name.to_string());
            }
        }
    }
}

struct OpenCodeTurn {
    session_id: String,
    session_title: String,
    ts: i64,
    user_input: String,
    prompt_snippet: String,
    matched_skills: Vec<String>,
    assistant_response: String,
}

fn commit_turn(turn: Option<OpenCodeTurn>, out: &mut Vec<SessionInvocation>) {
    let Some(t) = turn else {
        return;
    };
    if t.user_input.trim().is_empty() && t.assistant_response.trim().is_empty() {
        return;
    }
    let time_str = format_unix_timestamp(t.ts);
    let title = derive_session_title(
        if t.session_title.is_empty() {
            None
        } else {
            Some(t.session_title.as_str())
        },
        &t.prompt_snippet,
    );
    if t.matched_skills.is_empty() {
        out.push(SessionInvocation {
            id: format!("opencode-{}-{}", t.session_id, t.ts),
            editor: "opencode".to_string(),
            session_id: t.session_id,
            session_title: title,
            timestamp: t.ts,
            formatted_time: time_str,
            user_input: t.user_input,
            matched_skill: String::new(),
            prompt_snippet: t.prompt_snippet,
            assistant_response: t.assistant_response,
            images: Vec::new(),
            source_app: None,
        });
    } else {
        for skill in t.matched_skills {
            out.push(SessionInvocation {
                id: format!("opencode-{}-{}-{}", t.session_id, t.ts, skill),
                editor: "opencode".to_string(),
                session_id: t.session_id.clone(),
                session_title: title.clone(),
                timestamp: t.ts,
                formatted_time: time_str.clone(),
                user_input: t.user_input.clone(),
                matched_skill: skill,
                prompt_snippet: t.prompt_snippet.clone(),
                assistant_response: t.assistant_response.clone(),
                images: Vec::new(),
                source_app: None,
            });
        }
    }
}

pub fn build_opencode_invocations(
    sessions: &[Value],
    messages: &[Value],
    parts: &[Value],
    known_skills: &HashSet<String>,
) -> Vec<SessionInvocation> {
    let mut session_titles: HashMap<String, String> = HashMap::new();
    for s in sessions {
        let Some(sid) = s.get("id").and_then(|v| v.as_str()) else {
            continue;
        };
        let title = s
            .get("title")
            .and_then(|v| v.as_str())
            .map(normalize_session_title)
            .unwrap_or_default();
        session_titles.insert(sid.to_string(), title);
    }

    let mut parts_by_msg: HashMap<String, Vec<&Value>> = HashMap::new();
    for p in parts {
        if let Some(mid) = p.get("message_id").and_then(|v| v.as_str()) {
            parts_by_msg.entry(mid.to_string()).or_default().push(p);
        }
    }

    let mut results = Vec::new();
    let mut active_by_session: HashMap<String, OpenCodeTurn> = HashMap::new();

    for m in messages {
        let Some(mid) = m.get("id").and_then(|v| v.as_str()) else {
            continue;
        };
        let Some(sid) = m.get("session_id").and_then(|v| v.as_str()) else {
            continue;
        };
        let ts = m
            .get("time_created")
            .and_then(|v| v.as_i64())
            .map(normalize_ms_ts)
            .unwrap_or(0);
        let role = m
            .get("role")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let msg_parts = parts_by_msg.get(mid).cloned().unwrap_or_default();

        if role == "user" {
            commit_turn(active_by_session.remove(sid), &mut results);
            let mut texts = Vec::new();
            let mut skills = Vec::new();
            for p in msg_parts {
                if p.get("ptype").and_then(|v| v.as_str()) == Some("text") {
                    if let Some(t) = p.get("text").and_then(|v| v.as_str()) {
                        if !t.trim().is_empty() {
                            extract_skills_from_text(t, known_skills, &mut skills);
                            texts.push(t.trim().to_string());
                        }
                    }
                }
            }
            let joined = texts.join("\n");
            let user_input = clean_prompt_full(&joined);
            let prompt_snippet = clean_prompt_text(&joined);
            active_by_session.insert(
                sid.to_string(),
                OpenCodeTurn {
                    session_id: sid.to_string(),
                    session_title: session_titles.get(sid).cloned().unwrap_or_default(),
                    ts,
                    user_input,
                    prompt_snippet,
                    matched_skills: skills,
                    assistant_response: String::new(),
                },
            );
        } else if role == "assistant" {
            let entry = active_by_session
                .entry(sid.to_string())
                .or_insert_with(|| OpenCodeTurn {
                    session_id: sid.to_string(),
                    session_title: session_titles.get(sid).cloned().unwrap_or_default(),
                    ts,
                    user_input: String::new(),
                    prompt_snippet: String::new(),
                    matched_skills: Vec::new(),
                    assistant_response: String::new(),
                });
            for p in msg_parts {
                match p.get("ptype").and_then(|v| v.as_str()).unwrap_or("") {
                    "text" => {
                        if let Some(t) = p.get("text").and_then(|v| v.as_str()) {
                            append_truncated_response(
                                &mut entry.assistant_response,
                                t,
                                MAX_ASSISTANT_RESPONSE_BYTES,
                            );
                        }
                    }
                    "tool" => {
                        let tool_name = p.get("tool").and_then(|v| v.as_str()).unwrap_or("");
                        if tool_name.eq_ignore_ascii_case("skill") {
                            if let Some(name) = p
                                .get("skillName")
                                .or_else(|| p.get("skillKey"))
                                .and_then(|v| v.as_str())
                            {
                                if known_skills.contains(name)
                                    && !entry.matched_skills.iter().any(|s| s == name)
                                {
                                    entry.matched_skills.push(name.to_string());
                                }
                            }
                        }
                        if let Some(fp) = p
                            .get("filePath")
                            .or_else(|| p.get("filepath"))
                            .and_then(|v| v.as_str())
                        {
                            extract_skills_from_text(fp, known_skills, &mut entry.matched_skills);
                        }
                    }
                    _ => {}
                }
            }
        }
    }

    for (_, turn) in active_by_session {
        commit_turn(Some(turn), &mut results);
    }
    results
}

pub fn scan_opencode_sqlite_db(
    db_path: &Path,
    known_skills: &HashSet<String>,
) -> Vec<SessionInvocation> {
    let Some(sessions) = query_sqlite_json(
        db_path,
        "SELECT id, title, time_created FROM session WHERE time_archived IS NULL ORDER BY time_updated DESC LIMIT 300;",
    ) else {
        return Vec::new();
    };
    if sessions.is_empty() {
        return Vec::new();
    }
    let messages = query_sqlite_json(
        db_path,
        "SELECT id, session_id, time_created, json_extract(data,'$.role') AS role FROM message WHERE session_id IN (SELECT id FROM session WHERE time_archived IS NULL ORDER BY time_updated DESC LIMIT 300) ORDER BY time_created ASC, id ASC;",
    )
    .unwrap_or_default();
    let parts = query_sqlite_json(
        db_path,
        "SELECT message_id, json_extract(data,'$.type') AS ptype, json_extract(data,'$.text') AS text, json_extract(data,'$.tool') AS tool, json_extract(data,'$.state.input.filePath') AS filePath, json_extract(data,'$.state.input.filepath') AS filepath, json_extract(data,'$.state.input.name') AS skillName, json_extract(data,'$.state.input.skill') AS skillKey FROM part WHERE json_extract(data,'$.type') IN ('text','tool') AND session_id IN (SELECT id FROM session WHERE time_archived IS NULL ORDER BY time_updated DESC LIMIT 300) ORDER BY time_created ASC, id ASC;",
    )
    .unwrap_or_default();
    build_opencode_invocations(&sessions, &messages, &parts, known_skills)
}

pub fn scan_opencode(known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let mut results = Vec::new();
    let mut seen = HashSet::new();
    for db in candidate_opencode_dbs() {
        if !db.exists() {
            continue;
        }
        for inv in scan_opencode_sqlite_db(&db, known_skills) {
            let key = format!("{}:{}:{}", inv.session_id, inv.timestamp, inv.matched_skill);
            if seen.insert(key) {
                results.push(inv);
            }
        }
    }
    results
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn builds_opencode_turns_and_matches_skills() {
        let sessions = vec![json!({
            "id": "ses_1",
            "title": "编写全局中文规则",
            "time_created": 1770452621000_i64
        })];
        let messages = vec![
            json!({
                "id": "msg_u1",
                "session_id": "ses_1",
                "time_created": 1770452621000_i64,
                "role": "user"
            }),
            json!({
                "id": "msg_a1",
                "session_id": "ses_1",
                "time_created": 1770452623000_i64,
                "role": "assistant"
            }),
        ];
        let parts = vec![
            json!({
                "message_id": "msg_u1",
                "ptype": "text",
                "text": "请用 /notes 整理规则"
            }),
            json!({
                "message_id": "msg_a1",
                "ptype": "tool",
                "tool": "read",
                "filePath": "/Users/mac/Skills/catalog/dingtalk-doc/SKILL.md"
            }),
            json!({
                "message_id": "msg_a1",
                "ptype": "text",
                "text": "已完成规则草稿。"
            }),
        ];
        let mut known = HashSet::new();
        known.insert("notes".to_string());
        known.insert("dingtalk-doc".to_string());

        let invs = build_opencode_invocations(&sessions, &messages, &parts, &known);
        assert_eq!(invs.len(), 2);
        assert!(invs.iter().any(|i| i.matched_skill == "notes"));
        assert!(invs.iter().any(|i| i.matched_skill == "dingtalk-doc"));
        assert_eq!(invs[0].editor, "opencode");
        assert_eq!(invs[0].session_title, "编写全局中文规则");
        assert_eq!(invs[0].assistant_response, "已完成规则草稿。");
    }
}
