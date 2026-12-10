use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::{clean_prompt_full, clean_prompt_text, format_unix_timestamp, parse_iso_timestamp};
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

pub fn scan_claude(known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let mut results = Vec::new();
    let claude_dir = dirs_home().join(".claude");
    if !claude_dir.exists() {
        return results;
    }

    // 1. Scan projects/*/*.jsonl
    let projects_dir = claude_dir.join("projects");
    if projects_dir.exists() {
        if let Ok(entries) = std::fs::read_dir(&projects_dir) {
            for entry in entries.flatten() {
                let p = entry.path();
                if p.is_dir() {
                    scan_claude_project_dir(&p, known_skills, &mut results);
                }
            }
        }
    }

    // 2. Scan history.jsonl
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

                    if matched.is_empty() {
                        results.push(SessionInvocation {
                            id: format!("claude-hist-{}-{}", session_id, ts),
                            editor: "claude".to_string(),
                            session_id: session_id.to_string(),
                            timestamp: ts,
                            formatted_time,
                            user_input: full,
                            matched_skill: String::new(),
                            prompt_snippet: snip,
                            assistant_response: String::new(),
                        });
                    } else {
                        for skill in matched {
                            results.push(SessionInvocation {
                                id: format!("claude-hist-{}-{}-{}", session_id, skill, ts),
                                editor: "claude".to_string(),
                                session_id: session_id.to_string(),
                                timestamp: ts,
                                formatted_time: formatted_time.clone(),
                                user_input: full.clone(),
                                matched_skill: skill,
                                prompt_snippet: snip.clone(),
                                assistant_response: String::new(),
                            });
                        }
                    }
                }
            }
        }
    }

    results
}

fn scan_claude_project_dir(dir: &Path, known_skills: &HashSet<String>, results: &mut Vec<SessionInvocation>) {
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

                let commit_turn = |turn_opt: Option<ClaudeTurn>, out: &mut Vec<SessionInvocation>| {
                    if let Some(t) = turn_opt {
                        if t.user_input.trim().is_empty() {
                            return;
                        }
                        if t.matched_skills.is_empty() {
                            out.push(SessionInvocation {
                                id: format!("claude-{}-{}", session_id, t.ts),
                                editor: "claude".to_string(),
                                session_id: session_id.clone(),
                                timestamp: t.ts,
                                formatted_time: t.time_str.clone(),
                                user_input: t.user_input,
                                matched_skill: String::new(),
                                prompt_snippet: t.prompt_snippet,
                                assistant_response: t.assistant_response.clone(),
                            });
                        } else {
                            for skill in &t.matched_skills {
                                out.push(SessionInvocation {
                                    id: format!("claude-{}-{}-{}", session_id, skill, t.ts),
                                    editor: "claude".to_string(),
                                    session_id: session_id.clone(),
                                    timestamp: t.ts,
                                    formatted_time: t.time_str.clone(),
                                    user_input: t.user_input.clone(),
                                    matched_skill: skill.clone(),
                                    prompt_snippet: t.prompt_snippet.clone(),
                                    assistant_response: t.assistant_response.clone(),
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
                        let op = val.get("operation").and_then(|v| v.as_str()).unwrap_or("");
                        let content = val.get("content").and_then(|v| v.as_str()).unwrap_or("");
                        let ts_str = val.get("timestamp").and_then(|v| v.as_str()).unwrap_or("");

                        if op == "enqueue" && !content.trim().is_empty() {
                            commit_turn(current_turn.take(), results);

                            let ts = parse_iso_timestamp(ts_str).unwrap_or(0);
                            let time_str = format_unix_timestamp(ts);
                            let full = clean_prompt_full(content);
                            let snip = clean_prompt_text(content);

                            let mut matched = Vec::new();
                            for skill in known_skills {
                                let slash_cmd = format!("/{}", skill);
                                if content.contains(&slash_cmd) && !matched.contains(skill) {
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

                commit_turn(current_turn.take(), results);
            }
        }
    }
}
