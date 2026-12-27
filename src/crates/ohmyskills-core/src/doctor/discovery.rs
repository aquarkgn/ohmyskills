use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

pub const DEFAULT_RULE_SCAN_SKIP_DIRS: &[&str] = &[
    "node_modules",
    ".git",
    "target",
    ".planning",
    "dist",
    "dist-site",
    "dist-app",
];

/// 规则发现配置选项（桌面端与 CLI 共用）。
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct RuleDiscoveryOptions {
    #[serde(default)]
    pub include_all_md: bool,
    #[serde(default)]
    pub exclude_dirs: Option<Vec<String>>,
    #[serde(default)]
    pub max_depth: Option<usize>,
    #[serde(default)]
    pub skip_nested_git_repos: bool,
}

fn resolve_skip_dirs(exclude_dirs: Option<&[String]>) -> BTreeSet<String> {
    match exclude_dirs {
        Some(list) => list
            .iter()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect(),
        None => DEFAULT_RULE_SCAN_SKIP_DIRS
            .iter()
            .map(|s| (*s).to_string())
            .collect(),
    }
}

const AI_RULE_SINGLE_DIRS: &[&str] = &[".clinerules"];

const AI_RULE_DIR_PAIRS: &[(&str, &str)] = &[
    (".cursor", "rules"),
    (".windsurf", "rules"),
    (".cline", "rules"),
    (".roo", "rules"),
    (".claude", "rules"),
    (".claude", "commands"),
    (".claude", "agents"),
    (".claude", "skills"),
    (".codex", "rules"),
    (".codex", "skills"),
    (".gemini", "rules"),
    (".gemini", "skills"),
    (".kiro", "steering"),
    (".trae", "rules"),
    (".qoder", "rules"),
    (".codebuddy", "rules"),
    (".github", "instructions"),
    (".github", "prompts"),
    (".github", "agents"),
];

fn is_ai_rule_exact_name(fname: &str) -> bool {
    matches!(
        fname,
        ".cursorrules"
            | ".windsurfrules"
            | ".clinerules"
            | ".roomodes"
            | ".roorules"
            | "AGENTS.md"
            | "CLAUDE.md"
            | "GEMINI.md"
            | "CODEX.md"
            | "COPILOT.md"
            | "CONVENTIONS.md"
            | "copilot-instructions.md"
    ) || fname.eq_ignore_ascii_case("SKILL.md")
}

fn is_in_ai_rule_dir(rel_path: &Path) -> bool {
    let dir_components: Vec<&str> = rel_path
        .parent()
        .map(|p| {
            p.components()
                .filter_map(|c| c.as_os_str().to_str())
                .collect()
        })
        .unwrap_or_default();
    if dir_components
        .iter()
        .any(|c| AI_RULE_SINGLE_DIRS.contains(c))
    {
        return true;
    }
    dir_components
        .windows(2)
        .any(|pair| AI_RULE_DIR_PAIRS.contains(&(pair[0], pair[1])))
}

/// 判断路径是否属于默认聚焦的 AI 规则/技能文件（排除 README、CHANGELOG、docs 等普通文档）。
pub fn is_rule_file_candidate(path: &Path, root: &Path, include_all_md: bool) -> bool {
    let Some(fname) = path.file_name().and_then(|n| n.to_str()) else {
        return false;
    };
    let lower = fname.to_ascii_lowercase();
    if lower.ends_with(".mdc") || is_ai_rule_exact_name(fname) {
        return true;
    }
    if !lower.ends_with(".md") {
        return false;
    }
    if include_all_md {
        return true;
    }
    let rel = path.strip_prefix(root).unwrap_or(path);
    is_in_ai_rule_dir(rel)
}

#[allow(clippy::too_many_arguments)]
fn collect_rule_files_recursive(
    dir: &Path,
    root: &Path,
    include_all_md: bool,
    skip_dirs: &BTreeSet<String>,
    depth: usize,
    max_depth: Option<usize>,
    skip_nested_git_repos: bool,
    files: &mut Vec<PathBuf>,
) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
            if skip_dirs.contains(name) {
                continue;
            }
            if skip_nested_git_repos && path.join(".git").exists() {
                continue;
            }
            if max_depth.is_some_and(|cap| depth >= cap) {
                continue;
            }
            collect_rule_files_recursive(
                &path,
                root,
                include_all_md,
                skip_dirs,
                depth + 1,
                max_depth,
                skip_nested_git_repos,
                files,
            );
        } else if path.is_file() && is_rule_file_candidate(&path, root, include_all_md) {
            files.push(path);
        }
    }
}

/// 收集目录下默认聚焦的 AI 规则与技能文件（稳定排序，供 CLI / MCP / 桌面端统一复用）。
pub fn collect_rule_files(root: &Path) -> Vec<PathBuf> {
    collect_rule_files_with_options(root, false)
}

/// 收集目录下的规则与技能文件；`include_all_md = true` 时恢复扫描全部 `.md` 文档。
pub fn collect_rule_files_with_options(root: &Path, include_all_md: bool) -> Vec<PathBuf> {
    collect_rule_files_with_config(
        root,
        &RuleDiscoveryOptions {
            include_all_md,
            ..RuleDiscoveryOptions::default()
        },
    )
}

/// 按自定义扫描选项收集目录下的规则与技能文件。
pub fn collect_rule_files_with_config(root: &Path, options: &RuleDiscoveryOptions) -> Vec<PathBuf> {
    let skip_dirs = resolve_skip_dirs(options.exclude_dirs.as_deref());
    let mut files = Vec::new();
    collect_rule_files_recursive(
        root,
        root,
        options.include_all_md,
        &skip_dirs,
        0,
        options.max_depth,
        options.skip_nested_git_repos,
        &mut files,
    );
    files.sort();
    files
}

