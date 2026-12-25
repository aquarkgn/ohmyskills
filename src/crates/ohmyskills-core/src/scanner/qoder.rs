use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::format_unix_timestamp;
use serde_json::Value;
use std::collections::HashSet;
use std::fs;

pub fn scan_qoder(known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let mut results = Vec::new();
    let qoder_dirs = [dirs_home().join(".qoder-cn"), dirs_home().join(".qoder")];

    for base_dir in &qoder_dirs {
        let usage_path = base_dir.join("skill-usage.json");
        if usage_path.exists() {
            if let Ok(content) = fs::read_to_string(&usage_path) {
                if let Ok(map) = serde_json::from_str::<serde_json::Map<String, Value>>(&content) {
                    for (skill, info) in map {
                        if !known_skills.is_empty() && !known_skills.contains(&skill) {
                            continue;
                        }
                        let count = info.get("usageCount").and_then(|v| v.as_u64()).unwrap_or(1);
                        let last_used_ms = info.get("lastUsedAt").and_then(|v| v.as_i64()).unwrap_or(0);
                        let ts = if last_used_ms > 1000000000000 { last_used_ms / 1000 } else { last_used_ms };

                        for i in 0..count {
                            results.push(SessionInvocation {
                                id: format!("qoder-{}-{}-{}", skill, ts, i),
                                editor: "qoder".to_string(),
                                session_id: format!("qoder-session-{}", skill),
                                session_title: format!("Qoder 技能调用: {}", skill),
                                timestamp: ts,
                                formatted_time: format_unix_timestamp(ts),
                                user_input: format!("(Qoder 插件自动调用/激活技能 {})", skill),
                                matched_skill: skill.clone(),
                                prompt_snippet: format!("Qoder 自动调用技能 {}", skill),
                                assistant_response: String::new(),
                                images: Vec::new(),
                                source_app: None,
                            });
                        }
                    }
                }
            }
        }
    }

    results
}
