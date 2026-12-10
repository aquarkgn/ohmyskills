pub mod antigravity;
pub mod claude;
pub mod codex;
pub mod qoder;

use crate::catalog::get_ohmyskills_dir;
use crate::models::{
    AnalyticsReport, EditorStats, HistoryStore, PromptHistoryItem, Registry,
    SessionInvocation, SkillAnalytics,
};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

pub fn get_analytics_path() -> PathBuf {
    get_ohmyskills_dir().join("analytics.json")
}

pub fn clean_prompt_full(text: &str) -> String {
    let mut s = text.trim();
    if let Some(pos) = s.find("<USER_REQUEST>") {
        s = &s[pos + 14..];
    }
    if let Some(pos) = s.find("</USER_REQUEST>") {
        s = &s[..pos];
    }
    s.trim().to_string()
}

pub fn clean_prompt_text(text: &str) -> String {
    let mut s = text.trim();
    if let Some(pos) = s.find("<USER_REQUEST>") {
        s = &s[pos + 14..];
    }
    if let Some(pos) = s.find("</USER_REQUEST>") {
        s = &s[..pos];
    }
    let cleaned = s.trim().lines().take(3).collect::<Vec<&str>>().join(" ");
    let char_count = cleaned.chars().count();
    if char_count > 150 {
        let mut truncated: String = cleaned.chars().take(147).collect();
        truncated.push_str("...");
        truncated
    } else {
        cleaned
    }
}

pub fn parse_iso_timestamp(iso: &str) -> Option<i64> {
    if iso.len() < 19 {
        return None;
    }
    let parts: Vec<&str> = iso[..19].split('T').collect();
    if parts.len() != 2 {
        return None;
    }
    let date_parts: Vec<i64> = parts[0].split('-').filter_map(|s| s.parse().ok()).collect();
    let time_parts: Vec<i64> = parts[1].split(':').filter_map(|s| s.parse().ok()).collect();
    if date_parts.len() != 3 || time_parts.len() != 3 {
        return None;
    }
    let y = date_parts[0];
    let m = date_parts[1];
    let d = date_parts[2];
    let h = time_parts[0];
    let min = time_parts[1];
    let s = time_parts[2];

    let mut days = (y - 1970) * 365 + (y - 1969) / 4;
    let days_in_months = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let is_leap = (y % 4 == 0 && y % 100 != 0) || (y % 400 == 0);
    for i in 0..(m - 1) as usize {
        days += days_in_months[i];
        if i == 1 && is_leap {
            days += 1;
        }
    }
    days += d - 1;
    Some(days * 86400 + h * 3600 + min * 60 + s)
}

pub fn format_unix_timestamp(ts: i64) -> String {
    if ts <= 0 {
        return "-".to_string();
    }
    let s = ts % 60;
    let total_m = ts / 60;
    let min = total_m % 60;
    let total_h = total_m / 60;
    let h = total_h % 24;
    let mut days = total_h / 24;

    let mut y = 1970;
    loop {
        let leap = (y % 4 == 0 && y % 100 != 0) || (y % 400 == 0);
        let days_in_year = if leap { 366 } else { 365 };
        if days >= days_in_year {
            days -= days_in_year;
            y += 1;
        } else {
            break;
        }
    }
    let leap = (y % 4 == 0 && y % 100 != 0) || (y % 400 == 0);
    let mut m = 1;
    let days_in_months = [31, if leap { 29 } else { 28 }, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    for d in days_in_months {
        if days >= d {
            days -= d;
            m += 1;
        } else {
            break;
        }
    }
    let d = days + 1;
    format!("{:04}-{:02}-{:02} {:02}:{:02}:{:02}", y, m, d, h, min, s)
}

pub fn run_full_scan(registry: &Registry, history: &mut HistoryStore) -> AnalyticsReport {
    let known_skills: HashSet<String> = registry.skills.keys().cloned().collect();

    let mut all_invocations = Vec::new();

    // 1. Scan Antigravity
    let antigravity_items = antigravity::scan_antigravity(&known_skills);
    all_invocations.extend(antigravity_items);

    // 2. Scan Claude Code
    let claude_items = claude::scan_claude(&known_skills);
    all_invocations.extend(claude_items);

    // 3. Scan Codex
    let codex_items = codex::scan_codex(&known_skills);
    all_invocations.extend(codex_items);

    // 4. Scan Qoder
    let qoder_items = qoder::scan_qoder(&known_skills);
    all_invocations.extend(qoder_items);

    // 5. Deduplicate by unique key
    let mut dedup_map: HashMap<String, SessionInvocation> = HashMap::new();
    for inv in all_invocations {
        let key = format!("{}:{}:{}:{}", inv.editor, inv.session_id, inv.matched_skill, inv.timestamp);
        dedup_map.entry(key).or_insert(inv);
    }

    let mut unique_invocations: Vec<SessionInvocation> = dedup_map.into_values().collect();
    unique_invocations.sort_by(|a, b| b.timestamp.cmp(&a.timestamp));

    // 6. Aggregate analytics
    let mut skills_summary: HashMap<String, SkillAnalytics> = HashMap::new();
    let mut editor_stats: HashMap<String, EditorStats> = HashMap::new();

    // Initialize with known skills
    for (name, _) in &registry.skills {
        let hist_count = history.records.get(name).map(|r| r.count).unwrap_or(0);
        let hist_last = history.records.get(name).map(|r| r.last_used).unwrap_or(0);
        let hist_prompts = history.records.get(name).map(|r| r.prompts.clone()).unwrap_or_default();

        skills_summary.insert(
            name.clone(),
            SkillAnalytics {
                skill_name: name.clone(),
                total_count: hist_count,
                last_used: hist_last,
                formatted_last_used: format_unix_timestamp(hist_last as i64),
                by_editor: HashMap::new(),
                top_prompts: hist_prompts,
            },
        );
    }

    // Process scanned invocations
    for inv in &unique_invocations {
        // Update Skill Summary only for matched skills
        if !inv.matched_skill.is_empty() {
            let skill_entry = skills_summary
                .entry(inv.matched_skill.clone())
                .or_insert_with(|| SkillAnalytics {
                    skill_name: inv.matched_skill.clone(),
                    total_count: 0,
                    last_used: 0,
                    formatted_last_used: "-".to_string(),
                    by_editor: HashMap::new(),
                    top_prompts: Vec::new(),
                });

            skill_entry.total_count += 1;
            if inv.timestamp > skill_entry.last_used as i64 {
                skill_entry.last_used = inv.timestamp as u64;
                skill_entry.formatted_last_used = inv.formatted_time.clone();
            }
            *skill_entry.by_editor.entry(inv.editor.clone()).or_insert(0) += 1;

            if !inv.user_input.is_empty() {
                if let Some(existing) = skill_entry.top_prompts.iter_mut().find(|p| p.prompt == inv.user_input) {
                    existing.count += 1;
                    if inv.timestamp > existing.last_used as i64 {
                        existing.last_used = inv.timestamp as u64;
                    }
                } else {
                    skill_entry.top_prompts.push(PromptHistoryItem {
                        prompt: inv.user_input.clone(),
                        count: 1,
                        created_at: inv.timestamp as u64,
                        last_used: inv.timestamp as u64,
                    });
                }
            }
        }

        // Update Editor Stats
        let ed_entry = editor_stats
            .entry(inv.editor.clone())
            .or_insert_with(|| EditorStats {
                editor: inv.editor.clone(),
                total_calls: 0,
                skill_distribution: HashMap::new(),
                sessions_count: 0,
            });

        ed_entry.total_calls += 1;
        if !inv.matched_skill.is_empty() {
            *ed_entry.skill_distribution.entry(inv.matched_skill.clone()).or_insert(0) += 1;
        }
    }

    // Sort top prompts for each skill
    for item in skills_summary.values_mut() {
        item.top_prompts.sort_by(|a, b| b.count.cmp(&a.count));
        if item.top_prompts.len() > 10 {
            item.top_prompts.truncate(10);
        }
    }

    // Count distinct sessions per editor
    let mut editor_sessions: HashMap<String, HashSet<String>> = HashMap::new();
    for inv in &unique_invocations {
        editor_sessions
            .entry(inv.editor.clone())
            .or_default()
            .insert(inv.session_id.clone());
    }
    for (ed, sessions) in editor_sessions {
        if let Some(stats) = editor_stats.get_mut(&ed) {
            stats.sessions_count = sessions.len() as u64;
        }
    }

    // Build hierarchical sessions_tree
    let mut session_map: HashMap<(String, String), Vec<&SessionInvocation>> = HashMap::new();
    for inv in &unique_invocations {
        session_map
            .entry((inv.editor.clone(), inv.session_id.clone()))
            .or_default()
            .push(inv);
    }

    let mut sessions_tree = Vec::new();
    for ((editor, session_id), mut items) in session_map {
        items.sort_by(|a, b| a.timestamp.cmp(&b.timestamp));
        if items.is_empty() {
            continue;
        }
        let start_item = items.first().unwrap();
        let last_item = items.last().unwrap();

        let mut skills_used = Vec::new();
        let mut messages = Vec::new();

        for (idx, it) in items.iter().enumerate() {
            if !it.matched_skill.is_empty() && !skills_used.contains(&it.matched_skill) {
                skills_used.push(it.matched_skill.clone());
            }
            messages.push(crate::models::SessionMessageItem {
                step_index: idx + 1,
                timestamp: it.timestamp,
                formatted_time: it.formatted_time.clone(),
                user_prompt: it.user_input.clone(),
                matched_skill: it.matched_skill.clone(),
                assistant_response: it.assistant_response.clone(),
            });
        }

        sessions_tree.push(crate::models::SessionGroup {
            session_id,
            editor,
            start_time: start_item.timestamp,
            formatted_start_time: start_item.formatted_time.clone(),
            last_time: last_item.timestamp,
            formatted_last_time: last_item.formatted_time.clone(),
            message_count: messages.len(),
            skills_used,
            messages,
        });
    }

    // Sort sessions_tree by latest active time descending
    sessions_tree.sort_by(|a, b| b.last_time.cmp(&a.last_time));

    let now_ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();

    let report = AnalyticsReport {
        updated_at: format_unix_timestamp(now_ts as i64),
        total_invocations: unique_invocations.len() as u64,
        skills_summary,
        editor_stats,
        recent_invocations: unique_invocations.into_iter().take(1000).collect(),
        sessions_tree,
    };

    // Persist analytics.json
    let p = get_analytics_path();
    if let Ok(bytes) = serde_json::to_vec_pretty(&report) {
        let _ = fs::write(&p, &bytes);
        let repo_analytics = crate::catalog::dirs_home().join("Project").join("OhMySkills").join("analytics.json");
        if repo_analytics.parent().map(|d| d.exists()).unwrap_or(false) {
            let _ = fs::write(repo_analytics, &bytes);
        }
    }

    report
}
