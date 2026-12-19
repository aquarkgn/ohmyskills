use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::{
    clean_prompt_full, clean_prompt_text, derive_session_title, format_unix_timestamp,
    normalize_session_title,
};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::process::Command;

struct QwenTurn {
    user_input: String,
    prompt_snippet: String,
    ts: i64,
    time_str: String,
    matched_skills: Vec<String>,
    assistant_response: String,
}

fn candidate_qwenwork_dbs() -> Vec<PathBuf> {
    let home = dirs_home();
    #[allow(unused_mut)]
    let mut paths = vec![
        home.join("Library")
            .join("Application Support")
            .join("QwenWorkCN")
            .join("data")
            .join("agents.db"),
        home.join("Library")
            .join("Application Support")
            .join("QwenWorkCN")
            .join("data")
            .join("agents_1.db"),
        home.join(".qwenworkcn").join("data").join("agents.db"),
    ];
    #[cfg(target_os = "windows")]
    {
        paths.push(crate::paths::resolve_platform_path(
            "%APPDATA%/QwenWorkCN/data/agents.db",
        ));
    }
    #[cfg(target_os = "linux")]
    {
        paths.push(crate::paths::resolve_platform_path(
            "$XDG_CONFIG_HOME/QwenWorkCN/data/agents.db",
        ));
    }
    paths
}

fn query_sqlite_json(db_path: &Path, sql: &str) -> Option<Vec<Value>> {
    if !db_path.exists() {
        return None;
    }
    let output = Command::new("sqlite3")
        .arg("-readonly")
        .arg("-json")
        .arg(db_path)
        .arg(sql)
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let stdout = String::from_utf8_lossy(&output.stdout);
    let trimmed = stdout.trim();
    if trimmed.is_empty() {
        return Some(Vec::new());
    }
    serde_json::from_str::<Vec<Value>>(trimmed).ok()
}

fn extract_qwen_parts(
    parts_json: &str,
    searchable_text: &str,
    known_skills: &HashSet<String>,
) -> (String, Vec<String>) {
    let mut texts: Vec<String> = Vec::new();
    let mut matched_skills: Vec<String> = Vec::new();

    let push_skill = |raw: &str, out: &mut Vec<String>| {
        let s = raw.trim();
        if s.is_empty() {
            return;
        }
        if (known_skills.is_empty() || known_skills.contains(s)) && !out.iter().any(|x| x == s) {
            out.push(s.to_string());
        }
    };

    if let Ok(Value::Array(parts)) = serde_json::from_str::<Value>(parts_json) {
        for part in parts {
            let ptype = part.get("type").and_then(|v| v.as_str()).unwrap_or("");
            match ptype {
                "text" | "link" => {
                    if let Some(t) = part.get("text").and_then(|v| v.as_str()) {
                        if !t.is_empty() {
                            texts.push(t.to_string());
                        }
                    }
                }
                "tool-Skill" => {
                    if let Some(sk) = part
                        .get("input")
                        .and_then(|i| i.get("skill"))
                        .and_then(|v| v.as_str())
                    {
                        push_skill(sk, &mut matched_skills);
                    }
                }
                _ => {
                    let serialized = part.to_string();
                    for skill in known_skills {
                        let p1 = format!("/skills/{}/SKILL.md", skill);
                        let p2 = format!("/.qwenworkcn/skills/{}", skill);
                        let p3 = format!("skills/{}/SKILL.md", skill);
                        if serialized.contains(&p1)
                            || serialized.contains(&p2)
                            || serialized.contains(&p3)
                        {
                            push_skill(skill, &mut matched_skills);
                        }
                    }
                }
            }
        }
    }

    let joined = if texts.is_empty() {
        searchable_text.trim().to_string()
    } else {
        texts.join("")
    };

    for skill in known_skills {
        let slash = format!("/{}", skill);
        let load_pat = format!("加载 {} ", skill);
        let skill_pat = format!("/skills/{}/", skill);
        if joined.contains(&slash) || joined.contains(&load_pat) || joined.contains(&skill_pat) {
            push_skill(skill, &mut matched_skills);
        }
    }

    (joined.trim().to_string(), matched_skills)
}

pub fn scan_qwenwork_sqlite_db(
    db_path: &Path,
    known_skills: &HashSet<String>,
) -> Vec<SessionInvocation> {
    let mut results = Vec::new();
    let chats_sql = "SELECT id, COALESCE(name, '') AS name, COALESCE(created_at, 0) AS created_at FROM chats WHERE deleted_at IS NULL;";
    let msgs_sql = "SELECT chat_id, sequence, role, COALESCE(parts, '[]') AS parts, COALESCE(searchable_text, '') AS searchable_text, COALESCE(created_at, 0) AS created_at FROM messages ORDER BY chat_id, sequence ASC;";

    let chats = match query_sqlite_json(db_path, chats_sql) {
        Some(rows) => rows,
        None => return results,
    };
    let msgs = match query_sqlite_json(db_path, msgs_sql) {
        Some(rows) => rows,
        None => return results,
    };

    let mut chat_titles: HashMap<String, String> = HashMap::new();
    for row in chats {
        let cid = row.get("id").and_then(|v| v.as_str()).unwrap_or("").trim();
        if cid.is_empty() {
            continue;
        }
        let name = row.get("name").and_then(|v| v.as_str()).unwrap_or("");
        chat_titles.insert(cid.to_string(), normalize_session_title(name));
    }

    let mut msgs_by_chat: HashMap<String, Vec<Value>> = HashMap::new();
    for row in msgs {
        let cid = row
            .get("chat_id")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        if !cid.is_empty() {
            msgs_by_chat.entry(cid).or_default().push(row);
        }
    }

    for (chat_id, rows) in msgs_by_chat {
        let explicit_title = chat_titles.get(&chat_id).cloned().unwrap_or_default();
        let mut current_turn: Option<QwenTurn> = None;

        let commit_turn = |turn_opt: Option<QwenTurn>, out: &mut Vec<SessionInvocation>| {
            if let Some(t) = turn_opt {
                if t.user_input.trim().is_empty() {
                    return;
                }
                let title = if !explicit_title.is_empty() {
                    explicit_title.clone()
                } else {
                    derive_session_title(None, &t.user_input)
                };
                if t.matched_skills.is_empty() {
                    out.push(SessionInvocation {
                        id: format!("qwenworkcn-{}-{}", chat_id, t.ts),
                        editor: "qwenworkcn".to_string(),
                        session_id: chat_id.clone(),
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
                            id: format!("qwenworkcn-{}-{}-{}", chat_id, skill, t.ts),
                            editor: "qwenworkcn".to_string(),
                            session_id: chat_id.clone(),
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

        for row in rows {
            let role = row.get("role").and_then(|v| v.as_str()).unwrap_or("");
            let parts_json = row.get("parts").and_then(|v| v.as_str()).unwrap_or("[]");
            let searchable = row
                .get("searchable_text")
                .and_then(|v| v.as_str())
                .unwrap_or("");
            let raw_ts = row.get("created_at").and_then(|v| v.as_i64()).unwrap_or(0);
            let ts = if raw_ts > 1_000_000_000_000 {
                raw_ts / 1000
            } else {
                raw_ts
            };

            let (text, row_skills) = extract_qwen_parts(parts_json, searchable, known_skills);

            if role == "user" {
                let trimmed = text.trim();
                if trimmed.is_empty() {
                    continue;
                }
                commit_turn(current_turn.take(), &mut results);
                current_turn = Some(QwenTurn {
                    user_input: clean_prompt_full(trimmed),
                    prompt_snippet: clean_prompt_text(trimmed),
                    ts,
                    time_str: format_unix_timestamp(ts),
                    matched_skills: row_skills,
                    assistant_response: String::new(),
                });
            } else if role == "assistant" {
                if let Some(ref mut turn) = current_turn {
                    if !text.trim().is_empty() {
                        if !turn.assistant_response.is_empty() {
                            turn.assistant_response.push_str("\n\n");
                        }
                        if turn.assistant_response.len() < 30000 {
                            let rem = 30000usize.saturating_sub(turn.assistant_response.len());
                            if text.len() > rem {
                                let mut cut = rem;
                                while cut > 0 && !text.is_char_boundary(cut) {
                                    cut -= 1;
                                }
                                turn.assistant_response.push_str(&text[..cut]);
                            } else {
                                turn.assistant_response.push_str(&text);
                            }
                        }
                    }
                    for sk in row_skills {
                        if !turn.matched_skills.contains(&sk) {
                            turn.matched_skills.push(sk);
                        }
                    }
                }
            }
        }

        commit_turn(current_turn.take(), &mut results);
    }

    results
}

pub fn scan_qwenworkcn(known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let mut results = Vec::new();
    let mut seen_sessions = HashSet::new();
    for db in candidate_qwenwork_dbs() {
        if !db.exists() {
            continue;
        }
        for inv in scan_qwenwork_sqlite_db(&db, known_skills) {
            let key = format!("{}:{}:{}", inv.session_id, inv.timestamp, inv.matched_skill);
            if seen_sessions.insert(key) {
                results.push(inv);
            }
        }
    }
    results
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_qwen_parts_skills_and_text() {
        let parts = r#"[
            {"type":"tool-Thinking","input":{"text":"thinking"}},
            {"type":"text","text":"我先加载 kymo 技能。"},
            {"type":"tool-Skill","input":{"skill":"kymo"}},
            {"type":"tool-Read","input":{"filepath":"/Users/mac/.agents/skills/dingtalk-chat/SKILL.md"}}
        ]"#;
        let mut known = HashSet::new();
        known.insert("kymo".to_string());
        known.insert("dingtalk-chat".to_string());

        let (text, skills) = extract_qwen_parts(parts, "", &known);
        assert_eq!(text, "我先加载 kymo 技能。");
        assert!(skills.contains(&"kymo".to_string()));
        assert!(skills.contains(&"dingtalk-chat".to_string()));
    }
}
