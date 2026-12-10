//! 多编辑器全局技能目录自动同步 (skillsync)
//!
//! 冷库里的技能是唯一真身，各个 AI 编辑器/助手（WorkBuddy、DeepSeek、Doubao、
//! Codex、Claude、Antigravity）只在其全局技能目录里持有一个指向真身的绝对软链。
//! 本模块负责：
//!
//! 1. 扫描源目录（`~/Skills/catalog`、`~/Skills` 根、`~/.agents/skills`）收集技能真身；
//! 2. 对每个目标端做三态比对（缺链 → 建链、悬空链 → 重建、正常链 → 跳过）；
//! 3. 目标端的实体目录一律视为独立安装，只报告不覆盖、不删除；
//! 4. 删除前（失效链 / 指向不存在目标）先把旧链接备份到 `~/.ohmyskills/backups/`；
//! 5. 同步后回读校验，结果写入 `~/.ohmyskills/sync_report.json`。

use crate::catalog::{dirs_home, get_ohmyskills_dir};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

/// 源目录中的技能条目：目录（含 SKILL.md 或至少一个 `.md`）或松散 `.md` 文件。
#[derive(Debug, Clone)]
pub struct SourceSkill {
    pub name: String,
    pub path: PathBuf,
    /// 平台托管技能（kymo-* 等）：冷库副本不向各端分发，交由平台自行注册。
    pub platform_managed: bool,
}

/// 单个编辑器端的全局技能目录。
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditorTarget {
    pub id: String,
    pub name: String,
    pub dir: PathBuf,
    pub note: String,
    #[serde(default)]
    pub default_enabled: bool,
}

/// 一个技能在一个端上的处理结果。
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncEntry {
    pub name: String,
    pub source: String,
    /// linked | repaired | kept | backed_up_skip | conflict | missing_source
    pub status: String,
    #[serde(default)]
    pub detail: String,
}

/// 单个端的同步报告。
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditorReport {
    pub id: String,
    pub name: String,
    pub dir: String,
    pub note: String,
    pub created: usize,
    pub repaired: usize,
    pub kept: usize,
    pub conflicts: usize,
    pub skipped: usize,
    #[serde(default)]
    pub entries: Vec<SyncEntry>,
}

/// 全量同步报告。
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct SyncReport {
    pub updated_at: String,
    pub dry_run: bool,
    #[serde(default)]
    pub sources: Vec<String>,
    #[serde(default)]
    pub editors: Vec<EditorReport>,
    #[serde(default)]
    pub warnings: Vec<String>,
}

impl SyncReport {
    pub fn total_created(&self) -> usize {
        self.editors.iter().map(|e| e.created).sum()
    }
    pub fn total_repaired(&self) -> usize {
        self.editors.iter().map(|e| e.repaired).sum()
    }
    pub fn total_kept(&self) -> usize {
        self.editors.iter().map(|e| e.kept).sum()
    }
    pub fn total_conflicts(&self) -> usize {
        self.editors.iter().map(|e| e.conflicts).sum()
    }
}

pub fn get_sync_report_path() -> PathBuf {
    get_ohmyskills_dir().join("sync_report.json")
}

pub fn get_backup_dir() -> PathBuf {
    get_ohmyskills_dir().join("backups")
}

pub fn unix_ts() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}

fn path_string(p: &Path) -> String {
    p.to_string_lossy().to_string()
}

/// 九个编辑器端的全局技能目录。
///
/// 目录约定均按本机真实安装路径固定：DeepSeek Harness 实测只发现
/// `~/.agents/skills`；Antigravity 从 `~/.gemini/config/skills` 读取（该目录为
/// 自定义目录，内置技能仍在 `~/.gemini/antigravity/builtin/skills`，不会被清理）；
/// Qoder CN 使用 `~/.qoder-cn/skills`（非 `~/.qoder`）；千问办公使用 `~/.qwenworkcn/skills`
/// （非 `~/.qwen`，且保留内置实体目录不覆盖）；VS Code / Copilot 使用 `~/.copilot/skills`。
pub fn default_targets() -> Vec<EditorTarget> {
    let home = dirs_home();
    vec![
        EditorTarget {
            id: "cursor".into(),
            name: "Cursor".into(),
            dir: home.join(".cursor").join("skills"),
            note: "Cursor 全局技能".into(),
            default_enabled: true,
        },
        EditorTarget {
            id: "claude".into(),
            name: "Claude".into(),
            dir: home.join(".claude").join("skills"),
            note: "Claude Code 全局技能".into(),
            default_enabled: true,
        },
        EditorTarget {
            id: "codex".into(),
            name: "Codex".into(),
            dir: home.join(".codex").join("skills"),
            note: "OpenAI Codex 全局技能".into(),
            default_enabled: true,
        },
        EditorTarget {
            id: "antigravity".into(),
            name: "Antigravity".into(),
            dir: home.join(".gemini").join("config").join("skills"),
            note: "Google Antigravity 全局自定义技能".into(),
            default_enabled: true,
        },
        EditorTarget {
            id: "copilot".into(),
            name: "VS Code / Copilot".into(),
            dir: home.join(".copilot").join("skills"),
            note: "VS Code / GitHub Copilot 全局技能".into(),
            default_enabled: false,
        },
        EditorTarget {
            id: "deepseek".into(),
            name: "DeepSeek Harness".into(),
            dir: home.join(".agents").join("skills"),
            note: "DeepSeek Harness 全局技能目录".into(),
            default_enabled: false,
        },
        EditorTarget {
            id: "qoder-cn".into(),
            name: "Qoder CN".into(),
            dir: home.join(".qoder-cn").join("skills"),
            note: "Qoder CN 全局技能".into(),
            default_enabled: false,
        },
        EditorTarget {
            id: "workbuddy".into(),
            name: "WorkBuddy".into(),
            dir: home.join(".workbuddy").join("skills"),
            note: "WorkBuddy 全局技能".into(),
            default_enabled: false,
        },
        EditorTarget {
            id: "doubao".into(),
            name: "Doubao".into(),
            dir: home.join(".doubao").join("skills"),
            note: "Doubao 全局技能".into(),
            default_enabled: false,
        },
        EditorTarget {
            id: "qwenworkcn".into(),
            name: "QwenWorkCN".into(),
            dir: home.join(".qwenworkcn").join("skills"),
            note: "千问办公全局技能".into(),
            default_enabled: false,
        },
    ]
}

/// 默认源目录，支持通过 `OHMYSKILLS_SOURCES` 环境变量覆盖（冒号分隔）。
pub fn default_sources() -> Vec<PathBuf> {
    if let Ok(raw) = std::env::var("OHMYSKILLS_SOURCES") {
        let custom: Vec<PathBuf> = std::env::split_paths(&raw)
            .filter(|p| !p.as_os_str().is_empty())
            .collect();
        if !custom.is_empty() {
            return custom;
        }
    }
    let home = dirs_home();
    vec![
        home.join("Skills").join("catalog"),
        home.join("Skills"),
        home.join(".agents").join("skills"),
    ]
}

/// 平台托管技能前缀：`kymo-*`、`test-cli-full-demo-skill` 由 Kymo 平台自己安装并
/// 指向 `~/.kymo/skills/*`，冷库里的同名副本只是打包产物，不能覆盖平台注册，否则会把
/// 平台的版本路由成冷库副本。
const PLATFORM_MANAGED_NAMES: [&str; 1] = ["kymo"];
const PLATFORM_MANAGED_PREFIXES: [&str; 2] = ["kymo-", "test-cli-"];

pub fn is_platform_managed(name: &str) -> bool {
    let lower = name.to_lowercase();
    PLATFORM_MANAGED_NAMES.contains(&lower.as_str())
        || PLATFORM_MANAGED_PREFIXES.iter().any(|p| lower.starts_with(p))
}

/// 不属于技能自身、扫描时必须跳过的目录/文件名。
fn is_ignored_name(name: &str) -> bool {
    matches!(
        name,
        "catalog"
            | ".DS_Store"
            | ".system"
            | ".archive"
            | ".git"
            | ".planning"
            | ".ohmyskills"
            | ".skills"
            | "node_modules"
            | "target"
            | "dist"
    ) || name.ends_with(".bak")
        || name.contains(".bak.")
        || name.starts_with('.')
}

fn dir_has_markdown(dir: &Path) -> bool {
    let mut stack = vec![dir.to_path_buf()];
    let mut visited = 0usize;
    while let Some(current) = stack.pop() {
        let entries = match fs::read_dir(&current) {
            Ok(e) => e,
            Err(_) => continue,
        };
        for entry in entries.flatten() {
            visited += 1;
            if visited > 4000 {
                return true;
            }
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().to_string();
            if name == ".git" || name == "node_modules" {
                continue;
            }
            if path.is_dir() {
                stack.push(path);
            } else if path.extension().map_or(false, |ext| ext == "md") {
                return true;
            }
        }
    }
    false
}

fn is_skill_dir(path: &Path) -> bool {
    let has_skill_md = path.join("SKILL.md").exists();
    has_skill_md || dir_has_markdown(path)
}

/// 扫描某个源目录下的一级条目，返回技能真身列表。
fn scan_source_dir(dir: &Path, out: &mut Vec<SourceSkill>, warnings: &mut Vec<String>) {
    let entries = match fs::read_dir(dir) {
        Ok(e) => e,
        Err(e) if e.kind() == ErrorKind::NotFound => return,
        Err(e) => {
            warnings.push(format!("源目录不可读 {}: {}", path_string(dir), e));
            return;
        }
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if is_ignored_name(&name) {
            continue;
        }
        let meta = match fs::metadata(&path) {
            Ok(m) => m,
            Err(_) => continue,
        };
        if meta.is_dir() {
            if is_skill_dir(&path) {
                out.push(SourceSkill {
                    platform_managed: is_platform_managed(&name),
                    name,
                    path,
                });
            }
        } else if meta.is_file() && path.extension().map_or(false, |ext| ext == "md") {
            let stem = path
                .file_stem()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_else(|| name.clone());
            if !is_ignored_name(&stem) {
                out.push(SourceSkill {
                    platform_managed: is_platform_managed(&stem),
                    name: stem,
                    path,
                });
            }
        }
    }
}

/// 合并三个源目录，同名技能以先出现的为准，后者记遮蔽告警。
pub fn collect_sources(sources: &[PathBuf]) -> (Vec<SourceSkill>, Vec<String>) {
    let mut all = Vec::new();
    let mut warnings = Vec::new();
    let mut seen: HashMap<String, String> = HashMap::new();
    for dir in sources {
        let mut items = Vec::new();
        scan_source_dir(dir, &mut items, &mut warnings);
        items.sort_by(|a, b| a.name.cmp(&b.name));
        for item in items {
            if let Some(prev) = seen.get(&item.name) {
                warnings.push(format!(
                    "同名技能 [{}] 以 {} 为准，{} 中的副本被忽略",
                    item.name,
                    prev,
                    path_string(&item.path)
                ));
                continue;
            }
            seen.insert(item.name.clone(), path_string(&item.path));
            all.push(item);
        }
    }
    all.sort_by(|a, b| a.name.cmp(&b.name));
    (all, warnings)
}

/// 把将被删除的旧链接备份到 `~/.ohmyskills/backups/<editor>/<ts>/<name>.link`。
fn backup_link(editor_id: &str, dest: &Path, previous: &str) -> std::io::Result<PathBuf> {
    let backup_dir = get_backup_dir().join(editor_id).join(unix_ts().to_string());
    fs::create_dir_all(&backup_dir)?;
    let name = dest
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "unknown".to_string());
    let file = backup_dir.join(format!("{}.link", name));
    fs::write(&file, format!("{}\n", previous))?;
    Ok(file)
}

/// 目标目录在 dry-run 下也不存在的端，只报告将创建。
fn link_one(
    skill: &SourceSkill,
    target: &EditorTarget,
    dry_run: bool,
    report: &mut EditorReport,
) {
    let dest = target.dir.join(&skill.name);
    let entry_detail = |status: &str, detail: String, report: &mut EditorReport| {
        report.entries.push(SyncEntry {
            name: skill.name.clone(),
            source: path_string(&skill.path),
            status: status.to_string(),
            detail,
        });
    };

    match fs::symlink_metadata(&dest) {
        Ok(meta) => {
            if meta.file_type().is_symlink() {
                let current = fs::read_link(&dest).unwrap_or_default();
                if current == skill.path && fs::metadata(&dest).is_ok() {
                    report.kept += 1;
                    entry_detail("kept", "链接已正确，无需处理".into(), report);
                    return;
                }
                if current != skill.path
                    && path_string(&current).contains("/.kymo/")
                    && fs::metadata(&dest).is_ok()
                {
                    report.conflicts += 1;
                    entry_detail(
                        "platform_kept",
                        format!(
                            "已由 Kymo 平台注册（{}），保留平台版本不覆盖",
                            path_string(&current)
                        ),
                        report,
                    );
                    return;
                }
                // 悬空链（真身 relocate/删除）或指向别处：先备份再重建。
                let reason = if fs::metadata(&dest).is_err() {
                    format!("悬空链接 -> {}", path_string(&current))
                } else {
                    format!("链接指向他处 -> {}", path_string(&current))
                };
                if dry_run {
                    report.repaired += 1;
                    entry_detail("repaired", format!("[dry-run] {}", reason), report);
                    return;
                }
                let pre_delete = if fs::metadata(&dest).is_err() {
                    // 悬空链：确认旧目标真的不存在才允许删除。
                    let old_target = if current.is_absolute() {
                        current.clone()
                    } else {
                        target.dir.join(&current)
                    };
                    if fs::metadata(&old_target).is_ok() {
                        report.skipped += 1;
                        entry_detail(
                            "backed_up_skip",
                            format!("旧目标仍存在，保守跳过：{}", reason),
                            report,
                        );
                        return;
                    }
                    Some(path_string(&old_target))
                } else {
                    Some(path_string(&current))
                };
                if let Some(prev) = pre_delete {
                    if let Err(e) = backup_link(&target.id, &dest, &prev) {
                        report.skipped += 1;
                        entry_detail("backed_up_skip", format!("备份失败跳过: {}", e), report);
                        return;
                    }
                }
                let _ = fs::remove_file(&dest);
                if fs::create_dir_all(&target.dir).is_err() || symlink(&skill.path, &dest).is_err() {
                    report.skipped += 1;
                    entry_detail("backed_up_skip", format!("重建链接失败: {}", reason), report);
                    return;
                }
                report.repaired += 1;
                entry_detail("repaired", format!("已重建（{}）", reason), report);
                return;
            }
            // 实体目录/实体文件：视为独立安装，不覆盖、不删除。
            report.conflicts += 1;
            entry_detail(
                "conflict",
                format!(
                    "目标端已存在实体{}，视为独立安装，保留不动",
                    if meta.is_dir() { "目录" } else { "文件" }
                ),
                report,
            );
        }
        Err(_) => {
            if dry_run {
                report.created += 1;
                entry_detail("linked", "[dry-run] 将新建链接".into(), report);
                return;
            }
            if let Err(e) = fs::create_dir_all(&target.dir).and_then(|_| symlink(&skill.path, &dest)) {
                report.skipped += 1;
                entry_detail("backed_up_skip", format!("建链失败: {}", e), report);
                return;
            }
            report.created += 1;
            entry_detail("linked", "已新建链接".into(), report);
        }
    }
}

#[cfg(unix)]
fn symlink(src: &Path, dest: &Path) -> std::io::Result<()> {
    std::os::unix::fs::symlink(src, dest)
}

#[cfg(windows)]
fn symlink(src: &Path, dest: &Path) -> std::io::Result<()> {
    std::os::windows::fs::symlink_dir(src, dest)
}

/// 回读校验：逐个确认目标端链接可解析到真身。
fn verify_target(target: &EditorTarget) -> (usize, Vec<String>) {
    let mut ok = 0usize;
    let mut broken = Vec::new();
    let entries = match fs::read_dir(&target.dir) {
        Ok(e) => e,
        Err(_) => return (0, Vec::new()),
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if is_ignored_name(&name) {
            continue;
        }
        let meta = match fs::symlink_metadata(&path) {
            Ok(m) => m,
            Err(_) => continue,
        };
        if meta.file_type().is_symlink() {
            if fs::metadata(&path).is_ok() {
                ok += 1;
            } else {
                broken.push(name);
            }
        }
    }
    (ok, broken)
}

/// 核心流程：扫描源 → 逐端三态处理 → 回读校验 → 落 sync_report.json。
pub fn run_sync(dry_run: bool, only: Option<&[String]>, quiet: bool) -> std::io::Result<SyncReport> {
    let sources = default_sources();
    let (skills, mut warnings) = collect_sources(&sources);

    let mut targets = default_targets();
    if let Some(filter) = only {
        let wanted: Vec<String> = filter.iter().map(|s| s.to_lowercase()).collect();
        if !wanted.iter().any(|w| w == "all") {
            targets.retain(|t| wanted.contains(&t.id) || wanted.contains(&t.name.to_lowercase()));
        }
        if targets.is_empty() {
            return Err(std::io::Error::new(
                ErrorKind::InvalidInput,
                format!("未匹配到任何编辑器端: {:?}", filter),
            ));
        }
    } else {
        targets.retain(|t| t.default_enabled);
    }

    if skills.is_empty() {
        warnings.push("未扫描到任何技能真身，请检查源目录".into());
    }

    let mut report = SyncReport {
        updated_at: crate::scanner::format_unix_timestamp(unix_ts() as i64),
        dry_run,
        sources: sources.iter().map(|p| path_string(p)).collect(),
        editors: Vec::new(),
        warnings: Vec::new(),
    };

    for target in &targets {
        let mut editor_report = EditorReport {
            id: target.id.clone(),
            name: target.name.clone(),
            dir: path_string(&target.dir),
            note: target.note.clone(),
            created: 0,
            repaired: 0,
            kept: 0,
            conflicts: 0,
            skipped: 0,
            entries: Vec::new(),
        };
        for skill in &skills {
            if skill.platform_managed && target.dir.join(&skill.name).exists() {
                editor_report.skipped += 1;
                editor_report.entries.push(SyncEntry {
                    name: skill.name.clone(),
                    source: path_string(&skill.path),
                    status: "platform_skipped".into(),
                    detail: "平台托管技能已由 Kymo 注册，冷库副本不分发".into(),
                });
                continue;
            }
            link_one(skill, target, dry_run, &mut editor_report);
        }
        if !dry_run {
            let (ok, broken) = verify_target(target);
            for name in broken {
                warnings.push(format!("[{}] 校验发现悬空链接: {}", target.id, name));
            }
            if ok > 0 || editor_report.created > 0 || editor_report.repaired > 0 {
                // 回读通过数仅作信息记录
                editor_report
                    .entries
                    .push(SyncEntry {
                        name: "__verify__".into(),
                        source: String::new(),
                        status: "kept".into(),
                        detail: format!("回读校验: {} 个链接可解析", ok),
                    });
            }
        }
        if !quiet {
            println!(
                "  - {} [{}]: 新建 {} / 重建 {} / 已存在 {} / 冲突保留 {} / 跳过 {}  ({})",
                editor_report.name,
                editor_report.id,
                editor_report.created,
                editor_report.repaired,
                editor_report.kept,
                editor_report.conflicts,
                editor_report.skipped,
                editor_report.dir
            );
        }
        report.editors.push(editor_report);
    }

    report.warnings = warnings;
    if !dry_run {
        let path = get_sync_report_path();
        if let Ok(bytes) = serde_json::to_vec_pretty(&report) {
            let _ = fs::write(path, bytes);
        }
    }
    Ok(report)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ignored_names_cover_backups_and_meta() {
        assert!(is_ignored_name(".DS_Store"));
        assert!(is_ignored_name("catalog"));
        assert!(is_ignored_name("gstack.bak.20260922_110115"));
        assert!(is_ignored_name("local-host-resource-ctx.bak.20261009_102745"));
        assert!(!is_ignored_name("dingtalk-calendar"));
        assert!(!is_ignored_name("work-report"));
    }

    #[test]
    fn default_targets_cover_all_editors_under_home() {
        let targets = default_targets();
        assert_eq!(targets.len(), 10);
        let enabled_ids: Vec<&str> = targets
            .iter()
            .filter(|t| t.default_enabled)
            .map(|t| t.id.as_str())
            .collect();
        assert_eq!(enabled_ids, vec!["cursor", "claude", "codex", "antigravity"]);
        for t in &targets {
            assert!(t.dir.starts_with(dirs_home()));
        }
    }

    #[test]
    fn platform_managed_prefixes_are_excluded_from_sync() {
        assert!(is_platform_managed("kymo"));
        assert!(is_platform_managed("kymo-admin"));
        assert!(is_platform_managed("test-cli-full-demo-skill"));
        assert!(!is_platform_managed("work-report"));
        assert!(!is_platform_managed("dingtalk-calendar"));
    }

    #[test]
    fn sources_keep_catalog_first() {
        let sources = default_sources();
        assert_eq!(sources.len(), 3);
        assert!(sources[0].ends_with("Skills/catalog"));
        assert!(sources[2].ends_with(".agents/skills"));
    }
}