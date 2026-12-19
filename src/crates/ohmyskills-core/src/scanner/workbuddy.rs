use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::{
    clean_prompt_full, clean_prompt_text, derive_session_title, format_unix_timestamp,
    normalize_session_title, parse_iso_timestamp,
};
use serde_json::Value;
use std::collections::HashSet;
use std::fs::File;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};

struct WorkBuddyTurn {
    user_input: String,
    prompt_snippet: String,
    ts: i64,
    time_str: String,
    matched_skills: Vec<String>,
    assistant_response: String,
}

fn parse_wb_timestamp(val: &Value) -> i64 {
    if let Some(ms) = val.get("timestamp").and_then(|v| v.as_i64()) {
        return if ms > 1_000_000_000_000 {
            ms / 1000
        } else {
            ms
        };
    }
    if let Some(s) = val.get("timestamp").and_then(|v| v.as_str()) {
        return parse_iso_timestamp(s).unwrap_or(0);
    }
    0
}

/// 从 WorkBuddy 用户消息中提取干净的 `<user_query>` 或原始纯文本
fn extract_wb_user_query(content_val: &Value) -> String {
    let mut chunks = Vec::new();
    if let Some(s) = content_val.as_str() {
        chunks.push(s.to_string());
    } else if let Some(arr) = content_val.as_array() {
        for item in arr {
            let item_type = item.get("type").and_then(|v| v.as_str()).unwrap_or("");
            if matches!(item_type, "input_text" | "text" | "") {
                if let Some(t) = item.get("text").and_then(|v| v.as_str()) {
                    if !t.trim().is_empty() {
                        chunks.push(t.to_string());
                    }
                }
            }
        }
    }
    let joined = chunks.join("\n");
    if let Some(start) = joined.rfind("<user_query>") {
        let mut inner = &joined[start + "<user_query>".len()..];
        if let Some(end) = inner.find("</user_query>") {
            inner = &inner[..end];
        }
        return inner.trim().to_string();
    }
    let trimmed = joined.trim();
    if trimmed.starts_with("<system-reminder") {
        if let Some(end) = trimmed.rfind("</system-reminder>") {
            return trimmed[end + "</system-reminder>".len()..]
                .trim()
                .to_string();
        }
        return String::new();
    }
    trimmed.to_string()
}

fn extract_wb_assistant_text(content_val: &Value) -> String {
    if let Some(s) = content_val.as_str() {
        return s.trim().to_string();
    }
    if let Some(arr) = content_val.as_array() {
        let mut parts = Vec::new();
        for item in arr {
            let item_type = item.get("type").and_then(|v| v.as_str()).unwrap_or("");
            if matches!(item_type, "output_text" | "text") {
                if let Some(t) = item.get("text").and_then(|v| v.as_str()) {
                    let trimmed = t.trim();
                    if !trimmed.is_empty() {
                        parts.push(trimmed);
                    }
                }
            }
        }
        return parts.join("\n");
    }
    String::new()
}

fn append_wb_response(target: &mut String, text: &str) {
    let trimmed = text.trim();
    if trimmed.is_empty() || target.len() >= 30000 {
        return;
    }
    if !target.is_empty() {
        target.push_str("\n\n");
    }
    let remaining = 30000usize.saturating_sub(target.len());
    if trimmed.len() > remaining {
        let mut cut = remaining;
        while cut > 0 && !trimmed.is_char_boundary(cut) {
            cut -= 1;
        }
        target.push_str(&trimmed[..cut]);
        target.push_str("\n\n...(部分过长内容已截断)");
    } else {
        target.push_str(trimmed);
    }
}

fn push_skill_if_known(
    raw_name: &str,
    known_skills: &HashSet<String>,
    matched: &mut Vec<String>,
) {
    let trimmed = raw_name.trim();
    if trimmed.is_empty() {
        return;
    }
    if known_skills.is_empty() || known_skills.contains(trimmed) {
        if !matched.iter().any(|s| s == trimmed) {
            matched.push(trimmed.to_string());
        }
    }
}

fn match_wb_text_skills(text: &str, known_skills: &HashSet<String>, matched: &mut Vec<String>) {
    // 1. 提取 WorkBuddy 显式 `@skill:<name>` 标签
    let mut cursor = text;
    while let Some(pos) = cursor.find("@skill:") {
        let rest = &cursor[pos + 7..];
        let token: String = rest
            .chars()
            .take_while(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
            .collect();
        if !token.is_empty() {
            push_skill_if_known(&token, known_skills, matched);
        }
        cursor = rest;
    }

    // 2. 检查已知技能路径与 slash 命令
    for skill in known_skills {
        let slash_cmd = format!("/{}", skill);
        let pat1 = format!("skills/{}/SKILL.md", skill);
        let pat2 = format!(".workbuddy/skills/{}", skill);
        if (text.contains(&slash_cmd) || text.contains(&pat1) || text.contains(&pat2))
            && !matched.contains(skill)
        {
            matched.push(skill.clone());
        }
    }
}

pub fn scan_workbuddy_projects_dir(
    projects_dir: &Path,
    known_skills: &HashSet<String>,
) -> Vec<SessionInvocation> {
    let mut results = Vec::new();
    if !projects_dir.exists() {
        return results;
    }

    let entries = match std::fs::read_dir(projects_dir) {
        Ok(e) => e,
        Err(_) => return results,
    };

    for entry in entries.flatten() {
        let proj_dir = entry.path();
        if !proj_dir.is_dir() {
            continue;
        }
        let files = match std::fs::read_dir(&proj_dir) {
            Ok(f) => f,
            Err(_) => continue,
        };
        for file_entry in files.flatten() {
            let p = file_entry.path();
            if p.extension().and_then(|s| s.to_str()) != Some("jsonl") {
                continue;
            }
            let session_id = p
                .file_stem()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_default();
            if session_id.is_empty() {
                continue;
            }
            parse_workbuddy_jsonl_file(&p, &session_id, known_skills, &mut results);
        }
    }

    results
}

fn parse_workbuddy_jsonl_file(
    path: &Path,
    session_id: &str,
    known_skills: &HashSet<String>,
    results: &mut Vec<SessionInvocation>,
) {
    let file = match File::open(path) {
        Ok(f) => f,
        Err(_) => return,
    };
    let reader = BufReader::new(file);
    let mut current_turn: Option<WorkBuddyTurn> = None;
    let mut session_title = String::new();
    let start_idx = results.len();

    let commit_turn =
        |turn_opt: Option<WorkBuddyTurn>, title_hint: &str, out: &mut Vec<SessionInvocation>| {
            if let Some(t) = turn_opt {
                if t.user_input.trim().is_empty() {
                    return;
                }
                let title = if !title_hint.is_empty() {
                    title_hint.to_string()
                } else {
                    derive_session_title(None, &t.user_input)
                };
                if t.matched_skills.is_empty() {
                    out.push(SessionInvocation {
                        id: format!("workbuddy-{}-{}", session_id, t.ts),
                        editor: "workbuddy".to_string(),
                        session_id: session_id.to_string(),
                        session_title: title,
                        timestamp: t.ts,
                        formatted_time: t.time_str,
                        user_input: t.user_input,
                        matched_skill: String::new(),
                        prompt_snippet: t.prompt_snippet,
                        assistant_response: t.assistant_response,
                        images: Vec::new(),
                    });
                } else {
                    for skill in &t.matched_skills {
                        out.push(SessionInvocation {
                            id: format!("workbuddy-{}-{}-{}", session_id, skill, t.ts),
                            editor: "workbuddy".to_string(),
                            session_id: session_id.to_string(),
                            session_title: title.clone(),
                            timestamp: t.ts,
                            formatted_time: t.time_str.clone(),
                            user_input: t.user_input.clone(),
                            matched_skill: skill.clone(),
                            prompt_snippet: t.prompt_snippet.clone(),
                            assistant_response: t.assistant_response.clone(),
                            images: Vec::new(),
                        });
                    }
                }
            }
        };

    for line in reader.lines().flatten() {
        if line.trim().is_empty() {
            continue;
        }
        let val: Value = match serde_json::from_str(&line) {
            Ok(v) => v,
            Err(_) => continue,
        };
        let msg_type = val.get("type").and_then(|v| v.as_str()).unwrap_or("");
        if msg_type == "ai-title" {
            if let Some(t) = val.get("aiTitle").and_then(|v| v.as_str()) {
                let cleaned = normalize_session_title(t);
                if !cleaned.is_empty() {
                    session_title = cleaned;
                }
            }
            continue;
        }

        if msg_type == "message" {
            let role = val.get("role").and_then(|v| v.as_str()).unwrap_or("");
            if role == "user" {
                let extracted = val
                    .get("content")
                    .map(extract_wb_user_query)
                    .unwrap_or_default();
                let trimmed = extracted.trim();
                if trimmed.is_empty() {
                    continue;
                }
                commit_turn(current_turn.take(), &session_title, results);

                let ts = parse_wb_timestamp(&val);
                let time_str = format_unix_timestamp(ts);
                let full = clean_prompt_full(trimmed);
                let snip = clean_prompt_text(trimmed);
                let mut matched = Vec::new();
                match_wb_text_skills(trimmed, known_skills, &mut matched);

                current_turn = Some(WorkBuddyTurn {
                    user_input: full,
                    prompt_snippet: snip,
                    ts,
                    time_str,
                    matched_skills: matched,
                    assistant_response: String::new(),
                });
                continue;
            } else if role == "assistant" {
                if let Some(ref mut turn) = current_turn {
                    if let Some(content_val) = val.get("content") {
                        let text = extract_wb_assistant_text(content_val);
                        append_wb_response(&mut turn.assistant_response, &text);
                        match_wb_text_skills(&text, known_skills, &mut turn.matched_skills);
                    }
                }
                continue;
            }
        }

        if msg_type == "function_call" {
            if let Some(ref mut turn) = current_turn {
                let fn_name = val.get("name").and_then(|v| v.as_str()).unwrap_or("");
                let raw_args = val
                    .get("arguments")
                    .and_then(|v| v.as_str())
                    .unwrap_or("");
                if fn_name.eq_ignore_ascii_case("Skill") {
                    if let Ok(args_val) = serde_json::from_str::<Value>(raw_args) {
                        if let Some(sk) = args_val.get("skill").and_then(|v| v.as_str()) {
                            push_skill_if_known(sk, known_skills, &mut turn.matched_skills);
                        }
                    }
                }
                match_wb_text_skills(raw_args, known_skills, &mut turn.matched_skills);
            }
        }
    }

    commit_turn(current_turn.take(), &session_title, results);
    if !session_title.is_empty() {
        for inv in results[start_idx..].iter_mut() {
            inv.session_title = session_title.clone();
        }
    }
}

pub fn scan_workbuddy(known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    #[allow(unused_mut)]
    let mut candidate_dirs: Vec<PathBuf> = vec![dirs_home().join(".workbuddy").join("projects")];
    #[cfg(target_os = "windows")]
    {
        candidate_dirs.push(crate::paths::resolve_platform_path("%USERPROFILE%/.workbuddy/projects"));
    }

    let mut results = Vec::new();
    let mut seen = HashSet::new();
    for dir in candidate_dirs {
        if seen.insert(dir.clone()) {
            results.extend(scan_workbuddy_projects_dir(&dir, known_skills));
        }
    }
    results
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn parses_workbuddy_jsonl_user_query_ai_title_and_skill_call() {
        let base = std::env::temp_dir().join("oms_test_workbuddy_scanner");
        let _ = fs::remove_dir_all(&base);
        let proj = base.join("Users-mac-Project-Test");
        fs::create_dir_all(&proj).unwrap();

        let jsonl = [
            r#"{"id":"1","timestamp":1797151325616,"type":"message","role":"user","content":[{"type":"input_text","text":"<system-reminder>ctx</system-reminder>\n<user_query>帮我梳理物业资料 @skill:property-dispute</user_query>"}]}"#,
            r#"{"id":"2","timestamp":1797151326015,"type":"ai-title","aiTitle":"整理调解及应诉资料","sessionId":"sess-wb-1"}"#,
            r#"{"id":"3","timestamp":1797151327000,"type":"function_call","name":"Skill","arguments":"{\"skill\":\"kymo\"}"}"#,
            r#"{"id":"4","timestamp":1797151330000,"type":"message","role":"assistant","content":[{"type":"output_text","text":"好的，已完成梳理。"}]}"#,
        ]
        .join("\n");
        fs::write(proj.join("sess-wb-1.jsonl"), jsonl).unwrap();

        let mut known = HashSet::new();
        known.insert("property-dispute".to_string());
        known.insert("kymo".to_string());

        let items = scan_workbuddy_projects_dir(&base, &known);
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].editor, "workbuddy");
        assert_eq!(items[0].session_title, "整理调解及应诉资料");
        assert_eq!(items[0].user_input, "帮我梳理物业资料 @skill:property-dispute");
        assert_eq!(items[0].assistant_response, "好的，已完成梳理。");
        let matched: HashSet<String> = items.iter().map(|i| i.matched_skill.clone()).collect();
        assert!(matched.contains("property-dispute"));
        assert!(matched.contains("kymo"));

        let _ = fs::remove_dir_all(&base);
    }
}
