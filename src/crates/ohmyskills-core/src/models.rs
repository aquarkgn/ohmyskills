use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SkillMeta {
    pub name: String,
    pub description: String,
    pub domain: String,
    pub domain_name: String,
    pub triggers: Vec<String>,
    pub path: String,
    pub prompts: Vec<PromptExample>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub installed_editors: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PromptExample {
    pub title: String,
    pub prompt: String,
    pub scenario: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Registry {
    pub updated_at: String,
    pub total: usize,
    pub domains: HashMap<String, usize>,
    pub skills: HashMap<String, SkillMeta>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct PromptHistoryItem {
    pub prompt: String,
    pub count: u64,
    pub created_at: u64,
    pub last_used: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct HistoryRecord {
    pub skill_name: String,
    pub count: u64,
    pub last_used: u64, // Unix timestamp in seconds
    #[serde(default)]
    pub prompts: Vec<PromptHistoryItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct HistoryStore {
    pub records: HashMap<String, HistoryRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RouteCandidate {
    pub skill: SkillMeta,
    pub score: f64,
    pub match_reason: String,
    pub history_count: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct SessionInvocation {
    pub id: String,
    pub editor: String,       // "antigravity" | "claude" | "codex" | "qoder" | "cursor"
    pub session_id: String,
    #[serde(default)]
    pub session_title: String,
    pub timestamp: i64,       // Unix timestamp in seconds
    pub formatted_time: String,// e.g. "2026-10-26 14:35:41"
    pub user_input: String,
    pub matched_skill: String,
    pub prompt_snippet: String,
    #[serde(default)]
    pub assistant_response: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub images: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source_app: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct EditorStats {
    pub editor: String,
    pub total_calls: u64,
    pub skill_distribution: HashMap<String, u64>,
    pub sessions_count: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct SkillAnalytics {
    pub skill_name: String,
    pub total_count: u64,
    pub last_used: u64,
    pub formatted_last_used: String,
    pub by_editor: HashMap<String, u64>,
    pub top_prompts: Vec<PromptHistoryItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct SessionMessageItem {
    pub step_index: usize,
    pub timestamp: i64,
    pub formatted_time: String,
    pub user_prompt: String,
    pub matched_skill: String, // 命中技能名称，无关联为空 ""
    #[serde(default)]
    pub assistant_response: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub images: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct SessionGroup {
    pub session_id: String,
    #[serde(default)]
    pub session_title: String,
    pub editor: String,
    pub start_time: i64,
    pub formatted_start_time: String,
    pub last_time: i64,
    pub formatted_last_time: String,
    pub message_count: usize,
    pub skills_used: Vec<String>,
    pub messages: Vec<SessionMessageItem>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source_app: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct AnalyticsReport {
    pub updated_at: String,
    pub total_invocations: u64,
    pub skills_summary: HashMap<String, SkillAnalytics>,
    pub editor_stats: HashMap<String, EditorStats>,
    #[serde(default)]
    pub recent_invocations: Vec<SessionInvocation>,
    #[serde(default)]
    pub sessions_tree: Vec<SessionGroup>,
}

/// 文件/目录级增量扫描缓存条目
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ScanCacheEntry {
    pub mtime_secs: u64,
    #[serde(default)]
    pub mtime_nanos: u32,
    pub file_size: u64,
    #[serde(default)]
    pub file_count: u64,
    #[serde(default)]
    pub invocations: Vec<SessionInvocation>,
}

/// 持久化在 `~/.ohmyskills/scan_cache.json` 的增量扫描缓存
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ScanCacheStore {
    pub schema_version: u32,
    #[serde(default)]
    pub skills_hash: String,
    #[serde(default)]
    pub entries: HashMap<String, ScanCacheEntry>,
}

#[allow(dead_code)]
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ScanState {
    pub file_mtimes: HashMap<String, u64>,
    pub last_scanned_at: u64,
}

fn default_auto_check_enabled() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateState {
    #[serde(default)]
    pub skipped_version: Option<String>,
    #[serde(default)]
    pub last_checked_at: Option<u64>,
    #[serde(default = "default_auto_check_enabled")]
    pub auto_check_enabled: bool,
}

impl Default for UpdateState {
    fn default() -> Self {
        Self {
            skipped_version: None,
            last_checked_at: None,
            auto_check_enabled: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct EditorScanDetail {
    pub editor: String,
    pub sessions_count: u64,
    pub invocations_count: u64,
    pub duration_ms: u64,
    pub status: String,
    #[serde(default)]
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct CustomDirScanDetail {
    pub path: String,
    #[serde(default)]
    pub label: String,
    pub exists: bool,
    pub enabled: bool,
    #[serde(default)]
    pub kind: String,
    #[serde(default = "default_true")]
    pub include_in_auto_scan: bool,
    #[serde(default)]
    pub skipped_reason: String,
    #[serde(default)]
    pub matched_skills: usize,
    #[serde(default)]
    pub rule_summary: String,
}

fn default_max_depth() -> usize {
    2
}

fn default_file_patterns() -> Vec<String> {
    vec!["SKILL.md".to_string(), "*.md".to_string()]
}

fn default_exclude_dirs() -> Vec<String> {
    vec![
        ".git".to_string(),
        "node_modules".to_string(),
        "target".to_string(),
        "dist".to_string(),
        ".planning".to_string(),
    ]
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ScanRuleOptions {
    #[serde(default = "default_max_depth")]
    pub max_depth: usize,
    #[serde(default = "default_file_patterns")]
    pub file_patterns: Vec<String>,
    #[serde(default = "default_exclude_dirs")]
    pub exclude_dirs: Vec<String>,
}

impl Default for ScanRuleOptions {
    fn default() -> Self {
        Self {
            max_depth: default_max_depth(),
            file_patterns: default_file_patterns(),
            exclude_dirs: default_exclude_dirs(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ScanDirectoryEntry {
    #[serde(default)]
    pub id: String,
    pub path: String,
    #[serde(default)]
    pub label: String,
    #[serde(default = "default_dir_kind")]
    pub kind: String, // "default_catalog" | "assistant_dir" | "custom"
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default = "default_true")]
    pub include_in_auto_scan: bool,
    #[serde(default)]
    pub rule_override: Option<ScanRuleOptions>,
    #[serde(default)]
    pub editor_id: Option<String>,
}

fn default_dir_kind() -> String {
    "custom".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, Default, PartialEq, Eq)]
pub struct ScanRulesConfig {
    #[serde(default)]
    pub default_rule: ScanRuleOptions,
    #[serde(default)]
    pub directories: Vec<ScanDirectoryEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ScanRecord {
    pub id: String,
    #[serde(default)]
    pub title: String,
    pub started_at: u64,
    pub finished_at: u64,
    pub formatted_started_at: String,
    pub formatted_finished_at: String,
    pub duration_ms: u64,
    pub trigger: String,
    pub status: String,
    pub skills_total: usize,
    #[serde(default)]
    pub skills_added: Vec<String>,
    #[serde(default)]
    pub skills_removed: Vec<String>,
    pub sessions_scanned: usize,
    pub total_invocations: u64,
    pub invocations_delta: i64,
    #[serde(default)]
    pub editor_details: Vec<EditorScanDetail>,
    #[serde(default)]
    pub custom_dir_details: Vec<CustomDirScanDetail>,
    #[serde(default)]
    pub warnings: Vec<String>,
    #[serde(default)]
    pub error: Option<String>,
}

fn default_true() -> bool {
    true
}

fn default_interval_minutes() -> u64 {
    60
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AutoScanConfig {
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default = "default_true")]
    pub scan_on_startup: bool,
    #[serde(default = "default_interval_minutes")]
    pub interval_minutes: u64,
    #[serde(default)]
    pub last_auto_scan_at: Option<u64>,
}

impl Default for AutoScanConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            scan_on_startup: true,
            interval_minutes: 60,
            last_auto_scan_at: None,
        }
    }
}
