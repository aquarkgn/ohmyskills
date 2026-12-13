use ohmyskills_core::catalog::{
    get_catalog_dir, get_ohmyskills_dir, load_registry, load_scan_rules_config,
    save_scan_rules_config,
};
use ohmyskills_core::history::{load_history, rank_skills};
use ohmyskills_core::models::{
    AnalyticsReport, AutoScanConfig, HistoryStore, Registry, RouteCandidate, ScanRecord,
    ScanRulesConfig,
};
use ohmyskills_core::scanner::{
    clear_scan_history as core_clear_scan_history, execute_tracked_scan, get_analytics_path,
    load_auto_scan_config as core_load_auto_scan_config,
    load_scan_history as core_load_scan_history,
    save_auto_scan_config as core_save_auto_scan_config,
};
use ohmyskills_core::skillsync::{default_targets, run_sync, SyncReport};
use ohmyskills_core::{
    compile_router as core_compile_router, diagnose_skills as core_diagnose_skills,
    estimate_tokens as core_estimate_tokens, get_default_sponsor as core_get_default_sponsor,
    load_update_state, parse_file as core_parse_file, save_update_state, DiagnosticReport,
    SkillModel, SponsorInfo, UpdateState,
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
pub struct UpdateStatePayload {
    pub current_version: String,
    pub repo: String,
    pub skipped_version: Option<String>,
    pub last_checked_at: Option<u64>,
    pub auto_check_enabled: bool,
}

fn build_update_state_payload(state: UpdateState) -> UpdateStatePayload {
    UpdateStatePayload {
        current_version: env!("CARGO_PKG_VERSION").to_string(),
        repo: "aquarkgn/ohmyskills".to_string(),
        skipped_version: state.skipped_version,
        last_checked_at: state.last_checked_at,
        auto_check_enabled: state.auto_check_enabled,
    }
}

fn load_workbench_snapshot() -> WorkbenchPayload {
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

fn collect_project_rule_files(dir: &Path, files: &mut Vec<PathBuf>) {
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
fn parse_file(filename: String, content: String, path: String) -> SkillModel {
    core_parse_file(&filename, &content, &path)
}

#[tauri::command]
fn estimate_tokens(text: String) -> usize {
    core_estimate_tokens(&text)
}

#[tauri::command]
fn compile_router(skills: Vec<SkillModel>, platform: String) -> String {
    core_compile_router(&skills, &platform)
}

#[tauri::command]
fn diagnose_skills(skills: Vec<SkillModel>) -> DiagnosticReport {
    core_diagnose_skills(&skills)
}

#[tauri::command]
fn get_sponsor_info() -> SponsorInfo {
    core_get_default_sponsor()
}

#[tauri::command]
fn get_workbench_data() -> WorkbenchPayload {
    load_workbench_snapshot()
}

#[tauri::command]
async fn run_full_scan(trigger: Option<String>) -> Result<WorkbenchPayload, String> {
    let trig = trigger.unwrap_or_else(|| "manual".to_string());
    tauri::async_runtime::spawn_blocking(move || {
        execute_tracked_scan(&trig)?;
        Ok(load_workbench_snapshot())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn get_scan_history() -> Vec<ScanRecord> {
    core_load_scan_history()
}

#[tauri::command]
fn clear_scan_history() -> Result<Vec<ScanRecord>, String> {
    core_clear_scan_history().map_err(|e| e.to_string())?;
    Ok(Vec::new())
}

#[tauri::command]
fn get_auto_scan_config() -> AutoScanConfig {
    core_load_auto_scan_config()
}

#[tauri::command]
fn set_auto_scan_config(config: AutoScanConfig) -> Result<AutoScanConfig, String> {
    core_save_auto_scan_config(&config).map_err(|e| e.to_string())?;
    Ok(core_load_auto_scan_config())
}

#[tauri::command]
async fn sync_skills(dry_run: bool, only: Option<Vec<String>>) -> Result<SyncReport, String> {
    tauri::async_runtime::spawn_blocking(move || {
        run_sync(dry_run, only.as_deref(), true).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn route_skills(query: String, limit: Option<usize>) -> Vec<RouteCandidate> {
    let reg = load_registry().unwrap_or_default();
    let history = load_history();
    let cap = limit.unwrap_or(8).clamp(1, 50);
    rank_skills(&query, &reg, &history, cap)
}

#[tauri::command]
async fn audit_directory(dir: String) -> Result<AuditResultPayload, String> {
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
        let report = core_diagnose_skills(&skills);
        let mut routers = HashMap::new();
        for target in ["cursor", "claude", "antigravity"] {
            routers.insert(target.to_string(), core_compile_router(&skills, target));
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
fn get_update_state() -> UpdateStatePayload {
    build_update_state_payload(load_update_state())
}

#[tauri::command]
fn set_skipped_version(version: Option<String>) -> Result<UpdateStatePayload, String> {
    let mut state = load_update_state();
    state.skipped_version = version
        .map(|v| v.trim().trim_start_matches('v').to_string())
        .filter(|v| !v.is_empty());
    save_update_state(&state)?;
    Ok(build_update_state_payload(state))
}

#[tauri::command]
fn save_update_check_state(
    last_checked_at: Option<u64>,
    auto_check_enabled: Option<bool>,
) -> Result<UpdateStatePayload, String> {
    let mut state = load_update_state();
    if let Some(ts) = last_checked_at {
        state.last_checked_at = Some(ts);
    }
    if let Some(enabled) = auto_check_enabled {
        state.auto_check_enabled = enabled;
    }
    save_update_state(&state)?;
    Ok(build_update_state_payload(state))
}

#[tauri::command]
fn get_custom_scan_dirs() -> Vec<ohmyskills_core::catalog::CustomScanDir> {
    ohmyskills_core::catalog::load_custom_scan_dirs()
}

#[tauri::command]
fn set_custom_scan_dirs(
    dirs: Vec<ohmyskills_core::catalog::CustomScanDir>,
) -> Result<Vec<ohmyskills_core::catalog::CustomScanDir>, String> {
    ohmyskills_core::catalog::save_custom_scan_dirs(&dirs).map_err(|e| e.to_string())?;
    Ok(ohmyskills_core::catalog::load_custom_scan_dirs())
}

#[tauri::command]
fn get_scan_rules_config() -> ScanRulesConfig {
    load_scan_rules_config()
}

#[tauri::command]
fn set_scan_rules_config(config: ScanRulesConfig) -> Result<ScanRulesConfig, String> {
    save_scan_rules_config(&config).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_default_scan_targets() -> Vec<DetectedEditor> {
    default_targets()
        .into_iter()
        .filter(|t| t.installed || t.dir.exists() || t.default_enabled)
        .map(|t| DetectedEditor {
            id: t.id,
            name: t.name,
            dir: t.dir.to_string_lossy().to_string(),
            installed: t.installed || t.dir.exists(),
            default_enabled: t.default_enabled,
            vendor: t.vendor,
            region: t.region,
            sync_mode: t.sync_mode,
        })
        .collect()
}

#[tauri::command]
async fn pick_scan_directory() -> Result<Option<String>, String> {
    #[cfg(target_os = "macos")]
    {
        let output = tauri::async_runtime::spawn_blocking(|| {
            std::process::Command::new("osascript")
                .args([
                    "-e",
                    r#"POSIX path of (choose folder with prompt "选择自定义技能扫描目录")"#,
                ])
                .output()
        })
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())?;

        if output.status.success() {
            let p = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if !p.is_empty() {
                return Ok(Some(p.trim_end_matches('/').to_string()));
            }
        }
        return Ok(None);
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(None)
    }
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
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
        std::process::Command::new("cmd")
            .args(["/C", "start", "", trimmed])
            .spawn()
            .map_err(|e| format!("Failed to open URL: {e}"))?;
        return Ok(());
    }
}

fn encode_base64(bytes: &[u8]) -> String {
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
fn read_local_image_data_url(path: String) -> Result<String, String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("Empty image path".to_string());
    }
    let candidate = std::path::PathBuf::from(trimmed);
    let canonical = std::fs::canonicalize(&candidate)
        .map_err(|e| format!("Image not accessible: {e}"))?;
    let home = ohmyskills_core::catalog::dirs_home();
    let allowed_roots = [
        home.join(".gemini"),
        home.join(".claude"),
        home.join(".codex"),
        home.join(".qoder"),
        home.join(".cursor"),
    ];
    if !allowed_roots.iter().any(|root| canonical.starts_with(root)) {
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

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            parse_file,
            estimate_tokens,
            compile_router,
            diagnose_skills,
            get_sponsor_info,
            get_workbench_data,
            run_full_scan,
            get_scan_history,
            clear_scan_history,
            get_auto_scan_config,
            set_auto_scan_config,
            sync_skills,
            route_skills,
            audit_directory,
            get_update_state,
            set_skipped_version,
            save_update_check_state,
            get_custom_scan_dirs,
            set_custom_scan_dirs,
            get_scan_rules_config,
            set_scan_rules_config,
            get_default_scan_targets,
            pick_scan_directory,
            open_external_url,
            read_local_image_data_url,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
