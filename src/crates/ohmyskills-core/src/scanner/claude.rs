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
    let trimmed = text.trim();
    if trimmed.is_empty() || trimmed == "No response requested." {
        return;
    }
    if target.len() >= 30000 {
        return;
    }
    if !target.is_empty() {
        target.push_str("\n\n");
    }
    let remaining = 30000usize.saturating_sub(target.len());
    if trimmed.len() > remaining {
        let mut cut = 0;
        for (idx, ch) in trimmed.char_indices() {
            if idx + ch.len_utf8() > remaining {
                break;
            }
            cut = idx + ch.len_utf8();
        }
        target.push_str(&trimmed[..cut]);
        target.push_str("\n\n...(部分过长内容已截断)");
    } else {
        target.push_str(trimmed);
    }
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
            for line in reader.lines().flatten() {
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
                            });
                        }
                    }
                }
            }
        }
    }

    results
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
                                });
                            }
                        }
                    }
                };

                for line in reader.lines().flatten() {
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

                        // 0. 提取 Claude 会话级标题（summary / customTitle / slug）
                        if msg_type == "summary" {
                            if let Some(s) = val.get("summary").and_then(|v| v.as_str()) {
                                let cleaned = normalize_session_title(s);
                                if !cleaned.is_empty() {
                                    session_title = cleaned;
                                }
                            }
                            continue;
                        }
                        if session_title.is_empty() {
                            if let Some(s) = val
                                .get("customTitle")
                                .or_else(|| val.get("slug"))
                                .and_then(|v| v.as_str())
                            {
                                let cleaned = normalize_session_title(s);
                                if !cleaned.is_empty() {
                                    session_title = cleaned;
                                }
                            }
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
