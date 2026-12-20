use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::{clean_prompt_full, clean_prompt_text, derive_session_title, format_unix_timestamp, normalize_session_title, parse_iso_timestamp};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::fs::File;
use std::io::{BufRead, BufReader};
use std::path::Path;

fn load_codex_session_index_titles(codex_dir: &Path) -> HashMap<String, String> {
    let mut map = HashMap::new();
    let idx_path = codex_dir.join("session_index.jsonl");
    let Ok(file) = File::open(&idx_path) else {
        return map;
    };
    for line in BufReader::new(file).lines().flatten() {
        if line.trim().is_empty() {
            continue;
        }
        if let Ok(val) = serde_json::from_str::<Value>(&line) {
            let Some(id) = val.get("id").and_then(|v| v.as_str()) else {
                continue;
            };
            let Some(name) = val
                .get("thread_name")
                .or_else(|| val.get("title"))
                .and_then(|v| v.as_str())
            else {
                continue;
            };
            let cleaned = normalize_session_title(name);
            if !id.trim().is_empty() && !cleaned.is_empty() {
                map.insert(id.trim().to_string(), cleaned);
            }
        }
    }
    map
}

fn lookup_codex_title(titles: &HashMap<String, String>, session_id: &str) -> Option<String> {
    if let Some(exact) = titles.get(session_id) {
        return Some(exact.clone());
    }
    titles
        .iter()
        .find(|(id, _)| !id.is_empty() && session_id.ends_with(id.as_str()))
        .map(|(_, t)| t.clone())
}

struct CodexTurn {
    user_input: String,
    prompt_snippet: String,
    ts: i64,
    time_str: String,
    matched_skills: Vec<String>,
    assistant_response: String,
}

pub fn scan_codex(known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let mut results = Vec::new();
    let codex_dir = dirs_home().join(".codex");
    if !codex_dir.exists() {
        return results;
    }

    let index_titles = load_codex_session_index_titles(&codex_dir);

    // 1. Scan history.jsonl
    let history_file = codex_dir.join("history.jsonl");
    if history_file.exists() {
        if let Ok(file) = File::open(&history_file) {
            let reader = BufReader::new(file);
            for line in reader.lines().flatten() {
                if line.trim().is_empty() {
                    continue;
                }
                if let Ok(val) = serde_json::from_str::<Value>(&line) {
                    let text = val.get("text").and_then(|v| v.as_str()).unwrap_or("");
                    if text.trim().is_empty() {
                        continue;
                    }
                    let session_id = val.get("session_id").and_then(|v| v.as_str()).unwrap_or("codex-history");
                    let ts = val.get("ts").and_then(|v| v.as_i64()).unwrap_or(0);
                    let formatted_time = format_unix_timestamp(ts);
                    let full = clean_prompt_full(text);
                    let snip = clean_prompt_text(text);

                    let mut matched = Vec::new();
                    for skill in known_skills {
                        let slash_cmd = format!("/{}", skill);
                        if (text.contains(&slash_cmd) || text.contains(skill)) && !matched.contains(skill) {
                            matched.push(skill.clone());
                        }
                    }

                    let explicit_title = lookup_codex_title(&index_titles, session_id).or_else(|| {
                        val.get("thread_name")
                            .or_else(|| val.get("title"))
                            .and_then(|v| v.as_str())
                            .map(|s| s.to_string())
                    });
                    let session_title = derive_session_title(explicit_title.as_deref(), &full);

                    if matched.is_empty() {
                        results.push(SessionInvocation {
                            id: format!("codex-hist-{}-{}", session_id, ts),
                            editor: "codex".to_string(),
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
                                id: format!("codex-hist-{}-{}-{}", session_id, skill, ts),
                                editor: "codex".to_string(),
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

    // 2. Scan sessions/YYYY/MM/DD/rollout-*.jsonl
    let sessions_dir = codex_dir.join("sessions");
    if sessions_dir.exists() {
        walk_codex_sessions(&sessions_dir, known_skills, &index_titles, &mut results);
    }

    results
}

fn walk_codex_sessions(
    dir: &Path,
    known_skills: &HashSet<String>,
    index_titles: &HashMap<String, String>,
    results: &mut Vec<SessionInvocation>,
) {
    let entries = match std::fs::read_dir(dir) {
        Ok(e) => e,
        Err(_) => return,
    };

    for entry in entries.flatten() {
        let p = entry.path();
        if p.is_dir() {
            walk_codex_sessions(&p, known_skills, index_titles, results);
        } else if p.extension().map(|s| s == "jsonl").unwrap_or(false) {
            let session_id = p.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
            if let Ok(file) = File::open(&p) {
                let reader = BufReader::new(file);
                let mut current_turn: Option<CodexTurn> = None;
                let mut session_title = lookup_codex_title(index_titles, &session_id).unwrap_or_default();
                let start_idx = results.len();

                let commit_turn = |turn_opt: Option<CodexTurn>, title_hint: &str, out: &mut Vec<SessionInvocation>| {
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
                                id: format!("codex-{}-{}", session_id, t.ts),
                                editor: "codex".to_string(),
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
                                    id: format!("codex-{}-{}-{}", session_id, skill, t.ts),
                                    editor: "codex".to_string(),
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
                        let ts_str = val.get("timestamp").and_then(|v| v.as_str()).unwrap_or("");
                        let parsed_ts = parse_iso_timestamp(ts_str).unwrap_or(0);

                        if session_title.is_empty() {
                            if let Some(t) = val
                                .get("thread_name")
                                .or_else(|| val.get("title"))
                                .or_else(|| val.get("payload").and_then(|p| p.get("title").or_else(|| p.get("thread_name"))))
                                .and_then(|v| v.as_str())
                            {
                                let cleaned = normalize_session_title(t);
                                if !cleaned.is_empty() {
                                    session_title = cleaned;
                                }
                            }
                        }

                        if let Some(payload) = val.get("payload") {
                            if let Some(text) = payload.get("text").and_then(|v| v.as_str()) {
                                if !text.trim().is_empty() && !text.starts_with("<") {
                                    commit_turn(current_turn.take(), &session_title, results);

                                    let time_str = format_unix_timestamp(parsed_ts);
                                    let full = clean_prompt_full(text);
                                    let snip = clean_prompt_text(text);

                                    let mut matched = Vec::new();
                                    for skill in known_skills {
                                        let slash_cmd = format!("/{}", skill);
                                        if text.contains(&slash_cmd) && !matched.contains(skill) {
                                            matched.push(skill.clone());
                                        }
                                    }

                                    current_turn = Some(CodexTurn {
                                        user_input: full,
                                        prompt_snippet: snip,
                                        ts: parsed_ts,
                                        time_str,
                                        matched_skills: matched,
                                        assistant_response: String::new(),
                                    });
                                    continue;
                                }
                            }
                        }

                        if let Some(ref mut turn) = current_turn {
                            let line_str = line.as_str();
                            for skill in known_skills {
                                let slash_cmd = format!("/{}", skill);
                                let pattern = format!("{}/SKILL.md", skill);
                                if (line_str.contains(&slash_cmd) || line_str.contains(&pattern)) && !turn.matched_skills.contains(skill) {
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
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn codex_session_index_supports_exact_and_rollout_suffix_lookup() {
        let mut titles = HashMap::new();
        titles.insert(
            "01a0f118-e0a2-7f32-9cc0-007cfed5f301".to_string(),
            "检查代理出口 IP 配置".to_string(),
        );
        assert_eq!(
            lookup_codex_title(&titles, "01a0f118-e0a2-7f32-9cc0-007cfed5f301").as_deref(),
            Some("检查代理出口 IP 配置")
        );
        assert_eq!(
            lookup_codex_title(
                &titles,
                "rollout-2026-09-30T14-55-00-01a0f118-e0a2-7f32-9cc0-007cfed5f301"
            )
            .as_deref(),
            Some("检查代理出口 IP 配置")
        );
        assert_eq!(lookup_codex_title(&titles, "unknown-id"), None);
    }
}
