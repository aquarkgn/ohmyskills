use super::{
    file_mtime_unix, match_doubao_skills,
};
use crate::models::SessionInvocation;
use crate::scanner::{
    derive_session_title, format_unix_timestamp,
};
use serde_json::Value;
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

pub(crate) fn is_draft_workspace_file(stem: &str, trimmed_content: &str) -> bool {
    if trimmed_content.chars().count() < 30 {
        return true;
    }
    let lower = stem.trim().to_lowercase();
    let draft_names = ["confirm", "test", "draft", "untitled", "temp", "tmp", "demo", "note"];
    if draft_names.iter().any(|d| lower == *d || lower.starts_with(d) && lower[d.len()..].chars().all(|c| c.is_ascii_digit() || c == '_' || c == '-')) {
        return true;
    }
    let has_cjk = stem.chars().any(|c| ('\u{4e00}'..='\u{9fff}').contains(&c));
    if !has_cjk && stem.trim().len() <= 8 {
        return true;
    }
    false
}

pub(crate) fn scan_doubao_chat_workspace(
    chats_root: &Path,
    covered_titles: &HashSet<String>,
    known_skills: &HashSet<String>,
    results: &mut Vec<SessionInvocation>,
) {
    if !chats_root.exists() || !chats_root.is_dir() {
        return;
    }
    let date_entries = match fs::read_dir(chats_root) {
        Ok(e) => e,
        Err(_) => return,
    };

    for date_entry in date_entries.flatten() {
        let date_dir = date_entry.path();
        if !date_dir.is_dir() {
            continue;
        }
        let date_name = date_dir
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("")
            .to_string();
        let chat_entries = match fs::read_dir(&date_dir) {
            Ok(e) => e,
            Err(_) => continue,
        };
        for chat_entry in chat_entries.flatten() {
            let chat_dir = chat_entry.path();
            if !chat_dir.is_dir() {
                continue;
            }
            let chat_name = chat_dir
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("chat")
                .to_string();
            collect_doubao_workspace_files(
                &chat_dir,
                &format!("doubao-ws-{}-{}", date_name, chat_name),
                &date_name,
                covered_titles,
                known_skills,
                results,
            );
        }
    }
}

pub(crate) fn collect_doubao_workspace_files(
    dir: &Path,
    session_id: &str,
    date_label: &str,
    covered_titles: &HashSet<String>,
    known_skills: &HashSet<String>,
    results: &mut Vec<SessionInvocation>,
) {
    let entries = match fs::read_dir(dir) {
        Ok(e) => e,
        Err(_) => return,
    };
    let mut files: Vec<PathBuf> = Vec::new();
    for entry in entries.flatten() {
        let p = entry.path();
        if p.is_dir() {
            collect_doubao_workspace_files(
                &p,
                session_id,
                date_label,
                covered_titles,
                known_skills,
                results,
            );
        } else if p.is_file() {
            let ext = p
                .extension()
                .and_then(|e| e.to_str())
                .map(|s| s.to_lowercase())
                .unwrap_or_default();
            if matches!(ext.as_str(), "md" | "txt") {
                files.push(p);
            }
        }
    }

    for file_path in files {
        let Ok(content) = fs::read_to_string(&file_path) else {
            continue;
        };
        let trimmed = content.trim();
        if trimmed.is_empty() {
            continue;
        }
        let stem = file_path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("doubao-chat");
        if is_draft_workspace_file(stem, trimmed) {
            continue;
        }
        let ts = file_mtime_unix(&file_path);
        let formatted_time = format_unix_timestamp(ts);
        let title = derive_session_title(
            Some(stem),
            &format!("豆包会话 ({}) {}", date_label, stem),
        );
        if covered_titles.contains(&title) {
            continue;
        }
        let snippet: String = trimmed.lines().take(3).collect::<Vec<&str>>().join(" ");
        let prompt_snippet: String = snippet.chars().take(140).collect();
        let response: String = trimmed.chars().take(12000).collect();
        let matched = match_doubao_skills(&format!("{}\n{}", stem, trimmed), known_skills);
        let per_file_session = format!("{}-{}", session_id, stem);

        if matched.is_empty() {
            results.push(SessionInvocation {
                id: format!("doubao-{}-{}", per_file_session, ts),
                editor: "doubao".to_string(),
                session_id: per_file_session,
                session_title: title,
                timestamp: ts,
                formatted_time,
                user_input: format!("豆包会话产出文档：{}", stem),
                matched_skill: String::new(),
                prompt_snippet,
                assistant_response: response,
                images: Vec::new(),
                source_app: None,
            });
        } else {
            for skill in matched {
                results.push(SessionInvocation {
                    id: format!("doubao-{}-{}-{}", per_file_session, skill, ts),
                    editor: "doubao".to_string(),
                    session_id: per_file_session.clone(),
                    session_title: title.clone(),
                    timestamp: ts,
                    formatted_time: formatted_time.clone(),
                    user_input: format!("豆包会话产出文档：{}", stem),
                    matched_skill: skill,
                    prompt_snippet: prompt_snippet.clone(),
                    assistant_response: response.clone(),
                    images: Vec::new(),
                    source_app: None,
                });
            }
        }
    }
}

pub(crate) fn collect_text_blocks(val: &Value, out: &mut Vec<String>) {
    match val {
        Value::Array(arr) => {
            for item in arr {
                collect_text_blocks(item, out);
            }
        }
        Value::Object(map) => {
            if let Some(tb) = map.get("text_block").and_then(|v| v.as_object()) {
                if let Some(t) = tb.get("text").and_then(|v| v.as_str()) {
                    let trimmed = t.trim();
                    if !trimmed.is_empty() {
                        out.push(trimmed.to_string());
                    }
                }
            }
            if let Some(content) = map.get("content") {
                if let Some(s) = content.as_str() {
                    if let Ok(parsed) = serde_json::from_str::<Value>(s) {
                        collect_text_blocks(&parsed, out);
                    }
                } else {
                    collect_text_blocks(content, out);
                }
            }
        }
        _ => {}
    }
}

pub(crate) fn extract_doubao_message_text(msg: &Value) -> String {
    let mut texts = Vec::new();
    if let Some(content) = msg.get("content") {
        if let Some(s) = content.as_str() {
            let trimmed = s.trim();
            if let Ok(parsed) = serde_json::from_str::<Value>(trimmed) {
                collect_text_blocks(&parsed, &mut texts);
            } else if !trimmed.is_empty() && !trimmed.starts_with('{') && !trimmed.starts_with('[') {
                texts.push(trimmed.to_string());
            }
        } else {
            collect_text_blocks(content, &mut texts);
        }
    }
    if texts.is_empty() {
        if let Some(brief) = msg.get("brief").and_then(|v| v.as_str()) {
            let t = brief.trim();
            if !t.is_empty() {
                texts.push(t.to_string());
            }
        }
    }
    texts.join("\n").trim().to_string()
}

