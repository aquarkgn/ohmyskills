use super::{path_string, EditorTarget, EditorsRegistryFile, PlatformPaths, SourceSkill};
use crate::catalog::dirs_home;
use crate::paths::resolve_platform_path;
use std::collections::HashMap;
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

pub(crate) const EDITORS_MANIFEST_JSON: &str = include_str!("../../../../../data/editors.json");

pub(crate) fn select_os_candidates(paths: &PlatformPaths) -> &[String] {
    if cfg!(target_os = "windows") {
        &paths.windows
    } else if cfg!(target_os = "macos") {
        &paths.macos
    } else {
        &paths.linux
    }
}

pub(crate) fn resolve_target_path(paths: &PlatformPaths) -> PathBuf {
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

pub(crate) fn detect_installed(markers: &[String], target_dir: &Path) -> bool {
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
pub(crate) fn is_ignored_name(name: &str) -> bool {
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
            } else if path.extension().is_some_and(|ext| ext == "md") {
                return true;
            }
        }
    }
    false
}

pub(crate) fn is_skill_dir(path: &Path) -> bool {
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
        } else if meta.is_file() && path.extension().is_some_and(|ext| ext == "md") {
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


pub(crate) fn target_matches_filter(target: &EditorTarget, wanted: &[String]) -> bool {
    if wanted.contains(&target.id.to_lowercase()) || wanted.contains(&target.name.to_lowercase()) {
        return true;
    }
    target
        .aliases
        .iter()
        .any(|a| wanted.contains(&a.to_lowercase()))
}

