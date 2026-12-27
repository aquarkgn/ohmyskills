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

mod export;
mod links;
mod targets;

pub use export::{diff_skill_targets, export_project_rules, list_export_targets, ExportTargetInfo, SkillDriftEntry};
pub use links::{create_link, is_link_or_junction, remove_link};
pub use targets::{collect_sources, default_sources, default_targets, detect_installed_targets, is_platform_managed};

use export::sync_rule_file_target;
#[cfg(test)]
use export::{RULE_BLOCK_END, RULE_BLOCK_START};
use links::{link_one, verify_target};
use targets::target_matches_filter;
#[cfg(test)]
use targets::is_ignored_name;

use crate::catalog::get_ohmyskills_dir;
use serde::{Deserialize, Serialize};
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
