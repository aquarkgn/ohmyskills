//! Zero-backend private skills registry sources and lockfile management.
//!
//! Stores source declarations in `~/.ohmyskills/sources.json` (referencing
//! credentials exclusively via environment variable names in `auth_env`) and
//! pinned sync state in `~/.ohmyskills/skills.lock.json`.

use crate::paths::{catalog_dir, data_dir, data_file, hide_console_window};
use crate::security::{scan_skill_security, SecurityFinding};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::env;
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};

pub const SOURCES_FILE: &str = "sources.json";
pub const LOCKFILE_FILE: &str = "skills.lock.json";
pub const SOURCES_CACHE_DIR: &str = "sources-cache";
pub const SOURCES_SCHEMA_VERSION: u32 = 1;
pub const LOCKFILE_SCHEMA_VERSION: u32 = 1;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum SourceKind {
    LocalDir,
    GitRepo,
}

impl SourceKind {
    pub fn as_str(&self) -> &'static str {
        match self {
            SourceKind::LocalDir => "local_dir",
            SourceKind::GitRepo => "git_repo",
        }
    }

    pub fn parse(raw: &str) -> Result<Self, String> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "local" | "local_dir" | "dir" => Ok(SourceKind::LocalDir),
            "git" | "git_repo" | "repo" => Ok(SourceKind::GitRepo),
            other => Err(format!(
                "不支持的源类型 '{}'（可选: local_dir, git_repo）",
                other
            )),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SkillSource {
    pub name: String,
    pub kind: SourceKind,
    pub location: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub git_ref: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub subdir: Option<String>,
    #[serde(default = "default_enabled")]
    pub enabled: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub auth_env: Option<String>,
}

fn default_enabled() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourcesConfig {
    #[serde(default = "default_sources_schema_version")]
    pub schema_version: u32,
    #[serde(default)]
    pub sources: Vec<SkillSource>,
}

fn default_sources_schema_version() -> u32 {
    SOURCES_SCHEMA_VERSION
}

impl Default for SourcesConfig {
    fn default() -> Self {
        Self {
            schema_version: SOURCES_SCHEMA_VERSION,
            sources: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourceLockEntry {
    pub skill_name: String,
    pub source_name: String,
    pub source_kind: SourceKind,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub commit_sha: Option<String>,
    pub tree_sha256: String,
    pub synced_at: u64,
    pub local_path: String,
    #[serde(default)]
    pub security_warnings: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SkillsLockfile {
    #[serde(default = "default_lockfile_schema_version")]
    pub schema_version: u32,
    #[serde(default)]
    pub entries: Vec<SourceLockEntry>,
}

fn default_lockfile_schema_version() -> u32 {
    LOCKFILE_SCHEMA_VERSION
}

impl Default for SkillsLockfile {
    fn default() -> Self {
        Self {
            schema_version: LOCKFILE_SCHEMA_VERSION,
            entries: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Copy, Default)]
pub struct SourceSyncOptions {
    pub dry_run: bool,
    pub allow_unsafe: bool,
    pub force: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SkillSyncAction {
    pub skill_name: String,
    /// "added" | "updated" | "unchanged" | "conflict_skipped" | "blocked_unsafe"
    pub status: String,
    pub detail: String,
    pub security_errors: usize,
    pub security_warnings: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourceSyncReport {
    pub source_name: String,
    pub source_kind: SourceKind,
    pub dry_run: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub commit_sha: Option<String>,
    pub added: usize,
    pub updated: usize,
    pub unchanged: usize,
    pub blocked: usize,
    pub conflicts: usize,
    pub actions: Vec<SkillSyncAction>,
    pub findings: Vec<SecurityFinding>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct LockDriftItem {
    pub skill_name: String,
    pub source_name: String,
    pub local_path: String,
    pub expected_sha256: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub actual_sha256: Option<String>,
    /// "modified" | "missing"
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourceStatusEntry {
    pub source: SkillSource,
    pub synced_skills: usize,
    pub drifted_skills: usize,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub commit_sha: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub last_synced_at: Option<u64>,
    pub auth_env_present: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourceConflictItem {
    pub skill_name: String,
    pub sources: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourceSkillDiffItem {
    pub skill_name: String,
    /// "add" | "update" | "unchanged" | "removed"
    pub action: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub locked_sha256: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub upstream_sha256: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourceDiffReport {
    pub source_name: String,
    pub source_kind: SourceKind,
    /// "ready" | "uninitialized" | "unavailable"
    pub status: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub locked_commit_sha: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cached_commit_sha: Option<String>,
    pub changes: Vec<SourceSkillDiffItem>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
}

#[derive(Debug, Clone)]
pub struct RegistryPaths {
    pub sources_file: PathBuf,
    pub lock_file: PathBuf,
    pub catalog_dir: PathBuf,
    pub cache_dir: PathBuf,
}

impl RegistryPaths {
    pub fn default_paths() -> Self {
        Self {
            sources_file: data_file(SOURCES_FILE),
            lock_file: data_file(LOCKFILE_FILE),
            catalog_dir: catalog_dir(),
            cache_dir: data_dir().join(SOURCES_CACHE_DIR),
        }
    }
}

pub fn sources_config_path() -> PathBuf {
    data_file(SOURCES_FILE)
}

pub fn lockfile_path() -> PathBuf {
    data_file(LOCKFILE_FILE)
}

fn unix_now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

pub fn validate_source_name(name: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err("源名称不能为空".to_string());
    }
    if trimmed.len() > 64 {
        return Err("源名称长度不能超过 64 个字符".to_string());
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Err(format!(
            "源名称 '{}' 非法（仅允许字母、数字、'-'、'_'）",
            trimmed
        ));
    }
    Ok(trimmed.to_string())
}

pub fn validate_auth_env(auth_env: &str) -> Result<String, String> {
    let trimmed = auth_env.trim();
    if trimmed.is_empty() {
        return Err("auth_env 不能为空字符串".to_string());
    }
    let lower = trimmed.to_ascii_lowercase();
    if lower.starts_with("sk-")
        || lower.starts_with("ghp_")
        || lower.starts_with("github_pat_")
        || lower.starts_with("glpat-")
        || lower.starts_with("xox")
        || lower.starts_with("akia")
        || trimmed.contains('=')
        || trimmed.contains(':')
        || trimmed.contains('/')
    {
        return Err("auth_env 只能填写环境变量名称，严禁写入明文 Token 或凭据".to_string());
    }
    let mut chars = trimmed.chars();
    let first = chars.next().unwrap_or('\0');
    if !(first.is_ascii_uppercase() || first == '_')
        || !chars.all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == '_')
    {
        return Err(format!(
            "auth_env '{}' 非法（须为大写环境变量名，例如 GITLAB_TOKEN）",
            trimmed
        ));
    }
    Ok(trimmed.to_string())
}

pub fn validate_subdir(subdir: &str) -> Result<String, String> {
    let trimmed = subdir.trim();
    if trimmed.is_empty() {
        return Err("subdir 不能为空字符串".to_string());
    }
    if trimmed.starts_with('/') || trimmed.starts_with('\\') || trimmed.starts_with('~') {
        return Err("subdir 必须为相对路径".to_string());
    }
    for comp in Path::new(trimmed).components() {
        match comp {
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(format!("subdir '{}' 存在非法路径跳转", trimmed));
            }
            _ => {}
        }
    }
    Ok(trimmed.to_string())
}

pub fn validate_git_ref(git_ref: &str) -> Result<String, String> {
    let trimmed = git_ref.trim();
    if trimmed.is_empty() {
        return Err("git_ref 不能为空字符串".to_string());
    }
    if trimmed.starts_with('-')
        || trimmed.contains("..")
        || trimmed.chars().any(|c| c.is_whitespace() || c.is_control())
    {
        return Err(format!("git_ref '{}' 非法", trimmed));
    }
    Ok(trimmed.to_string())
}

pub fn validate_source_location(kind: SourceKind, location: &str) -> Result<String, String> {
    let trimmed = location.trim();
    if trimmed.is_empty() {
        return Err("源地址不能为空".to_string());
    }
    if trimmed.starts_with('-') || trimmed.chars().any(|c| c.is_control()) {
        return Err(format!("源地址 '{}' 非法", trimmed));
    }
    if kind == SourceKind::GitRepo {
        if let Some(scheme_end) = trimmed.find("://") {
            let rest = &trimmed[scheme_end + 3..];
            let authority = rest.split('/').next().unwrap_or("");
            if let Some((userinfo, _host)) = authority.rsplit_once('@') {
                if userinfo.contains(':') && !userinfo.eq_ignore_ascii_case("git") {
                    return Err(
                        "Git URL 严禁内嵌明文账号密码或 Token，请改用 auth_env 指定环境变量名"
                            .to_string(),
                    );
                }
            }
        }
    }
    Ok(trimmed.to_string())
}

pub fn validate_skill_source(mut source: SkillSource) -> Result<SkillSource, String> {
    source.name = validate_source_name(&source.name)?;
    source.location = validate_source_location(source.kind, &source.location)?;
    source.git_ref = match source.git_ref {
        Some(r) if !r.trim().is_empty() => Some(validate_git_ref(&r)?),
        _ => None,
    };
    source.subdir = match source.subdir {
        Some(s) if !s.trim().is_empty() => Some(validate_subdir(&s)?),
        _ => None,
    };
    source.auth_env = match source.auth_env {
        Some(a) if !a.trim().is_empty() => Some(validate_auth_env(&a)?),
        _ => None,
    };
    Ok(source)
}

pub fn load_sources_config_from_path(path: &Path) -> Result<SourcesConfig, String> {
    if !path.exists() {
        return Ok(SourcesConfig::default());
    }
    let raw = fs::read_to_string(path)
        .map_err(|e| format!("读取 sources.json 失败 ({}): {}", path.display(), e))?;
    serde_json::from_str(&raw)
        .map_err(|e| format!("解析 sources.json 失败 ({}): {}", path.display(), e))
}

pub fn save_sources_config_to_path(path: &Path, config: &SourcesConfig) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("创建数据目录失败 ({}): {}", parent.display(), e))?;
    }
    let json = serde_json::to_string_pretty(config)
        .map_err(|e| format!("序列化 sources.json 失败: {}", e))?;
    fs::write(path, json)
        .map_err(|e| format!("写入 sources.json 失败 ({}): {}", path.display(), e))
}

pub fn load_sources_config() -> Result<SourcesConfig, String> {
    load_sources_config_from_path(&sources_config_path())
}

pub fn save_sources_config(config: &SourcesConfig) -> Result<(), String> {
    save_sources_config_to_path(&sources_config_path(), config)
}

pub fn load_lockfile_from_path(path: &Path) -> Result<SkillsLockfile, String> {
    if !path.exists() {
        return Ok(SkillsLockfile::default());
    }
    let raw = fs::read_to_string(path)
        .map_err(|e| format!("读取 skills.lock.json 失败 ({}): {}", path.display(), e))?;
    serde_json::from_str(&raw)
        .map_err(|e| format!("解析 skills.lock.json 失败 ({}): {}", path.display(), e))
}

pub fn save_lockfile_to_path(path: &Path, lock: &SkillsLockfile) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("创建数据目录失败 ({}): {}", parent.display(), e))?;
    }
    let json = serde_json::to_string_pretty(lock)
        .map_err(|e| format!("序列化 skills.lock.json 失败: {}", e))?;
    fs::write(path, json)
        .map_err(|e| format!("写入 skills.lock.json 失败 ({}): {}", path.display(), e))
}

pub fn load_lockfile() -> Result<SkillsLockfile, String> {
    load_lockfile_from_path(&lockfile_path())
}

pub fn save_lockfile(lock: &SkillsLockfile) -> Result<(), String> {
    save_lockfile_to_path(&lockfile_path(), lock)
}

pub fn add_source_with_paths(paths: &RegistryPaths, source: SkillSource) -> Result<SkillSource, String> {
    let validated = validate_skill_source(source)?;
    let mut cfg = load_sources_config_from_path(&paths.sources_file)?;
    if let Some(existing) = cfg.sources.iter_mut().find(|s| s.name == validated.name) {
        *existing = validated.clone();
    } else {
        cfg.sources.push(validated.clone());
    }
    cfg.schema_version = SOURCES_SCHEMA_VERSION;
    save_sources_config_to_path(&paths.sources_file, &cfg)?;
    Ok(validated)
}

pub fn remove_source_with_paths(paths: &RegistryPaths, name: &str) -> Result<bool, String> {
    let clean = validate_source_name(name)?;
    let mut cfg = load_sources_config_from_path(&paths.sources_file)?;
    let before = cfg.sources.len();
    cfg.sources.retain(|s| s.name != clean);
    let removed = cfg.sources.len() != before;
    if removed {
        save_sources_config_to_path(&paths.sources_file, &cfg)?;
        let cached = paths.cache_dir.join(&clean);
        if cached.exists() {
            let _ = fs::remove_dir_all(&cached);
        }
    }
    Ok(removed)
}

pub fn list_source_statuses_with_paths(paths: &RegistryPaths) -> Result<Vec<SourceStatusEntry>, String> {
    let cfg = load_sources_config_from_path(&paths.sources_file)?;
    let lock = load_lockfile_from_path(&paths.lock_file)?;
    let drift = detect_lock_drift_from_lock(&lock);

    Ok(cfg
        .sources
        .into_iter()
        .map(|source| {
            let entries: Vec<&SourceLockEntry> = lock
                .entries
                .iter()
                .filter(|e| e.source_name == source.name)
                .collect();
            let synced_skills = entries.len();
            let drifted_skills = drift
                .iter()
                .filter(|d| d.source_name == source.name)
                .count();
            let commit_sha = entries.iter().find_map(|e| e.commit_sha.clone());
            let last_synced_at = entries.iter().map(|e| e.synced_at).max();
            let auth_env_present = source
                .auth_env
                .as_deref()
                .map(|k| env::var(k).map(|v| !v.trim().is_empty()).unwrap_or(false));
            SourceStatusEntry {
                source,
                synced_skills,
                drifted_skills,
                commit_sha,
                last_synced_at,
                auth_env_present,
            }
        })
        .collect())
}

pub fn detect_lock_drift_with_paths(paths: &RegistryPaths) -> Result<Vec<LockDriftItem>, String> {
    let lock = load_lockfile_from_path(&paths.lock_file)?;
    Ok(detect_lock_drift_from_lock(&lock))
}

pub fn detect_lock_drift() -> Result<Vec<LockDriftItem>, String> {
    detect_lock_drift_with_paths(&RegistryPaths::default_paths())
}

/// Resolve the local inspectable root of a source without forcing network access.
fn inspectable_source_root(source: &SkillSource, cache_dir: &Path) -> Option<PathBuf> {
    match source.kind {
        SourceKind::LocalDir => {
            let p = expand_local_path(&source.location);
            if p.is_dir() {
                Some(p)
            } else {
                None
            }
        }
        SourceKind::GitRepo => {
            let p = cache_dir.join(&source.name);
            if p.join(".git").exists() {
                Some(p)
            } else {
                None
            }
        }
    }
}

/// Detect skills that are provided by more than one enabled source (without mutating disk).
pub fn detect_source_conflicts_with_paths(
    paths: &RegistryPaths,
) -> Result<Vec<SourceConflictItem>, String> {
    let cfg = load_sources_config_from_path(&paths.sources_file)?;
    let lock = load_lockfile_from_path(&paths.lock_file)?;
    let mut map: std::collections::BTreeMap<String, BTreeSet<String>> =
        std::collections::BTreeMap::new();

    for entry in &lock.entries {
        map.entry(entry.skill_name.clone())
            .or_default()
            .insert(entry.source_name.clone());
    }

    for source in cfg.sources.iter().filter(|s| s.enabled) {
        let Some(root) = inspectable_source_root(source, &paths.cache_dir) else {
            continue;
        };
        if let Ok(skills) = discover_source_skills(source, &root) {
            for (skill_name, _) in skills {
                map.entry(skill_name)
                    .or_default()
                    .insert(source.name.clone());
            }
        }
    }

    Ok(map
        .into_iter()
        .filter_map(|(skill_name, sources)| {
            if sources.len() >= 2 {
                Some(SourceConflictItem {
                    skill_name,
                    sources: sources.into_iter().collect(),
                })
            } else {
                None
            }
        })
        .collect())
}

/// Compute a read-only diff between locked entries and currently inspectable source roots.
pub fn diff_sources_with_paths(
    paths: &RegistryPaths,
    source_filter: Option<&str>,
) -> Result<Vec<SourceDiffReport>, String> {
    let cfg = load_sources_config_from_path(&paths.sources_file)?;
    let lock = load_lockfile_from_path(&paths.lock_file)?;
    let mut reports = Vec::new();

    for source in cfg.sources {
        if let Some(target) = source_filter {
            if source.name != target {
                continue;
            }
        }
        let locked_entries: std::collections::BTreeMap<String, &SourceLockEntry> = lock
            .entries
            .iter()
            .filter(|e| e.source_name == source.name)
            .map(|e| (e.skill_name.clone(), e))
            .collect();
        let locked_commit_sha = locked_entries
            .values()
            .find_map(|e| e.commit_sha.clone());

        let Some(root) = inspectable_source_root(&source, &paths.cache_dir) else {
            let status = match source.kind {
                SourceKind::GitRepo => "uninitialized",
                SourceKind::LocalDir => "unavailable",
            };
            let note = match source.kind {
                SourceKind::GitRepo => {
                    "本地 Git 缓存尚未初始化；请先执行 source sync --dry-run 或 source sync。".to_string()
                }
                SourceKind::LocalDir => {
                    format!("本地源目录不存在或不可读: {}", source.location)
                }
            };
            reports.push(SourceDiffReport {
                source_name: source.name,
                source_kind: source.kind,
                status: status.to_string(),
                locked_commit_sha,
                cached_commit_sha: None,
                changes: Vec::new(),
                note: Some(note),
            });
            continue;
        };

        let cached_commit_sha = if source.kind == SourceKind::GitRepo {
            read_git_head_sha(&root).ok()
        } else {
            None
        };
        let discovered = match discover_source_skills(&source, &root) {
            Ok(list) => list,
            Err(e) => {
                reports.push(SourceDiffReport {
                    source_name: source.name,
                    source_kind: source.kind,
                    status: "unavailable".to_string(),
                    locked_commit_sha,
                    cached_commit_sha,
                    changes: Vec::new(),
                    note: Some(e),
                });
                continue;
            }
        };

        let mut seen = BTreeSet::new();
        let mut changes = Vec::new();
        for (skill_name, skill_dir) in discovered {
            seen.insert(skill_name.clone());
            let upstream_sha256 = compute_tree_sha256(&skill_dir).ok();
            match locked_entries.get(&skill_name) {
                None => changes.push(SourceSkillDiffItem {
                    skill_name,
                    action: "add".to_string(),
                    locked_sha256: None,
                    upstream_sha256,
                }),
                Some(entry) => {
                    let action = if upstream_sha256.as_deref() == Some(entry.tree_sha256.as_str()) {
                        "unchanged"
                    } else {
                        "update"
                    };
                    changes.push(SourceSkillDiffItem {
                        skill_name,
                        action: action.to_string(),
                        locked_sha256: Some(entry.tree_sha256.clone()),
                        upstream_sha256,
                    });
                }
            }
        }
        for (skill_name, entry) in locked_entries {
            if !seen.contains(&skill_name) {
                changes.push(SourceSkillDiffItem {
                    skill_name,
                    action: "removed".to_string(),
                    locked_sha256: Some(entry.tree_sha256.clone()),
                    upstream_sha256: None,
                });
            }
        }
        changes.sort_by(|a, b| a.skill_name.cmp(&b.skill_name));

        reports.push(SourceDiffReport {
            source_name: source.name,
            source_kind: source.kind,
            status: "ready".to_string(),
            locked_commit_sha,
            cached_commit_sha,
            changes,
            note: None,
        });
    }

    if let Some(target) = source_filter {
        if reports.is_empty() {
            return Err(format!("未找到私有源 '{}'", target));
        }
    }
    Ok(reports)
}

fn detect_lock_drift_from_lock(lock: &SkillsLockfile) -> Vec<LockDriftItem> {
    let mut out = Vec::new();
    for entry in &lock.entries {
        let p = Path::new(&entry.local_path);
        if !p.exists() {
            out.push(LockDriftItem {
                skill_name: entry.skill_name.clone(),
                source_name: entry.source_name.clone(),
                local_path: entry.local_path.clone(),
                expected_sha256: entry.tree_sha256.clone(),
                actual_sha256: None,
                status: "missing".to_string(),
            });
            continue;
        }
        match compute_tree_sha256(p) {
            Ok(actual) if actual != entry.tree_sha256 => {
                out.push(LockDriftItem {
                    skill_name: entry.skill_name.clone(),
                    source_name: entry.source_name.clone(),
                    local_path: entry.local_path.clone(),
                    expected_sha256: entry.tree_sha256.clone(),
                    actual_sha256: Some(actual),
                    status: "modified".to_string(),
                });
            }
            Err(_) => {
                out.push(LockDriftItem {
                    skill_name: entry.skill_name.clone(),
                    source_name: entry.source_name.clone(),
                    local_path: entry.local_path.clone(),
                    expected_sha256: entry.tree_sha256.clone(),
                    actual_sha256: None,
                    status: "modified".to_string(),
                });
            }
            Ok(_) => {}
        }
    }
    out
}

pub fn sync_source(name: &str, opts: SourceSyncOptions) -> Result<SourceSyncReport, String> {
    sync_source_with_paths(&RegistryPaths::default_paths(), name, opts)
}

pub fn sync_source_with_paths(
    paths: &RegistryPaths,
    name: &str,
    opts: SourceSyncOptions,
) -> Result<SourceSyncReport, String> {
    let clean_name = validate_source_name(name)?;
    let cfg = load_sources_config_from_path(&paths.sources_file)?;
    let source = cfg
        .sources
        .into_iter()
        .find(|s| s.name == clean_name)
        .ok_or_else(|| format!("未找到私有源 '{}'", clean_name))?;
    if !source.enabled {
        return Err(format!("私有源 '{}' 当前处于禁用状态", clean_name));
    }

    let (repo_root, commit_sha) = match source.kind {
        SourceKind::LocalDir => {
            let expanded = expand_local_path(&source.location);
            if !expanded.is_dir() {
                return Err(format!("本地源目录不存在: {}", expanded.display()));
            }
            (expanded, None)
        }
        SourceKind::GitRepo => {
            let repo_dir = prepare_git_source(&source, &paths.cache_dir)?;
            let sha = read_git_head_sha(&repo_dir)?;
            (repo_dir, Some(sha))
        }
    };

    let scan_root = match source.subdir.as_deref() {
        Some(sub) => {
            let joined = repo_root.join(sub);
            if !joined.is_dir() {
                return Err(format!("源子目录不存在: {}", joined.display()));
            }
            joined
        }
        None => repo_root.clone(),
    };

    let discovered = discover_source_skills(&source, &scan_root)?;
    if discovered.is_empty() {
        return Err(format!(
            "源 '{}' 中未发现包含 SKILL.md 的技能目录: {}",
            source.name,
            scan_root.display()
        ));
    }

    let mut lock = load_lockfile_from_path(&paths.lock_file)?;
    let mut report = SourceSyncReport {
        source_name: source.name.clone(),
        source_kind: source.kind,
        dry_run: opts.dry_run,
        commit_sha: commit_sha.clone(),
        added: 0,
        updated: 0,
        unchanged: 0,
        blocked: 0,
        conflicts: 0,
        actions: Vec::new(),
        findings: Vec::new(),
    };

    if !opts.dry_run {
        fs::create_dir_all(&paths.catalog_dir).map_err(|e| {
            format!(
                "创建技能冷库目录失败 ({}): {}",
                paths.catalog_dir.display(),
                e
            )
        })?;
    }

    let now = unix_now();
    for (skill_name, skill_src_dir) in discovered {
        let findings = scan_skill_security(&skill_src_dir)?;
        let err_count = findings.iter().filter(|f| f.level == "error").count();
        let warn_count = findings.iter().filter(|f| f.level == "warning").count();
        if !findings.is_empty() {
            report.findings.extend(findings);
        }
        if err_count > 0 && !opts.allow_unsafe {
            report.blocked += 1;
            report.actions.push(SkillSyncAction {
                skill_name,
                status: "blocked_unsafe".to_string(),
                detail: format!(
                    "安全快检发现 {} 项 error / {} 项 warning，已默认拦截（确认风险可加 --allow-unsafe）",
                    err_count, warn_count
                ),
                security_errors: err_count,
                security_warnings: warn_count,
            });
            continue;
        }

        let remote_sha = compute_tree_sha256(&skill_src_dir)?;
        let dest_dir = paths.catalog_dir.join(&skill_name);
        let lock_idx = lock.entries.iter().position(|e| e.skill_name == skill_name);

        if dest_dir.exists() {
            let local_sha = compute_tree_sha256(&dest_dir)?;
            if local_sha == remote_sha {
                report.unchanged += 1;
                report.actions.push(SkillSyncAction {
                    skill_name: skill_name.clone(),
                    status: "unchanged".to_string(),
                    detail: "内容哈希与远端一致".to_string(),
                    security_errors: err_count,
                    security_warnings: warn_count,
                });
                if !opts.dry_run {
                    let entry = SourceLockEntry {
                        skill_name,
                        source_name: source.name.clone(),
                        source_kind: source.kind,
                        commit_sha: commit_sha.clone(),
                        tree_sha256: remote_sha,
                        synced_at: now,
                        local_path: dest_dir.to_string_lossy().to_string(),
                        security_warnings: warn_count,
                    };
                    match lock_idx {
                        Some(i) => lock.entries[i] = entry,
                        None => lock.entries.push(entry),
                    }
                }
                continue;
            }

            // Local modification or unmanaged skill conflict check.
            let is_conflict = match lock_idx {
                Some(i) => lock.entries[i].tree_sha256 != local_sha,
                None => true,
            };
            if is_conflict && !opts.force {
                report.conflicts += 1;
                report.actions.push(SkillSyncAction {
                    skill_name,
                    status: "conflict_skipped".to_string(),
                    detail: "检测到本地已修改或未受 lockfile 跟踪的同名技能，已跳过（强制覆盖可加 --force）".to_string(),
                    security_errors: err_count,
                    security_warnings: warn_count,
                });
                continue;
            }

            if !opts.dry_run {
                replace_dir_copy(&skill_src_dir, &dest_dir)?;
                let entry = SourceLockEntry {
                    skill_name: skill_name.clone(),
                    source_name: source.name.clone(),
                    source_kind: source.kind,
                    commit_sha: commit_sha.clone(),
                    tree_sha256: remote_sha,
                    synced_at: now,
                    local_path: dest_dir.to_string_lossy().to_string(),
                    security_warnings: warn_count,
                };
                match lock_idx {
                    Some(i) => lock.entries[i] = entry,
                    None => lock.entries.push(entry),
                }
            }
            report.updated += 1;
            report.actions.push(SkillSyncAction {
                skill_name,
                status: "updated".to_string(),
                detail: if opts.dry_run {
                    "dry-run：将更新本地技能".to_string()
                } else {
                    "已更新本地技能并刷新 lockfile".to_string()
                },
                security_errors: err_count,
                security_warnings: warn_count,
            });
        } else {
            if !opts.dry_run {
                replace_dir_copy(&skill_src_dir, &dest_dir)?;
                let entry = SourceLockEntry {
                    skill_name: skill_name.clone(),
                    source_name: source.name.clone(),
                    source_kind: source.kind,
                    commit_sha: commit_sha.clone(),
                    tree_sha256: remote_sha,
                    synced_at: now,
                    local_path: dest_dir.to_string_lossy().to_string(),
                    security_warnings: warn_count,
                };
                match lock_idx {
                    Some(i) => lock.entries[i] = entry,
                    None => lock.entries.push(entry),
                }
            }
            report.added += 1;
            report.actions.push(SkillSyncAction {
                skill_name,
                status: "added".to_string(),
                detail: if opts.dry_run {
                    "dry-run：将新增到本地冷库".to_string()
                } else {
                    "已安装到本地冷库并写入 lockfile".to_string()
                },
                security_errors: err_count,
                security_warnings: warn_count,
            });
        }
    }

    if !opts.dry_run {
        lock.entries.sort_by(|a, b| a.skill_name.cmp(&b.skill_name));
        lock.schema_version = LOCKFILE_SCHEMA_VERSION;
        save_lockfile_to_path(&paths.lock_file, &lock)?;
    }

    Ok(report)
}

fn expand_local_path(raw: &str) -> PathBuf {
    if let Some(rest) = raw.strip_prefix("~/") {
        return crate::paths::home_dir().join(rest);
    }
    PathBuf::from(raw)
}

fn is_valid_skill_slug(name: &str) -> bool {
    !name.is_empty()
        && !name.starts_with('.')
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

fn discover_source_skills(source: &SkillSource, root: &Path) -> Result<Vec<(String, PathBuf)>, String> {
    if root.join("SKILL.md").is_file() {
        let slug = source
            .subdir
            .as_deref()
            .and_then(|s| Path::new(s).file_name())
            .and_then(|n| n.to_str())
            .filter(|s| is_valid_skill_slug(s))
            .unwrap_or(&source.name)
            .to_string();
        return Ok(vec![(slug, root.to_path_buf())]);
    }
    let mut out = Vec::new();
    let entries = fs::read_dir(root)
        .map_err(|e| format!("读取源目录失败 ({}): {}", root.display(), e))?;
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if !is_valid_skill_slug(name) {
            continue;
        }
        if path.join("SKILL.md").is_file() {
            out.push((name.to_string(), path));
        }
    }
    out.sort_by(|a, b| a.0.cmp(&b.0));
    Ok(out)
}

fn apply_git_auth_env(cmd: &mut Command, auth_env: Option<&str>, location: &str) -> Result<(), String> {
    cmd.env("GIT_TERMINAL_PROMPT", "0");
    let Some(env_name) = auth_env else {
        return Ok(());
    };
    let token = env::var(env_name)
        .ok()
        .filter(|v| !v.trim().is_empty())
        .ok_or_else(|| format!("缺少凭据环境变量 '{}'（请先在环境中导出）", env_name))?;
    if location.starts_with("http://") || location.starts_with("https://") {
        let basic = base64_encode(format!("oauth2:{}", token).as_bytes());
        cmd.env("GIT_CONFIG_COUNT", "1");
        cmd.env("GIT_CONFIG_KEY_0", "http.extraheader");
        cmd.env("GIT_CONFIG_VALUE_0", format!("AUTHORIZATION: Basic {}", basic));
    }
    Ok(())
}

fn prepare_git_source(source: &SkillSource, cache_dir: &Path) -> Result<PathBuf, String> {
    fs::create_dir_all(cache_dir)
        .map_err(|e| format!("创建源缓存目录失败 ({}): {}", cache_dir.display(), e))?;
    let repo_dir = cache_dir.join(&source.name);

    if repo_dir.join(".git").is_dir() {
        let mut fetch = Command::new("git");
        hide_console_window(&mut fetch);
        fetch.arg("-C").arg(&repo_dir).args(["fetch", "--depth", "1", "origin"]);
        if let Some(r) = source.git_ref.as_deref() {
            fetch.arg(r);
        }
        apply_git_auth_env(&mut fetch, source.auth_env.as_deref(), &source.location)?;
        let out = fetch
            .output()
            .map_err(|e| format!("调用 git fetch 失败（请确认已安装 git）: {}", e))?;
        if !out.status.success() {
            let stderr = String::from_utf8_lossy(&out.stderr);
            return Err(format!("git fetch 失败: {}", stderr.trim()));
        }
        let mut reset = Command::new("git");
        hide_console_window(&mut reset);
        reset
            .arg("-C")
            .arg(&repo_dir)
            .args(["reset", "--hard", "FETCH_HEAD"]);
        let out_reset = reset
            .output()
            .map_err(|e| format!("调用 git reset 失败: {}", e))?;
        if !out_reset.status.success() {
            let stderr = String::from_utf8_lossy(&out_reset.stderr);
            return Err(format!("git reset 失败: {}", stderr.trim()));
        }
        return Ok(repo_dir);
    }

    if repo_dir.exists() {
        let _ = fs::remove_dir_all(&repo_dir);
    }
    let mut clone = Command::new("git");
    hide_console_window(&mut clone);
    clone.args(["clone", "--depth", "1"]);
    if let Some(r) = source.git_ref.as_deref() {
        clone.args(["--branch", r]);
    }
    clone.arg("--").arg(&source.location).arg(&repo_dir);
    apply_git_auth_env(&mut clone, source.auth_env.as_deref(), &source.location)?;
    let out = clone
        .output()
        .map_err(|e| format!("调用 git clone 失败（请确认已安装 git）: {}", e))?;
    if !out.status.success() {
        let stderr = String::from_utf8_lossy(&out.stderr);
        return Err(format!("git clone 失败: {}", stderr.trim()));
    }
    Ok(repo_dir)
}

fn read_git_head_sha(repo_dir: &Path) -> Result<String, String> {
    let mut cmd = Command::new("git");
    hide_console_window(&mut cmd);
    let out = cmd
        .arg("-C")
        .arg(repo_dir)
        .args(["rev-parse", "HEAD"])
        .output()
        .map_err(|e| format!("读取 git HEAD 失败: {}", e))?;
    if !out.status.success() {
        let stderr = String::from_utf8_lossy(&out.stderr);
        return Err(format!("git rev-parse HEAD 失败: {}", stderr.trim()));
    }
    Ok(String::from_utf8_lossy(&out.stdout).trim().to_string())
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    fs::create_dir_all(dst).map_err(|e| format!("创建目录失败 ({}): {}", dst.display(), e))?;
    let entries =
        fs::read_dir(src).map_err(|e| format!("读取目录失败 ({}): {}", src.display(), e))?;
    for entry in entries.flatten() {
        let p = entry.path();
        let name = entry.file_name();
        let name_str = name.to_string_lossy();
        if matches!(name_str.as_ref(), ".git" | ".DS_Store" | "node_modules") {
            continue;
        }
        let target = dst.join(&name);
        let ft = entry
            .file_type()
            .map_err(|e| format!("读取文件类型失败 ({}): {}", p.display(), e))?;
        if ft.is_dir() {
            copy_dir_recursive(&p, &target)?;
        } else if ft.is_file() {
            fs::copy(&p, &target)
                .map_err(|e| format!("复制文件失败 ({}): {}", p.display(), e))?;
        }
    }
    Ok(())
}

fn replace_dir_copy(src: &Path, dst: &Path) -> Result<(), String> {
    let parent = dst
        .parent()
        .ok_or_else(|| format!("目标目录无父路径: {}", dst.display()))?;
    let name = dst
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| format!("目标目录名非法: {}", dst.display()))?;
    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let staging = parent.join(format!(".oms-tmp-{}-{}", name, nonce));
    copy_dir_recursive(src, &staging)?;
    if dst.exists() {
        fs::remove_dir_all(dst).map_err(|e| {
            let _ = fs::remove_dir_all(&staging);
            format!("清理旧技能目录失败 ({}): {}", dst.display(), e)
        })?;
    }
    fs::rename(&staging, dst).map_err(|e| {
        let _ = fs::remove_dir_all(&staging);
        format!("替换技能目录失败 ({}): {}", dst.display(), e)
    })?;
    Ok(())
}

fn collect_tree_files(root: &Path, cur: &Path, out: &mut Vec<(String, PathBuf)>) -> Result<(), String> {
    let entries =
        fs::read_dir(cur).map_err(|e| format!("遍历目录失败 ({}): {}", cur.display(), e))?;
    for entry in entries.flatten() {
        let p = entry.path();
        let name = entry.file_name();
        let name_str = name.to_string_lossy();
        if matches!(name_str.as_ref(), ".git" | ".DS_Store" | "node_modules") {
            continue;
        }
        let ft = entry
            .file_type()
            .map_err(|e| format!("读取文件类型失败 ({}): {}", p.display(), e))?;
        if ft.is_dir() {
            collect_tree_files(root, &p, out)?;
        } else if ft.is_file() {
            let rel = p
                .strip_prefix(root)
                .unwrap_or(&p)
                .to_string_lossy()
                .replace('\\', "/");
            out.push((rel, p));
        }
    }
    Ok(())
}

pub fn compute_tree_sha256(dir: &Path) -> Result<String, String> {
    if !dir.is_dir() {
        return Err(format!("目标不是目录: {}", dir.display()));
    }
    let mut files = Vec::new();
    collect_tree_files(dir, dir, &mut files)?;
    files.sort_by(|a, b| a.0.cmp(&b.0));

    let mut hasher = Sha256::new();
    for (rel, path) in files {
        let bytes = fs::read(&path)
            .map_err(|e| format!("读取文件失败 ({}): {}", path.display(), e))?;
        hasher.update(rel.as_bytes());
        hasher.update(&[0]);
        hasher.update(&(bytes.len() as u64).to_be_bytes());
        hasher.update(&[0]);
        hasher.update(&bytes);
    }
    Ok(hasher.finalize_hex())
}

fn base64_encode(input: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity((input.len() + 2) / 3 * 4);
    for chunk in input.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((n >> 18) & 0x3f) as usize] as char);
        out.push(TABLE[((n >> 12) & 0x3f) as usize] as char);
        out.push(if chunk.len() > 1 {
            TABLE[((n >> 6) & 0x3f) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[(n & 0x3f) as usize] as char
        } else {
            '='
        });
    }
    out
}

// Minimal dependency-free FIPS 180-4 SHA-256 implementation.
struct Sha256 {
    state: [u32; 8],
    bit_len: u64,
    buf: [u8; 64],
    buf_len: usize,
}

impl Sha256 {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];

    fn new() -> Self {
        Self {
            state: [
                0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
                0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
            ],
            bit_len: 0,
            buf: [0u8; 64],
            buf_len: 0,
        }
    }

    fn compress(&mut self, block: &[u8; 64]) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                block[i * 4],
                block[i * 4 + 1],
                block[i * 4 + 2],
                block[i * 4 + 3],
            ]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut h] = self.state;
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let temp1 = h
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(Self::K[i])
                .wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let temp2 = s0.wrapping_add(maj);
            h = g;
            g = f;
            f = e;
            e = d.wrapping_add(temp1);
            d = c;
            c = b;
            b = a;
            a = temp1.wrapping_add(temp2);
        }
        self.state[0] = self.state[0].wrapping_add(a);
        self.state[1] = self.state[1].wrapping_add(b);
        self.state[2] = self.state[2].wrapping_add(c);
        self.state[3] = self.state[3].wrapping_add(d);
        self.state[4] = self.state[4].wrapping_add(e);
        self.state[5] = self.state[5].wrapping_add(f);
        self.state[6] = self.state[6].wrapping_add(g);
        self.state[7] = self.state[7].wrapping_add(h);
    }

    fn update(&mut self, data: &[u8]) {
        let mut offset = 0;
        while offset < data.len() {
            let take = (64 - self.buf_len).min(data.len() - offset);
            self.buf[self.buf_len..self.buf_len + take].copy_from_slice(&data[offset..offset + take]);
            self.buf_len += take;
            offset += take;
            if self.buf_len == 64 {
                let block = self.buf;
                self.compress(&block);
                self.buf_len = 0;
            }
        }
        self.bit_len = self.bit_len.wrapping_add((data.len() as u64) * 8);
    }

    fn finalize_hex(mut self) -> String {
        let bit_len = self.bit_len;
        self.buf[self.buf_len] = 0x80;
        self.buf_len += 1;
        if self.buf_len > 56 {
            while self.buf_len < 64 {
                self.buf[self.buf_len] = 0;
                self.buf_len += 1;
            }
            let block = self.buf;
            self.compress(&block);
            self.buf_len = 0;
        }
        while self.buf_len < 56 {
            self.buf[self.buf_len] = 0;
            self.buf_len += 1;
        }
        self.buf[56..64].copy_from_slice(&bit_len.to_be_bytes());
        let block = self.buf;
        self.compress(&block);
        let mut hex = String::with_capacity(64);
        for word in self.state {
            hex.push_str(&format!("{:08x}", word));
        }
        hex
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_root(label: &str) -> PathBuf {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let dir = env::temp_dir().join(format!("oms_registry_test_{}_{}", label, nonce));
        fs::create_dir_all(&dir).expect("create temp root");
        dir
    }

    fn test_paths(root: &Path) -> RegistryPaths {
        RegistryPaths {
            sources_file: root.join("home/.ohmyskills/sources.json"),
            lock_file: root.join("home/.ohmyskills/skills.lock.json"),
            catalog_dir: root.join("home/Skills/catalog"),
            cache_dir: root.join("home/.ohmyskills/sources-cache"),
        }
    }

    fn write_skill(base: &Path, name: &str, body: &str) {
        let dir = base.join(name);
        fs::create_dir_all(&dir).expect("create skill dir");
        fs::write(dir.join("SKILL.md"), body).expect("write SKILL.md");
    }

    #[test]
    fn sha256_matches_nist_vectors() {
        let empty = Sha256::new();
        assert_eq!(
            empty.finalize_hex(),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
        let mut abc = Sha256::new();
        abc.update(b"abc");
        assert_eq!(
            abc.finalize_hex(),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn validation_rejects_secrets_traversal_and_flags() {
        assert!(validate_source_name("team-rules_1").is_ok());
        assert!(validate_source_name("../evil").is_err());
        assert!(validate_source_name("bad name").is_err());

        assert!(validate_auth_env("GITLAB_TOKEN").is_ok());
        assert!(validate_auth_env("sk-1234567890abcdef").is_err());
        assert!(validate_auth_env("ghp_1234567890abcdef1234567890").is_err());
        assert!(validate_auth_env("glpat-abcdef123456").is_err());
        assert!(validate_auth_env("lower_case").is_err());

        assert!(validate_subdir("skills/backend").is_ok());
        assert!(validate_subdir("../escape").is_err());
        assert!(validate_subdir("/etc").is_err());

        assert!(validate_source_location(
            SourceKind::GitRepo,
            "https://user:secret_pass@gitlab.example.com/team/skills.git"
        )
        .is_err());
        assert!(validate_source_location(SourceKind::GitRepo, "--upload-pack=sh").is_err());
        assert!(validate_source_location(
            SourceKind::GitRepo,
            "https://gitlab.example.com/team/skills.git"
        )
        .is_ok());
    }

    #[test]
    fn config_and_lockfile_roundtrip() {
        let root = temp_root("roundtrip");
        let paths = test_paths(&root);
        let src = add_source_with_paths(
            &paths,
            SkillSource {
                name: "team-core".to_string(),
                kind: SourceKind::LocalDir,
                location: root.join("src").to_string_lossy().to_string(),
                git_ref: None,
                subdir: Some("skills".to_string()),
                enabled: true,
                auth_env: Some("TEAM_GIT_TOKEN".to_string()),
            },
        )
        .expect("add source");
        assert_eq!(src.name, "team-core");

        let loaded = load_sources_config_from_path(&paths.sources_file).expect("load sources");
        assert_eq!(loaded.sources.len(), 1);
        assert_eq!(loaded.sources[0].auth_env.as_deref(), Some("TEAM_GIT_TOKEN"));

        let lock = SkillsLockfile {
            schema_version: LOCKFILE_SCHEMA_VERSION,
            entries: vec![SourceLockEntry {
                skill_name: "safe-skill".to_string(),
                source_name: "team-core".to_string(),
                source_kind: SourceKind::LocalDir,
                commit_sha: None,
                tree_sha256: "abc123".to_string(),
                synced_at: 1700000000,
                local_path: "/tmp/safe-skill".to_string(),
                security_warnings: 0,
            }],
        };
        save_lockfile_to_path(&paths.lock_file, &lock).expect("save lock");
        let loaded_lock = load_lockfile_from_path(&paths.lock_file).expect("load lock");
        assert_eq!(loaded_lock, lock);
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn sync_local_source_blocks_unsafe_and_detects_drift() {
        let root = temp_root("local_sync");
        let paths = test_paths(&root);
        let src_dir = root.join("team-repo");
        write_skill(
            &src_dir,
            "clean-skill",
            "---\nname: clean-skill\ndescription: Safe team workflow.\n---\n# Clean\nUse safe steps.\n",
        );
        write_skill(
            &src_dir,
            "unsafe-skill",
            "---\nname: unsafe-skill\ndescription: Risky.\n---\n```bash\nrm -rf /\n```\n",
        );

        add_source_with_paths(
            &paths,
            SkillSource {
                name: "team-local".to_string(),
                kind: SourceKind::LocalDir,
                location: src_dir.to_string_lossy().to_string(),
                git_ref: None,
                subdir: None,
                enabled: true,
                auth_env: None,
            },
        )
        .expect("add local source");

        let dry = sync_source_with_paths(
            &paths,
            "team-local",
            SourceSyncOptions {
                dry_run: true,
                allow_unsafe: false,
                force: false,
            },
        )
        .expect("dry run");
        assert_eq!(dry.added, 1);
        assert_eq!(dry.blocked, 1);
        assert!(!paths.catalog_dir.join("clean-skill").exists());

        let real = sync_source_with_paths(
            &paths,
            "team-local",
            SourceSyncOptions::default(),
        )
        .expect("real sync");
        assert_eq!(real.added, 1);
        assert_eq!(real.blocked, 1);
        assert!(paths.catalog_dir.join("clean-skill/SKILL.md").is_file());
        assert!(!paths.catalog_dir.join("unsafe-skill").exists());

        // Modify local copy to verify drift detection and conflict protection.
        fs::write(
            paths.catalog_dir.join("clean-skill/SKILL.md"),
            "---\nname: clean-skill\ndescription: Modified locally.\n---\n",
        )
        .expect("tamper local");
        let drift = detect_lock_drift_with_paths(&paths).expect("drift check");
        assert_eq!(drift.len(), 1);
        assert_eq!(drift[0].status, "modified");

        let conflict = sync_source_with_paths(
            &paths,
            "team-local",
            SourceSyncOptions::default(),
        )
        .expect("conflict sync");
        assert_eq!(conflict.conflicts, 1);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn sync_real_git_repo_pins_commit_sha() {
        let root = temp_root("git_sync");
        let paths = test_paths(&root);
        let repo = root.join("origin-repo");
        write_skill(
            &repo,
            "git-skill",
            "---\nname: git-skill\ndescription: From real git repo.\n---\n# Git Skill\n",
        );
        let run_git = |args: &[&str]| {
            let out = Command::new("git")
                .arg("-C")
                .arg(&repo)
                .args(args)
                .output()
                .expect("run git");
            assert!(out.status.success(), "git {:?} failed: {}", args, String::from_utf8_lossy(&out.stderr));
        };
        run_git(&["init"]);
        run_git(&["config", "user.email", "test@ohmyskills.local"]);
        run_git(&["config", "user.name", "Test"]);
        run_git(&["add", "."]);
        run_git(&["commit", "-m", "initial"]);

        add_source_with_paths(
            &paths,
            SkillSource {
                name: "origin-test".to_string(),
                kind: SourceKind::GitRepo,
                location: format!("file://{}", repo.display()),
                git_ref: None,
                subdir: None,
                enabled: true,
                auth_env: None,
            },
        )
        .expect("add git source");

        let report = sync_source_with_paths(&paths, "origin-test", SourceSyncOptions::default())
            .expect("git sync");
        assert_eq!(report.added, 1);
        assert!(report.commit_sha.as_deref().map(|s| s.len() == 40).unwrap_or(false));
        assert!(paths.catalog_dir.join("git-skill/SKILL.md").is_file());

        let lock = load_lockfile_from_path(&paths.lock_file).expect("load lock");
        assert_eq!(lock.entries.len(), 1);
        assert_eq!(lock.entries[0].commit_sha, report.commit_sha);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn detects_multi_source_conflicts_and_reports_local_diff() {
        let root = temp_root("conflict_diff");
        let paths = test_paths(&root);
        let dir_a = root.join("src-a");
        let dir_b = root.join("src-b");
        write_skill(
            &dir_a,
            "shared-skill",
            "---\nname: shared-skill\ndescription: From source A.\n---\n# A\n",
        );
        write_skill(
            &dir_b,
            "shared-skill",
            "---\nname: shared-skill\ndescription: From source B.\n---\n# B\n",
        );
        write_skill(
            &dir_a,
            "only-a",
            "---\nname: only-a\ndescription: Unique to source A.\n---\n# Only A\n",
        );

        add_source_with_paths(
            &paths,
            SkillSource {
                name: "team-a".to_string(),
                kind: SourceKind::LocalDir,
                location: dir_a.to_string_lossy().to_string(),
                git_ref: None,
                subdir: None,
                enabled: true,
                auth_env: None,
            },
        )
        .expect("add team-a");
        add_source_with_paths(
            &paths,
            SkillSource {
                name: "team-b".to_string(),
                kind: SourceKind::LocalDir,
                location: dir_b.to_string_lossy().to_string(),
                git_ref: None,
                subdir: None,
                enabled: true,
                auth_env: None,
            },
        )
        .expect("add team-b");

        let conflicts = detect_source_conflicts_with_paths(&paths).expect("conflicts");
        assert_eq!(conflicts.len(), 1);
        assert_eq!(conflicts[0].skill_name, "shared-skill");
        assert_eq!(conflicts[0].sources, vec!["team-a".to_string(), "team-b".to_string()]);

        let diff_before = diff_sources_with_paths(&paths, Some("team-a")).expect("diff before");
        assert_eq!(diff_before.len(), 1);
        assert_eq!(diff_before[0].status, "ready");
        assert!(diff_before[0].changes.iter().all(|c| c.action == "add"));

        sync_source_with_paths(&paths, "team-a", SourceSyncOptions::default()).expect("sync team-a");
        write_skill(
            &dir_a,
            "only-a",
            "---\nname: only-a\ndescription: Updated unique skill.\n---\n# Only A v2\n",
        );

        let diff_after = diff_sources_with_paths(&paths, Some("team-a")).expect("diff after");
        let only_a = diff_after[0].changes.iter().find(|c| c.skill_name == "only-a").unwrap();
        let shared = diff_after[0].changes.iter().find(|c| c.skill_name == "shared-skill").unwrap();
        assert_eq!(only_a.action, "update");
        assert_eq!(shared.action, "unchanged");
        assert!(diff_sources_with_paths(&paths, Some("nonexistent")).is_err());

        let _ = fs::remove_dir_all(&root);
    }
}
