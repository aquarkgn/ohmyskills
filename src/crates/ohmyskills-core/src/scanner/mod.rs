pub mod antigravity;
pub mod claude;
pub mod codex;
pub mod copilot;
pub mod deepseek;
pub mod doubao;
pub mod opencode;
pub mod qoder;
pub mod qwenworkcn;
pub mod workbuddy;

use crate::catalog::{
    dirs_home, get_ohmyskills_dir, load_registry, scan_and_rebuild_registry_with_mode,
};
use crate::history::load_history;
use crate::models::{
    AnalyticsReport, AutoScanConfig, EditorScanDetail, EditorStats, HistoryStore,
    PromptHistoryItem, Registry, ScanCacheEntry, ScanCacheStore, ScanRecord, SessionInvocation,
    SkillAnalytics,
};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

const MAX_SCAN_HISTORY_RECORDS: usize = 100;
pub const SCAN_CACHE_SCHEMA_VERSION: u32 = 4;
static SCAN_LOCK: OnceLock<Mutex<()>> = OnceLock::new();

pub fn get_analytics_path() -> PathBuf {
    get_ohmyskills_dir().join("analytics.json")
}

pub fn get_scan_cache_path() -> PathBuf {
    get_ohmyskills_dir().join("scan_cache.json")
}

fn load_scan_cache_from_path(path: &Path) -> ScanCacheStore {
    if !path.exists() {
        return ScanCacheStore {
            schema_version: SCAN_CACHE_SCHEMA_VERSION,
            ..Default::default()
        };
    }
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str::<ScanCacheStore>(&s).ok())
        .unwrap_or(ScanCacheStore {
            schema_version: SCAN_CACHE_SCHEMA_VERSION,
            ..Default::default()
        })
}

fn save_scan_cache_to_path(path: &Path, cache: &ScanCacheStore) -> std::io::Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let bytes = serde_json::to_vec(cache)
        .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;
    fs::write(path, bytes)
}

fn compute_skills_hash(known_skills: &HashSet<String>) -> String {
    let mut names: Vec<&str> = known_skills.iter().map(|s| s.as_str()).collect();
    names.sort_unstable();
    let mut h: u64 = 14695981039346656037;
    for name in names {
        for b in name.as_bytes() {
            h ^= *b as u64;
            h = h.wrapping_mul(1099511628211);
        }
        h ^= 0xff;
        h = h.wrapping_mul(1099511628211);
    }
    format!("{:016x}", h)
}

#[derive(Debug, Clone, Default, PartialEq)]
struct SourceFingerprint {
    mtime_secs: u64,
    mtime_nanos: u32,
    file_size: u64,
    file_count: u64,
}

fn walk_fingerprint(path: &Path, fp: &mut SourceFingerprint, depth: usize) {
    if depth > 8 || !path.exists() {
        return;
    }
    let Ok(meta) = fs::metadata(path) else {
        return;
    };
    if meta.is_file() {
        fp.file_count += 1;
        fp.file_size = fp.file_size.saturating_add(meta.len());
        if let Ok(modified) = meta.modified() {
            if let Ok(dur) = modified.duration_since(UNIX_EPOCH) {
                let secs = dur.as_secs();
                let nanos = dur.subsec_nanos();
                if secs > fp.mtime_secs || (secs == fp.mtime_secs && nanos > fp.mtime_nanos) {
                    fp.mtime_secs = secs;
                    fp.mtime_nanos = nanos;
                }
            }
        }
        return;
    }
    if meta.is_dir() {
        if let Ok(entries) = fs::read_dir(path) {
            for entry in entries.flatten() {
                walk_fingerprint(&entry.path(), fp, depth + 1);
            }
        }
    }
}

fn compute_paths_fingerprint(paths: &[PathBuf]) -> SourceFingerprint {
    let mut fp = SourceFingerprint::default();
    for p in paths {
        walk_fingerprint(p, &mut fp, 0);
    }
    fp
}

fn editor_source_paths(editor: &str) -> Vec<PathBuf> {
    let home = dirs_home();
    match editor {
        "antigravity" => vec![
            home.join(".gemini").join("antigravity").join("brain"),
            home.join(".gemini")
                .join("antigravity")
                .join("conversation_summaries.db"),
        ],
        "claude" => vec![home.join(".claude")],
        "codex" => vec![home.join(".codex")],
        "qoder" => vec![
            home.join(".qoder-cn").join("skill-usage.json"),
            home.join(".qoder").join("skill-usage.json"),
        ],
        "workbuddy" => vec![home.join(".workbuddy").join("projects")],
        "qwenworkcn" => {
            let mut paths = Vec::new();
            for db in qwenworkcn::candidate_qwenwork_dbs() {
                let wal = PathBuf::from(format!("{}-wal", db.to_string_lossy()));
                paths.push(db);
                paths.push(wal);
            }
            paths
        }
        "doubao" => {
            let mut paths = doubao::candidate_doubao_log_dirs();
            paths.extend(doubao::candidate_doubao_idb_dirs());
            paths.push(home.join("Doubao").join("chats"));
            paths.push(home.join("DoubaoWork").join("chats"));
            paths
        }
        "opencode" => {
            let mut paths = Vec::new();
            for db in opencode::candidate_opencode_dbs() {
                let wal = PathBuf::from(format!("{}-wal", db.to_string_lossy()));
                paths.push(db);
                paths.push(wal);
            }
            paths
        }
        "copilot" => copilot::candidate_copilot_storage_dirs(),
        "deepseek" => deepseek::candidate_deepseek_session_dirs(),
        _ => Vec::new(),
    }
}

fn scan_with_cache<F>(
    cache: &mut ScanCacheStore,
    key: &str,
    source_paths: &[PathBuf],
    full_rescan: bool,
    parse: F,
) -> (Vec<SessionInvocation>, bool)
where
    F: FnOnce() -> Vec<SessionInvocation>,
{
    let fp = compute_paths_fingerprint(source_paths);
    if fp.file_count == 0 {
        cache.entries.remove(key);
        return (Vec::new(), false);
    }
    if !full_rescan {
        if let Some(entry) = cache.entries.get(key) {
            if entry.mtime_secs == fp.mtime_secs
                && entry.mtime_nanos == fp.mtime_nanos
                && entry.file_size == fp.file_size
                && entry.file_count == fp.file_count
            {
                return (entry.invocations.clone(), true);
            }
        }
    }
    let items = parse();
    cache.entries.insert(
        key.to_string(),
        ScanCacheEntry {
            mtime_secs: fp.mtime_secs,
            mtime_nanos: fp.mtime_nanos,
            file_size: fp.file_size,
            file_count: fp.file_count,
            invocations: items.clone(),
        },
    );
    (items, false)
}

pub fn get_scan_history_path() -> PathBuf {
    get_ohmyskills_dir().join("scan_history.json")
}

pub fn get_auto_scan_config_path() -> PathBuf {
    get_ohmyskills_dir().join("auto_scan_config.json")
}

pub fn load_scan_history() -> Vec<ScanRecord> {
    let path = get_scan_history_path();
    if !path.exists() {
        return Vec::new();
    }
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str::<Vec<ScanRecord>>(&s).ok())
        .unwrap_or_default()
}

pub fn save_scan_history(records: &[ScanRecord]) -> std::io::Result<()> {
    let path = get_scan_history_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let bytes = serde_json::to_vec_pretty(records)
        .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;
    fs::write(path, bytes)
}

pub fn append_scan_record(record: ScanRecord) -> std::io::Result<Vec<ScanRecord>> {
    let mut records = load_scan_history();
    records.insert(0, record);
    if records.len() > MAX_SCAN_HISTORY_RECORDS {
        records.truncate(MAX_SCAN_HISTORY_RECORDS);
    }
    save_scan_history(&records)?;
    Ok(records)
}

pub fn clear_scan_history() -> std::io::Result<()> {
    save_scan_history(&[])
}

pub fn load_auto_scan_config() -> AutoScanConfig {
    let path = get_auto_scan_config_path();
    if !path.exists() {
        return AutoScanConfig::default();
    }
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str::<AutoScanConfig>(&s).ok())
        .unwrap_or_default()
}

pub fn save_auto_scan_config(config: &AutoScanConfig) -> std::io::Result<()> {
    let path = get_auto_scan_config_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let bytes = serde_json::to_vec_pretty(config)
        .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;
    fs::write(path, bytes)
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

/// 从语音会话的 `<talker_agent_context>` 中提取首条真实用户发言作为标题候选
fn extract_voice_user_utterance(raw: &str) -> Option<String> {
    let start = raw.find("<talker_agent_context>")?;
    let rest = &raw[start + "<talker_agent_context>".len()..];
    let end = rest.find("</talker_agent_context>").unwrap_or(rest.len());
    let block = &rest[..end];
    for line in block.lines() {
        let trimmed = line.trim();
        if let Some(pos) = trimmed.find("user:") {
            let after = trimmed[pos + 5..].trim();
            let unquoted = after
                .strip_prefix('"')
                .and_then(|s| s.strip_suffix('"'))
                .unwrap_or(after)
                .trim();
            if !unquoted.is_empty() && unquoted != "." && unquoted != "..." && unquoted != "-" {
                return Some(unquoted.to_string());
            }
        }
    }
    None
}

/// 剥离 `<tag>...</tag>` 成对包装块（忽略大小写，按字面边界安全切片）
fn strip_xml_block(input: &str, tag: &str) -> String {
    let open = format!("<{}>", tag);
    let close = format!("</{}>", tag);
    let mut out = input.to_string();
    while let Some(start) = out.find(&open) {
        if let Some(end_rel) = out[start..].find(&close) {
            let end = start + end_rel + close.len();
            out.replace_range(start..end, "\n");
        } else {
            out.truncate(start);
            break;
        }
    }
    out
}

/// 剥离行首协议前缀（如 `@image#1:foo.png`、`@share-html#...`、`@skill:name`）
fn strip_leading_at_tokens(line: &str) -> &str {
    let mut cur = line.trim();
    while let Some(rest) = cur.strip_prefix('@') {
        if rest.starts_with("image#")
            || rest.starts_with("share-html#")
            || rest.starts_with("skill:")
            || rest.starts_with("file#")
        {
            if let Some(ws) = rest.find(char::is_whitespace) {
                cur = rest[ws..].trim_start();
            } else {
                return "";
            }
        } else {
            break;
        }
    }
    cur
}

/// 清洗并截断会话标题，过滤空值、语音指令与纯标签噪音
pub fn normalize_session_title(raw: &str) -> String {
    let mut s = raw.trim();
    if let Some(pos) = s.find("<USER_REQUEST>") {
        s = &s[pos + 14..];
    }
    if let Some(pos) = s.find("</USER_REQUEST>") {
        s = &s[..pos];
    }

    let owned_voice = if s.contains("<voice_instructions>") || s.contains("<talker_agent_context>") {
        if let Some(utterance) = extract_voice_user_utterance(s) {
            utterance
        } else {
            let tmp = strip_xml_block(s, "voice_instructions");
            strip_xml_block(&tmp, "talker_agent_context")
        }
    } else {
        s.to_string()
    };

    let cleaned_blocks = strip_xml_block(
        &strip_xml_block(&owned_voice, "system-reminder"),
        "task-notification",
    );

    let first_line = cleaned_blocks
        .lines()
        .map(|l| l.trim().trim_start_matches('#').trim())
        .filter(|l| {
            if l.is_empty() {
                return false;
            }
            if l.starts_with('<') && l.ends_with('>') {
                return false;
            }
            if l.starts_with("<local-command-")
                || l.starts_with("<command-name>")
                || l.starts_with("<command-message>")
            {
                return false;
            }
            true
        })
        .map(strip_leading_at_tokens)
        .find(|l| !l.is_empty() && *l != "." && *l != "..." && *l != "/")
        .unwrap_or("");

    let compact: String = first_line.split_whitespace().collect::<Vec<&str>>().join(" ");
    if compact.is_empty() || compact == "." || compact == "..." || compact == "/" {
        return String::new();
    }
    let char_count = compact.chars().count();
    if char_count > 64 {
        let mut truncated: String = compact.chars().take(61).collect();
        truncated.push_str("...");
        truncated
    } else {
        compact
    }
}

/// 优先采用显式会话标题，否则从首条有效提示词推导可读名称
pub fn derive_session_title(explicit: Option<&str>, fallback_prompt: &str) -> String {
    if let Some(title) = explicit {
        let cleaned = normalize_session_title(title);
        if !cleaned.is_empty() {
            return cleaned;
        }
    }
    normalize_session_title(fallback_prompt)
}

/// 安全追加助手响应正文，严格按 UTF-8 字符边界截断，避免多字节字符处切片 panic。
pub fn append_truncated_response(target: &mut String, text: &str, max_bytes: usize) {
    let trimmed = text.trim();
    if trimmed.is_empty() || target.len() >= max_bytes {
        return;
    }
    if !target.is_empty() {
        target.push_str("\n\n");
    }
    let remaining = max_bytes.saturating_sub(target.len());
    if trimmed.len() > remaining {
        let mut cut = remaining;
        while cut > 0 && !trimmed.is_char_boundary(cut) {
            cut -= 1;
        }
        target.push_str(&trimmed[..cut]);
        target.push_str("\n\n...(部分过长内容已截断)");
    } else {
        target.push_str(trimmed);
    }
}

pub fn parse_iso_timestamp(iso: &str) -> Option<i64> {
    if iso.len() < 19 || !iso.is_char_boundary(19) {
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

    if y < 1970
        || !(1..=12).contains(&m)
        || !(1..=31).contains(&d)
        || !(0..=23).contains(&h)
        || !(0..=59).contains(&min)
        || !(0..=60).contains(&s)
    {
        return None;
    }

    let is_leap = (y % 4 == 0 && y % 100 != 0) || (y % 400 == 0);
    let days_in_months = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let max_day = if m == 2 && is_leap {
        29
    } else {
        days_in_months[(m - 1) as usize]
    };
    if d > max_day {
        return None;
    }

    let mut days = (y - 1970) * 365
        + (y - 1969) / 4
        - (y - 1901) / 100
        + (y - 1601) / 400;
    for &dim in &days_in_months[..(m - 1) as usize] {
        days += dim;
    }
    if m > 2 && is_leap {
        days += 1;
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
    let (report, _) = run_full_scan_with_details(registry, history);
    report
}

pub fn run_full_scan_with_details(
    registry: &Registry,
    history: &mut HistoryStore,
) -> (AnalyticsReport, Vec<EditorScanDetail>) {
    run_full_scan_with_options(registry, history, false)
}

pub fn run_full_scan_with_options(
    registry: &Registry,
    history: &mut HistoryStore,
    full_rescan: bool,
) -> (AnalyticsReport, Vec<EditorScanDetail>) {
    let known_skills: HashSet<String> = registry.skills.keys().cloned().collect();
    let skills_hash = compute_skills_hash(&known_skills);
    let cache_path = get_scan_cache_path();
    let mut cache = load_scan_cache_from_path(&cache_path);
    if full_rescan
        || cache.schema_version != SCAN_CACHE_SCHEMA_VERSION
        || cache.skills_hash != skills_hash
    {
        cache = ScanCacheStore {
            schema_version: SCAN_CACHE_SCHEMA_VERSION,
            skills_hash: skills_hash.clone(),
            entries: HashMap::new(),
        };
    }

    let mut all_invocations = Vec::new();
    let mut editor_details = Vec::new();
    let mut active_cache_keys = HashSet::new();

    let mut run_editor = |name: &str, parse: Box<dyn FnOnce() -> Vec<SessionInvocation>>| {
        let t = Instant::now();
        let cache_key = format!("editor:{}", name);
        active_cache_keys.insert(cache_key.clone());
        let roots = editor_source_paths(name);
        let (items, cache_hit) = scan_with_cache(&mut cache, &cache_key, &roots, full_rescan, parse);
        let elapsed_ms = t.elapsed().as_millis() as u64;
        let sessions: HashSet<String> = items.iter().map(|i| i.session_id.clone()).collect();
        let inv_count = items.len() as u64;
        let sess_count = sessions.len() as u64;
        let status = if inv_count > 0 { "success" } else { "empty" };
        let note = if inv_count > 0 {
            if cache_hit {
                format!("命中增量缓存：{} 个会话，{} 条记录", sess_count, inv_count)
            } else {
                format!("扫描 {} 个会话，命中 {} 条记录", sess_count, inv_count)
            }
        } else {
            "未发现可解析的会话记录或目录不存在".to_string()
        };
        editor_details.push(EditorScanDetail {
            editor: name.to_string(),
            sessions_count: sess_count,
            invocations_count: inv_count,
            duration_ms: elapsed_ms,
            status: status.to_string(),
            note,
        });
        all_invocations.extend(items);
    };

    let ks = &known_skills;
    run_editor("antigravity", Box::new(move || antigravity::scan_antigravity(ks)));
    run_editor("claude", Box::new(move || claude::scan_claude(ks)));
    run_editor("codex", Box::new(move || codex::scan_codex(ks)));
    run_editor("qoder", Box::new(move || qoder::scan_qoder(ks)));
    run_editor("workbuddy", Box::new(move || workbuddy::scan_workbuddy(ks)));
    run_editor("qwenworkcn", Box::new(move || qwenworkcn::scan_qwenworkcn(ks)));
    run_editor("doubao", Box::new(move || doubao::scan_doubao(ks)));
    run_editor("opencode", Box::new(move || opencode::scan_opencode(ks)));
    run_editor("copilot", Box::new(move || copilot::scan_copilot(ks)));
    run_editor("deepseek", Box::new(move || deepseek::scan_deepseek(ks)));

    cache.entries.retain(|k, _| active_cache_keys.contains(k));
    let _ = save_scan_cache_to_path(&cache_path, &cache);

    // 5. Deduplicate by unique key
    let mut dedup_map: HashMap<String, SessionInvocation> = HashMap::new();
    for inv in all_invocations {
        let key = format!("{}:{}:{}:{}", inv.editor, inv.session_id, inv.matched_skill, inv.timestamp);
        dedup_map.entry(key).or_insert(inv);
    }

    let mut unique_invocations: Vec<SessionInvocation> = dedup_map.into_values().collect();
    unique_invocations.sort_by_key(|a| std::cmp::Reverse(a.timestamp));

    // 6. Aggregate analytics
    let mut skills_summary: HashMap<String, SkillAnalytics> = HashMap::new();
    let mut editor_stats: HashMap<String, EditorStats> = HashMap::new();

    // Initialize with known skills
    for name in registry.skills.keys() {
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
        item.top_prompts.sort_by_key(|a| std::cmp::Reverse(a.count));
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
        items.sort_by_key(|a| a.timestamp);
        if items.is_empty() {
            continue;
        }
        let start_item = items.first().unwrap();
        let last_item = items.last().unwrap();

        let mut skills_used = Vec::new();
        let mut messages: Vec<crate::models::SessionMessageItem> = Vec::new();

        for it in items.iter() {
            if !it.matched_skill.is_empty() && !skills_used.contains(&it.matched_skill) {
                skills_used.push(it.matched_skill.clone());
            }
            // Merge duplicate turn records emitted for multiple matched skills on the same prompt
            if let Some(last_msg) = messages.last_mut() {
                if last_msg.timestamp == it.timestamp && last_msg.user_prompt == it.user_input {
                    if !it.matched_skill.is_empty() {
                        if last_msg.matched_skill.is_empty() {
                            last_msg.matched_skill = it.matched_skill.clone();
                        } else if !last_msg
                            .matched_skill
                            .split(", ")
                            .any(|s| s == it.matched_skill)
                        {
                            last_msg.matched_skill =
                                format!("{}, {}", last_msg.matched_skill, it.matched_skill);
                        }
                    }
                    if last_msg.assistant_response.trim().is_empty()
                        && !it.assistant_response.trim().is_empty()
                    {
                        last_msg.assistant_response = it.assistant_response.clone();
                    }
                    for img in &it.images {
                        if !last_msg.images.contains(img) {
                            last_msg.images.push(img.clone());
                        }
                    }
                    continue;
                }
            }
            messages.push(crate::models::SessionMessageItem {
                step_index: messages.len() + 1,
                timestamp: it.timestamp,
                formatted_time: it.formatted_time.clone(),
                user_prompt: it.user_input.clone(),
                matched_skill: it.matched_skill.clone(),
                assistant_response: it.assistant_response.clone(),
                images: it.images.clone(),
            });
        }

        let explicit_title = items
            .iter()
            .map(|it| it.session_title.trim())
            .find(|t| !t.is_empty())
            .map(|t| t.to_string());
        let fallback_prompt = messages
            .iter()
            .map(|m| normalize_session_title(&m.user_prompt))
            .find(|t| !t.is_empty())
            .unwrap_or_default();
        let mut session_title = derive_session_title(explicit_title.as_deref(), &fallback_prompt);
        if session_title.is_empty() {
            let short_id: String = session_id.chars().take(8).collect();
            session_title = format!("{} 会话 ({})", editor, short_id);
        }
        let source_app = items.iter().rev().find_map(|it| {
            it.source_app
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(|s| s.to_string())
        });

        sessions_tree.push(crate::models::SessionGroup {
            session_id,
            session_title,
            editor,
            start_time: start_item.timestamp,
            formatted_start_time: start_item.formatted_time.clone(),
            last_time: last_item.timestamp,
            formatted_last_time: last_item.formatted_time.clone(),
            message_count: messages.len(),
            skills_used,
            messages,
            source_app,
        });
    }

    // Sort sessions_tree by latest active time descending
    sessions_tree.sort_by_key(|a| std::cmp::Reverse(a.last_time));

    let now_ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();

    let report = AnalyticsReport {
        updated_at: format_unix_timestamp(now_ts as i64),
        total_invocations: unique_invocations.len() as u64,
        skills_summary,
        editor_stats,
        // sessions_tree 已包含完整会话与轮次内容，不再双写 1000 条冗余 recent_invocations
        recent_invocations: Vec::new(),
        sessions_tree,
    };

    // Persist analytics.json inside ~/.ohmyskills only (never leak into external repo trees)
    let p = get_analytics_path();
    if let Ok(bytes) = serde_json::to_vec_pretty(&report) {
        let _ = fs::write(&p, &bytes);
    }

    (report, editor_details)
}

/// 执行带历史留痕的全量扫描，供桌面端手动/自动扫描与 CLI 共用
fn build_scan_record_title(
    trigger: &str,
    status: &str,
    skills_total: usize,
    added: usize,
    removed: usize,
    dir_count: usize,
    inv_delta: i64,
) -> String {
    let trigger_label = match trigger {
        "manual" => "手动全量扫描",
        "startup" => "启动自动扫描",
        "scheduled" | "daemon" => "定时自动扫描",
        "cli" => "CLI / 后台扫描",
        _ => "工作台扫描",
    };
    if status == "failed" {
        return format!("{} · 扫描失败", trigger_label);
    }
    let mut parts = vec![format!("{} 项技能", skills_total)];
    if dir_count > 0 {
        parts.push(format!("{} 个目录", dir_count));
    }
    if added > 0 || removed > 0 {
        parts.push(format!("+{}/-{} 技能", added, removed));
    }
    if inv_delta > 0 {
        parts.push(format!("+{} 次调用", inv_delta));
    }
    format!("{} · {}", trigger_label, parts.join(" · "))
}

pub fn execute_tracked_scan(trigger: &str) -> Result<(Registry, AnalyticsReport, ScanRecord), String> {
    execute_tracked_scan_with_options(trigger, false)
}

pub fn execute_tracked_scan_with_options(
    trigger: &str,
    full_rescan: bool,
) -> Result<(Registry, AnalyticsReport, ScanRecord), String> {
    let lock = SCAN_LOCK.get_or_init(|| Mutex::new(()));
    let _guard = lock
        .try_lock()
        .map_err(|_| "已有扫描任务正在进行中，请稍候".to_string())?;

    let started_instant = Instant::now();
    let started_at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();

    let prev_registry = load_registry().unwrap_or_default();
    let prev_invocations: u64 = {
        let p = get_analytics_path();
        if p.exists() {
            fs::read_to_string(&p)
                .ok()
                .and_then(|s| serde_json::from_str::<AnalyticsReport>(&s).ok())
                .map(|r| r.total_invocations)
                .unwrap_or(0)
        } else {
            0
        }
    };

    let is_auto_trigger = matches!(trigger, "startup" | "scheduled" | "daemon");

    match scan_and_rebuild_registry_with_mode(is_auto_trigger) {
        Ok((reg, custom_dir_details)) => {
            let mut warnings = Vec::new();
            for d in &custom_dir_details {
                if d.enabled && !d.exists && d.skipped_reason == "目录不存在" {
                    warnings.push(format!("扫描目录不存在: {}", d.path));
                }
            }
            let mut history = load_history();
            let (analytics, editor_details) =
                run_full_scan_with_options(&reg, &mut history, full_rescan);

            let mut skills_added: Vec<String> = reg
                .skills
                .keys()
                .filter(|k| !prev_registry.skills.contains_key(*k))
                .cloned()
                .collect();
            skills_added.sort();

            let mut skills_removed: Vec<String> = prev_registry
                .skills
                .keys()
                .filter(|k| !reg.skills.contains_key(*k))
                .cloned()
                .collect();
            skills_removed.sort();

            let finished_at = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_secs();
            let duration_ms = started_instant.elapsed().as_millis() as u64;
            let status = if warnings.is_empty() {
                "success".to_string()
            } else {
                "partial".to_string()
            };

            let active_dir_count = custom_dir_details.iter().filter(|d| d.enabled).count()
                + editor_details.iter().filter(|e| e.sessions_count > 0 || e.invocations_count > 0).count();
            let inv_delta = analytics.total_invocations as i64 - prev_invocations as i64;
            let title = build_scan_record_title(
                trigger,
                &status,
                reg.total,
                skills_added.len(),
                skills_removed.len(),
                active_dir_count,
                inv_delta,
            );

            let record = ScanRecord {
                id: format!("scan-{}-{}", started_at, duration_ms),
                title,
                started_at,
                finished_at,
                formatted_started_at: format_unix_timestamp(started_at as i64),
                formatted_finished_at: format_unix_timestamp(finished_at as i64),
                duration_ms,
                trigger: trigger.to_string(),
                status,
                skills_total: reg.total,
                skills_added,
                skills_removed,
                sessions_scanned: analytics.sessions_tree.len(),
                total_invocations: analytics.total_invocations,
                invocations_delta: analytics.total_invocations as i64 - prev_invocations as i64,
                editor_details,
                custom_dir_details,
                warnings,
                error: None,
            };

            let _ = append_scan_record(record.clone());

            if matches!(trigger, "startup" | "scheduled" | "daemon") {
                let mut cfg = load_auto_scan_config();
                cfg.last_auto_scan_at = Some(finished_at);
                let _ = save_auto_scan_config(&cfg);
            }

            Ok((reg, analytics, record))
        }
        Err(err) => {
            let finished_at = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_secs();
            let duration_ms = started_instant.elapsed().as_millis() as u64;
            let err_msg = err.to_string();

            let title = build_scan_record_title(trigger, "failed", prev_registry.total, 0, 0, 0, 0);
            let record = ScanRecord {
                id: format!("scan-{}-{}", started_at, duration_ms),
                title,
                started_at,
                finished_at,
                formatted_started_at: format_unix_timestamp(started_at as i64),
                formatted_finished_at: format_unix_timestamp(finished_at as i64),
                duration_ms,
                trigger: trigger.to_string(),
                status: "failed".to_string(),
                skills_total: prev_registry.total,
                skills_added: Vec::new(),
                skills_removed: Vec::new(),
                sessions_scanned: 0,
                total_invocations: prev_invocations,
                invocations_delta: 0,
                editor_details: Vec::new(),
                custom_dir_details: Vec::new(),
                warnings: vec![err_msg.clone()],
                error: Some(err_msg.clone()),
            };
            let _ = append_scan_record(record);
            Err(err_msg)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn append_truncated_response_respects_utf8_boundaries() {
        let mut target = "前缀".to_string();
        let text = "中文".repeat(20);
        // 落在多字节汉字中间的上限不得 panic
        let limit = target.len() + 7;
        append_truncated_response(&mut target, &text, limit);
        assert!(target.contains("...(部分过长内容已截断)"));
    }

    #[test]
    fn parse_iso_timestamp_rejects_invalid_dates_without_panic() {
        assert_eq!(parse_iso_timestamp("2026-00-15T12:00:00Z"), None);
        assert_eq!(parse_iso_timestamp("2026-13-15T12:00:00Z"), None);
        assert_eq!(parse_iso_timestamp("2026-02-30T12:00:00Z"), None);
        assert_eq!(parse_iso_timestamp("1969-12-31T23:59:59Z"), None);
        assert_eq!(parse_iso_timestamp("中文前缀2026-02-01T00:00:00Z"), None);
        assert_eq!(parse_iso_timestamp("1970-01-01T00:00:00Z"), Some(0));
        assert!(parse_iso_timestamp("2100-03-01T00:00:00Z").is_some());
    }

    #[test]
    fn normalize_session_title_strips_voice_and_protocol_noise() {
        let voice_raw = "<voice_instructions>\nWith <talker_agent_context>, handle chat.\n</voice_instructions>\n<talker_agent_context>\n[2026-12-20T12:00:00Z] user: \"排查搜索框问题\"\n[2026-12-20T12:00:02Z] talker: \"收到\"\n</talker_agent_context>";
        assert_eq!(normalize_session_title(voice_raw), "排查搜索框问题");

        let only_tag = "<voice_instructions>\nWith rules\n</voice_instructions>\n真实标题行";
        assert_eq!(normalize_session_title(only_tag), "真实标题行");

        let with_at = "@image#1:Clipboard_Screenshot.png workbuddy 个人如何发布付费技能？";
        assert_eq!(
            normalize_session_title(with_at),
            "workbuddy 个人如何发布付费技能？"
        );

        let with_share = "@share-html#%E5%88%97%E5%87%BA 分析开发知识库默认模型ID";
        assert_eq!(
            normalize_session_title(with_share),
            "分析开发知识库默认模型ID"
        );
    }

    #[test]
    fn scan_cache_handles_hit_modify_delete_and_schema_reset() {
        let dir = std::env::temp_dir().join(format!(
            "oms_scan_cache_test_{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_nanos()
        ));
        fs::create_dir_all(&dir).expect("create temp dir");
        let file = dir.join("sess.jsonl");
        fs::write(&file, "first").expect("write first");

        let mut cache = ScanCacheStore {
            schema_version: SCAN_CACHE_SCHEMA_VERSION,
            skills_hash: "h1".to_string(),
            entries: HashMap::new(),
        };
        let sample = |id: &str| SessionInvocation {
            id: id.to_string(),
            editor: "codex".to_string(),
            session_id: "s1".to_string(),
            timestamp: 100,
            ..Default::default()
        };

        let (first, hit1) = scan_with_cache(&mut cache, "k1", std::slice::from_ref(&file), false, || {
            vec![sample("1")]
        });
        assert!(!hit1);
        assert_eq!(first.len(), 1);

        let (second, hit2) = scan_with_cache(&mut cache, "k1", std::slice::from_ref(&file), false, || {
            panic!("should hit cache when unchanged")
        });
        assert!(hit2);
        assert_eq!(second[0].id, "1");

        fs::write(&file, "second-longer").expect("modify file");
        let (third, hit3) = scan_with_cache(&mut cache, "k1", std::slice::from_ref(&file), false, || {
            vec![sample("2")]
        });
        assert!(!hit3);
        assert_eq!(third[0].id, "2");

        let cache_path = dir.join("scan_cache.json");
        save_scan_cache_to_path(&cache_path, &cache).expect("save cache");
        let mut reloaded = load_scan_cache_from_path(&cache_path);
        reloaded.schema_version = SCAN_CACHE_SCHEMA_VERSION + 1;
        assert_ne!(reloaded.schema_version, SCAN_CACHE_SCHEMA_VERSION);

        fs::remove_file(&file).expect("delete file");
        let (after_del, hit4) = scan_with_cache(&mut cache, "k1", &[file], false, || {
            vec![sample("3")]
        });
        assert!(!hit4);
        assert!(after_del.is_empty());
        assert!(!cache.entries.contains_key("k1"));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn analytics_report_deserializes_with_or_without_recent_invocations() {
        let legacy = r#"{"updated_at":"2026-12-20 00:00:00","total_invocations":1,"skills_summary":{},"editor_stats":{},"recent_invocations":[{"id":"a","editor":"codex","session_id":"s1","timestamp":1,"formatted_time":"-","user_input":"hi","matched_skill":"","prompt_snippet":"hi"}],"sessions_tree":[]}"#;
        let parsed_legacy: AnalyticsReport = serde_json::from_str(legacy).expect("legacy ok");
        assert_eq!(parsed_legacy.recent_invocations.len(), 1);

        let lean = r#"{"updated_at":"2026-12-25 00:00:00","total_invocations":0,"skills_summary":{},"editor_stats":{},"sessions_tree":[]}"#;
        let parsed_lean: AnalyticsReport = serde_json::from_str(lean).expect("lean ok");
        assert!(parsed_lean.recent_invocations.is_empty());
    }

    /// Deterministic 1,200+ session cold vs warm incremental scan benchmark.
    /// Run with:
    /// `cargo test --release -p ohmyskills-core bench_1200_sessions_cold_vs_warm_scan -- --ignored --nocapture --test-threads=1`
    #[test]
    #[ignore]
    fn bench_1200_sessions_cold_vs_warm_scan() {
        use crate::models::SkillMeta;
        use std::ffi::OsString;

        struct HomeGuard(Option<OsString>);
        impl Drop for HomeGuard {
            fn drop(&mut self) {
                match self.0.take() {
                    Some(v) => std::env::set_var("HOME", v),
                    None => std::env::remove_var("HOME"),
                }
            }
        }

        const SESSION_COUNT: usize = 1200;
        let tmp = std::env::temp_dir().join(format!(
            "ohmyskills-bench-1200-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&tmp);
        let proj_dir = tmp.join(".claude").join("projects").join("bench-proj");
        fs::create_dir_all(&proj_dir).expect("create bench projects dir");
        fs::create_dir_all(tmp.join(".ohmyskills")).expect("create bench data dir");

        for i in 0..SESSION_COUNT {
            let secs = i % 60;
            let mins = (i / 60) % 60;
            let hours = (i / 3600) % 24;
            let ts_user = format!("2026-12-20T{:02}:{:02}:{:02}Z", hours, mins, secs);
            let ts_asst = format!("2026-12-20T{:02}:{:02}:{:02}Z", hours, mins, secs.min(58) + 1);
            let body = format!(
                "{{\"type\":\"custom-title\",\"customTitle\":\"Bench Session {i:04}\"}}\n\
                 {{\"type\":\"user\",\"timestamp\":\"{ts_user}\",\"message\":{{\"role\":\"user\",\"content\":\"Run /bench-skill for benchmark task {i:04}\"}}}}\n\
                 {{\"type\":\"assistant\",\"timestamp\":\"{ts_asst}\",\"message\":{{\"role\":\"assistant\",\"content\":[{{\"type\":\"text\",\"text\":\"Completed benchmark task {i:04}.\"}}]}}}}\n"
            );
            fs::write(proj_dir.join(format!("bench-session-{i:04}.jsonl")), body)
                .expect("write synthetic session");
        }

        let _guard = HomeGuard(std::env::var_os("HOME"));
        std::env::set_var("HOME", &tmp);

        let mut skills = HashMap::new();
        skills.insert(
            "bench-skill".to_string(),
            SkillMeta {
                name: "bench-skill".to_string(),
                description: "Synthetic benchmark skill".to_string(),
                domain: "bench".to_string(),
                domain_name: "Bench".to_string(),
                triggers: vec!["bench".to_string()],
                path: String::new(),
                prompts: Vec::new(),
                installed_editors: Vec::new(),
            },
        );
        let registry = Registry {
            updated_at: "2026-12-27 00:00:00".to_string(),
            total: 1,
            domains: HashMap::new(),
            skills,
        };

        let mut cold_history = HistoryStore::default();
        let t_cold = Instant::now();
        let (cold_report, cold_details) =
            run_full_scan_with_options(&registry, &mut cold_history, true);
        let cold_ms = t_cold.elapsed().as_secs_f64() * 1000.0;

        let mut warm_history = HistoryStore::default();
        let t_warm = Instant::now();
        let (warm_report, warm_details) =
            run_full_scan_with_options(&registry, &mut warm_history, false);
        let warm_ms = t_warm.elapsed().as_secs_f64() * 1000.0;

        let cache_bytes = fs::metadata(get_scan_cache_path())
            .map(|m| m.len())
            .unwrap_or(0);
        let cold_claude = cold_details.iter().find(|d| d.editor == "claude").expect("claude cold");
        let warm_claude = warm_details.iter().find(|d| d.editor == "claude").expect("claude warm");

        println!(
            "[bench] sessions={SESSION_COUNT} cold_total={cold_ms:.2}ms (claude={}ms) warm_total={warm_ms:.2}ms (claude={}ms) speedup={:.2}x cache_bytes={cache_bytes} cold_note=\"{}\" warm_note=\"{}\"",
            cold_claude.duration_ms,
            warm_claude.duration_ms,
            if warm_ms > 0.0 { cold_ms / warm_ms } else { 0.0 },
            cold_claude.note,
            warm_claude.note
        );

        assert_eq!(cold_claude.sessions_count, SESSION_COUNT as u64);
        assert_eq!(cold_claude.invocations_count, SESSION_COUNT as u64);
        assert_eq!(warm_claude.sessions_count, SESSION_COUNT as u64);
        assert_eq!(warm_claude.invocations_count, SESSION_COUNT as u64);
        assert_eq!(cold_report.total_invocations, SESSION_COUNT as u64);
        assert_eq!(warm_report.total_invocations, SESSION_COUNT as u64);
        assert!(
            warm_claude.note.contains("命中增量缓存"),
            "expected warm scan cache hit, got: {}",
            warm_claude.note
        );
        assert!(cache_bytes > 0, "scan_cache.json must be written");

        drop(_guard);
        let _ = fs::remove_dir_all(&tmp);
    }
}
