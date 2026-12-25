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
use ohmyskills_core::paths::{hide_console_window, resolve_platform_path, strip_verbatim_prefix};
use ohmyskills_core::skillsync::{default_targets, run_sync, SyncReport};
use ohmyskills_core::{
    compile_router as core_compile_router, diagnose_skills as core_diagnose_skills,
    estimate_tokens as core_estimate_tokens, get_default_sponsor as core_get_default_sponsor,
    load_update_state, parse_file as core_parse_file, save_update_state, DiagnosticReport,
    SkillModel, SponsorInfo, UpdateState,
};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use tauri::Emitter;

mod screenshot;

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

#[derive(Debug, Serialize)]
pub struct PlatformInfoPayload {
    pub os: String,
    pub arch: String,
    pub is_appimage: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct UpdateProgressEvent {
    pub stage: String,
    pub message: String,
}

#[derive(Debug, Serialize)]
pub struct UpdateInstallResult {
    pub action: String,
    pub message: String,
    pub file_path: Option<String>,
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
async fn get_workbench_data() -> Result<WorkbenchPayload, String> {
    tauri::async_runtime::spawn_blocking(load_workbench_snapshot)
        .await
        .map_err(|e| e.to_string())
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
async fn get_scan_history() -> Result<Vec<ScanRecord>, String> {
    tauri::async_runtime::spawn_blocking(core_load_scan_history)
        .await
        .map_err(|e| e.to_string())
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
async fn route_skills(query: String, limit: Option<usize>) -> Result<Vec<RouteCandidate>, String> {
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
fn get_platform_info() -> PlatformInfoPayload {
    PlatformInfoPayload {
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        is_appimage: cfg!(target_os = "linux") && std::env::var_os("APPIMAGE").is_some(),
    }
}

fn is_allowed_release_download_url(url: &str) -> bool {
    let u = url.trim();
    u.starts_with("https://github.com/aquarkgn/ohmyskills/")
        || u.starts_with("https://objects.githubusercontent.com/")
        || u.starts_with("https://release-assets.githubusercontent.com/")
}

fn is_safe_asset_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 160
        && !name.contains("..")
        && !name.contains('/')
        && !name.contains('\\')
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
}

fn emit_update_progress(app: &tauri::AppHandle, stage: &str, message: &str) {
    let _ = app.emit(
        "update-install-progress",
        UpdateProgressEvent {
            stage: stage.to_string(),
            message: message.to_string(),
        },
    );
}

fn download_file_via_curl(url: &str, dest: &Path) -> Result<(), String> {
    let mut cmd = std::process::Command::new("curl");
    hide_console_window(&mut cmd);
    let status = cmd
        .args([
            "-fSL",
            "--connect-timeout",
            "15",
            "--max-time",
            "300",
            "--retry",
            "2",
            "-o",
        ])
        .arg(dest)
        .arg(url)
        .status()
        .map_err(|e| format!("无法启动下载器 curl: {e}"))?;
    if !status.success() {
        return Err(format!("下载失败（curl 退出码 {:?}）", status.code()));
    }
    let meta = fs::metadata(dest).map_err(|e| format!("无法读取已下载文件: {e}"))?;
    if meta.len() == 0 {
        return Err("下载的文件为空".to_string());
    }
    Ok(())
}

fn compute_file_sha256(path: &Path) -> Result<String, String> {
    let mut file =
        fs::File::open(path).map_err(|e| format!("无法打开文件计算 SHA256: {e}"))?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 64 * 1024];
    loop {
        let n = file
            .read(&mut buf)
            .map_err(|e| format!("读取文件计算 SHA256 失败: {e}"))?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    let digest = hasher.finalize();
    Ok(digest.iter().map(|b| format!("{:02x}", b)).collect())
}

fn verify_downloaded_sha256(
    file_path: &Path,
    asset_name: &str,
    sha256_url: &str,
    tmp_dir: &Path,
) -> Result<(), String> {
    let sums_path = tmp_dir.join("SHA256SUMS.txt");
    download_file_via_curl(sha256_url, &sums_path)?;
    let sums_text =
        fs::read_to_string(&sums_path).map_err(|e| format!("读取校验清单失败: {e}"))?;
    let expected = sums_text.lines().find_map(|line| {
        let mut parts = line.split_whitespace();
        let hash = parts.next()?;
        let name = parts.next()?.trim_start_matches('*');
        if name == asset_name {
            Some(hash.to_ascii_lowercase())
        } else {
            None
        }
    });
    let Some(expected_hash) = expected else {
        return Ok(());
    };
    let actual_hash = compute_file_sha256(file_path)?;
    if actual_hash != expected_hash {
        let _ = fs::remove_file(file_path);
        return Err(format!(
            "安装包 SHA256 校验失败（期望 {}，实际 {}），已自动删除损坏文件",
            &expected_hash[..12.min(expected_hash.len())],
            &actual_hash[..12.min(actual_hash.len())]
        ));
    }
    Ok(())
}

#[cfg(target_os = "macos")]
fn find_current_app_bundle() -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    for ancestor in exe.ancestors() {
        if ancestor.extension().and_then(|e| e.to_str()) == Some("app") {
            return Some(ancestor.to_path_buf());
        }
    }
    None
}

#[tauri::command]
async fn install_release_update(
    app: tauri::AppHandle,
    download_url: String,
    asset_name: String,
    sha256_url: Option<String>,
) -> Result<UpdateInstallResult, String> {
    let url = download_url.trim().to_string();
    let name = asset_name.trim().to_string();
    if !is_allowed_release_download_url(&url) {
        return Err("不允许的更新下载地址".to_string());
    }
    if !is_safe_asset_name(&name) {
        return Err("非法的安装包文件名".to_string());
    }
    if let Some(ref s_url) = sha256_url {
        if !s_url.trim().is_empty() && !is_allowed_release_download_url(s_url) {
            return Err("不允许的校验清单地址".to_string());
        }
    }

    let app_handle = app.clone();
    let result = tauri::async_runtime::spawn_blocking(move || -> Result<UpdateInstallResult, String> {
        let updates_dir = get_ohmyskills_dir().join("updates");
        if updates_dir.exists() {
            let _ = fs::remove_dir_all(&updates_dir);
        }
        fs::create_dir_all(&updates_dir)
            .map_err(|e| format!("无法创建更新缓存目录: {e}"))?;

        let downloaded_file = updates_dir.join(&name);
        emit_update_progress(&app_handle, "downloading", &format!("正在下载 {name}..."));
        download_file_via_curl(&url, &downloaded_file)?;

        if let Some(ref s_url) = sha256_url {
            let trimmed = s_url.trim();
            if !trimmed.is_empty() {
                emit_update_progress(&app_handle, "verifying", "正在校验安装包完整性 (SHA256)...");
                verify_downloaded_sha256(&downloaded_file, &name, trimmed, &updates_dir)?;
            }
        }

        #[cfg(target_os = "macos")]
        {
            if name.ends_with(".app.tar.gz") {
                emit_update_progress(&app_handle, "installing", "正在解压并签名新版本应用...");
                let extract_dir = updates_dir.join("extracted");
                fs::create_dir_all(&extract_dir)
                    .map_err(|e| format!("无法创建解压目录: {e}"))?;
                let tar_status = std::process::Command::new("tar")
                    .args(["-xzf"])
                    .arg(&downloaded_file)
                    .arg("-C")
                    .arg(&extract_dir)
                    .status()
                    .map_err(|e| format!("无法调用 tar 解压: {e}"))?;
                if !tar_status.success() {
                    return Err("解压更新归档包失败".to_string());
                }

                let new_app = extract_dir.join("OhMySkills.app");
                if !new_app.exists() {
                    return Err("更新归档包中未找到 OhMySkills.app".to_string());
                }

                let _ = std::process::Command::new("xattr")
                    .args(["-cr"])
                    .arg(&new_app)
                    .status();
                let sign_status = std::process::Command::new("codesign")
                    .args(["--force", "--deep", "--sign", "-"])
                    .arg(&new_app)
                    .status();
                if let Ok(st) = sign_status {
                    if !st.success() {
                        return Err("新版本本地签名验证失败，已中止替换".to_string());
                    }
                }

                let target_app = find_current_app_bundle()
                    .unwrap_or_else(|| PathBuf::from("/Applications/OhMySkills.app"));
                let pid = std::process::id();
                let script_path = updates_dir.join("apply_update.sh");
                let backup_app = updates_dir.join("OhMySkills.app.bak");
                let script_content = format!(
                    "#!/bin/bash\nset -e\nPID={pid}\nNEW_APP={new_app}\nTARGET_APP={target_app}\nBACKUP_APP={backup_app}\nfor _ in $(seq 1 50); do\n  if ! kill -0 \"$PID\" 2>/dev/null; then break; fi\n  sleep 0.2\ndone\nif [ -d \"$TARGET_APP\" ]; then\n  rm -rf \"$BACKUP_APP\"\n  mv \"$TARGET_APP\" \"$BACKUP_APP\"\nfi\nif mv \"$NEW_APP\" \"$TARGET_APP\"; then\n  xattr -cr \"$TARGET_APP\" 2>/dev/null || true\n  rm -rf \"$BACKUP_APP\"\n  open -n \"$TARGET_APP\"\nelse\n  if [ -d \"$BACKUP_APP\" ] && [ ! -d \"$TARGET_APP\" ]; then\n    mv \"$BACKUP_APP\" \"$TARGET_APP\"\n  fi\n  exit 1\nfi\n",
                    pid = pid,
                    new_app = shell_single_quote(&new_app.to_string_lossy()),
                    target_app = shell_single_quote(&target_app.to_string_lossy()),
                    backup_app = shell_single_quote(&backup_app.to_string_lossy()),
                );
                fs::write(&script_path, script_content)
                    .map_err(|e| format!("无法写入升级脚本: {e}"))?;
                let _ = std::process::Command::new("chmod")
                    .args(["+x"])
                    .arg(&script_path)
                    .status();

                emit_update_progress(&app_handle, "restarting", "更新准备就绪，即将自动重启...");
                std::process::Command::new("nohup")
                    .arg("bash")
                    .arg(&script_path)
                    .stdin(std::process::Stdio::null())
                    .stdout(std::process::Stdio::null())
                    .stderr(std::process::Stdio::null())
                    .spawn()
                    .map_err(|e| format!("无法启动后台升级脚本: {e}"))?;

                return Ok(UpdateInstallResult {
                    action: "restarting".to_string(),
                    message: "更新已下载并校验通过，正在自动替换并重启应用...".to_string(),
                    file_path: Some(target_app.to_string_lossy().to_string()),
                });
            }

            let _ = std::process::Command::new("xattr")
                .args(["-d", "com.apple.quarantine"])
                .arg(&downloaded_file)
                .status();
            std::process::Command::new("open")
                .arg(&downloaded_file)
                .spawn()
                .map_err(|e| format!("无法打开安装包: {e}"))?;
            return Ok(UpdateInstallResult {
                action: "opened_installer".to_string(),
                message: "已下载并校验安装包，已为您打开安装程序。".to_string(),
                file_path: Some(downloaded_file.to_string_lossy().to_string()),
            });
        }

        #[cfg(target_os = "windows")]
        {
            emit_update_progress(&app_handle, "installing", "正在启动安装向导...");
            let mut cmd = std::process::Command::new("cmd");
            hide_console_window(&mut cmd);
            cmd.args(["/C", "start", ""])
                .arg(&downloaded_file)
                .spawn()
                .map_err(|e| format!("无法启动安装程序: {e}"))?;
            return Ok(UpdateInstallResult {
                action: "restarting".to_string(),
                message: "已下载并校验安装包，正在启动安装向导...".to_string(),
                file_path: Some(downloaded_file.to_string_lossy().to_string()),
            });
        }

        #[cfg(target_os = "linux")]
        {
            use std::os::unix::fs::PermissionsExt;
            if name.ends_with(".AppImage") {
                if let Ok(mut perms) = fs::metadata(&downloaded_file).map(|m| m.permissions()) {
                    perms.set_mode(0o755);
                    let _ = fs::set_permissions(&downloaded_file, perms);
                }
                if let Ok(appimage_path) = std::env::var("APPIMAGE") {
                    let target = PathBuf::from(&appimage_path);
                    let parent = target.parent().unwrap_or_else(|| Path::new("/"));
                    let probe = parent.join(".oms_write_probe");
                    let writable = fs::OpenOptions::new()
                        .create(true)
                        .write(true)
                        .open(&probe)
                        .map(|_| {
                            let _ = fs::remove_file(&probe);
                            true
                        })
                        .unwrap_or(false);
                    if !writable {
                        return Err(format!(
                            "当前 AppImage 所在目录不可写（{}），请手动使用 {} 替换",
                            parent.display(),
                            downloaded_file.display()
                        ));
                    }

                    let pid = std::process::id();
                    let script_path = updates_dir.join("apply_update.sh");
                    let script_content = format!(
                        "#!/bin/bash\nset -e\nPID={pid}\nNEW_IMG={new_img}\nTARGET_IMG={target_img}\nfor _ in $(seq 1 50); do\n  if ! kill -0 \"$PID\" 2>/dev/null; then break; fi\n  sleep 0.2\ndone\nmv -f \"$NEW_IMG\" \"$TARGET_IMG\" 2>/dev/null || cp -f \"$NEW_IMG\" \"$TARGET_IMG\"\nchmod +x \"$TARGET_IMG\"\nnohup \"$TARGET_IMG\" >/dev/null 2>&1 &\n",
                        pid = pid,
                        new_img = shell_single_quote(&downloaded_file.to_string_lossy()),
                        target_img = shell_single_quote(&target.to_string_lossy()),
                    );
                    fs::write(&script_path, script_content)
                        .map_err(|e| format!("无法写入升级脚本: {e}"))?;
                    if let Ok(mut perms) = fs::metadata(&script_path).map(|m| m.permissions()) {
                        perms.set_mode(0o755);
                        let _ = fs::set_permissions(&script_path, perms);
                    }
                    emit_update_progress(&app_handle, "restarting", "更新准备就绪，即将自动重启...");
                    std::process::Command::new("nohup")
                        .arg("bash")
                        .arg(&script_path)
                        .stdin(std::process::Stdio::null())
                        .stdout(std::process::Stdio::null())
                        .stderr(std::process::Stdio::null())
                        .spawn()
                        .map_err(|e| format!("无法启动升级脚本: {e}"))?;
                    return Ok(UpdateInstallResult {
                        action: "restarting".to_string(),
                        message: "更新已下载并校验通过，正在自动替换并重启...".to_string(),
                        file_path: Some(target.to_string_lossy().to_string()),
                    });
                }
            }

            if std::process::Command::new("xdg-open")
                .arg(&downloaded_file)
                .stdin(std::process::Stdio::null())
                .stdout(std::process::Stdio::null())
                .stderr(std::process::Stdio::null())
                .spawn()
                .is_ok()
            {
                return Ok(UpdateInstallResult {
                    action: "opened_installer".to_string(),
                    message: format!("安装包已下载并校验通过，已拉起系统打开 {}", downloaded_file.to_string_lossy()),
                    file_path: Some(downloaded_file.to_string_lossy().to_string()),
                });
            }
            return Ok(UpdateInstallResult {
                action: "downloaded".to_string(),
                message: format!("安装包已下载并校验至 {}", downloaded_file.to_string_lossy()),
                file_path: Some(downloaded_file.to_string_lossy().to_string()),
            });
        }
    })
    .await
    .map_err(|e| format!("更新任务异常: {e}"))??;

    if result.action == "restarting" {
        let exit_app = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(350));
            exit_app.exit(0);
        });
    }
    Ok(result)
}

fn shell_single_quote(s: &str) -> String {
    format!("'{}'", s.replace('\'', "'\"'\"'"))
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
    #[cfg(target_os = "windows")]
    {
        let output = tauri::async_runtime::spawn_blocking(|| {
            let script = r#"
Add-Type -AssemblyName System.Windows.Forms
$owner = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true; ShowInTaskbar = $false; Width = 1; Height = 1; StartPosition = 'Manual'; Location = New-Object System.Drawing.Point(-32000, -32000) }
$dlg = New-Object System.Windows.Forms.FolderBrowserDialog
$dlg.Description = '选择自定义技能扫描目录'
$dlg.UseDescriptionForTitle = $true
if ($dlg.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) {
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  Write-Output $dlg.SelectedPath
}
$owner.Dispose()
"#;
            let mut cmd = std::process::Command::new("powershell");
            hide_console_window(&mut cmd);
            cmd.args(["-NoProfile", "-Sta", "-Command", script])
                .output()
        })
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| format!("无法拉起 Windows 目录选择器: {e}"))?;

        if output.status.success() {
            let p = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if !p.is_empty() {
                return Ok(Some(p));
            }
        }
        return Ok(None);
    }
    #[cfg(target_os = "linux")]
    {
        let res = tauri::async_runtime::spawn_blocking(|| -> Result<Option<String>, String> {
            match std::process::Command::new("zenity")
                .args([
                    "--file-selection",
                    "--directory",
                    "--title=选择自定义技能扫描目录",
                ])
                .output()
            {
                Ok(out) => {
                    if out.status.success() {
                        let p = String::from_utf8_lossy(&out.stdout).trim().to_string();
                        if !p.is_empty() {
                            return Ok(Some(p));
                        }
                    }
                    return Ok(None);
                }
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
                Err(e) => return Err(format!("调用 zenity 目录选择器失败: {e}")),
            }

            let home = ohmyskills_core::catalog::dirs_home();
            match std::process::Command::new("kdialog")
                .args([
                    "--getexistingdirectory",
                    &home.to_string_lossy(),
                    "--title",
                    "选择自定义技能扫描目录",
                ])
                .output()
            {
                Ok(out) => {
                    if out.status.success() {
                        let p = String::from_utf8_lossy(&out.stdout).trim().to_string();
                        if !p.is_empty() {
                            return Ok(Some(p));
                        }
                    }
                    Ok(None)
                }
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => Err(
                    "未检测到系统目录选择工具（zenity 或 kdialog），请在输入框直接填写路径"
                        .to_string(),
                ),
                Err(e) => Err(format!("调用 kdialog 目录选择器失败: {e}")),
            }
        })
        .await
        .map_err(|e| e.to_string())??;
        return Ok(res);
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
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
        let mut cmd = std::process::Command::new("cmd");
        hide_console_window(&mut cmd);
        cmd.args(["/C", "start", "", trimmed])
            .spawn()
            .map_err(|e| format!("Failed to open URL: {e}"))?;
        return Ok(());
    }
}

#[derive(Debug, Clone, Serialize, Default, PartialEq, Eq)]
pub struct JumpCapabilities {
    pub os: String,
    pub doubao: bool,
    pub doubaowork: bool,
    pub codex_app: bool,
    pub codex_cli: bool,
    pub claude_cli: bool,
    pub agy_cli: bool,
    pub opencode_cli: bool,
    pub workbuddy: bool,
    pub qwenworkcn: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct OpenSessionResult {
    pub ok: bool,
    pub action: String, // "deep_link" | "browser" | "terminal" | "app_home" | "copy_command"
    pub target_used: String,
    pub url_or_command: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fallback_reason: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum SessionJumpPlan {
    DeepLink {
        target_used: &'static str,
        bundle_id: &'static str,
        url: String,
        fallback_browser_url: Option<String>,
        fallback_cli: Option<(&'static str, Vec<String>, String)>,
        fallback_reason: Option<&'static str>,
    },
    Browser {
        target_used: &'static str,
        url: String,
        fallback_reason: Option<&'static str>,
    },
    Terminal {
        target_used: &'static str,
        program: &'static str,
        args: Vec<String>,
        command_display: String,
        fallback_reason: Option<&'static str>,
    },
    #[allow(dead_code)]
    AppHome {
        target_used: &'static str,
        bundle_id: &'static str,
        scheme_url: &'static str,
        session_id: String,
    },
    CopyCommand {
        target_used: &'static str,
        text: String,
        fallback_reason: Option<&'static str>,
    },
}

fn is_valid_numeric_id(sid: &str) -> bool {
    !sid.is_empty() && sid.len() <= 32 && sid.chars().all(|c| c.is_ascii_digit())
}

fn is_valid_uuid(sid: &str) -> bool {
    if sid.len() != 36 {
        return false;
    }
    sid.bytes().enumerate().all(|(idx, b)| match idx {
        8 | 13 | 18 | 23 => b == b'-',
        _ => b.is_ascii_hexdigit(),
    })
}

fn is_valid_safe_token_id(sid: &str, max_len: usize, allow_dot: bool) -> bool {
    if sid.is_empty() || sid.len() > max_len || sid.starts_with('-') {
        return false;
    }
    sid.chars().all(|c| {
        c.is_ascii_alphanumeric() || c == '_' || c == '-' || (allow_dot && c == '.')
    })
}

fn find_cli_binary(name: &str) -> Option<PathBuf> {
    let mut candidate_dirs: Vec<PathBuf> = Vec::new();
    if let Some(path_var) = std::env::var_os("PATH") {
        candidate_dirs.extend(std::env::split_paths(&path_var));
    }
    let home = ohmyskills_core::catalog::dirs_home();
    #[cfg(not(target_os = "windows"))]
    {
        candidate_dirs.push(home.join(".local").join("bin"));
        candidate_dirs.push(home.join(".opencode").join("bin"));
        candidate_dirs.push(home.join(".npm-global").join("bin"));
        candidate_dirs.push(PathBuf::from("/opt/homebrew/bin"));
        candidate_dirs.push(PathBuf::from("/usr/local/bin"));
    }
    #[cfg(target_os = "windows")]
    {
        candidate_dirs.push(resolve_platform_path("%APPDATA%/npm"));
        candidate_dirs.push(resolve_platform_path("%LOCALAPPDATA%/Programs"));
        candidate_dirs.push(home.join(".local").join("bin"));
        candidate_dirs.push(home.join(".opencode").join("bin"));
    }

    for dir in candidate_dirs {
        #[cfg(target_os = "windows")]
        {
            for ext in ["exe", "cmd", "bat"] {
                let p = dir.join(format!("{name}.{ext}"));
                if p.is_file() {
                    return Some(p);
                }
            }
        }
        #[cfg(not(target_os = "windows"))]
        {
            let p = dir.join(name);
            if p.is_file() {
                return Some(p);
            }
        }
    }
    None
}

#[cfg(target_os = "macos")]
fn has_macos_app(app_names: &[&str]) -> bool {
    let home = ohmyskills_core::catalog::dirs_home();
    let roots = [PathBuf::from("/Applications"), home.join("Applications")];
    app_names.iter().any(|name| {
        let bundle_name = format!("{name}.app");
        roots.iter().any(|root| root.join(&bundle_name).exists())
    })
}

#[cfg(target_os = "windows")]
fn windows_has_url_scheme(scheme: &str) -> bool {
    if scheme.is_empty()
        || !scheme
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return false;
    }
    for key in [
        format!(r"HKCU\Software\Classes\{scheme}\shell\open\command"),
        format!(r"HKLM\Software\Classes\{scheme}\shell\open\command"),
    ] {
        let mut cmd = std::process::Command::new("reg");
        hide_console_window(&mut cmd);
        if let Ok(out) = cmd.args(["query", &key]).output() {
            if out.status.success() {
                let stdout = String::from_utf8_lossy(&out.stdout);
                if !stdout.trim().is_empty() {
                    return true;
                }
            }
        }
    }
    false
}

#[cfg(target_os = "windows")]
fn windows_has_known_exe(templates: &[&str]) -> bool {
    templates
        .iter()
        .any(|tpl| resolve_platform_path(tpl).is_file())
}

#[cfg(target_os = "linux")]
fn linux_has_url_scheme(scheme: &str) -> bool {
    if scheme.is_empty()
        || !scheme
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return false;
    }
    let Ok(out) = std::process::Command::new("xdg-mime")
        .args(["query", "default", &format!("x-scheme-handler/{scheme}")])
        .output()
    else {
        return false;
    };
    if !out.status.success() {
        return false;
    }
    let desktop = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if desktop.is_empty() || !desktop.ends_with(".desktop") {
        return false;
    }
    let home = ohmyskills_core::catalog::dirs_home();
    let mut app_dirs = vec![
        home.join(".local").join("share").join("applications"),
        PathBuf::from("/usr/local/share/applications"),
        PathBuf::from("/usr/share/applications"),
    ];
    if let Ok(xdg_dirs) = std::env::var("XDG_DATA_DIRS") {
        for d in xdg_dirs.split(':').filter(|s| !s.trim().is_empty()) {
            app_dirs.push(PathBuf::from(d).join("applications"));
        }
    }
    app_dirs.iter().any(|dir| dir.join(&desktop).is_file())
}

fn detect_jump_capabilities() -> JumpCapabilities {
    let os = std::env::consts::OS.to_string();
    let codex_cli = find_cli_binary("codex").is_some();
    let claude_cli = find_cli_binary("claude").is_some();
    let agy_cli = find_cli_binary("agy").is_some();
    let opencode_cli = find_cli_binary("opencode").is_some();

    #[cfg(target_os = "macos")]
    {
        return JumpCapabilities {
            os,
            doubao: has_macos_app(&["Doubao"]),
            doubaowork: has_macos_app(&["DoubaoWork"]),
            codex_app: has_macos_app(&["ChatGPT", "Codex"]),
            codex_cli,
            claude_cli,
            agy_cli,
            opencode_cli,
            workbuddy: has_macos_app(&["WorkBuddy"]),
            qwenworkcn: has_macos_app(&["QwenWorkCN"]),
        };
    }
    #[cfg(target_os = "windows")]
    {
        return JumpCapabilities {
            os,
            doubao: windows_has_url_scheme("doubao")
                || windows_has_url_scheme("doubaoapp")
                || windows_has_known_exe(&[
                    "%LOCALAPPDATA%/Doubao/Application/Doubao.exe",
                    "%LOCALAPPDATA%/Programs/Doubao/Doubao.exe",
                    "%LOCALAPPDATA%/Doubao/Doubao.exe",
                ]),
            doubaowork: windows_has_url_scheme("doubaowork")
                || windows_has_url_scheme("doubaoworkapp")
                || windows_has_known_exe(&[
                    "%LOCALAPPDATA%/DoubaoWork/Application/DoubaoWork.exe",
                    "%LOCALAPPDATA%/Programs/DoubaoWork/DoubaoWork.exe",
                    "%LOCALAPPDATA%/DoubaoWork/DoubaoWork.exe",
                ]),
            codex_app: windows_has_url_scheme("codex"),
            codex_cli,
            claude_cli,
            agy_cli,
            opencode_cli,
            workbuddy: windows_has_url_scheme("workbuddy"),
            qwenworkcn: windows_has_url_scheme("qwenwork-cn"),
        };
    }
    #[cfg(target_os = "linux")]
    {
        return JumpCapabilities {
            os,
            doubao: linux_has_url_scheme("doubao") || linux_has_url_scheme("doubaoapp"),
            doubaowork: linux_has_url_scheme("doubaowork") || linux_has_url_scheme("doubaoworkapp"),
            codex_app: linux_has_url_scheme("codex"),
            codex_cli,
            claude_cli,
            agy_cli,
            opencode_cli,
            workbuddy: linux_has_url_scheme("workbuddy"),
            qwenworkcn: linux_has_url_scheme("qwenwork-cn"),
        };
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
    {
        JumpCapabilities {
            os,
            codex_cli,
            claude_cli,
            agy_cli,
            opencode_cli,
            ..Default::default()
        }
    }
}

#[tauri::command]
fn get_jump_capabilities() -> JumpCapabilities {
    detect_jump_capabilities()
}

fn build_session_deep_link(editor: &str, session_id: &str, target: &str) -> Result<String, String> {
    let ed = editor.trim().to_lowercase();
    let sid = session_id.trim();
    match ed.as_str() {
        "doubao" => {
            if !is_valid_numeric_id(sid) {
                return Err("Invalid Doubao session_id: digits only (1-32 chars)".to_string());
            }
            match target.trim().to_lowercase().as_str() {
                "doubaowork" | "work" => Ok(format!("doubaowork://doubaowork-chat/chat/{sid}")),
                "web" => Ok(format!("https://www.doubao.com/chat/{sid}")),
                "" | "doubao" | "app" => Ok(format!("doubao://doubao-chat/chat/{sid}")),
                other => Err(format!("Unsupported jump target: {other}")),
            }
        }
        "codex" => {
            if !is_valid_uuid(sid) {
                return Err("Invalid Codex session_id: UUID required".to_string());
            }
            match target.trim().to_lowercase().as_str() {
                "" | "codex" | "app" | "codex_app" => Ok(format!("codex://threads/{sid}")),
                other => Err(format!("Unsupported Codex jump target: {other}")),
            }
        }
        "workbuddy" => {
            if !is_valid_uuid(sid) {
                return Err("Invalid WorkBuddy session_id: UUID required".to_string());
            }
            match target.trim().to_lowercase().as_str() {
                "" | "workbuddy" | "app" | "app_home" => Ok(format!("workbuddy://chat/{sid}")),
                other => Err(format!("Unsupported WorkBuddy jump target: {other}")),
            }
        }
        "qwenworkcn" => {
            if !is_valid_safe_token_id(sid, 64, false) {
                return Err("Invalid QwenWorkCN session_id".to_string());
            }
            match target.trim().to_lowercase().as_str() {
                "" | "qwenworkcn" | "app" | "app_home" => {
                    Ok(format!("qwenwork-cn://notification-click?chatId={sid}"))
                }
                other => Err(format!("Unsupported QwenWorkCN jump target: {other}")),
            }
        }
        _ => Err(format!("Unsupported assistant for deep-link jump: {ed}")),
    }
}

fn resolve_session_jump_plan(
    editor: &str,
    session_id: &str,
    target: Option<&str>,
    source_app: Option<&str>,
    caps: &JumpCapabilities,
) -> Result<SessionJumpPlan, String> {
    let ed = editor.trim().to_lowercase();
    let sid = session_id.trim();
    let req_target = target.unwrap_or("").trim().to_lowercase();
    let src = source_app.unwrap_or("").trim().to_lowercase();

    match ed.as_str() {
        "doubao" => {
            if !is_valid_numeric_id(sid) {
                return Err("Invalid Doubao session_id: digits only (1-32 chars)".to_string());
            }
            let web_url = build_session_deep_link("doubao", sid, "web")?;
            let doubao_url = build_session_deep_link("doubao", sid, "doubao")?;
            let work_url = build_session_deep_link("doubao", sid, "doubaowork")?;
            let preferred = match req_target.as_str() {
                "web" => "web",
                "doubaowork" | "work" => "doubaowork",
                "doubao" | "app" => "doubao",
                "" => {
                    if src == "doubaowork" {
                        "doubaowork"
                    } else {
                        "doubao"
                    }
                }
                other => return Err(format!("Unsupported jump target: {other}")),
            };
            match preferred {
                "web" => Ok(SessionJumpPlan::Browser {
                    target_used: "web",
                    url: web_url,
                    fallback_reason: None,
                }),
                "doubaowork" => {
                    if caps.doubaowork {
                        Ok(SessionJumpPlan::DeepLink {
                            target_used: "doubaowork",
                            bundle_id: "com.work.pc.doubao",
                            url: work_url,
                            fallback_browser_url: Some(web_url),
                            fallback_cli: None,
                            fallback_reason: None,
                        })
                    } else if caps.doubao {
                        Ok(SessionJumpPlan::DeepLink {
                            target_used: "doubao",
                            bundle_id: "com.bot.pc.doubao",
                            url: doubao_url,
                            fallback_browser_url: Some(web_url),
                            fallback_cli: None,
                            fallback_reason: Some("doubaowork_not_installed"),
                        })
                    } else {
                        Ok(SessionJumpPlan::Browser {
                            target_used: "web",
                            url: web_url,
                            fallback_reason: Some("client_not_installed"),
                        })
                    }
                }
                _ => {
                    if caps.doubao {
                        Ok(SessionJumpPlan::DeepLink {
                            target_used: "doubao",
                            bundle_id: "com.bot.pc.doubao",
                            url: doubao_url,
                            fallback_browser_url: Some(web_url),
                            fallback_cli: None,
                            fallback_reason: None,
                        })
                    } else if caps.doubaowork {
                        Ok(SessionJumpPlan::DeepLink {
                            target_used: "doubaowork",
                            bundle_id: "com.work.pc.doubao",
                            url: work_url,
                            fallback_browser_url: Some(web_url),
                            fallback_cli: None,
                            fallback_reason: Some("doubao_not_installed"),
                        })
                    } else {
                        Ok(SessionJumpPlan::Browser {
                            target_used: "web",
                            url: web_url,
                            fallback_reason: Some("client_not_installed"),
                        })
                    }
                }
            }
        }
        "codex" => {
            if !is_valid_uuid(sid) {
                return Err("Invalid Codex session_id: UUID required".to_string());
            }
            let cmd_display = format!("codex resume {sid}");
            let cli_args = vec!["resume".to_string(), sid.to_string()];
            if req_target == "copy" {
                return Ok(SessionJumpPlan::CopyCommand {
                    target_used: "codex_cli",
                    text: cmd_display,
                    fallback_reason: None,
                });
            }
            if req_target != "cli" && req_target != "terminal" && caps.codex_app {
                return Ok(SessionJumpPlan::DeepLink {
                    target_used: "codex_app",
                    bundle_id: "com.openai.codex",
                    url: build_session_deep_link("codex", sid, "codex")?,
                    fallback_browser_url: None,
                    fallback_cli: if caps.codex_cli {
                        Some(("codex", cli_args, cmd_display))
                    } else {
                        Some(("codex", Vec::new(), cmd_display))
                    },
                    fallback_reason: None,
                });
            }
            if caps.codex_cli {
                Ok(SessionJumpPlan::Terminal {
                    target_used: "codex_cli",
                    program: "codex",
                    args: cli_args,
                    command_display: cmd_display,
                    fallback_reason: if req_target == "cli" || req_target == "terminal" {
                        None
                    } else {
                        Some("codex_app_not_installed")
                    },
                })
            } else {
                Ok(SessionJumpPlan::CopyCommand {
                    target_used: "codex_cli",
                    text: cmd_display,
                    fallback_reason: Some("client_and_cli_not_installed"),
                })
            }
        }
        "claude" => {
            if !is_valid_uuid(sid) {
                return Err("Invalid Claude session_id: UUID required".to_string());
            }
            let cmd_display = format!("claude --resume {sid}");
            if req_target == "copy" {
                return Ok(SessionJumpPlan::CopyCommand {
                    target_used: "claude_cli",
                    text: cmd_display,
                    fallback_reason: None,
                });
            }
            if caps.claude_cli {
                Ok(SessionJumpPlan::Terminal {
                    target_used: "claude_cli",
                    program: "claude",
                    args: vec!["--resume".to_string(), sid.to_string()],
                    command_display: cmd_display,
                    fallback_reason: None,
                })
            } else {
                Ok(SessionJumpPlan::CopyCommand {
                    target_used: "claude_cli",
                    text: cmd_display,
                    fallback_reason: Some("cli_not_installed"),
                })
            }
        }
        "antigravity" => {
            if !is_valid_uuid(sid) {
                return Err("Invalid Antigravity session_id: UUID required".to_string());
            }
            let cmd_display = format!("agy --resume {sid}");
            if req_target == "copy" {
                return Ok(SessionJumpPlan::CopyCommand {
                    target_used: "agy_cli",
                    text: cmd_display,
                    fallback_reason: None,
                });
            }
            if caps.agy_cli {
                Ok(SessionJumpPlan::Terminal {
                    target_used: "agy_cli",
                    program: "agy",
                    args: vec!["--resume".to_string(), sid.to_string()],
                    command_display: cmd_display,
                    fallback_reason: None,
                })
            } else {
                Ok(SessionJumpPlan::CopyCommand {
                    target_used: "agy_cli",
                    text: cmd_display,
                    fallback_reason: Some("cli_not_installed"),
                })
            }
        }
        "opencode" => {
            if !is_valid_safe_token_id(sid, 128, true) {
                return Err("Invalid OpenCode session_id".to_string());
            }
            let cmd_display = format!("opencode --session {sid}");
            if req_target != "copy" && caps.opencode_cli {
                Ok(SessionJumpPlan::Terminal {
                    target_used: "opencode_cli",
                    program: "opencode",
                    args: vec!["--session".to_string(), sid.to_string()],
                    command_display: cmd_display,
                    fallback_reason: None,
                })
            } else {
                Ok(SessionJumpPlan::CopyCommand {
                    target_used: "opencode_cli",
                    text: cmd_display,
                    fallback_reason: if req_target == "copy" {
                        None
                    } else {
                        Some("cli_not_installed")
                    },
                })
            }
        }
        "workbuddy" => {
            if !is_valid_uuid(sid) {
                return Err("Invalid WorkBuddy session_id: UUID required".to_string());
            }
            if caps.workbuddy {
                Ok(SessionJumpPlan::DeepLink {
                    target_used: "workbuddy",
                    bundle_id: "com.tencent.workbuddy.mac",
                    url: build_session_deep_link("workbuddy", sid, "workbuddy")?,
                    fallback_browser_url: None,
                    fallback_cli: None,
                    fallback_reason: None,
                })
            } else {
                Ok(SessionJumpPlan::CopyCommand {
                    target_used: "workbuddy",
                    text: sid.to_string(),
                    fallback_reason: Some("client_not_installed"),
                })
            }
        }
        "qwenworkcn" => {
            if !is_valid_safe_token_id(sid, 64, false) {
                return Err("Invalid QwenWorkCN session_id".to_string());
            }
            if caps.qwenworkcn {
                Ok(SessionJumpPlan::DeepLink {
                    target_used: "qwenworkcn",
                    bundle_id: "cn.qwenwork.desktop.mac",
                    url: build_session_deep_link("qwenworkcn", sid, "qwenworkcn")?,
                    fallback_browser_url: None,
                    fallback_cli: None,
                    fallback_reason: None,
                })
            } else {
                Ok(SessionJumpPlan::CopyCommand {
                    target_used: "qwenworkcn",
                    text: sid.to_string(),
                    fallback_reason: Some("client_not_installed"),
                })
            }
        }
        "qoder" => Err("Qoder does not expose real conversation IDs for jumping".to_string()),
        other => Err(format!("Unsupported assistant for session jump: {other}")),
    }
}

fn launch_deep_link(bundle_id: &str, url: Option<&str>, scheme_fallback: Option<&str>) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        let _ = scheme_fallback;
        let mut cmd = std::process::Command::new("open");
        cmd.args(["-b", bundle_id]);
        if let Some(u) = url {
            cmd.arg(u);
        }
        let status = cmd
            .status()
            .map_err(|e| format!("Failed to invoke open -b {bundle_id}: {e}"))?;
        if !status.success() {
            return Err(format!("open -b {bundle_id} exited with status {status}"));
        }
        return Ok(());
    }
    #[cfg(target_os = "linux")]
    {
        let _ = bundle_id;
        let target = url.or(scheme_fallback).ok_or_else(|| "Missing launch URL".to_string())?;
        std::process::Command::new("xdg-open")
            .arg(target)
            .spawn()
            .map_err(|e| format!("Failed to invoke xdg-open: {e}"))?;
        return Ok(());
    }
    #[cfg(target_os = "windows")]
    {
        let _ = bundle_id;
        let target = url.or(scheme_fallback).ok_or_else(|| "Missing launch URL".to_string())?;
        let mut cmd = std::process::Command::new("cmd");
        hide_console_window(&mut cmd);
        cmd.args(["/C", "start", "", target])
            .spawn()
            .map_err(|e| format!("Failed to launch URL on Windows: {e}"))?;
        return Ok(());
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
    {
        let _ = (bundle_id, url, scheme_fallback);
        Err("Unsupported OS for client launch".to_string())
    }
}

fn posix_shell_quote(arg: &str) -> String {
    format!("'{}'", arg.replace('\'', "'\\''"))
}

fn extract_cwd_from_jsonl(path: &Path) -> Option<PathBuf> {
    use std::io::{BufRead, BufReader};
    let file = fs::File::open(path).ok()?;
    for line in BufReader::new(file).lines().take(20).flatten() {
        let trimmed = line.trim();
        if trimmed.is_empty() || !trimmed.contains("\"cwd\"") {
            continue;
        }
        let Ok(val) = serde_json::from_str::<serde_json::Value>(trimmed) else {
            continue;
        };
        let cwd_str = val
            .get("cwd")
            .and_then(|v| v.as_str())
            .or_else(|| {
                val.get("payload")
                    .and_then(|p| p.get("cwd"))
                    .and_then(|v| v.as_str())
            })
            .map(str::trim)
            .filter(|s| !s.is_empty());
        if let Some(s) = cwd_str {
            let p = PathBuf::from(s);
            if p.is_dir() {
                return Some(p);
            }
        }
    }
    None
}

fn find_file_with_suffix_recursive(dir: &Path, suffix: &str, depth: usize) -> Option<PathBuf> {
    if depth > 6 || !dir.is_dir() {
        return None;
    }
    let entries = fs::read_dir(dir).ok()?;
    for entry in entries.flatten() {
        let p = entry.path();
        if p.is_file() {
            if let Some(name) = p.file_name().and_then(|n| n.to_str()) {
                if name.ends_with(suffix) {
                    return Some(p);
                }
            }
        } else if p.is_dir() {
            if let Some(found) = find_file_with_suffix_recursive(&p, suffix, depth + 1) {
                return Some(found);
            }
        }
    }
    None
}

fn resolve_cli_session_cwd(program: &str, args: &[String]) -> Option<PathBuf> {
    let session_id = args.last().map(String::as_str)?;
    if !is_valid_uuid(session_id) {
        return None;
    }
    let home = ohmyskills_core::catalog::dirs_home();
    match program {
        "claude" => {
            let projects = home.join(".claude").join("projects");
            let suffix = format!("{session_id}.jsonl");
            let file = find_file_with_suffix_recursive(&projects, &suffix, 2)?;
            extract_cwd_from_jsonl(&file)
        }
        "codex" => {
            let sessions = home.join(".codex").join("sessions");
            let suffix = format!("-{session_id}.jsonl");
            let file = find_file_with_suffix_recursive(&sessions, &suffix, 5)?;
            extract_cwd_from_jsonl(&file)
        }
        _ => None,
    }
}

fn launch_terminal_cli(program: &str, args: &[String]) -> Result<(), String> {
    let bin_path = find_cli_binary(program)
        .ok_or_else(|| format!("CLI binary not found: {program}"))?;
    let session_cwd = resolve_cli_session_cwd(program, args);

    #[cfg(target_os = "macos")]
    {
        let mut parts = Vec::with_capacity(args.len() + 1);
        parts.push(posix_shell_quote(&bin_path.to_string_lossy()));
        for a in args {
            parts.push(posix_shell_quote(a));
        }
        let run_part = parts.join(" ");
        let cmd_line = if let Some(ref cwd) = session_cwd {
            format!("cd {} && {}", posix_shell_quote(&cwd.to_string_lossy()), run_part)
        } else {
            run_part
        };
        let status = std::process::Command::new("osascript")
            .args([
                "-e",
                "on run argv",
                "-e",
                "tell application \"Terminal\" to do script (item 1 of argv)",
                "-e",
                "tell application \"Terminal\" to activate",
                "-e",
                "end run",
                "--",
                &cmd_line,
            ])
            .status()
            .map_err(|e| format!("Failed to launch Terminal.app: {e}"))?;
        if !status.success() {
            return Err(format!("osascript exited with status {status}"));
        }
        return Ok(());
    }
    #[cfg(target_os = "windows")]
    {
        if let Some(wt) = find_cli_binary("wt") {
            let mut cmd = std::process::Command::new(wt);
            cmd.arg("new-tab").arg("--").arg(&bin_path).args(args);
            if let Some(ref cwd) = session_cwd {
                cmd.current_dir(cwd);
            }
            cmd.spawn()
                .map_err(|e| format!("Failed to launch Windows Terminal: {e}"))?;
            return Ok(());
        }
        let mut cmd = std::process::Command::new("cmd");
        cmd.args(["/C", "start", "", "cmd", "/K"]).arg(&bin_path).args(args);
        if let Some(ref cwd) = session_cwd {
            cmd.current_dir(cwd);
        }
        cmd.spawn()
            .map_err(|e| format!("Failed to launch cmd terminal: {e}"))?;
        return Ok(());
    }
    #[cfg(target_os = "linux")]
    {
        let terminals: [(&str, &[&str]); 4] = [
            ("x-terminal-emulator", &["-e"]),
            ("gnome-terminal", &["--"]),
            ("konsole", &["-e"]),
            ("xterm", &["-e"]),
        ];
        for (term, sep) in terminals {
            if let Some(term_bin) = find_cli_binary(term) {
                let mut cmd = std::process::Command::new(term_bin);
                cmd.args(sep).arg(&bin_path).args(args);
                if let Some(ref cwd) = session_cwd {
                    cmd.current_dir(cwd);
                }
                if cmd.spawn().is_ok() {
                    return Ok(());
                }
            }
        }
        return Err("No supported terminal emulator found on Linux".to_string());
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
    {
        let _ = (bin_path, args);
        Err("Unsupported OS for terminal launch".to_string())
    }
}

#[tauri::command]
fn open_session_in_app(
    editor: String,
    session_id: String,
    target: Option<String>,
    source_app: Option<String>,
) -> Result<OpenSessionResult, String> {
    let caps = detect_jump_capabilities();
    let plan = resolve_session_jump_plan(
        &editor,
        &session_id,
        target.as_deref(),
        source_app.as_deref(),
        &caps,
    )?;

    match plan {
        SessionJumpPlan::DeepLink {
            target_used,
            bundle_id,
            url,
            fallback_browser_url,
            fallback_cli,
            fallback_reason,
        } => match launch_deep_link(bundle_id, Some(&url), Some(&url)) {
            Ok(()) => Ok(OpenSessionResult {
                ok: true,
                action: "deep_link".to_string(),
                target_used: target_used.to_string(),
                url_or_command: url,
                fallback_reason: fallback_reason.map(|s| s.to_string()),
            }),
            Err(_launch_err) => {
                if let Some(web_url) = fallback_browser_url {
                    open_external_url(web_url.clone())?;
                    Ok(OpenSessionResult {
                        ok: true,
                        action: "browser".to_string(),
                        target_used: "web".to_string(),
                        url_or_command: web_url,
                        fallback_reason: Some("client_launch_failed".to_string()),
                    })
                } else if let Some((prog, args, display)) = fallback_cli {
                    if !args.is_empty() && launch_terminal_cli(prog, &args).is_ok() {
                        Ok(OpenSessionResult {
                            ok: true,
                            action: "terminal".to_string(),
                            target_used: "codex_cli".to_string(),
                            url_or_command: display,
                            fallback_reason: Some("client_launch_failed".to_string()),
                        })
                    } else {
                        Ok(OpenSessionResult {
                            ok: true,
                            action: "copy_command".to_string(),
                            target_used: "codex_cli".to_string(),
                            url_or_command: display,
                            fallback_reason: Some("client_launch_failed".to_string()),
                        })
                    }
                } else {
                    Err(_launch_err)
                }
            }
        },
        SessionJumpPlan::Browser {
            target_used,
            url,
            fallback_reason,
        } => {
            open_external_url(url.clone())?;
            Ok(OpenSessionResult {
                ok: true,
                action: "browser".to_string(),
                target_used: target_used.to_string(),
                url_or_command: url,
                fallback_reason: fallback_reason.map(|s| s.to_string()),
            })
        }
        SessionJumpPlan::Terminal {
            target_used,
            program,
            args,
            command_display,
            fallback_reason,
        } => match launch_terminal_cli(program, &args) {
            Ok(()) => Ok(OpenSessionResult {
                ok: true,
                action: "terminal".to_string(),
                target_used: target_used.to_string(),
                url_or_command: command_display,
                fallback_reason: fallback_reason.map(|s| s.to_string()),
            }),
            Err(_) => Ok(OpenSessionResult {
                ok: true,
                action: "copy_command".to_string(),
                target_used: target_used.to_string(),
                url_or_command: command_display,
                fallback_reason: Some("terminal_launch_failed".to_string()),
            }),
        },
        SessionJumpPlan::AppHome {
            target_used,
            bundle_id,
            scheme_url,
            session_id,
        } => match launch_deep_link(bundle_id, None, Some(scheme_url)) {
            Ok(()) => Ok(OpenSessionResult {
                ok: true,
                action: "app_home".to_string(),
                target_used: target_used.to_string(),
                url_or_command: session_id,
                fallback_reason: None,
            }),
            Err(_) => Ok(OpenSessionResult {
                ok: true,
                action: "copy_command".to_string(),
                target_used: target_used.to_string(),
                url_or_command: session_id,
                fallback_reason: Some("client_launch_failed".to_string()),
            }),
        },
        SessionJumpPlan::CopyCommand {
            target_used,
            text,
            fallback_reason,
        } => Ok(OpenSessionResult {
            ok: true,
            action: "copy_command".to_string(),
            target_used: target_used.to_string(),
            url_or_command: text,
            fallback_reason: fallback_reason.map(|s| s.to_string()),
        }),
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
async fn read_local_image_data_url(path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || read_local_image_data_url_sync(path))
        .await
        .map_err(|e| e.to_string())?
}

fn allowed_image_roots() -> Vec<PathBuf> {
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

fn is_path_within_allowed_roots(canonical: &Path, roots: &[PathBuf]) -> bool {
    let clean_canonical = strip_verbatim_prefix(canonical);
    roots.iter().any(|root| {
        let clean_root = fs::canonicalize(root)
            .map(|p| strip_verbatim_prefix(&p))
            .unwrap_or_else(|_| strip_verbatim_prefix(root));
        clean_canonical.starts_with(&clean_root)
    })
}

fn read_local_image_data_url_sync(path: String) -> Result<String, String> {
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

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            screenshot::maybe_start(app.handle());
            Ok(())
        })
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
            get_platform_info,
            install_release_update,
            set_skipped_version,
            save_update_check_state,
            get_custom_scan_dirs,
            set_custom_scan_dirs,
            get_scan_rules_config,
            set_scan_rules_config,
            get_default_scan_targets,
            pick_scan_directory,
            open_external_url,
            get_jump_capabilities,
            open_session_in_app,
            read_local_image_data_url,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compute_file_sha256_matches_known_digest() {
        let tmp = std::env::temp_dir().join("oms_test_sha256_check.txt");
        fs::write(&tmp, b"ohmyskills-sha256").unwrap();
        let hash = compute_file_sha256(&tmp).unwrap();
        assert_eq!(hash.len(), 64);
        assert_eq!(
            hash,
            "3d4a0d2a9803dbca6d4ebea0781a9997d1bd8949ab900935fd03c51b17afb796"
        );
        let _ = fs::remove_file(&tmp);
    }

    #[test]
    fn allowed_roots_matches_existing_temp_subdir() {
        let base = std::env::temp_dir().join("oms_test_allowed_roots");
        let _ = fs::remove_dir_all(&base);
        let img = base.join("sub").join("shot.png");
        fs::create_dir_all(img.parent().unwrap()).unwrap();
        fs::write(&img, b"png").unwrap();
        let canonical = fs::canonicalize(&img).unwrap();
        assert!(is_path_within_allowed_roots(&canonical, &[base.clone()]));
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn build_session_deep_link_handles_doubao_targets_and_rejects_invalid_ids() {
        assert_eq!(
            build_session_deep_link("doubao", "38461323188531714", "doubao").unwrap(),
            "doubao://doubao-chat/chat/38461323188531714"
        );
        assert_eq!(
            build_session_deep_link("doubao", "38461216667699458", "doubaowork").unwrap(),
            "doubaowork://doubaowork-chat/chat/38461216667699458"
        );
        assert_eq!(
            build_session_deep_link("doubao", "38461323188531714", "web").unwrap(),
            "https://www.doubao.com/chat/38461323188531714"
        );
        assert_eq!(
            build_session_deep_link("codex", "01a13a8d-a366-7573-8870-16d15aee3377", "codex")
                .unwrap(),
            "codex://threads/01a13a8d-a366-7573-8870-16d15aee3377"
        );
        assert_eq!(
            build_session_deep_link("workbuddy", "cbf6feae-e4de-4bb8-b7e2-665f0275304a", "workbuddy")
                .unwrap(),
            "workbuddy://chat/cbf6feae-e4de-4bb8-b7e2-665f0275304a"
        );
        assert_eq!(
            build_session_deep_link("qwenworkcn", "mw2wna6tn75zarps", "qwenworkcn").unwrap(),
            "qwenwork-cn://notification-click?chatId=mw2wna6tn75zarps"
        );
        assert!(build_session_deep_link("doubao", "123;rm -rf /", "doubao").is_err());
        assert!(build_session_deep_link("doubao", "", "doubao").is_err());
        assert!(build_session_deep_link("claude", "01a13a8d-a366-7573-8870-16d15aee3377", "claude").is_err());
        assert!(build_session_deep_link("codex", "bad-id", "codex").is_err());
        assert!(build_session_deep_link("qwenworkcn", "bad&x=1", "qwenworkcn").is_err());
    }

    #[test]
    fn resolve_session_jump_plan_covers_all_tiers_and_fallbacks() {
        let uuid = "01a13a8d-a366-7573-8870-16d15aee3377";
        let both_doubao = JumpCapabilities {
            os: "macos".to_string(),
            doubao: true,
            doubaowork: true,
            codex_app: true,
            codex_cli: true,
            claude_cli: true,
            agy_cli: true,
            opencode_cli: false,
            workbuddy: true,
            qwenworkcn: true,
        };
        let empty_caps = JumpCapabilities {
            os: "windows".to_string(),
            ..Default::default()
        };
        let only_work = JumpCapabilities {
            doubaowork: true,
            ..empty_caps.clone()
        };
        let only_doubao = JumpCapabilities {
            doubao: true,
            ..empty_caps.clone()
        };

        // Doubao source_app 优先对应客户端，缺失时互为回退，全缺回退网页版
        match resolve_session_jump_plan("doubao", "38461323188531714", None, Some("doubaowork"), &both_doubao).unwrap() {
            SessionJumpPlan::DeepLink { target_used, bundle_id, .. } => {
                assert_eq!(target_used, "doubaowork");
                assert_eq!(bundle_id, "com.work.pc.doubao");
            }
            other => panic!("expected doubaowork deep link, got {:?}", other),
        }
        match resolve_session_jump_plan("doubao", "38461323188531714", Some("doubao"), None, &only_work).unwrap() {
            SessionJumpPlan::DeepLink { target_used, fallback_reason, .. } => {
                assert_eq!(target_used, "doubaowork");
                assert_eq!(fallback_reason, Some("doubao_not_installed"));
            }
            other => panic!("expected fallback to doubaowork, got {:?}", other),
        }
        match resolve_session_jump_plan("doubao", "38461323188531714", Some("doubaowork"), None, &only_doubao).unwrap() {
            SessionJumpPlan::DeepLink { target_used, fallback_reason, .. } => {
                assert_eq!(target_used, "doubao");
                assert_eq!(fallback_reason, Some("doubaowork_not_installed"));
            }
            other => panic!("expected fallback to doubao, got {:?}", other),
        }
        match resolve_session_jump_plan("doubao", "38461323188531714", None, None, &empty_caps).unwrap() {
            SessionJumpPlan::Browser { target_used, url, fallback_reason } => {
                assert_eq!(target_used, "web");
                assert_eq!(url, "https://www.doubao.com/chat/38461323188531714");
                assert_eq!(fallback_reason, Some("client_not_installed"));
            }
            other => panic!("expected browser fallback, got {:?}", other),
        }

        // Codex: 有桌面端直达，仅 CLI 走终端，都缺失则复制命令
        assert!(matches!(
            resolve_session_jump_plan("codex", uuid, None, None, &both_doubao).unwrap(),
            SessionJumpPlan::DeepLink { target_used: "codex_app", .. }
        ));
        let codex_cli_only = JumpCapabilities { codex_cli: true, ..empty_caps.clone() };
        assert!(matches!(
            resolve_session_jump_plan("codex", uuid, None, None, &codex_cli_only).unwrap(),
            SessionJumpPlan::Terminal { target_used: "codex_cli", fallback_reason: Some("codex_app_not_installed"), .. }
        ));
        assert!(matches!(
            resolve_session_jump_plan("codex", uuid, None, None, &empty_caps).unwrap(),
            SessionJumpPlan::CopyCommand { target_used: "codex_cli", .. }
        ));

        // Claude / Antigravity: 有 CLI 走终端，缺失则复制命令
        assert!(matches!(
            resolve_session_jump_plan("claude", uuid, None, None, &both_doubao).unwrap(),
            SessionJumpPlan::Terminal { target_used: "claude_cli", program: "claude", .. }
        ));
        assert!(matches!(
            resolve_session_jump_plan("claude", uuid, None, None, &empty_caps).unwrap(),
            SessionJumpPlan::CopyCommand { target_used: "claude_cli", .. }
        ));
        assert!(matches!(
            resolve_session_jump_plan("antigravity", uuid, None, None, &both_doubao).unwrap(),
            SessionJumpPlan::Terminal { target_used: "agy_cli", program: "agy", .. }
        ));
        assert!(matches!(
            resolve_session_jump_plan("antigravity", uuid, None, None, &empty_caps).unwrap(),
            SessionJumpPlan::CopyCommand { target_used: "agy_cli", .. }
        ));

        // WorkBuddy / QwenWorkCN: 已验证会话深链直达，缺失仅复制 ID
        match resolve_session_jump_plan("workbuddy", uuid, None, None, &both_doubao).unwrap() {
            SessionJumpPlan::DeepLink { target_used, bundle_id, url, .. } => {
                assert_eq!(target_used, "workbuddy");
                assert_eq!(bundle_id, "com.tencent.workbuddy.mac");
                assert_eq!(url, format!("workbuddy://chat/{uuid}"));
            }
            other => panic!("expected workbuddy deep link, got {:?}", other),
        }
        match resolve_session_jump_plan("qwenworkcn", "mw2wna6tn75zarps", None, None, &both_doubao).unwrap() {
            SessionJumpPlan::DeepLink { target_used, bundle_id, url, .. } => {
                assert_eq!(target_used, "qwenworkcn");
                assert_eq!(bundle_id, "cn.qwenwork.desktop.mac");
                assert_eq!(url, "qwenwork-cn://notification-click?chatId=mw2wna6tn75zarps");
            }
            other => panic!("expected qwenworkcn deep link, got {:?}", other),
        }
        assert!(matches!(
            resolve_session_jump_plan("workbuddy", uuid, None, None, &empty_caps).unwrap(),
            SessionJumpPlan::CopyCommand { target_used: "workbuddy", .. }
        ));

        // Qoder / 非数字豆包工作区产物 / 注入串均拒绝
        assert!(resolve_session_jump_plan("qoder", "qoder-session-demo", None, None, &both_doubao).is_err());
        assert!(resolve_session_jump_plan("doubao", "38461323188531714-report", None, None, &both_doubao).is_err());
        assert!(resolve_session_jump_plan("claude", "abc;rm -rf /", None, None, &both_doubao).is_err());
        assert!(resolve_session_jump_plan("opencode", "--bad-flag", None, None, &both_doubao).is_err());
    }

    #[test]
    fn extract_cwd_from_jsonl_reads_claude_and_codex_shapes() {
        let base = std::env::temp_dir().join("oms_test_extract_cwd");
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();
        let target_dir = std::env::temp_dir();
        let target_str = target_dir.to_string_lossy().to_string();

        let claude_log = base.join("claude.jsonl");
        fs::write(&claude_log, format!("{{\"type\":\"user\",\"cwd\":\"{}\"}}\n", target_str.replace('\\', "\\\\"))).unwrap();
        assert_eq!(extract_cwd_from_jsonl(&claude_log), Some(target_dir.clone()));

        let codex_log = base.join("codex.jsonl");
        fs::write(&codex_log, format!("{{\"payload\":{{\"cwd\":\"{}\"}}}}\n", target_str.replace('\\', "\\\\"))).unwrap();
        assert_eq!(extract_cwd_from_jsonl(&codex_log), Some(target_dir));

        let _ = fs::remove_dir_all(&base);
    }
}
