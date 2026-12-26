use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::{
    append_truncated_response, clean_prompt_full, clean_prompt_text, derive_session_title,
    format_unix_timestamp, normalize_session_title, parse_iso_timestamp,
};
use serde_json::Value;
use std::collections::HashSet;
use std::fs::{self, File};
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

const MAX_ASSISTANT_RESPONSE_BYTES: usize = 16 * 1024;

struct DeepSeekTurn {
    ts: i64,
    user_input: String,
    prompt_snippet: String,
    assistant_response: String,
    matched_skills: HashSet<String>,
}

pub(crate) fn candidate_deepseek_session_dirs() -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    if let Ok(custom) = std::env::var("DSH_HOME") {
        let trimmed = custom.trim();
        if !trimmed.is_empty() {
            dirs.push(PathBuf::from(trimmed).join("sessions"));
        }
    }
    dirs.push(dirs_home().join(".dsh").join("sessions"));
    let mut seen = HashSet::new();
    dirs.retain(|p| seen.insert(p.clone()));
    dirs
}

fn parse_dsh_ts(val: Option<&Value>) -> i64 {
    let Some(v) = val else { return 0 };
    if let Some(n) = v.as_i64() {
        return if n > 1_000_000_000_000 { n / 1000 } else { n };
    }
    if let Some(s) = v.as_str() {
        return parse_iso_timestamp(s).unwrap_or(0);
    }
    0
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

fn extract_text_content(val: Option<&Value>) -> String {
    let Some(v) = val else { return String::new() };
    if let Some(s) = v.as_str() {
        return s.to_string();
    }
    if let Some(arr) = v.as_array() {
        let mut chunks = Vec::new();
        for item in arr {
            let kind = item.get("type").and_then(|t| t.as_str()).unwrap_or("");
            if matches!(kind, "text" | "input_text" | "output_text" | "") {
                if let Some(t) = item.get("text").and_then(|s| s.as_str()) {
                    if !t.trim().is_empty() {
                        chunks.push(t);
                    }
                }
            }
        }
        return chunks.join("\n");
    }
    String::new()
}

pub(crate) fn parse_deepseek_jsonl_reader<R: BufRead>(
    reader: R,
    fallback_session_id: &str,
    known_skills: &HashSet<String>,
) -> Vec<SessionInvocation> {
    let mut session_id = fallback_session_id.to_string();
    let mut session_title = String::new();
    let mut created_ts = 0i64;
    let mut turns: Vec<DeepSeekTurn> = Vec::new();

    for line in reader.lines() {
        let Ok(raw_line) = line else { break };
        let trimmed = raw_line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let Ok(obj) = serde_json::from_str::<Value>(trimmed) else {
            continue;
        };
        match obj.get("type").and_then(|v| v.as_str()).unwrap_or("") {
            "session" => {
                if let Some(id) = obj.get("id").and_then(|v| v.as_str()) {
                    if !id.trim().is_empty() {
                        session_id = id.trim().to_string();
                    }
                }
                let ts = parse_dsh_ts(obj.get("createdAt"));
                if ts > 0 {
                    created_ts = ts;
                }
            }
            "session/title" => {
                if let Some(t) = obj
                    .get("data")
                    .and_then(|d| d.get("title"))
                    .and_then(|v| v.as_str())
                {
                    let norm = normalize_session_title(t);
                    if !norm.is_empty() {
                        session_title = norm;
                    }
                }
            }
            "user/message" => {
                let raw_text = extract_text_content(obj.get("data").and_then(|d| d.get("content")));
                let user_input = clean_prompt_full(&raw_text);
                let prompt_snippet = clean_prompt_text(&raw_text);
                if prompt_snippet.trim().is_empty() {
                    continue;
                }
                let ts = {
                    let t = parse_dsh_ts(obj.get("time"));
                    if t > 0 { t } else { created_ts }
                };
                let mut matched_skills = HashSet::new();
                match_known_skills(&user_input, known_skills, &mut matched_skills);
                turns.push(DeepSeekTurn {
                    ts,
                    user_input,
                    prompt_snippet,
                    assistant_response: String::new(),
                    matched_skills,
                });
            }
            "assistant/message" => {
                if let Some(turn) = turns.last_mut() {
                    let text = extract_text_content(
                        obj.get("data")
                            .and_then(|d| d.get("message"))
                            .and_then(|m| m.get("content")),
                    );
                    if !text.trim().is_empty() {
                        append_truncated_response(
                            &mut turn.assistant_response,
                            text.trim(),
                            MAX_ASSISTANT_RESPONSE_BYTES,
                        );
                        match_known_skills(&text, known_skills, &mut turn.matched_skills);
                    }
                }
            }
            "tool/call" => {
                if let Some(turn) = turns.last_mut() {
                    if let Some(data) = obj.get("data") {
                        if let Some(args) = data.get("arguments").and_then(|v| v.as_str()) {
                            match_known_skills(args, known_skills, &mut turn.matched_skills);
                        }
                    }
                }
            }
            _ => {}
        }
    }

    let mut out = Vec::new();
    for (idx, turn) in turns.into_iter().enumerate() {
        let ts = if turn.ts > 0 { turn.ts } else { created_ts };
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
                id: format!("deepseek-{}-{}-{}", session_id, idx, ts),
                editor: "deepseek".to_string(),
                session_id: session_id.clone(),
                session_title: title,
                timestamp: ts,
                formatted_time,
                user_input: turn.user_input,
                matched_skill: String::new(),
                prompt_snippet: turn.prompt_snippet,
                assistant_response: turn.assistant_response,
                images: Vec::new(),
                source_app: Some("dsh".to_string()),
            });
        } else {
            let mut skills: Vec<String> = turn.matched_skills.into_iter().collect();
            skills.sort();
            for skill in skills {
                out.push(SessionInvocation {
                    id: format!("deepseek-{}-{}-{}-{}", session_id, idx, ts, skill),
                    editor: "deepseek".to_string(),
                    session_id: session_id.clone(),
                    session_title: title.clone(),
                    timestamp: ts,
                    formatted_time: formatted_time.clone(),
                    user_input: turn.user_input.clone(),
                    matched_skill: skill,
                    prompt_snippet: turn.prompt_snippet.clone(),
                    assistant_response: turn.assistant_response.clone(),
                    images: Vec::new(),
                    source_app: Some("dsh".to_string()),
                });
            }
        }
    }
    out
}

fn scan_zstd_session(path: &Path, known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let mut cmd = Command::new("zstd");
    crate::paths::hide_console_window(&mut cmd);
    let Ok(mut child) = cmd
        .args(["-dc", "--"])
        .arg(path)
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
    else {
        return Vec::new();
    };
    let fallback_id = path
        .parent()
        .and_then(|p| p.file_name())
        .and_then(|s| s.to_str())
        .unwrap_or("deepseek-session");
    let invs = match child.stdout.take() {
        Some(stdout) => {
            parse_deepseek_jsonl_reader(BufReader::new(stdout), fallback_id, known_skills)
        }
        None => Vec::new(),
    };
    let _ = child.wait();
    invs
}

fn scan_plain_jsonl_session(path: &Path, known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let Ok(file) = File::open(path) else {
        return Vec::new();
    };
    let fallback_id = path
        .parent()
        .and_then(|p| p.file_name())
        .and_then(|s| s.to_str())
        .unwrap_or("deepseek-session");
    parse_deepseek_jsonl_reader(BufReader::new(file), fallback_id, known_skills)
}

fn collect_session_files(dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let p = entry.path();
        if p.is_dir() {
            collect_session_files(&p, out);
        } else if let Some(name) = p.file_name().and_then(|n| n.to_str()) {
            if name.ends_with(".jsonl.zstd") || name.ends_with(".jsonl") {
                out.push(p);
            }
        }
    }
}

/// Scan DeepSeek Harness (`~/.dsh/sessions`) zstd/jsonl sessions read-only.
pub fn scan_deepseek(known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let mut files = Vec::new();
    for root in candidate_deepseek_session_dirs() {
        if root.exists() {
            collect_session_files(&root, &mut files);
        }
    }
    files.sort();
    let mut out = Vec::new();
    for p in files {
        let is_zstd = p
            .file_name()
            .and_then(|n| n.to_str())
            .is_some_and(|n| n.ends_with(".zstd"));
        if is_zstd {
            out.extend(scan_zstd_session(&p, known_skills));
        } else {
            out.extend(scan_plain_jsonl_session(&p, known_skills));
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn parses_deepseek_v4_session_events() {
        let sample = concat!(
            r#"{"type":"session","id":"dsh-1","createdAt":1793959955976,"cwd":"/tmp/proj"}"#, "\n",
            r#"{"type":"session/title","data":{"title":"Check notes skill"}}"#, "\n",
            r#"{"type":"user/message","time":1793960123985,"data":{"content":[{"type":"text","text":"Use notes to save doc"}]}}"#, "\n",
            r#"{"type":"assistant/message","data":{"message":{"content":[{"type":"text","text":"Done saving."}]}}}"#, "\n",
            r#"{"type":"tool/call","data":{"name":"read_file","arguments":"{\"path\":\"/Skills/ohmyskills/SKILL.md\"}"}}"#, "\n"
        );
        let mut skills = HashSet::new();
        skills.insert("notes".to_string());
        skills.insert("ohmyskills".to_string());
        let invs = parse_deepseek_jsonl_reader(Cursor::new(sample), "fallback", &skills);
        assert_eq!(invs.len(), 2);
        assert_eq!(invs[0].editor, "deepseek");
        assert_eq!(invs[0].session_id, "dsh-1");
        assert_eq!(invs[0].session_title, "Check notes skill");
        assert_eq!(invs[0].matched_skill, "notes");
        assert_eq!(invs[1].matched_skill, "ohmyskills");
        assert_eq!(invs[0].assistant_response, "Done saving.");
    }
}
