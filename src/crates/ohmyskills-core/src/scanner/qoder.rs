use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::format_unix_timestamp;
use serde_json::Value;
use std::collections::HashSet;
use std::fs;
use std::path::PathBuf;

pub fn scan_qoder(known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let qoder_dirs = [dirs_home().join(".qoder-cn"), dirs_home().join(".qoder")];
    scan_qoder_in_dirs(&qoder_dirs, known_skills)
}

fn scan_qoder_in_dirs(qoder_dirs: &[PathBuf], known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let mut results = Vec::new();

    for base_dir in qoder_dirs {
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

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_dir(label: &str) -> PathBuf {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("oms-qoder-test-{}-{}", label, nonce));
        let _ = fs::create_dir_all(&dir);
        dir
    }

    #[test]
    fn scans_usage_json_with_ms_and_sec_timestamps_and_filters_known_skills() {
        let dir = temp_dir("usage");
        let missing = temp_dir("missing");
        let payload = r#"{
            "pdf-helper": { "usageCount": 2, "lastUsedAt": 1735200000000 },
            "unknown-skill": { "usageCount": 1, "lastUsedAt": 1735200000 },
            "sql-guard": { "usageCount": 1, "lastUsedAt": 1735200100 }
        }"#;
        fs::write(dir.join("skill-usage.json"), payload).unwrap();

        let known: HashSet<String> = ["pdf-helper", "sql-guard"]
            .iter()
            .map(|s| s.to_string())
            .collect();
        let rows = scan_qoder_in_dirs(&[dir.clone(), missing.clone()], &known);
        assert_eq!(rows.len(), 3);
        let pdf_rows: Vec<_> = rows.iter().filter(|r| r.matched_skill == "pdf-helper").collect();
        assert_eq!(pdf_rows.len(), 2);
        assert_eq!(pdf_rows[0].timestamp, 1_735_200_000);
        let sql_rows: Vec<_> = rows.iter().filter(|r| r.matched_skill == "sql-guard").collect();
        assert_eq!(sql_rows.len(), 1);
        assert_eq!(sql_rows[0].timestamp, 1_735_200_100);

        let empty_rows = scan_qoder_in_dirs(std::slice::from_ref(&missing), &known);
        assert!(empty_rows.is_empty());

        let _ = fs::remove_dir_all(&dir);
        let _ = fs::remove_dir_all(&missing);
    }
}
