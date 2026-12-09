use crate::catalog::get_ohmyskills_dir;
use crate::models::{HistoryRecord, HistoryStore, PromptHistoryItem, Registry, RouteCandidate};
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

pub fn get_history_path() -> PathBuf {
    get_ohmyskills_dir().join("history.json")
}

pub fn load_history() -> HistoryStore {
    let p = get_history_path();
    if !p.exists() {
        return HistoryStore::default();
    }
    match fs::read_to_string(&p) {
        Ok(content) => serde_json::from_str(&content).unwrap_or_default(),
        Err(_) => HistoryStore::default(),
    }
}

pub fn record_usage(skill_name: &str, prompt: Option<&str>) {
    let mut store = load_history();
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();

    let entry = store
        .records
        .entry(skill_name.to_string())
        .or_insert_with(|| HistoryRecord {
            skill_name: skill_name.to_string(),
            count: 0,
            last_used: now,
            prompts: Vec::new(),
        });

    entry.count += 1;
    entry.last_used = now;

    if let Some(p) = prompt {
        let clean = p.trim();
        if !clean.is_empty() {
            if let Some(existing) = entry.prompts.iter_mut().find(|item| item.prompt == clean) {
                existing.count += 1;
                existing.last_used = now;
            } else {
                entry.prompts.push(PromptHistoryItem {
                    prompt: clean.to_string(),
                    count: 1,
                    created_at: now,
                    last_used: now,
                });
            }

            // 按照使用频率倒序 + 创建时间倒序显示
            entry.prompts.sort_by(|a, b| {
                b.count
                    .cmp(&a.count)
                    .then_with(|| b.created_at.cmp(&a.created_at))
            });
        }
    }

    let p = get_history_path();
    if let Ok(bytes) = serde_json::to_vec_pretty(&store) {
        let _ = fs::write(p, bytes);
    }
}

pub fn rank_skills(
    query: &str,
    registry: &Registry,
    history: &HistoryStore,
    limit: usize,
) -> Vec<RouteCandidate> {
    let clean_query = query.trim().to_lowercase();
    let mut candidates = Vec::new();

    // 统计最高使用频次用于归一化
    let max_history_count = history
        .records
        .values()
        .map(|r| r.count)
        .max()
        .unwrap_or(1)
        .max(1) as f64;

    for (name, skill) in &registry.skills {
        let hist_count = history.records.get(name).map(|r| r.count).unwrap_or(0);
        let hist_weight = (hist_count as f64 / max_history_count).min(1.0);

        let mut text_score = 0.0;
        let mut reason = String::new();

        if clean_query.is_empty() {
            // 空输入：完全按真实使用频次排序；未调用过的按典型高频场景精选
            let default_priority_skills = [
                "dingtalk-calendar",
                "work-report",
                "one-click-flowchart",
                "gstack-review",
                "dingtalk-aitable",
                "mac-mini-mod-switch",
            ];

            let priority_bonus = if let Some(idx) = default_priority_skills.iter().position(|&s| s == name) {
                0.35 - (idx as f64 * 0.05)
            } else {
                0.0
            };

            let final_score = if hist_count > 0 {
                // 历史常用项拥有最高优先级
                1.0 + (hist_count as f64 / max_history_count)
            } else {
                // 未调用过的项，按精选场景赋予梯度分数
                0.2 + priority_bonus
            };

            reason = if hist_count > 0 {
                format!("您最近最常用 (已调度 {} 次)", hist_count)
            } else {
                "高频日常场景精选".to_string()
            };

            candidates.push(RouteCandidate {
                skill: skill.clone(),
                score: final_score,
                match_reason: reason,
                history_count: hist_count,
            });
            continue;
        } else {
            let lower_name = name.to_lowercase();
            let lower_desc = skill.description.to_lowercase();

            if lower_name == clean_query {
                text_score += 1.5;
                reason = "名称完全匹配".to_string();
            } else if lower_name.contains(&clean_query) {
                text_score += 1.0;
                reason = "名称包含匹配".to_string();
            }

            // 触发词累加匹配
            let mut trigger_hits = Vec::new();
            for trigger in &skill.triggers {
                let lt = trigger.to_lowercase();
                if clean_query.contains(&lt) {
                    trigger_hits.push(trigger.clone());
                    text_score += 0.8;
                }
            }

            if !trigger_hits.is_empty() {
                let combined_reason = format!("命中关键触发词: [{}]", trigger_hits.join(", "));
                if reason.is_empty() {
                    reason = combined_reason;
                } else {
                    reason = format!("{} | {}", reason, combined_reason);
                }
            }

            // 描述中高频连续子串匹配 (每匹配到一个长词加 0.3)
            let mut desc_matches = 0;
            for window_len in [4, 3, 2] {
                let chars: Vec<char> = clean_query.chars().collect();
                if chars.len() >= window_len {
                    for i in 0..=(chars.len() - window_len) {
                        let sub: String = chars[i..i + window_len].iter().collect();
                        if lower_desc.contains(&sub) {
                            desc_matches += 1;
                            text_score += 0.15;
                        }
                    }
                }
            }

            if text_score == 0.0 && desc_matches > 0 {
                reason = format!("描述内容重叠 (匹配 {} 处特征词)", desc_matches);
            }
        }

        if text_score > 0.0 || clean_query.is_empty() {
            let final_score = if clean_query.is_empty() {
                hist_weight * 0.8 + 0.2
            } else {
                text_score * 0.7 + hist_weight * 0.3
            };

            candidates.push(RouteCandidate {
                skill: skill.clone(),
                score: final_score,
                match_reason: reason,
                history_count: hist_count,
            });
        }
    }

    candidates.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal));
    candidates.truncate(limit);
    candidates
}
