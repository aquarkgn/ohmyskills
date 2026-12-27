use super::{
    default_sources, default_targets, path_string,
    targets::{collect_sources, select_os_candidates, target_matches_filter, EDITORS_MANIFEST_JSON},
    EditorReport, EditorTarget, EditorsRegistryFile, SourceSkill, SyncEntry,
};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

pub(crate) const RULE_BLOCK_START: &str = "<!-- OHMYSKILLS:START -->";
pub(crate) const RULE_BLOCK_END: &str = "<!-- OHMYSKILLS:END -->";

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

pub(crate) fn sync_rule_file_target(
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
