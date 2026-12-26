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
use crate::paths::resolve_platform_path;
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

/// 单个编辑器端的全局技能目录与适配元信息。
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditorTarget {
    pub id: String,
    pub name: String,
    pub dir: PathBuf,
    pub note: String,
    #[serde(default)]
    pub default_enabled: bool,
    #[serde(default)]
    pub vendor: String,
    #[serde(default)]
    pub product: String,
    #[serde(default = "default_region")]
    pub region: String,
    #[serde(default = "default_kind")]
    pub kind: String,
    #[serde(default = "default_sync_mode")]
    pub sync_mode: String,
    #[serde(default)]
    pub aliases: Vec<String>,
    #[serde(default)]
    pub installed: bool,
    #[serde(default)]
    pub verified: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub last_verified_at: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub evidence: Option<String>,
}

fn default_region() -> String {
    "global".into()
}
fn default_kind() -> String {
    "ide".into()
}
fn default_sync_mode() -> String {
    "symlink_dir".into()
}

#[derive(Debug, Deserialize)]
struct EditorsRegistryFile {
    editors: Vec<EditorManifest>,
}

#[derive(Debug, Deserialize)]
struct EditorManifest {
    id: String,
    #[serde(default)]
    aliases: Vec<String>,
    name: String,
    vendor: String,
    product: String,
    region: String,
    kind: String,
    sync_mode: String,
    #[serde(default)]
    default_enabled: bool,
    #[serde(default)]
    verified: bool,
    #[serde(default)]
    last_verified_at: Option<String>,
    #[serde(default)]
    evidence: Option<String>,
    #[serde(default)]
    note: String,
    #[serde(default)]
    detect_markers: Vec<String>,
    paths: PlatformPaths,
}

#[derive(Debug, Deserialize)]
struct PlatformPaths {
    #[serde(default)]
    macos: Vec<String>,
    #[serde(default)]
    windows: Vec<String>,
    #[serde(default)]
    linux: Vec<String>,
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

const EDITORS_MANIFEST_JSON: &str = include_str!("../../../../data/editors.json");

fn select_os_candidates(paths: &PlatformPaths) -> &[String] {
    if cfg!(target_os = "windows") {
        &paths.windows
    } else if cfg!(target_os = "macos") {
        &paths.macos
    } else {
        &paths.linux
    }
}

fn resolve_target_path(paths: &PlatformPaths) -> PathBuf {
    let candidates = select_os_candidates(paths);
    let resolved_list: Vec<PathBuf> = candidates
        .iter()
        .map(|tpl| resolve_platform_path(tpl))
        .collect();
    if let Some(existing) = resolved_list.iter().find(|p| p.exists()) {
        return existing.clone();
    }
    if let Some(parent_existing) = resolved_list
        .iter()
        .find(|p| p.parent().map(|par| par.exists()).unwrap_or(false))
    {
        return parent_existing.clone();
    }
    resolved_list
        .into_iter()
        .next()
        .unwrap_or_else(|| dirs_home().join(".ohmyskills").join("unknown"))
}

fn detect_installed(markers: &[String], target_dir: &Path) -> bool {
    if target_dir.exists() {
        return true;
    }
    markers
        .iter()
        .any(|m| resolve_platform_path(m).exists())
}

/// 从 `data/editors.json` 单一真身加载全球前 30 大厂 AI 助手全矩阵（含国内外双版与多平台路径）。
pub fn default_targets() -> Vec<EditorTarget> {
    let parsed: EditorsRegistryFile = serde_json::from_str(EDITORS_MANIFEST_JSON)
        .expect("embedded data/editors.json must be valid JSON");

    parsed
        .editors
        .into_iter()
        .map(|m| {
            let dir = resolve_target_path(&m.paths);
            let installed = detect_installed(&m.detect_markers, &dir);
            EditorTarget {
                id: m.id,
                name: m.name,
                dir,
                note: m.note,
                default_enabled: m.default_enabled,
                vendor: m.vendor,
                product: m.product,
                region: m.region,
                kind: m.kind,
                sync_mode: m.sync_mode,
                aliases: m.aliases,
                installed,
                verified: m.verified,
                last_verified_at: m.last_verified_at,
                evidence: m.evidence,
            }
        })
        .collect()
}

/// 仅返回当前本机实际检测到安装痕迹的 AI 助手端。
pub fn detect_installed_targets() -> Vec<EditorTarget> {
    default_targets()
        .into_iter()
        .filter(|t| t.installed)
        .collect()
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
            if is_link_or_junction(&meta) {
                let current = fs::read_link(&dest).unwrap_or_default();
                let current_clean = crate::paths::strip_verbatim_prefix(&current);
                let skill_clean = crate::paths::strip_verbatim_prefix(&skill.path);
                if current_clean == skill_clean && fs::metadata(&dest).is_ok() {
                    report.kept += 1;
                    entry_detail("kept", "链接已正确，无需处理".into(), report);
                    return;
                }
                let current_slash = path_string(&current_clean).replace('\\', "/");
                if current_clean != skill_clean
                    && current_slash.contains("/.kymo/")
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
                    let old_target = if current_clean.is_absolute() {
                        current_clean.clone()
                    } else {
                        target.dir.join(&current_clean)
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
                    Some(path_string(&current_clean))
                };
                if let Some(prev) = pre_delete {
                    if let Err(e) = backup_link(&target.id, &dest, &prev) {
                        report.skipped += 1;
                        entry_detail("backed_up_skip", format!("备份失败跳过: {}", e), report);
                        return;
                    }
                }
                let _ = remove_link(&dest);
                if fs::create_dir_all(&target.dir).is_err() || create_link(&skill.path, &dest).is_err() {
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
            if let Err(e) = fs::create_dir_all(&target.dir).and_then(|_| create_link(&skill.path, &dest)) {
                report.skipped += 1;
                entry_detail("backed_up_skip", format!("建链失败: {}", e), report);
                return;
            }
            report.created += 1;
            entry_detail("linked", "已新建链接".into(), report);
        }
    }
}

/// 判断元数据是否指向符号链接（含 Windows 目录联接点 NTFS Junction）。
pub fn is_link_or_junction(meta: &fs::Metadata) -> bool {
    if meta.file_type().is_symlink() {
        return true;
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x0400;
        if (meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT) != 0 {
            return true;
        }
    }
    false
}

/// 跨平台创建目录/文件软链接；Windows 非特权模式下目录自动回退为 NTFS Junction，文件回退硬链接。
pub fn create_link(src: &Path, dest: &Path) -> std::io::Result<()> {
    #[cfg(unix)]
    {
        std::os::unix::fs::symlink(src, dest)
    }
    #[cfg(windows)]
    {
        let is_file_src = fs::metadata(src).map(|m| m.is_file()).unwrap_or_else(|_| {
            src.extension()
                .and_then(|e| e.to_str())
                .map_or(false, |ext| ext.eq_ignore_ascii_case("md"))
        });

        if is_file_src {
            match std::os::windows::fs::symlink_file(src, dest) {
                Ok(()) => return Ok(()),
                Err(err) if err.raw_os_error() == Some(1314) || err.kind() == ErrorKind::PermissionDenied => {
                    return fs::hard_link(src, dest);
                }
                Err(err) => return Err(err),
            }
        }

        match std::os::windows::fs::symlink_dir(src, dest) {
            Ok(()) => Ok(()),
            Err(err) if err.raw_os_error() == Some(1314) || err.kind() == ErrorKind::PermissionDenied => {
                // Windows 未启用开发者模式时，mklink /J 无需管理员权限即可创建目录联接
                let mut cmd = std::process::Command::new("cmd");
                crate::paths::hide_console_window(&mut cmd);
                let out = cmd
                    .arg("/C")
                    .arg("mklink")
                    .arg("/J")
                    .arg(dest)
                    .arg(src)
                    .output()?;
                if out.status.success() {
                    Ok(())
                } else {
                    Err(std::io::Error::new(
                        ErrorKind::PermissionDenied,
                        format!(
                            "mklink /J 失败: {}",
                            String::from_utf8_lossy(&out.stderr).trim()
                        ),
                    ))
                }
            }
            Err(err) => Err(err),
        }
    }
}

/// 跨平台删除链接本身（绝不递归删除目标目录内容）。
pub fn remove_link(path: &Path) -> std::io::Result<()> {
    #[cfg(unix)]
    {
        fs::remove_file(path)
    }
    #[cfg(windows)]
    {
        match fs::symlink_metadata(path) {
            Ok(meta) => {
                if meta.is_dir() {
                    fs::remove_dir(path)
                } else {
                    fs::remove_file(path).or_else(|_| fs::remove_dir(path))
                }
            }
            Err(e) => Err(e),
        }
    }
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
        if is_link_or_junction(&meta) {
            if fs::metadata(&path).is_ok() {
                ok += 1;
            } else {
                broken.push(name);
            }
        }
    }
    (ok, broken)
}

const RULE_BLOCK_START: &str = "<!-- OHMYSKILLS:START -->";
const RULE_BLOCK_END: &str = "<!-- OHMYSKILLS:END -->";

fn render_rule_block(skills: &[SourceSkill]) -> String {
    let mut out = String::new();
    out.push_str(RULE_BLOCK_START);
    out.push_str("\n# OhMySkills Dynamic Skills Index\n\n");
    for s in skills.iter().filter(|s| !s.platform_managed) {
        out.push_str(&format!("- `{}`: `{}`\n", s.name, path_string(&s.path)));
    }
    out.push_str(RULE_BLOCK_END);
    out.push('\n');
    out
}

fn sync_rule_file_target(
    skills: &[SourceSkill],
    target: &EditorTarget,
    dry_run: bool,
    report: &mut EditorReport,
) {
    let block = render_rule_block(skills);
    let existing = fs::read_to_string(&target.dir).unwrap_or_default();
    let next_content = if let (Some(start), Some(end)) =
        (existing.find(RULE_BLOCK_START), existing.find(RULE_BLOCK_END))
    {
        if end > start {
            let after_end = end + RULE_BLOCK_END.len();
            let tail = existing[after_end..].trim_start_matches(['\r', '\n']);
            if tail.is_empty() {
                format!("{}{}", &existing[..start], block)
            } else {
                format!("{}{}\n{}", &existing[..start], block, tail)
            }
        } else {
            format!("{}\n\n{}", existing.trim_end(), block)
        }
    } else if existing.trim().is_empty() {
        block
    } else {
        format!("{}\n\n{}", existing.trim_end(), block)
    };

    if existing == next_content {
        report.kept += 1;
        report.entries.push(SyncEntry {
            name: "__rule_file__".into(),
            source: path_string(&target.dir),
            status: "kept".into(),
            detail: "单文件规则索引已是最新".into(),
        });
        return;
    }

    let is_new = !target.dir.exists();
    if !dry_run {
        if let Some(parent) = target.dir.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if let Err(e) = fs::write(&target.dir, &next_content) {
            report.conflicts += 1;
            report.entries.push(SyncEntry {
                name: "__rule_file__".into(),
                source: path_string(&target.dir),
                status: "conflict".into(),
                detail: format!("写入规则文件失败: {}", e),
            });
            return;
        }
    }
    if is_new {
        report.created += 1;
    } else {
        report.repaired += 1;
    }
    report.entries.push(SyncEntry {
        name: "__rule_file__".into(),
        source: path_string(&target.dir),
        status: if is_new { "linked" } else { "repaired" }.into(),
        detail: "已更新标记块技能索引".into(),
    });
}

fn target_matches_filter(target: &EditorTarget, wanted: &[String]) -> bool {
    if wanted.contains(&target.id.to_lowercase()) || wanted.contains(&target.name.to_lowercase()) {
        return true;
    }
    target
        .aliases
        .iter()
        .any(|a| wanted.contains(&a.to_lowercase()))
}

/// 核心流程：扫描源 → 逐端探测与适配同步 → 回读校验 → 落 sync_report.json。
pub fn run_sync(dry_run: bool, only: Option<&[String]>, quiet: bool) -> std::io::Result<SyncReport> {
    run_sync_with_options(dry_run, only, quiet, false)
}

/// 带探测控制选项的同步入口：`detect_only` 为 true 时仅同步本机已检测到安装痕迹的端。
pub fn run_sync_with_options(
    dry_run: bool,
    only: Option<&[String]>,
    quiet: bool,
    detect_only: bool,
) -> std::io::Result<SyncReport> {
    let sources = default_sources();
    let (skills, mut warnings) = collect_sources(&sources);

    let mut targets = default_targets();
    let explicit_filter = only.is_some();
    if let Some(filter) = only {
        let wanted: Vec<String> = filter.iter().map(|s| s.to_lowercase()).collect();
        if !wanted.iter().any(|w| w == "all") {
            targets.retain(|t| target_matches_filter(t, &wanted));
        }
        if targets.is_empty() {
            return Err(std::io::Error::new(
                ErrorKind::InvalidInput,
                format!("未匹配到任何编辑器端: {:?}", filter),
            ));
        }
    } else if detect_only {
        targets.retain(|t| t.installed);
    } else {
        targets.retain(|t| t.default_enabled && t.installed);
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
        if !target.verified {
            warnings.push(format!(
                "[{}] 尚未实证 (verified=false)，建议先执行 `ohmyskills sync --only {} --dry-run` 核验路径",
                target.id, target.id
            ));
        }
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

        if !explicit_filter && !target.installed {
            editor_report.skipped += 1;
            report.editors.push(editor_report);
            continue;
        }

        if target.sync_mode == "project_export" {
            editor_report.skipped += 1;
            editor_report.entries.push(SyncEntry {
                name: "__project_export__".into(),
                source: path_string(&target.dir),
                status: "skipped".into(),
                detail: format!(
                    "项目级端不写入主目录，请执行 `ohmyskills export --target {} --project <dir>`",
                    target.id
                ),
            });
            report.editors.push(editor_report);
            continue;
        }

        if target.sync_mode == "rule_file" {
            sync_rule_file_target(&skills, target, dry_run, &mut editor_report);
            if !quiet {
                println!(
                    "  - {} [{}|rule_file]: 新建 {} / 更新 {} / 已存在 {} / 冲突 {}  ({})",
                    editor_report.name,
                    editor_report.id,
                    editor_report.created,
                    editor_report.repaired,
                    editor_report.kept,
                    editor_report.conflicts,
                    editor_report.dir
                );
            }
            report.editors.push(editor_report);
            continue;
        }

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

fn resolve_project_export_path(
    target_id: &str,
    raw_path: &str,
    project_dir: &Path,
) -> Result<PathBuf, String> {
    let trimmed = raw_path.trim();
    let rel_str = trimmed
        .strip_prefix("~/")
        .or_else(|| trimmed.strip_prefix("~\\"))
        .unwrap_or(trimmed);
    let rel = Path::new(rel_str);
    if rel.is_absolute()
        || rel_str.is_empty()
        || rel
            .components()
            .any(|c| matches!(c, std::path::Component::ParentDir))
    {
        return Err(format!(
            "目标 {} 的导出路径不安全或无效: {}",
            target_id, raw_path
        ));
    }
    let dest = project_dir.join(rel);
    Ok(if dest.extension().is_some() {
        dest
    } else {
        dest.join("ohmyskills-rules.md")
    })
}

/// 可执行项目级导出的目标元数据（用于桌面端与 CLI 选择器）。
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportTargetInfo {
    pub id: String,
    pub name: String,
    pub vendor: String,
    pub region: String,
    pub sync_mode: String,
    pub verified: bool,
    pub target_template: String,
    pub note: String,
}

/// 列出所有支持 `export_project_rules` 的目标（`project_export` 与 `rule_file`）。
pub fn list_export_targets() -> Vec<ExportTargetInfo> {
    let parsed: EditorsRegistryFile = match serde_json::from_str(EDITORS_MANIFEST_JSON) {
        Ok(p) => p,
        Err(_) => return Vec::new(),
    };
    let mut items: Vec<ExportTargetInfo> = parsed
        .editors
        .into_iter()
        .filter(|m| m.sync_mode == "project_export" || m.sync_mode == "rule_file")
        .map(|m| {
            let target_template = select_os_candidates(&m.paths)
                .first()
                .cloned()
                .unwrap_or_else(|| format!(".{}/instructions.md", m.id));
            ExportTargetInfo {
                id: m.id,
                name: m.name,
                vendor: m.vendor,
                region: m.region,
                sync_mode: m.sync_mode,
                verified: m.verified,
                target_template,
                note: m.note,
            }
        })
        .collect();
    items.sort_by(|a, b| {
        let pa = if a.sync_mode == "project_export" { 0 } else { 1 };
        let pb = if b.sync_mode == "project_export" { 0 } else { 1 };
        pa.cmp(&pb).then_with(|| a.id.cmp(&b.id))
    });
    items
}

/// 冷库技能与各编辑器全局目录之间的漂移项。
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SkillDriftEntry {
    pub editor_id: String,
    pub skill_name: String,
    pub status: String, // "missing" | "broken_symlink" | "wrong_target" | "dir_copy" | "file_copy"
    pub target_path: String,
    pub detail: String,
}

/// 对比冷库真身与各编辑器 `symlink_dir` 目录，检出缺失、失效软链、错链或实体副本漂移。
pub fn diff_skill_targets(only: Option<&[String]>) -> Vec<SkillDriftEntry> {
    let (skills, _) = collect_sources(&default_sources());
    let distributable: Vec<&SourceSkill> = skills.iter().filter(|s| !s.platform_managed).collect();
    let mut targets = default_targets();
    if let Some(filter) = only {
        let wanted: Vec<String> = filter.iter().map(|s| s.to_lowercase()).collect();
        if !wanted.iter().any(|w| w == "all") {
            targets.retain(|t| target_matches_filter(t, &wanted));
        }
    } else {
        targets.retain(|t| t.installed || t.default_enabled);
    }

    let mut out = Vec::new();
    for target in targets {
        if target.sync_mode != "symlink_dir" || !target.dir.exists() {
            continue;
        }
        for skill in &distributable {
            let dest = target.dir.join(&skill.name);
            let meta = match fs::symlink_metadata(&dest) {
                Ok(m) => m,
                Err(_) => {
                    out.push(SkillDriftEntry {
                        editor_id: target.id.clone(),
                        skill_name: skill.name.clone(),
                        status: "missing".into(),
                        target_path: path_string(&dest),
                        detail: format!("缺失，预期软链至 {}", skill.path.display()),
                    });
                    continue;
                }
            };
            if meta.file_type().is_symlink() {
                match fs::read_link(&dest) {
                    Ok(link_target) => {
                        let resolved = if link_target.is_absolute() {
                            link_target
                        } else {
                            target.dir.join(link_target)
                        };
                        if !resolved.exists() {
                            out.push(SkillDriftEntry {
                                editor_id: target.id.clone(),
                                skill_name: skill.name.clone(),
                                status: "broken_symlink".into(),
                                target_path: path_string(&dest),
                                detail: format!("失效软链 -> {}", resolved.display()),
                            });
                        } else {
                            let r_canon = fs::canonicalize(&resolved).ok();
                            let s_canon = fs::canonicalize(&skill.path).ok();
                            if r_canon != s_canon {
                                out.push(SkillDriftEntry {
                                    editor_id: target.id.clone(),
                                    skill_name: skill.name.clone(),
                                    status: "wrong_target".into(),
                                    target_path: path_string(&dest),
                                    detail: format!(
                                        "软链指向 {}（预期 {}）",
                                        resolved.display(),
                                        skill.path.display()
                                    ),
                                });
                            }
                        }
                    }
                    Err(e) => out.push(SkillDriftEntry {
                        editor_id: target.id.clone(),
                        skill_name: skill.name.clone(),
                        status: "broken_symlink".into(),
                        target_path: path_string(&dest),
                        detail: format!("无法读取软链: {}", e),
                    }),
                }
            } else if meta.is_dir() {
                out.push(SkillDriftEntry {
                    editor_id: target.id.clone(),
                    skill_name: skill.name.clone(),
                    status: "dir_copy".into(),
                    target_path: path_string(&dest),
                    detail: "实体目录副本（未软链至冷库，存在内容漂移风险）".into(),
                });
            } else {
                out.push(SkillDriftEntry {
                    editor_id: target.id.clone(),
                    skill_name: skill.name.clone(),
                    status: "file_copy".into(),
                    target_path: path_string(&dest),
                    detail: "实体文件副本（预期为软链）".into(),
                });
            }
        }
    }
    out
}

/// 将冷库技能导出为指定项目目录下的规则文件（支持 `project_export` 与 `rule_file` 目标，绝不写入用户主目录）
pub fn export_project_rules(
    target_id: &str,
    project_dir: &Path,
    dry_run: bool,
) -> Result<EditorReport, String> {
    if !project_dir.exists() || !project_dir.is_dir() {
        return Err(format!(
            "项目目录不存在或不可读: {}",
            project_dir.display()
        ));
    }
    let manifests: EditorsRegistryFile = serde_json::from_str(EDITORS_MANIFEST_JSON)
        .map_err(|e| format!("解析 editors.json 失败: {}", e))?;
    let wanted = target_id.trim().to_lowercase();
    let dashed = wanted.replace(['_', ' '], "-");
    let manifest = manifests
        .editors
        .into_iter()
        .find(|m| {
            m.id.to_lowercase() == wanted
                || m.id.to_lowercase() == dashed
                || m.aliases
                    .iter()
                    .any(|a| a.to_lowercase() == wanted || a.to_lowercase() == dashed)
        })
        .ok_or_else(|| format!("未找到目标助手: {}", target_id))?;

    if manifest.sync_mode != "project_export" && manifest.sync_mode != "rule_file" {
        return Err(format!(
            "目标 {} 的同步模式为 {}，请使用 `ohmyskills sync --only {}`",
            manifest.id, manifest.sync_mode, manifest.id
        ));
    }

    let raw_tpl = select_os_candidates(&manifest.paths)
        .first()
        .cloned()
        .unwrap_or_else(|| format!(".{}/instructions.md", manifest.id));
    let dest = resolve_project_export_path(&manifest.id, &raw_tpl, project_dir)?;

    let (skills, _) = collect_sources(&default_sources());
    let target = EditorTarget {
        id: manifest.id.clone(),
        name: manifest.name.clone(),
        dir: dest.clone(),
        note: manifest.note,
        default_enabled: manifest.default_enabled,
        vendor: manifest.vendor,
        product: manifest.product,
        region: manifest.region,
        kind: manifest.kind,
        sync_mode: "rule_file".into(),
        aliases: manifest.aliases,
        installed: true,
        verified: manifest.verified,
        last_verified_at: manifest.last_verified_at,
        evidence: manifest.evidence,
    };
    let mut report = EditorReport {
        id: target.id.clone(),
        name: target.name.clone(),
        dir: path_string(&dest),
        note: format!("项目级导出（dry_run={}）", dry_run),
        created: 0,
        repaired: 0,
        kept: 0,
        conflicts: 0,
        skipped: 0,
        entries: Vec::new(),
    };
    sync_rule_file_target(&skills, &target, dry_run, &mut report);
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
    fn default_targets_cover_global_top30_matrix() {
        let targets = default_targets();
        assert!(targets.len() >= 35, "expected >= 35 editor targets, got {}", targets.len());
        let enabled_ids: Vec<&str> = targets
            .iter()
            .filter(|t| t.default_enabled)
            .map(|t| t.id.as_str())
            .collect();
        assert_eq!(enabled_ids, vec!["cursor", "claude", "codex", "antigravity"]);
        assert!(targets.iter().any(|t| t.id == "qoder" && t.region == "global"));
        assert!(targets.iter().any(|t| t.id == "qoder-cn" && t.region == "cn"));
        assert!(targets.iter().any(|t| t.id == "trae" && t.region == "global"));
        assert!(targets.iter().any(|t| t.id == "trae-cn" && t.region == "cn"));
        assert!(targets.iter().any(|t| t.id == "codebuddy" && t.region == "global"));
        assert!(targets.iter().any(|t| t.id == "codebuddy-cn" && t.region == "cn"));
    }

    #[test]
    fn alias_filter_matches_legacy_underscore_ids() {
        let targets = default_targets();
        let qoder_cn = targets.iter().find(|t| t.id == "qoder-cn").unwrap();
        assert!(target_matches_filter(qoder_cn, &["qoder_cn".into()]));
        let trae_cn = targets.iter().find(|t| t.id == "trae-cn").unwrap();
        assert!(target_matches_filter(trae_cn, &["trae_cn".into()]));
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

    #[test]
    fn sync_rule_file_target_strips_crlf_after_marker() {
        let dir = std::env::temp_dir().join("oms_test_rule_crlf");
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let file = dir.join("CLAUDE.md");
        fs::write(
            &file,
            format!("Header\r\n\r\n{}\r\nold\r\n{}\r\n\r\nTail line\r\n", RULE_BLOCK_START, RULE_BLOCK_END),
        )
        .unwrap();

        let target = EditorTarget {
            id: "claude".into(),
            name: "Claude Code".into(),
            dir: file.clone(),
            note: String::new(),
            default_enabled: true,
            vendor: String::new(),
            product: String::new(),
            region: "global".into(),
            kind: "cli".into(),
            sync_mode: "rule_file".into(),
            aliases: vec![],
            installed: true,
            verified: true,
            last_verified_at: None,
            evidence: None,
        };
        let mut report = EditorReport {
            id: "claude".into(),
            name: "Claude Code".into(),
            dir: path_string(&file),
            note: String::new(),
            created: 0,
            repaired: 0,
            kept: 0,
            conflicts: 0,
            skipped: 0,
            entries: vec![],
        };
        sync_rule_file_target(&[], &target, false, &mut report);
        let updated = fs::read_to_string(&file).unwrap();
        assert!(!updated.contains(&format!("{}\n\r", RULE_BLOCK_END)));
        assert!(updated.ends_with("Tail line\r\n"));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn export_project_rules_handles_all_project_export_targets_and_dry_run() {
        let dir = std::env::temp_dir().join(format!("oms_test_project_export_{}", unix_ts()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        for id in ["devin", "tabnine", "replit", "bolt", "v0"] {
            let dry = export_project_rules(id, &dir, true).expect("dry-run export should succeed");
            let out_path = PathBuf::from(&dry.dir);
            assert!(
                out_path.starts_with(&dir),
                "export path must stay inside project dir: {} not in {}",
                out_path.display(),
                dir.display()
            );
            assert!(
                !out_path.exists(),
                "dry-run must not write {}",
                out_path.display()
            );
        }

        let real = export_project_rules("devin", &dir, false).expect("real export should succeed");
        let real_path = PathBuf::from(&real.dir);
        assert!(real_path.exists());
        let content = fs::read_to_string(&real_path).unwrap();
        assert!(content.contains(RULE_BLOCK_START));
        assert!(content.contains(RULE_BLOCK_END));
        let _ = fs::remove_dir_all(&dir);
    }
}
