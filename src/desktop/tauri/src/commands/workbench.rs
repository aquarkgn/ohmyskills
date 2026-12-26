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
    compile_router as core_compile_router, diagnose_skills as core_diagnose_skills,
    diagnose_skills_in_dir as core_diagnose_skills_in_dir,
    estimate_tokens as core_estimate_tokens, get_default_sponsor as core_get_default_sponsor, parse_file as core_parse_file, DiagnosticReport,
    SkillModel, SponsorInfo, ROUTER_TARGETS,
};
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};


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

pub(crate) fn collect_project_rule_files(dir: &Path, files: &mut Vec<PathBuf>) {
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
                if matches!(name, "node_modules" | ".git" | "target" | ".planning" | "dist" | "dist-site" | "dist-app") {
                    continue;
                }
                collect_project_rule_files(&path, files);
            } else if path.is_file() {
                let fname = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
                if fname.ends_with(".mdc")
                    || fname.ends_with(".md")
                    || fname == ".cursorrules"
                    || fname == "AGENTS.md"
                    || fname == "CLAUDE.md"
                {
                    files.push(path);
                }
            }
        }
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
pub(crate) async fn audit_directory(dir: String) -> Result<AuditResultPayload, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = Path::new(&dir);
        if !root.exists() || !root.is_dir() {
            return Err(format!("目录不存在或不可读: {}", dir));
        }
        let mut files = Vec::new();
        collect_project_rule_files(root, &mut files);
        let mut skills = Vec::new();
        for f in files {
            if let Ok(content) = fs::read_to_string(&f) {
                let fname = f.file_name().and_then(|n| n.to_str()).unwrap_or("");
                let p_str = f.to_string_lossy().to_string();
                skills.push(core_parse_file(fname, &content, &p_str));
            }
        }
        let report = core_diagnose_skills_in_dir(&skills, root);
        let mut routers = HashMap::new();
        for target in ROUTER_TARGETS {
            routers.insert((*target).to_string(), core_compile_router(&skills, target));
        }
        Ok(AuditResultPayload {
            directory: dir,
            skills,
            report,
            routers,
        })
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
        return Ok(());
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed to open URL: {e}"))?;
        return Ok(());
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
    let mut out = String::with_capacity(((bytes.len() + 2) / 3) * 4);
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

