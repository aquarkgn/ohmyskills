#[cfg(not(target_os = "windows"))]
use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::{
    append_truncated_response, clean_prompt_full, clean_prompt_text, derive_session_title,
    format_unix_timestamp, normalize_session_title,
};
use serde_json::Value;
use std::collections::HashSet;
use std::fs::{self, File};
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};

const MAX_ASSISTANT_RESPONSE_BYTES: usize = 16 * 1024;
const MAX_COPILOT_FILE_BYTES: u64 = 128 * 1024 * 1024;

struct CopilotTurn {
    ts: i64,
    user_input: String,
    prompt_snippet: String,
    assistant_response: String,
    matched_skills: HashSet<String>,
}

pub(crate) fn candidate_copilot_storage_dirs() -> Vec<PathBuf> {
    #[cfg(not(target_os = "windows"))]
    let home = dirs_home();
    let mut dirs = Vec::new();
    #[cfg(target_os = "macos")]
    {
        let app_support = home.join("Library").join("Application Support");
        dirs.push(app_support.join("Code").join("User").join("workspaceStorage"));
        dirs.push(
            app_support
                .join("Code - Insiders")
                .join("User")
                .join("workspaceStorage"),
        );
    }
    #[cfg(target_os = "linux")]
    {
        let cfg = std::env::var("XDG_CONFIG_HOME")
            .ok()
            .filter(|v| !v.trim().is_empty())
            .map(PathBuf::from)
            .unwrap_or_else(|| home.join(".config"));
        dirs.push(cfg.join("Code").join("User").join("workspaceStorage"));
        dirs.push(
            cfg.join("Code - Insiders")
                .join("User")
                .join("workspaceStorage"),
        );
    }
    #[cfg(target_os = "windows")]
    {
        dirs.push(crate::paths::resolve_platform_path(
            "%APPDATA%/Code/User/workspaceStorage",
        ));
        dirs.push(crate::paths::resolve_platform_path(
            "%APPDATA%/Code - Insiders/User/workspaceStorage",
        ));
    }
    let mut seen = HashSet::new();
    dirs.retain(|p| seen.insert(p.clone()));
    dirs
}

fn normalize_ms_ts(raw: Option<&Value>) -> i64 {
    let Some(n) = raw.and_then(|v| v.as_i64()) else {
        return 0;
    };
    if n > 1_000_000_000_000 {
        n / 1000
    } else {
        n
    }
}

fn is_word_char(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'_' || b == b'-'
}

fn match_known_skills(text: &str, known_skills: &HashSet<String>, out: &mut HashSet<String>) {
    if text.is_empty() || known_skills.is_empty() {
        return;
    }
    let lower = text.to_lowercase();
    let bytes = lower.as_bytes();
    for skill in known_skills {
        if skill.len() < 3 {
            continue;
        }
        let needle = skill.to_lowercase();
        let nbytes = needle.as_bytes();
        let mut start = 0usize;
        while let Some(pos) = lower[start..].find(&needle) {
            let abs = start + pos;
            let end = abs + nbytes.len();
            let left_ok = abs == 0 || !is_word_char(bytes[abs - 1]);
            let right_ok = end == bytes.len() || !is_word_char(bytes[end]);
            if left_ok && right_ok {
                out.insert(skill.clone());
                break;
            }
            start = abs + nbytes.len().max(1);
        }
    }
}

fn extract_message_text(req: &Value) -> String {
    let msg = match req.get("message") {
        Some(m) => m,
        None => return String::new(),
    };
    if let Some(s) = msg.get("text").and_then(|v| v.as_str()) {
        if !s.trim().is_empty() {
            return s.to_string();
        }
    }
    if let Some(s) = msg.as_str() {
        return s.to_string();
    }
    if let Some(parts) = msg.get("parts").and_then(|v| v.as_array()) {
        let mut chunks = Vec::new();
        for p in parts {
            if let Some(t) = p.get("text").and_then(|v| v.as_str()) {
                if !t.trim().is_empty() {
                    chunks.push(t);
                }
            }
        }
        return chunks.join("\n");
    }
    String::new()
}

fn append_response_items(turn: &mut CopilotTurn, items: &[Value], known_skills: &HashSet<String>) {
    for item in items {
        if item.get("kind").is_some() {
            continue;
        }
        if let Some(val) = item.get("value").and_then(|v| v.as_str()) {
            let trimmed = val.trim();
            if !trimmed.is_empty() {
                append_truncated_response(&mut turn.assistant_response, trimmed, MAX_ASSISTANT_RESPONSE_BYTES);
                match_known_skills(trimmed, known_skills, &mut turn.matched_skills);
            }
        }
    }
}

fn push_request_turn(
    turns: &mut Vec<CopilotTurn>,
    req: &Value,
    default_ts: i64,
    known_skills: &HashSet<String>,
) {
    let raw_text = extract_message_text(req);
    let user_input = clean_prompt_full(&raw_text);
    let prompt_snippet = clean_prompt_text(&raw_text);
    let ts = {
        let t = normalize_ms_ts(req.get("timestamp"));
        if t > 0 { t } else { default_ts }
    };
    let mut matched_skills = HashSet::new();
    match_known_skills(&user_input, known_skills, &mut matched_skills);
    let mut turn = CopilotTurn {
        ts,
        user_input,
        prompt_snippet,
        assistant_response: String::new(),
        matched_skills,
    };
    if let Some(resp) = req.get("response").and_then(|v| v.as_array()) {
        append_response_items(&mut turn, resp, known_skills);
    }
    turns.push(turn);
}

pub(crate) fn parse_copilot_jsonl_reader<R: BufRead>(
    reader: R,
    fallback_session_id: &str,
    known_skills: &HashSet<String>,
) -> Vec<SessionInvocation> {
    let mut session_id = fallback_session_id.to_string();
    let mut session_title = String::new();
    let mut creation_ts = 0i64;
    let mut turns: Vec<CopilotTurn> = Vec::new();

    for line in reader.lines() {
        let Ok(raw_line) = line else { break };
        let trimmed = raw_line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let Ok(obj) = serde_json::from_str::<Value>(trimmed) else {
            continue;
        };
        let kind = obj.get("kind").and_then(|v| v.as_i64()).unwrap_or(-1);
        match kind {
            0 => {
                if let Some(v) = obj.get("v") {
                    if let Some(sid) = v.get("sessionId").and_then(|s| s.as_str()) {
                        if !sid.trim().is_empty() {
                            session_id = sid.trim().to_string();
                        }
                    }
                    let ct = normalize_ms_ts(v.get("creationDate"));
                    if ct > 0 {
                        creation_ts = ct;
                    }
                    if let Some(t) = v.get("customTitle").and_then(|s| s.as_str()) {
                        session_title = normalize_session_title(t);
                    }
                    if let Some(reqs) = v.get("requests").and_then(|a| a.as_array()) {
                        for r in reqs {
                            push_request_turn(&mut turns, r, creation_ts, known_skills);
                        }
                    }
                }
            }
            1 => {
                let path = obj.get("k").and_then(|k| k.as_array());
                if let Some(parts) = path {
                    if parts.len() == 1 && parts[0].as_str() == Some("customTitle") {
                        if let Some(t) = obj.get("v").and_then(|s| s.as_str()) {
                            let norm = normalize_session_title(t);
                            if !norm.is_empty() {
                                session_title = norm;
                            }
                        }
                    }
                }
            }
            2 => {
                let Some(parts) = obj.get("k").and_then(|k| k.as_array()) else {
                    continue;
                };
                let Some(items) = obj.get("v").and_then(|v| v.as_array()) else {
                    continue;
                };
                if parts.len() == 1 && parts[0].as_str() == Some("requests") {
                    for r in items {
                        push_request_turn(&mut turns, r, creation_ts, known_skills);
                    }
                } else if parts.len() == 3
                    && parts[0].as_str() == Some("requests")
                    && parts[2].as_str() == Some("response")
                {
                    if let Some(idx) = parts[1].as_u64().map(|n| n as usize) {
                        if let Some(turn) = turns.get_mut(idx) {
                            append_response_items(turn, items, known_skills);
                        }
                    }
                }
            }
            _ => {}
        }
    }

    let mut out = Vec::new();
    for (idx, turn) in turns.into_iter().enumerate() {
        if turn.prompt_snippet.trim().is_empty() {
            continue;
        }
        let ts = if turn.ts > 0 { turn.ts } else { creation_ts };
        let formatted_time = format_unix_timestamp(ts);
        let title = derive_session_title(
            if session_title.is_empty() {
                None
            } else {
                Some(session_title.as_str())
            },
            &turn.prompt_snippet,
        );
        if turn.matched_skills.is_empty() {
            out.push(SessionInvocation {
                id: format!("copilot-{}-{}-{}", session_id, idx, ts),
                editor: "copilot".to_string(),
                session_id: session_id.clone(),
                session_title: title,
                timestamp: ts,
                formatted_time,
                user_input: turn.user_input,
                matched_skill: String::new(),
                prompt_snippet: turn.prompt_snippet,
                assistant_response: turn.assistant_response,
                images: Vec::new(),
                source_app: Some("vscode".to_string()),
            });
        } else {
            let mut skills: Vec<String> = turn.matched_skills.into_iter().collect();
            skills.sort();
            for skill in skills {
                out.push(SessionInvocation {
                    id: format!("copilot-{}-{}-{}-{}", session_id, idx, ts, skill),
                    editor: "copilot".to_string(),
                    session_id: session_id.clone(),
                    session_title: title.clone(),
                    timestamp: ts,
                    formatted_time: formatted_time.clone(),
                    user_input: turn.user_input.clone(),
                    matched_skill: skill,
                    prompt_snippet: turn.prompt_snippet.clone(),
                    assistant_response: turn.assistant_response.clone(),
                    images: Vec::new(),
                    source_app: Some("vscode".to_string()),
                });
            }
        }
    }
    out
}

fn scan_chat_session_file(path: &Path, known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let Ok(meta) = fs::metadata(path) else {
        return Vec::new();
    };
    if !meta.is_file() || meta.len() == 0 || meta.len() > MAX_COPILOT_FILE_BYTES {
        return Vec::new();
    }
    let Ok(file) = File::open(path) else {
        return Vec::new();
    };
    let fallback_id = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("copilot-session");
    parse_copilot_jsonl_reader(BufReader::new(file), fallback_id, known_skills)
}

/// Scan VS Code GitHub Copilot Chat incremental JSONL sessions read-only.
pub fn scan_copilot(known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let mut out = Vec::new();
    for storage_root in candidate_copilot_storage_dirs() {
        let Ok(workspaces) = fs::read_dir(&storage_root) else {
            continue;
        };
        for ws in workspaces.flatten() {
            let chat_dir = ws.path().join("chatSessions");
            let Ok(entries) = fs::read_dir(&chat_dir) else {
                continue;
            };
            for entry in entries.flatten() {
                let p = entry.path();
                if p.extension().and_then(|e| e.to_str()) == Some("jsonl") {
                    out.extend(scan_chat_session_file(&p, known_skills));
                }
            }
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn parses_copilot_incremental_jsonl_patches() {
        let sample = concat!(
            r#"{"kind":0,"v":{"sessionId":"sid-1","creationDate":1778564094000,"requests":[]}}"#, "\n",
            r#"{"kind":1,"k":["customTitle"],"v":"Audit Setup"}"#, "\n",
            r#"{"kind":2,"k":["requests"],"v":[{"timestamp":1778564109000,"message":{"text":"Run seo-audit on landing page"},"response":[]}]}"#, "\n",
            r#"{"kind":2,"k":["requests",0,"response"],"v":[{"value":"Completed seo-audit checklist."},{"kind":"thinking","value":"ignored"}]}"#, "\n"
        );
        let mut skills = HashSet::new();
        skills.insert("seo-audit".to_string());
        let invs = parse_copilot_jsonl_reader(Cursor::new(sample), "fallback", &skills);
        assert_eq!(invs.len(), 1);
        assert_eq!(invs[0].editor, "copilot");
        assert_eq!(invs[0].session_id, "sid-1");
        assert_eq!(invs[0].session_title, "Audit Setup");
        assert_eq!(invs[0].matched_skill, "seo-audit");
        assert!(invs[0].assistant_response.contains("Completed seo-audit"));
        assert!(!invs[0].assistant_response.contains("ignored"));
    }
}
