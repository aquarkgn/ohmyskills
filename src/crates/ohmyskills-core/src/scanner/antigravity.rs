use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::{clean_prompt_full, clean_prompt_text, derive_session_title, format_unix_timestamp, normalize_session_title, parse_iso_timestamp};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::fs::File;
use std::io::{BufRead, BufReader};
use std::path::Path;
use std::process::Command;

/// 从 Antigravity 官方 `conversation_summaries.db` 只读加载 `conversation_id -> title` 映射
fn load_antigravity_db_titles() -> HashMap<String, String> {
    let mut map = HashMap::new();
    let db_path = dirs_home()
        .join(".gemini")
        .join("antigravity")
        .join("conversation_summaries.db");
    if !db_path.exists() {
        return map;
    }

    let sql = "SELECT conversation_id, title FROM conversation_summaries WHERE length(trim(title)) > 0;";
    let db_str = db_path.to_string_lossy().replace('\\', "/");
    let uri = if db_str.starts_with('/') {
        format!("file:{}?mode=ro&immutable=1", db_str)
    } else {
        format!("file:///{}?mode=ro&immutable=1", db_str)
    };

    let run_query = |target: &str, use_readonly_flag: bool| -> Option<Vec<Value>> {
        let mut cmd = Command::new("sqlite3");
        crate::paths::hide_console_window(&mut cmd);
        if use_readonly_flag {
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

    let rows = run_query(&uri, false)
        .or_else(|| run_query(&db_path.to_string_lossy(), true))
        .unwrap_or_default();

    for row in rows {
        let Some(cid) = row.get("conversation_id").and_then(|v| v.as_str()) else {
            continue;
        };
        let Some(title) = row.get("title").and_then(|v| v.as_str()) else {
            continue;
        };
        let cleaned = normalize_session_title(title);
        if !cid.trim().is_empty() && !cleaned.is_empty() {
            map.insert(cid.trim().to_string(), cleaned);
        }
    }
    map
}

fn extract_antigravity_session_title(session_dir: &Path) -> Option<String> {
    // 1. 优先尝试读取 .metadata.json 中的 title / summary
    let meta_path = session_dir.join(".metadata.json");
    if let Ok(content) = std::fs::read_to_string(&meta_path) {
        if let Ok(val) = serde_json::from_str::<Value>(&content) {
            for key in ["title", "summary", "name"] {
                if let Some(s) = val.get(key).and_then(|v| v.as_str()) {
                    let cleaned = normalize_session_title(s);
                    if !cleaned.is_empty() {
                        return Some(cleaned);
                    }
                }
            }
        }
    }
    // 2. 尝试读取 task.md / implementation_plan.md / walkthrough.md 首行标题
    for md_name in ["task.md", "implementation_plan.md", "walkthrough.md"] {
        let md_path = session_dir.join(md_name);
        if let Ok(content) = std::fs::read_to_string(&md_path) {
            if let Some(first_heading) = content.lines().find(|l| l.trim().starts_with('#')) {
                let cleaned = normalize_session_title(first_heading);
                if !cleaned.is_empty() && cleaned != "Task" && cleaned != "任务清单" {
                    return Some(cleaned);
                }
            }
        }
    }
    None
}

fn extract_antigravity_images(val: &Value, content: &str) -> Vec<String> {
    let mut images = Vec::new();
    if let Some(media) = val.get("media").and_then(|v| v.as_array()) {
        for item in media {
            if let Some(uri) = item.get("uri").and_then(|v| v.as_str()) {
                let trimmed = uri.trim();
                if !trimmed.is_empty() && !images.contains(&trimmed.to_string()) {
                    images.push(trimmed.to_string());
                }
            }
        }
    }
    if images.is_empty() && content.contains("The user has uploaded") {
        for line in content.lines() {
            let trimmed = line.trim();
            if let Some(rest) = trimmed.strip_prefix("- ") {
                let path = rest.trim();
                let lower = path.to_lowercase();
                if (lower.ends_with(".png")
                    || lower.ends_with(".jpg")
                    || lower.ends_with(".jpeg")
                    || lower.ends_with(".webp")
                    || lower.ends_with(".gif"))
                    && !images.contains(&path.to_string())
                {
                    images.push(path.to_string());
                }
            }
        }
    }
    images
}

struct Turn {
    user_input: String,
    prompt_snippet: String,
    ts: i64,
    time_str: String,
    matched_skills: Vec<String>,
    assistant_response: String,
    images: Vec<String>,
}

pub fn scan_antigravity(known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let brain_dir = dirs_home().join(".gemini").join("antigravity").join("brain");
    if !brain_dir.exists() {
        return Vec::new();
    }
    let db_titles = load_antigravity_db_titles();
    scan_antigravity_in_brain_dir(&brain_dir, &db_titles, known_skills)
}

fn scan_antigravity_in_brain_dir(
    brain_dir: &Path,
    db_titles: &HashMap<String, String>,
    known_skills: &HashSet<String>,
) -> Vec<SessionInvocation> {
    let mut results = Vec::new();
    if !brain_dir.exists() {
        return results;
    }

    let entries = match std::fs::read_dir(brain_dir) {
        Ok(e) => e,
        Err(_) => return results,
    };

    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }

        let session_id = entry.file_name().to_string_lossy().to_string();
        let transcript_path = path.join(".system_generated").join("logs").join("transcript.jsonl");
        if !transcript_path.exists() {
            continue;
        }
        let mut resolved_title = db_titles
            .get(&session_id)
            .cloned()
            .or_else(|| extract_antigravity_session_title(&path));
        let start_idx = results.len();

        if let Ok(file) = File::open(&transcript_path) {
            let reader = BufReader::new(file);
            let mut current_turn: Option<Turn> = None;

            let commit_turn = |turn_opt: Option<Turn>, resolved_title: &mut Option<String>, out: &mut Vec<SessionInvocation>| {
                if let Some(t) = turn_opt {
                    if t.user_input.trim().is_empty() {
                        return;
                    }
                    if resolved_title.is_none() {
                        let fallback = derive_session_title(None, &t.user_input);
                        if !fallback.is_empty() {
                            *resolved_title = Some(fallback);
                        }
                    }
                    let title = resolved_title.clone().unwrap_or_default();
                    if t.matched_skills.is_empty() {
                        out.push(SessionInvocation {
                            id: format!("antigravity-{}-{}", session_id, t.ts),
                            editor: "antigravity".to_string(),
                            session_id: session_id.clone(),
                            session_title: title,
                            timestamp: t.ts,
                            formatted_time: t.time_str.clone(),
                            user_input: t.user_input,
                            matched_skill: String::new(),
                            prompt_snippet: t.prompt_snippet,
                            assistant_response: t.assistant_response.clone(),
                            images: t.images.clone(),
                            source_app: None,
                        });
                    } else {
                        for skill in &t.matched_skills {
                            out.push(SessionInvocation {
                                id: format!("antigravity-{}-{}-{}", session_id, skill, t.ts),
                                editor: "antigravity".to_string(),
                                session_id: session_id.clone(),
                                session_title: title.clone(),
                                timestamp: t.ts,
                                formatted_time: t.time_str.clone(),
                                user_input: t.user_input.clone(),
                                matched_skill: skill.clone(),
                                prompt_snippet: t.prompt_snippet.clone(),
                                assistant_response: t.assistant_response.clone(),
                                images: t.images.clone(),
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
                    let step_type = val.get("type").and_then(|v| v.as_str()).unwrap_or("");
                    let content = val.get("content").and_then(|v| v.as_str()).unwrap_or("");
                    let created_at = val.get("created_at").and_then(|v| v.as_str()).unwrap_or("");

                    if step_type == "USER_INPUT" {
                        // 结算前一个回合
                        commit_turn(current_turn.take(), &mut resolved_title, &mut results);

                        let ts = parse_iso_timestamp(created_at).unwrap_or(0);
                        let time_str = format_unix_timestamp(ts);
                        let full = clean_prompt_full(content);
                        let snip = clean_prompt_text(content);
                        let images = extract_antigravity_images(&val, content);

                        let mut matched = Vec::new();
                        // 检查显式 slash 命令
                        for skill in known_skills {
                            let slash_cmd = format!("/{}", skill);
                            if content.contains(&slash_cmd) && !matched.contains(skill) {
                                matched.push(skill.clone());
                            }
                        }

                        current_turn = Some(Turn {
                            user_input: full,
                            prompt_snippet: snip,
                            ts,
                            time_str,
                            matched_skills: matched,
                            assistant_response: String::new(),
                            images,
                        });
                        continue;
                    }

                    if step_type == "PLANNER_RESPONSE" && !content.trim().is_empty() {
                        if let Some(ref mut turn) = current_turn {
                            crate::scanner::append_truncated_response(
                                &mut turn.assistant_response,
                                content,
                                30000,
                            );
                        }
                    }

                    // 检查响应或工具调用中的技能关联
                    if let Some(ref mut turn) = current_turn {
                        // 1. 检查 <SKILL> 标签
                        if let Some(start) = content.find("<SKILL>The user requested you read and use the \"") {
                            let sub = &content[start + 48..];
                            if let Some(end) = sub.find("\"") {
                                let skill_name = sub[..end].to_string();
                                if !turn.matched_skills.contains(&skill_name) {
                                    turn.matched_skills.push(skill_name);
                                }
                            }
                        }

                        // 2. 检查 tool_calls
                        if let Some(tool_calls) = val.get("tool_calls").and_then(|v| v.as_array()) {
                            for tc in tool_calls {
                                if resolved_title.is_none()
                                    && tc.get("name").and_then(|v| v.as_str()) == Some("task_boundary")
                                {
                                    if let Some(task_name) = tc
                                        .get("args")
                                        .and_then(|a| a.get("TaskName"))
                                        .and_then(|v| v.as_str())
                                    {
                                        let cleaned = normalize_session_title(task_name.trim_matches('"'));
                                        if !cleaned.is_empty() && cleaned != "Thinking" {
                                            resolved_title = Some(cleaned);
                                        }
                                    }
                                }
                                let args_str = tc.get("args").map(|v| v.to_string()).unwrap_or_default();
                                for skill in known_skills {
                                    let pattern1 = format!("/skills/{}/SKILL.md", skill);
                                    let pattern2 = format!("skills/{}/SKILL.md", skill);
                                    let pattern3 = format!("load {} ", skill);
                                    if (args_str.contains(&pattern1) || args_str.contains(&pattern2) || args_str.contains(&pattern3))
                                        && !turn.matched_skills.contains(skill)
                                    {
                                        turn.matched_skills.push(skill.clone());
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // 结算文件最后一个回合
            commit_turn(current_turn.take(), &mut resolved_title, &mut results);
            if let Some(final_title) = resolved_title.filter(|t| !t.trim().is_empty()) {
                for inv in results[start_idx..].iter_mut() {
                    inv.session_title = final_title.clone();
                }
            }
        }
    }

    results
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_dir(label: &str) -> PathBuf {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("oms-antigravity-test-{}-{}", label, nonce));
        let _ = std::fs::create_dir_all(&dir);
        dir
    }

    #[test]
    fn extracts_titles_from_metadata_markdown_and_scans_transcript_turns() {
        let brain = temp_dir("brain");
        let sess = brain.join("conv-001");
        let logs = sess.join(".system_generated").join("logs");
        std::fs::create_dir_all(&logs).unwrap();
        std::fs::write(
            sess.join(".metadata.json"),
            r#"{"title":"  修复导航返回按钮  "}"#,
        )
        .unwrap();
        let transcript = [
            r#"{"type":"USER_INPUT","content":"请帮我 /rule-audit 检查规则","created_at":"2026-12-27T01:00:00Z","media":[{"uri":"/tmp/shot.png"}]}"#,
            r#"{"type":"PLANNER_RESPONSE","response":"已完成检查。","created_at":"2026-12-27T01:00:10Z"}"#,
        ]
        .join("\n");
        std::fs::write(logs.join("transcript.jsonl"), transcript).unwrap();

        let known: HashSet<String> = ["rule-audit"].iter().map(|s| s.to_string()).collect();
        let rows = scan_antigravity_in_brain_dir(&brain, &HashMap::new(), &known);
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].editor, "antigravity");
        assert_eq!(rows[0].session_id, "conv-001");
        assert_eq!(rows[0].session_title, "修复导航返回按钮");
        assert_eq!(rows[0].matched_skill, "rule-audit");
        assert_eq!(rows[0].images, vec!["/tmp/shot.png"]);

        // DB title mapping takes precedence over .metadata.json
        let mut db_titles = HashMap::new();
        db_titles.insert("conv-001".to_string(), "数据库标题优先".to_string());
        let db_rows = scan_antigravity_in_brain_dir(&brain, &db_titles, &known);
        assert_eq!(db_rows[0].session_title, "数据库标题优先");

        // Empty/missing brain dir returns empty Vec cleanly
        let missing = brain.join("does-not-exist");
        assert!(scan_antigravity_in_brain_dir(&missing, &HashMap::new(), &known).is_empty());

        // Fallback to task.md heading when .metadata.json is absent
        let sess2 = brain.join("conv-002");
        std::fs::create_dir_all(&sess2).unwrap();
        std::fs::write(sess2.join("task.md"), "# 私有源升级计划\n- item").unwrap();
        assert_eq!(
            extract_antigravity_session_title(&sess2).as_deref(),
            Some("私有源升级计划")
        );

        let _ = std::fs::remove_dir_all(&brain);
    }
}
