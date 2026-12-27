use ohmyskills_core::catalog::{
    get_catalog_dir, get_ohmyskills_dir, load_registry, load_scan_rules_config,
};
use ohmyskills_core::history::{load_history, rank_skills};
use ohmyskills_core::models::{
    AnalyticsReport, AutoScanConfig, HistoryStore, Registry, RouteCandidate, ScanRecord,
    ScanRulesConfig,
};
use ohmyskills_core::paths::{resolve_platform_path, strip_verbatim_prefix};
#[cfg(target_os = "windows")]
use ohmyskills_core::paths::hide_console_window;
use ohmyskills_core::scanner::{
    get_analytics_path,
    load_auto_scan_config as core_load_auto_scan_config,
    load_scan_history as core_load_scan_history,
};
use ohmyskills_core::skillsync::{
    default_targets, export_project_rules, list_export_targets as core_list_export_targets,
    run_sync, EditorReport, ExportTargetInfo, SyncReport,
};
use ohmyskills_core::{
    apply_rule_fixes_filtered as core_apply_rule_fixes_filtered,
    collect_rule_files_with_config as core_collect_rule_files_with_config,
    compile_router as core_compile_router,
    diagnose_skills as core_diagnose_skills,
    diagnose_skills_with_options as core_diagnose_skills_with_options,
    estimate_tokens as core_estimate_tokens, format_sarif as core_format_sarif,
    get_default_sponsor as core_get_default_sponsor, parse_file as core_parse_file,
    rule_catalog as core_rule_catalog, DiagnoseOptions, DiagnosticReport, RuleDiscoveryOptions,
    RuleFixReport, RuleSpec, SkillModel, SponsorInfo, DEFAULT_ALWAYS_APPLY_BLOAT_THRESHOLD,
    DEFAULT_RULE_SCAN_SKIP_DIRS, ROUTER_TARGETS,
};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeSet, HashMap};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::SystemTime;


#[derive(Debug, Serialize)]
pub struct DetectedEditor {
    pub id: String,
    pub name: String,
    pub dir: String,
    pub installed: bool,
    pub default_enabled: bool,
    pub vendor: String,
    pub region: String,
    pub sync_mode: String,
}

#[derive(Debug, Serialize)]
pub struct WorkbenchPayload {
    pub catalog_dir: String,
    pub data_dir: String,
    pub has_data: bool,
    pub registry: Registry,
    pub analytics: AnalyticsReport,
    pub history: HistoryStore,
    pub detected_editors: Vec<DetectedEditor>,
    pub scan_history: Vec<ScanRecord>,
    pub auto_scan_config: AutoScanConfig,
    pub scan_rules_config: ScanRulesConfig,
}

#[derive(Debug, Serialize)]
pub struct AuditResultPayload {
    pub directory: String,
    pub skills: Vec<SkillModel>,
    pub report: DiagnosticReport,
    pub routers: HashMap<String, String>,
}

#[derive(Debug, Clone, Default, Deserialize)]
pub struct AuditOptionsInput {
    #[serde(default)]
    pub include_all_md: Option<bool>,
    #[serde(default)]
    pub exclude_dirs: Option<Vec<String>>,
    #[serde(default)]
    pub max_depth: Option<usize>,
    #[serde(default)]
    pub bloat_token_threshold: Option<usize>,
    #[serde(default)]
    pub disabled_rules: Option<Vec<String>>,
    #[serde(default)]
    pub include_subprojects: Option<bool>,
}

#[derive(Debug, Serialize)]
pub struct AuditCatalogPayload {
    pub rules: Vec<RuleSpec>,
    pub default_exclude_dirs: Vec<String>,
    pub default_bloat_threshold: usize,
    pub router_targets: Vec<String>,
}

#[derive(Debug, Serialize)]
pub struct QuickAuditDir {
    pub path: String,
    pub label: String,
    pub kind: String,
}

#[derive(Debug, Serialize)]
pub struct BatchAuditSummary {
    pub directory: String,
    pub exists: bool,
    pub error: Option<String>,
    pub health_score: String,
    pub total_skills: usize,
    pub total_tokens: usize,
    pub always_apply_tokens: usize,
    pub estimated_savings: usize,
    pub error_count: usize,
    pub warning_count: usize,
}

#[derive(Debug, Serialize)]
pub struct ExportedReportPayload {
    pub format: String,
    pub filename: String,
    pub content: String,
    pub saved_path: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct RouterWriteReport {
    pub dry_run: bool,
    pub target: String,
    pub relative_path: String,
    pub full_path: String,
    pub exists: bool,
    pub backup_path: Option<String>,
    pub bytes: usize,
    pub written: bool,
}

fn to_discovery_options(opts: Option<&AuditOptionsInput>) -> RuleDiscoveryOptions {
    let Some(o) = opts else {
        return RuleDiscoveryOptions::default();
    };
    let exclude_dirs = o.exclude_dirs.as_ref().map(|list| {
        list.iter()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect::<Vec<_>>()
    });
    RuleDiscoveryOptions {
        include_all_md: o.include_all_md.unwrap_or(false),
        exclude_dirs,
        max_depth: o.max_depth,
        skip_nested_git_repos: !o.include_subprojects.unwrap_or(true),
    }
}

fn to_diagnose_options(root: &Path, opts: Option<&AuditOptionsInput>) -> DiagnoseOptions {
    let Some(o) = opts else {
        return DiagnoseOptions {
            root_dir: Some(root.to_path_buf()),
            ..DiagnoseOptions::default()
        };
    };
    DiagnoseOptions {
        root_dir: Some(root.to_path_buf()),
        bloat_token_threshold: o.bloat_token_threshold,
        disabled_rules: o.disabled_rules.clone().unwrap_or_default(),
    }
}

fn load_skills_from_dir(root: &Path, opts: Option<&AuditOptionsInput>) -> Vec<SkillModel> {
    let discovery = to_discovery_options(opts);
    let files = core_collect_rule_files_with_config(root, &discovery);
    let mut skills = Vec::new();
    for f in files {
        if let Ok(content) = fs::read_to_string(&f) {
            let fname = f.file_name().and_then(|n| n.to_str()).unwrap_or("");
            let p_str = f.to_string_lossy().to_string();
            skills.push(core_parse_file(fname, &content, &p_str));
        }
    }
    skills
}

pub(crate) fn run_audit_sync(
    dir: String,
    opts: Option<&AuditOptionsInput>,
) -> Result<AuditResultPayload, String> {
    let trimmed = dir.trim();
    if trimmed.is_empty() {
        return Err("项目目录路径不能为空".to_string());
    }
    let root = Path::new(trimmed);
    if !root.exists() || !root.is_dir() {
        return Err(format!("目录不存在或不可读: {}", trimmed));
    }
    let skills = load_skills_from_dir(root, opts);
    let diag_opts = to_diagnose_options(root, opts);
    let report = core_diagnose_skills_with_options(&skills, &diag_opts);
    let mut routers = HashMap::new();
    for target in ROUTER_TARGETS {
        routers.insert((*target).to_string(), core_compile_router(&skills, target));
    }
    Ok(AuditResultPayload {
        directory: trimmed.to_string(),
        skills,
        report,
        routers,
    })
}

fn sanitize_save_filename(name: &str, fallback: &str) -> String {
    let raw = Path::new(name.trim())
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("");
    let cleaned: String = raw
        .chars()
        .filter(|c| !c.is_control() && !matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|'))
        .collect();
    let trimmed = cleaned.trim();
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed.chars().take(120).collect()
    }
}

fn sanitize_dialog_title(title: Option<&str>, fallback: &str) -> String {
    let cleaned: String = title
        .unwrap_or("")
        .chars()
        .filter(|c| !c.is_control())
        .collect();
    let trimmed = cleaned.trim();
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed.chars().take(80).collect()
    }
}

fn pick_save_file_path(default_name: &str, title: &str) -> Result<Option<PathBuf>, String> {
    let fname = sanitize_save_filename(default_name, "report.txt");
    let prompt = sanitize_dialog_title(Some(title), "选择保存位置");
    #[cfg(target_os = "macos")]
    {
        let output = std::process::Command::new("osascript")
            .args([
                "-e",
                "on run argv\nPOSIX path of (choose file name with prompt (item 1 of argv) default name (item 2 of argv))\nend run",
                "--",
                &prompt,
                &fname,
            ])
            .output()
            .map_err(|e| format!("无法拉起保存对话框: {e}"))?;
        if output.status.success() {
            let p = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if !p.is_empty() {
                return Ok(Some(PathBuf::from(p)));
            }
        }
        #[allow(clippy::needless_return)]
        {
            return Ok(None);
        }
    }
    #[cfg(target_os = "windows")]
    {
        let script = r#"
Add-Type -AssemblyName System.Windows.Forms
$owner = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true; ShowInTaskbar = $false; Width = 1; Height = 1; StartPosition = 'Manual'; Location = New-Object System.Drawing.Point(-32000, -32000) }
$dlg = New-Object System.Windows.Forms.SaveFileDialog
$dlg.Title = $env:OMS_SAVE_TITLE
$dlg.FileName = $env:OMS_SAVE_NAME
if ($dlg.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) {
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  Write-Output $dlg.FileName
}
$owner.Dispose()
"#;
        let mut cmd = std::process::Command::new("powershell");
        hide_console_window(&mut cmd);
        cmd.env("OMS_SAVE_TITLE", &prompt);
        cmd.env("OMS_SAVE_NAME", &fname);
        let output = cmd
            .args(["-NoProfile", "-Sta", "-Command", script])
            .output()
            .map_err(|e| format!("无法拉起 Windows 保存对话框: {e}"))?;
        if output.status.success() {
            let p = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if !p.is_empty() {
                return Ok(Some(PathBuf::from(p)));
            }
        }
        return Ok(None);
    }
    #[cfg(target_os = "linux")]
    {
        let zenity_title = format!("--title={prompt}");
        let zenity_name = format!("--filename={fname}");
        match std::process::Command::new("zenity")
            .args(["--file-selection", "--save", "--confirm-overwrite", &zenity_title, &zenity_name])
            .output()
        {
            Ok(out) => {
                if out.status.success() {
                    let p = String::from_utf8_lossy(&out.stdout).trim().to_string();
                    if !p.is_empty() {
                        return Ok(Some(PathBuf::from(p)));
                    }
                }
                return Ok(None);
            }
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
            Err(e) => return Err(format!("调用 zenity 保存对话框失败: {e}")),
        }
        let default_full = ohmyskills_core::catalog::dirs_home().join(&fname);
        match std::process::Command::new("kdialog")
            .args(["--getsavefilename", &default_full.to_string_lossy(), "--title", &prompt])
            .output()
        {
            Ok(out) => {
                if out.status.success() {
                    let p = String::from_utf8_lossy(&out.stdout).trim().to_string();
                    if !p.is_empty() {
                        return Ok(Some(PathBuf::from(p)));
                    }
                }
                Ok(None)
            }
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
                Err("未检测到系统保存对话框工具（zenity 或 kdialog），请改用复制内容".to_string())
            }
            Err(e) => Err(format!("调用 kdialog 保存对话框失败: {e}")),
        }
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
    {
        let _ = (&fname, &prompt);
        Ok(None)
    }
}

pub(crate) fn router_target_relative_path(target: &str) -> Result<&'static str, String> {
    match target.trim().to_ascii_lowercase().as_str() {
        "cursor" => Ok(".cursor/rules/ohmyskills-meta-router.mdc"),
        "claude" | "claude-code" | "claude_code" => Ok("CLAUDE.md"),
        "antigravity" | "gemini" | "gemini-cli" | "codex" | "openai-codex" | "codex-cli" => {
            Ok("AGENTS.md")
        }
        "copilot" | "github-copilot" | "github_copilot" => Ok(".github/copilot-instructions.md"),
        "windsurf" | "codeium" => Ok(".windsurf/rules/ohmyskills-meta-router.md"),
        "cline" | "roo-cline" | "roo" => Ok(".clinerules/ohmyskills-meta-router.md"),
        other => Err(format!("不支持的路由写入目标: {other}")),
    }
}

pub(crate) fn format_audit_markdown(payload: &AuditResultPayload) -> String {
    let rep = &payload.report;
    let savings_pct = if rep.always_apply_tokens > 0 {
        ((rep.estimated_savings as f64 / rep.always_apply_tokens as f64) * 100.0).round() as usize
    } else {
        0
    };
    let mut out = format!(
        "# OhMySkills Rule Audit Report\n\n- **Directory**: `{}`\n- **Health Grade**: `{}`\n- **Rules Found**: {}\n- **Always-Apply / Total Tokens**: {} / {}\n- **Estimated Savings**: {} ({}%)\n- **Issues**: {}\n\n",
        payload.directory,
        rep.health_score,
        rep.total_skills,
        rep.always_apply_tokens,
        rep.total_tokens,
        rep.estimated_savings,
        savings_pct,
        rep.issues.len()
    );
    if rep.issues.is_empty() {
        out.push_str("No rule conflicts or formatting issues detected.\n");
        return out;
    }
    out.push_str("| Level | Code | Rule | Location | Message |\n| :--- | :--- | :--- | :--- | :--- |\n");
    for it in &rep.issues {
        let loc = if let Some(ln) = it.line {
            format!("{}:{}", it.path, ln)
        } else {
            it.path.clone()
        };
        let msg = it.message_zh.replace('|', "\\|");
        out.push_str(&format!(
            "| {} | `{}` | `{}` | `{}` | {} |\n",
            it.level, it.code, it.skill_name, loc, msg
        ));
    }
    out
}

fn collect_recent_jsonl_files(dir: &Path, max_depth: usize, out: &mut Vec<(SystemTime, PathBuf)>) {
    if max_depth == 0 || !dir.is_dir() {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let p = entry.path();
        if p.is_dir() {
            collect_recent_jsonl_files(&p, max_depth - 1, out);
        } else if p.extension().and_then(|e| e.to_str()) == Some("jsonl") {
            let mtime = p
                .metadata()
                .and_then(|m| m.modified())
                .unwrap_or(SystemTime::UNIX_EPOCH);
            out.push((mtime, p));
        }
    }
}

fn collect_quick_audit_dirs() -> Vec<QuickAuditDir> {
    let mut result = Vec::new();
    let mut seen = BTreeSet::new();
    let mut push_if_exists = |path: PathBuf, label: String, kind: &str| -> bool {
        if !path.is_dir() {
            return false;
        }
        let key = fs::canonicalize(&path)
            .unwrap_or_else(|_| path.clone())
            .to_string_lossy()
            .to_string();
        if seen.insert(key) {
            result.push(QuickAuditDir {
                path: path.to_string_lossy().to_string(),
                label,
                kind: kind.to_string(),
            });
            return true;
        }
        false
    };

    let cat = get_catalog_dir();
    push_if_exists(cat, "全局技能库".to_string(), "catalog");

    let scan_cfg = load_scan_rules_config();
    for entry in scan_cfg.directories {
        if entry.kind == "custom" {
            let p = PathBuf::from(&entry.path);
            let fallback = p
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("自定义目录")
                .to_string();
            let label = if entry.label.trim().is_empty() {
                fallback
            } else {
                entry.label
            };
            push_if_exists(p, label, "custom");
        }
    }

    let home = ohmyskills_core::catalog::dirs_home();
    let mut jsonl_files = Vec::new();
    collect_recent_jsonl_files(&home.join(".claude").join("projects"), 3, &mut jsonl_files);
    collect_recent_jsonl_files(&home.join(".codex").join("sessions"), 5, &mut jsonl_files);
    jsonl_files.sort_by_key(|b| std::cmp::Reverse(b.0));
    let mut project_count = 0usize;
    for (_, file) in jsonl_files.into_iter().take(40) {
        if project_count >= 6 {
            break;
        }
        if let Some(cwd) = crate::commands::jump::extract_cwd_from_jsonl(&file) {
            let label = cwd
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("项目")
                .to_string();
            if push_if_exists(cwd, label, "project") {
                project_count += 1;
            }
        }
    }

    result
}

pub(crate) fn write_router_to_project_sync(
    project_dir: &str,
    target: &str,
    content: &str,
    dry_run: bool,
) -> Result<RouterWriteReport, String> {
    let trimmed_dir = project_dir.trim();
    let root = Path::new(trimmed_dir);
    if !root.exists() || !root.is_dir() {
        return Err(format!("项目目录不存在或不可读: {}", project_dir));
    }
    let rel = router_target_relative_path(target)?;
    let dest = root.join(rel);
    let exists = dest.exists();
    let backup_path = if exists {
        let fname = dest
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("router");
        Some(dest.with_file_name(format!("{fname}.oms-backup")).to_string_lossy().to_string())
    } else {
        None
    };
    let bytes = content.len();
    if !dry_run {
        if let Some(parent) = dest.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("创建目录失败: {e}"))?;
        }
        if exists {
            if let Some(ref bak) = backup_path {
                fs::copy(&dest, bak).map_err(|e| format!("备份原文件失败: {e}"))?;
            }
        }
        fs::write(&dest, content).map_err(|e| format!("写入路由文件失败: {e}"))?;
    }
    Ok(RouterWriteReport {
        dry_run,
        target: target.trim().to_ascii_lowercase(),
        relative_path: rel.to_string(),
        full_path: dest.to_string_lossy().to_string(),
        exists,
        backup_path,
        bytes,
        written: !dry_run,
    })
}

#[derive(Debug, Serialize)]

pub struct PlatformInfoPayload {
    pub os: String,
    pub arch: String,
    pub is_appimage: bool,
}

pub(crate) fn load_workbench_snapshot() -> WorkbenchPayload {
    let registry = load_registry().unwrap_or_default();
    let analytics_path = get_analytics_path();
    let analytics: AnalyticsReport = if analytics_path.exists() {
        fs::read_to_string(&analytics_path)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default()
    } else {
        AnalyticsReport::default()
    };
    let history = load_history();
    let has_data = registry.total > 0 || analytics.total_invocations > 0;
    let detected_editors = default_targets()
        .into_iter()
        .map(|t| {
            let parent_exists = t.dir.parent().map(|p| p.exists()).unwrap_or(false);
            let installed = t.installed || t.dir.exists() || parent_exists;
            DetectedEditor {
                id: t.id,
                name: t.name,
                dir: t.dir.to_string_lossy().to_string(),
                installed,
                default_enabled: t.default_enabled,
                vendor: t.vendor,
                region: t.region,
                sync_mode: t.sync_mode,
            }
        })
        .collect();

    let scan_history = core_load_scan_history();
    let auto_scan_config = core_load_auto_scan_config();
    let scan_rules_config = load_scan_rules_config();

    WorkbenchPayload {
        catalog_dir: get_catalog_dir().to_string_lossy().to_string(),
        data_dir: get_ohmyskills_dir().to_string_lossy().to_string(),
        has_data,
        registry,
        analytics,
        history,
        detected_editors,
        scan_history,
        auto_scan_config,
        scan_rules_config,
    }
}

#[tauri::command]
pub(crate) fn parse_file(filename: String, content: String, path: String) -> SkillModel {
    core_parse_file(&filename, &content, &path)
}

#[tauri::command]
pub(crate) fn estimate_tokens(text: String) -> usize {
    core_estimate_tokens(&text)
}

#[tauri::command]
pub(crate) fn compile_router(skills: Vec<SkillModel>, platform: String) -> String {
    core_compile_router(&skills, &platform)
}

#[tauri::command]
pub(crate) fn diagnose_skills(skills: Vec<SkillModel>) -> DiagnosticReport {
    core_diagnose_skills(&skills)
}

#[tauri::command]
pub(crate) fn get_sponsor_info() -> SponsorInfo {
    core_get_default_sponsor()
}

#[tauri::command]
pub(crate) async fn get_workbench_data() -> Result<WorkbenchPayload, String> {
    tauri::async_runtime::spawn_blocking(load_workbench_snapshot)
        .await
        .map_err(|e| e.to_string())
}


#[tauri::command]
pub(crate) async fn sync_skills(dry_run: bool, only: Option<Vec<String>>) -> Result<SyncReport, String> {
    tauri::async_runtime::spawn_blocking(move || {
        run_sync(dry_run, only.as_deref(), true).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub(crate) async fn route_skills(query: String, limit: Option<usize>) -> Result<Vec<RouteCandidate>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let reg = load_registry().unwrap_or_default();
        let history = load_history();
        let cap = limit.unwrap_or(8).clamp(1, 50);
        rank_skills(&query, &reg, &history, cap)
    })
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub(crate) async fn audit_directory(
    dir: String,
    options: Option<AuditOptionsInput>,
) -> Result<AuditResultPayload, String> {
    tauri::async_runtime::spawn_blocking(move || run_audit_sync(dir, options.as_ref()))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub(crate) async fn fix_directory_rules(
    dir: String,
    dry_run: bool,
    options: Option<AuditOptionsInput>,
    selected_keys: Option<Vec<String>>,
) -> Result<RuleFixReport, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = Path::new(dir.trim());
        if !root.exists() || !root.is_dir() {
            return Err(format!("目录不存在或不可读: {}", dir));
        }
        let skills = load_skills_from_dir(root, options.as_ref());
        let threshold = options.as_ref().and_then(|o| o.bloat_token_threshold);
        Ok(core_apply_rule_fixes_filtered(
            &skills,
            dry_run,
            threshold,
            selected_keys.as_deref(),
        ))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub(crate) async fn batch_audit_directories(
    dirs: Vec<String>,
    options: Option<AuditOptionsInput>,
) -> Result<Vec<BatchAuditSummary>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut seen = BTreeSet::new();
        let mut out = Vec::new();
        for raw in dirs {
            let trimmed = raw.trim().to_string();
            if trimmed.is_empty() || !seen.insert(trimmed.clone()) {
                continue;
            }
            if out.len() >= 20 {
                break;
            }
            match run_audit_sync(trimmed.clone(), options.as_ref()) {
                Ok(res) => {
                    let error_count = res.report.issues.iter().filter(|i| i.level == "error").count();
                    let warning_count = res.report.issues.iter().filter(|i| i.level == "warning").count();
                    out.push(BatchAuditSummary {
                        directory: res.directory,
                        exists: true,
                        error: None,
                        health_score: res.report.health_score.to_string(),
                        total_skills: res.report.total_skills,
                        total_tokens: res.report.total_tokens,
                        always_apply_tokens: res.report.always_apply_tokens,
                        estimated_savings: res.report.estimated_savings,
                        error_count,
                        warning_count,
                    });
                }
                Err(err) => {
                    let exists = Path::new(&trimmed).is_dir();
                    out.push(BatchAuditSummary {
                        directory: trimmed,
                        exists,
                        error: Some(err),
                        health_score: "-".to_string(),
                        total_skills: 0,
                        total_tokens: 0,
                        always_apply_tokens: 0,
                        estimated_savings: 0,
                        error_count: 0,
                        warning_count: 0,
                    });
                }
            }
        }
        Ok(out)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub(crate) fn get_audit_rule_catalog() -> AuditCatalogPayload {
    AuditCatalogPayload {
        rules: core_rule_catalog(),
        default_exclude_dirs: DEFAULT_RULE_SCAN_SKIP_DIRS
            .iter()
            .map(|s| (*s).to_string())
            .collect(),
        default_bloat_threshold: DEFAULT_ALWAYS_APPLY_BLOAT_THRESHOLD,
        router_targets: ROUTER_TARGETS.iter().map(|s| (*s).to_string()).collect(),
    }
}

#[tauri::command]
pub(crate) async fn get_audit_quick_dirs() -> Result<Vec<QuickAuditDir>, String> {
    tauri::async_runtime::spawn_blocking(collect_quick_audit_dirs)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub(crate) fn check_directory_exists(dir: String) -> bool {
    let trimmed = dir.trim();
    !trimmed.is_empty() && Path::new(trimmed).is_dir()
}

#[tauri::command]
pub(crate) fn open_path_in_os(path: String, reveal: Option<bool>) -> Result<(), String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("路径不能为空".to_string());
    }
    let p = Path::new(trimmed);
    if !p.exists() {
        return Err(format!("路径不存在: {}", trimmed));
    }
    let do_reveal = reveal.unwrap_or(false) && p.is_file();
    #[cfg(target_os = "macos")]
    {
        let mut cmd = std::process::Command::new("open");
        if do_reveal {
            cmd.arg("-R").arg(trimmed);
        } else {
            cmd.arg(trimmed);
        }
        cmd.spawn().map_err(|e| format!("无法打开路径: {e}"))?;
        #[allow(clippy::needless_return)]
        {
            return Ok(());
        }
    }
    #[cfg(target_os = "linux")]
    {
        let target = if do_reveal {
            p.parent().unwrap_or(p)
        } else {
            p
        };
        std::process::Command::new("xdg-open")
            .arg(target)
            .spawn()
            .map_err(|e| format!("无法打开路径: {e}"))?;
        Ok(())
    }
    #[cfg(target_os = "windows")]
    {
        let mut cmd = std::process::Command::new("explorer");
        if do_reveal {
            cmd.arg(format!("/select,{}", trimmed));
        } else {
            cmd.arg(trimmed);
        }
        cmd.spawn().map_err(|e| format!("无法打开路径: {e}"))?;
        Ok(())
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
    {
        let _ = do_reveal;
        Err("当前系统不支持打开本地路径".to_string())
    }
}

#[tauri::command]
pub(crate) async fn export_audit_report(
    dir: String,
    format: String,
    options: Option<AuditOptionsInput>,
    save_with_dialog: Option<bool>,
) -> Result<ExportedReportPayload, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let payload = run_audit_sync(dir, options.as_ref())?;
        let fmt = format.trim().to_ascii_lowercase();
        let (norm_fmt, ext, content) = match fmt.as_str() {
            "sarif" => {
                let val = core_format_sarif(
                    &payload.report,
                    Some(Path::new(&payload.directory)),
                    env!("CARGO_PKG_VERSION"),
                );
                let text = serde_json::to_string_pretty(&val)
                    .map_err(|e| format!("序列化 SARIF 失败: {e}"))?;
                ("sarif", "sarif", text)
            }
            "markdown" | "md" => ("markdown", "md", format_audit_markdown(&payload)),
            "json" => {
                let text = serde_json::to_string_pretty(&payload)
                    .map_err(|e| format!("序列化 JSON 失败: {e}"))?;
                ("json", "json", text)
            }
            other => return Err(format!("不支持的报告格式: {other}")),
        };
        let proj_name = Path::new(&payload.directory)
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("project");
        let filename = sanitize_save_filename(&format!("ohmyskills-audit-{proj_name}.{ext}"), "ohmyskills-audit.txt");
        let saved_path = if save_with_dialog.unwrap_or(false) {
            match pick_save_file_path(&filename, "保存规则体检报告")? {
                Some(dest) => {
                    fs::write(&dest, &content).map_err(|e| format!("写入报告失败: {e}"))?;
                    Some(dest.to_string_lossy().to_string())
                }
                None => None,
            }
        } else {
            None
        };
        Ok(ExportedReportPayload {
            format: norm_fmt.to_string(),
            filename,
            content,
            saved_path,
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub(crate) async fn save_text_with_dialog(
    default_name: String,
    content: String,
    title: Option<String>,
) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let fname = sanitize_save_filename(&default_name, "meta-router.md");
        let prompt = sanitize_dialog_title(title.as_deref(), "保存 Meta-Router 文件");
        match pick_save_file_path(&fname, &prompt)? {
            Some(dest) => {
                fs::write(&dest, content).map_err(|e| format!("写入文件失败: {e}"))?;
                Ok(Some(dest.to_string_lossy().to_string()))
            }
            None => Ok(None),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub(crate) async fn write_router_to_project(
    project_dir: String,
    target: String,
    content: String,
    dry_run: bool,
) -> Result<RouterWriteReport, String> {
    tauri::async_runtime::spawn_blocking(move || {
        write_router_to_project_sync(&project_dir, &target, &content, dry_run)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub(crate) fn list_export_targets() -> Vec<ExportTargetInfo> {
    core_list_export_targets()
}

#[tauri::command]
pub(crate) async fn export_project_rules_cmd(
    target_id: String,
    project_dir: String,
    dry_run: bool,
) -> Result<EditorReport, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let tid = target_id.trim();
        if tid.is_empty() {
            return Err("导出目标 ID 不能为空".to_string());
        }
        let root = Path::new(project_dir.trim());
        if !root.exists() || !root.is_dir() {
            return Err(format!("项目目录不存在或不可读: {}", project_dir));
        }
        export_project_rules(tid, root, dry_run)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub(crate) fn get_platform_info() -> PlatformInfoPayload {
    PlatformInfoPayload {
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        is_appimage: cfg!(target_os = "linux") && std::env::var_os("APPIMAGE").is_some(),
    }
}


#[tauri::command]
pub(crate) fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return Err("Only http/https URLs are allowed".to_string());
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed to open URL: {e}"))?;
        #[allow(clippy::needless_return)]
        {
            return Ok(());
        }
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed to open URL: {e}"))?;
        Ok(())
    }
    #[cfg(target_os = "windows")]
    {
        let mut cmd = std::process::Command::new("cmd");
        hide_console_window(&mut cmd);
        cmd.args(["/C", "start", "", trimmed])
            .spawn()
            .map_err(|e| format!("Failed to open URL: {e}"))?;
        return Ok(());
    }
}

pub(crate) fn encode_base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((triple >> 18) & 0x3F) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3F) as usize] as char);
        out.push(if chunk.len() > 1 { TABLE[((triple >> 6) & 0x3F) as usize] as char } else { '=' });
        out.push(if chunk.len() > 2 { TABLE[(triple & 0x3F) as usize] as char } else { '=' });
    }
    out
}

#[tauri::command]
pub(crate) async fn read_local_image_data_url(path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || read_local_image_data_url_sync(path))
        .await
        .map_err(|e| e.to_string())?
}

pub(crate) fn allowed_image_roots() -> Vec<PathBuf> {
    let home = ohmyskills_core::catalog::dirs_home();
    let mut roots = vec![
        home.join(".gemini"),
        home.join(".claude"),
        home.join(".codex"),
        home.join(".qoder"),
        home.join(".qoder-cn"),
        home.join(".cursor"),
        home.join(".workbuddy"),
        home.join(".qwenworkcn"),
        home.join(".doubao"),
        home.join("Doubao"),
        home.join("DoubaoWork"),
        home.join(".trae"),
        home.join(".trae-cn"),
        home.join(".codebuddy"),
        home.join(".codebuddy-cn"),
        home.join(".kimi"),
    ];
    for tpl in [
        "%APPDATA%/Claude",
        "%APPDATA%/Doubao",
        "%LOCALAPPDATA%/Doubao",
        "%APPDATA%/DoubaoWork",
        "%LOCALAPPDATA%/DoubaoWork",
        "%APPDATA%/QwenWorkCN",
        "%LOCALAPPDATA%/QwenWorkCN",
        "$XDG_CONFIG_HOME/Doubao",
        "$XDG_CONFIG_HOME/QwenWorkCN",
    ] {
        roots.push(resolve_platform_path(tpl));
    }
    roots
}

pub(crate) fn is_path_within_allowed_roots(canonical: &Path, roots: &[PathBuf]) -> bool {
    let clean_canonical = strip_verbatim_prefix(canonical);
    roots.iter().any(|root| {
        let clean_root = fs::canonicalize(root)
            .map(|p| strip_verbatim_prefix(&p))
            .unwrap_or_else(|_| strip_verbatim_prefix(root));
        clean_canonical.starts_with(&clean_root)
    })
}

pub(crate) fn read_local_image_data_url_sync(path: String) -> Result<String, String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("Empty image path".to_string());
    }
    let candidate = std::path::PathBuf::from(trimmed);
    let canonical = std::fs::canonicalize(&candidate)
        .map_err(|e| format!("Image not accessible: {e}"))?;
    let roots = allowed_image_roots();
    if !is_path_within_allowed_roots(&canonical, &roots) {
        return Err("Image path outside allowed AI assistant directories".to_string());
    }
    let ext = canonical
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .unwrap_or_default();
    let mime = match ext.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        _ => return Err("Unsupported image format".to_string()),
    };
    let meta = std::fs::metadata(&canonical).map_err(|e| format!("Failed to stat image: {e}"))?;
    if meta.len() > 10 * 1024 * 1024 {
        return Err("Image exceeds 10MB limit".to_string());
    }
    let bytes = std::fs::read(&canonical).map_err(|e| format!("Failed to read image: {e}"))?;
    Ok(format!("data:{};base64,{}", mime, encode_base64(&bytes)))
}

