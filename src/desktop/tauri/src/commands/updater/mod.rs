mod download;
mod install;
mod verify;

pub(crate) use download::{
    download_file_with_progress, format_curl_error,
};
#[cfg(test)]
pub(crate) use download::{
    compute_download_progress, parse_final_content_length,
};
pub(crate) use install::{
    check_directory_writable, get_updates_dir, is_file_inside_dir, load_prepared_from_disk,
    remove_prepared_metadata, resolve_install_target_and_mode, save_prepared_metadata,
    shell_single_quote, validate_prepared_update,
};
pub(crate) use verify::{
    resolve_effective_signature_url, verify_downloaded_sha256_with_progress,
    verify_downloaded_signature_with_progress,
};
#[cfg(target_os = "macos")]
pub(crate) use verify::find_current_app_bundle;
#[cfg(test)]
pub(crate) use verify::{
    compute_file_sha256, decode_minisign_pubkey, embedded_updater_pubkey,
    is_signature_required_asset, verify_file_minisign,
};

use ohmyskills_core::paths::hide_console_window;
use ohmyskills_core::{
    load_update_state, save_update_state, UpdateState,
};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{Emitter, Manager, UserAttentionType};

pub(crate) const DOWNLOAD_CANCELLED_ERR: &str = "DOWNLOAD_CANCELLED";
const READY_METADATA_FILE: &str = "ready.json";
const ALLOWED_REPO: &str = "aquarkgn/ohmyskills";

#[derive(Debug, Serialize)]
pub struct UpdateStatePayload {
    pub current_version: String,
    pub repo: String,
    pub skipped_version: Option<String>,
    pub last_checked_at: Option<u64>,
    pub auto_check_enabled: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct UpdateProgressEvent {
    pub stage: String,
    pub message: String,
    pub downloaded_bytes: Option<u64>,
    pub total_bytes: Option<u64>,
    pub percent: Option<f64>,
    pub speed_bps: Option<u64>,
    pub eta_sec: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PreparedUpdateRecord {
    pub version: String,
    pub asset_name: String,
    pub file_path: String,
    pub byte_size: u64,
    pub sha256: String,
    pub sha256_verified: bool,
    pub signature_verified: bool,
    pub target_path: Option<String>,
    pub install_mode: String,
}

#[derive(Debug, Serialize)]
pub struct UpdateInstallResult {
    pub action: String,
    pub message: String,
    pub file_path: Option<String>,
}

pub struct UpdaterRuntimeState {
    pub downloading: AtomicBool,
    pub cancel_flag: Mutex<Arc<AtomicBool>>,
    pub prepared: Mutex<Option<PreparedUpdateRecord>>,
}

impl Default for UpdaterRuntimeState {
    fn default() -> Self {
        Self {
            downloading: AtomicBool::new(false),
            cancel_flag: Mutex::new(Arc::new(AtomicBool::new(false))),
            prepared: Mutex::new(None),
        }
    }
}

struct DownloadingGuard<'a>(&'a AtomicBool);

impl Drop for DownloadingGuard<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::SeqCst);
    }
}

pub(crate) fn normalize_version_str(v: &str) -> String {
    v.trim().trim_start_matches('v').to_string()
}

pub(crate) fn build_update_state_payload(state: UpdateState) -> UpdateStatePayload {
    UpdateStatePayload {
        current_version: env!("CARGO_PKG_VERSION").to_string(),
        repo: ALLOWED_REPO.to_string(),
        skipped_version: state.skipped_version,
        last_checked_at: state.last_checked_at,
        auto_check_enabled: state.auto_check_enabled,
    }
}

pub(crate) fn is_allowed_release_download_url(url: &str) -> bool {
    let u = url.trim();
    u.starts_with("https://github.com/aquarkgn/ohmyskills/")
        || u.starts_with("https://objects.githubusercontent.com/")
        || u.starts_with("https://release-assets.githubusercontent.com/")
}

pub(crate) fn is_safe_asset_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 160
        && !name.contains("..")
        && !name.contains('/')
        && !name.contains('\\')
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
}

pub(crate) fn emit_update_progress(app: &tauri::AppHandle, stage: &str, message: &str) {
    emit_update_progress_detail(app, stage, message, None, None, None, None, None);
}

#[allow(clippy::too_many_arguments)]
pub(crate) fn emit_update_progress_detail(
    app: &tauri::AppHandle,
    stage: &str,
    message: &str,
    downloaded_bytes: Option<u64>,
    total_bytes: Option<u64>,
    percent: Option<f64>,
    speed_bps: Option<u64>,
    eta_sec: Option<u64>,
) {
    let _ = app.emit(
        "update-install-progress",
        UpdateProgressEvent {
            stage: stage.to_string(),
            message: message.to_string(),
            downloaded_bytes,
            total_bytes,
            percent,
            speed_bps,
            eta_sec,
        },
    );
}


#[tauri::command]
pub(crate) async fn fetch_latest_release_manifest(repo: String) -> Result<String, String> {
    if repo.trim() != ALLOWED_REPO {
        return Err("不允许的更新仓库地址".to_string());
    }
    tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        let url = format!(
            "https://github.com/{ALLOWED_REPO}/releases/latest/download/latest.json"
        );
        let mut cmd = Command::new("curl");
        hide_console_window(&mut cmd);
        let output = cmd
            .args([
                "-fSL",
                "-sS",
                "--connect-timeout",
                "10",
                "--max-time",
                "15",
                "--retry",
                "1",
                &url,
            ])
            .output()
            .map_err(|e| format!("无法启动 curl 获取 latest.json: {e}"))?;
        if !output.status.success() {
            let stderr_text = String::from_utf8_lossy(&output.stderr);
            return Err(format_curl_error(output.status.code(), &stderr_text));
        }
        let body = String::from_utf8(output.stdout)
            .map_err(|e| format!("latest.json 不是合法 UTF-8: {e}"))?;
        serde_json::from_str::<serde_json::Value>(&body)
            .map_err(|e| format!("latest.json 解析失败: {e}"))?;
        Ok(body)
    })
    .await
    .map_err(|e| format!("获取更新清单任务异常: {e}"))?
}

#[tauri::command]
pub(crate) fn get_prepared_update(
    state: tauri::State<'_, UpdaterRuntimeState>,
) -> Option<PreparedUpdateRecord> {
    let updates_dir = get_updates_dir();
    if let Ok(mut guard) = state.prepared.lock() {
        if let Some(ref rec) = *guard {
            let path = PathBuf::from(&rec.file_path);
            if is_file_inside_dir(&path, &updates_dir)
                && fs::metadata(&path).map(|m| m.len()).ok() == Some(rec.byte_size)
            {
                return Some(rec.clone());
            }
            *guard = None;
        }
        if let Some(loaded) = load_prepared_from_disk(&updates_dir) {
            *guard = Some(loaded.clone());
            return Some(loaded);
        }
    }
    None
}

#[tauri::command]
pub(crate) fn cancel_update_download(
    state: tauri::State<'_, UpdaterRuntimeState>,
) -> Result<(), String> {
    let flag = state
        .cancel_flag
        .lock()
        .map_err(|_| "更新状态锁异常".to_string())?
        .clone();
    flag.store(true, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
pub(crate) fn open_prepared_update_folder(
    state: tauri::State<'_, UpdaterRuntimeState>,
) -> Result<(), String> {
    let updates_dir = get_updates_dir();
    let record = state
        .prepared
        .lock()
        .ok()
        .and_then(|g| g.clone())
        .or_else(|| load_prepared_from_disk(&updates_dir))
        .ok_or_else(|| "当前没有已下载的更新包".to_string())?;
    let file_path = PathBuf::from(&record.file_path);
    if !is_file_inside_dir(&file_path, &updates_dir) {
        return Err("更新包路径无效".to_string());
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .args(["-R"])
            .arg(&file_path)
            .spawn()
            .map_err(|e| format!("无法打开 Finder: {e}"))?;
        #[allow(clippy::needless_return)]
        {
            return Ok(());
        }
    }
    #[cfg(target_os = "windows")]
    {
        let mut cmd = Command::new("explorer");
        hide_console_window(&mut cmd);
        cmd.arg(format!("/select,{}", file_path.to_string_lossy()))
            .spawn()
            .map_err(|e| format!("无法打开资源管理器: {e}"))?;
        return Ok(());
    }
    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open")
            .arg(&updates_dir)
            .spawn()
            .map_err(|e| format!("无法打开目录: {e}"))?;
        return Ok(());
    }
}

#[allow(clippy::too_many_arguments)]
#[tauri::command]
pub(crate) async fn download_and_verify_update(
    app: tauri::AppHandle,
    state: tauri::State<'_, UpdaterRuntimeState>,
    version: String,
    download_url: String,
    asset_name: String,
    expected_size: Option<u64>,
    sha256_url: Option<String>,
    signature_url: Option<String>,
) -> Result<PreparedUpdateRecord, String> {
    let clean_ver = normalize_version_str(&version);
    if clean_ver.is_empty() {
        return Err("缺少目标版本号".to_string());
    }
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
    let effective_sig_url =
        resolve_effective_signature_url(&url, &name, signature_url.as_deref())?;

    if state
        .downloading
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("已有更新下载任务正在进行".to_string());
    }
    let cancel_flag = Arc::new(AtomicBool::new(false));
    if let Ok(mut guard) = state.cancel_flag.lock() {
        *guard = cancel_flag.clone();
    }
    if let Ok(mut guard) = state.prepared.lock() {
        *guard = None;
    }

    let app_handle = app.clone();
    let task_cancel = cancel_flag.clone();
    let clean_ver_for_task = clean_ver.clone();
    let name_for_task = name.clone();
    let sha_url_for_task = sha256_url.clone();
    let res = tauri::async_runtime::spawn_blocking(move || -> Result<PreparedUpdateRecord, String> {
        let updates_dir = get_updates_dir();
        if updates_dir.exists() {
            let _ = fs::remove_dir_all(&updates_dir);
        }
        fs::create_dir_all(&updates_dir)
            .map_err(|e| format!("无法创建更新缓存目录: {e}"))?;

        let downloaded_file = updates_dir.join(&name_for_task);
        let initial_total = expected_size.filter(|&v| v > 0);
        emit_update_progress_detail(
            &app_handle,
            "downloading",
            &format!("正在下载 {name_for_task}..."),
            Some(0),
            initial_total,
            initial_total.map(|_| 0.0),
            None,
            None,
        );

        let dl_app = app_handle.clone();
        let dl_name = name_for_task.clone();
        let byte_size = download_file_with_progress(
            &url,
            &downloaded_file,
            initial_total,
            &task_cancel,
            |downloaded, total, percent, speed_bps, eta_sec| {
                emit_update_progress_detail(
                    &dl_app,
                    "downloading",
                    &format!("正在下载 {dl_name}..."),
                    Some(downloaded),
                    total,
                    percent,
                    speed_bps,
                    eta_sec,
                );
            },
        )?;

        emit_update_progress_detail(
            &app_handle,
            "verifying_sha256",
            "正在校验安装包完整性 (SHA-256)...",
            Some(0),
            Some(byte_size),
            Some(0.0),
            None,
            None,
        );
        let sha_app = app_handle.clone();
        let (sha256, sha256_verified) = verify_downloaded_sha256_with_progress(
            &downloaded_file,
            &name_for_task,
            sha_url_for_task.as_deref(),
            &updates_dir,
            |processed, total, percent| {
                emit_update_progress_detail(
                    &sha_app,
                    "verifying_sha256",
                    "正在校验安装包完整性 (SHA-256)...",
                    Some(processed),
                    Some(total),
                    Some(percent),
                    None,
                    None,
                );
            },
        )?;

        let mut signature_verified = false;
        if let Some(ref sig_url) = effective_sig_url {
            emit_update_progress_detail(
                &app_handle,
                "verifying_signature",
                "正在验证发布者签名 (Ed25519)...",
                Some(0),
                Some(byte_size),
                Some(0.0),
                None,
                None,
            );
            let sig_app = app_handle.clone();
            verify_downloaded_signature_with_progress(
                &downloaded_file,
                sig_url,
                &updates_dir,
                |processed, total, percent| {
                    emit_update_progress_detail(
                        &sig_app,
                        "verifying_signature",
                        "正在验证发布者签名 (Ed25519)...",
                        Some(processed),
                        Some(total),
                        Some(percent),
                        None,
                        None,
                    );
                },
            )?;
            signature_verified = true;
        }

        let (target_path, install_mode) = resolve_install_target_and_mode(&name_for_task);
        let record = PreparedUpdateRecord {
            version: clean_ver_for_task,
            asset_name: name_for_task,
            file_path: downloaded_file.to_string_lossy().to_string(),
            byte_size,
            sha256,
            sha256_verified,
            signature_verified,
            target_path,
            install_mode,
        };
        save_prepared_metadata(&updates_dir, &record)?;
        emit_update_progress_detail(
            &app_handle,
            "ready_to_install",
            "更新包已下载并完成安全校验，请确认安装。",
            Some(byte_size),
            Some(byte_size),
            Some(100.0),
            None,
            Some(0),
        );
        Ok(record)
    })
    .await;

    // Ensure lock releases after blocking task settles
    let _guard = DownloadingGuard(&state.downloading);
    let outcome = res.map_err(|e| format!("更新下载任务异常: {e}"))?;
    match outcome {
        Ok(record) => {
            if let Ok(mut guard) = state.prepared.lock() {
                *guard = Some(record.clone());
            }
            Ok(record)
        }
        Err(err) => {
            if err == DOWNLOAD_CANCELLED_ERR {
                emit_update_progress(&app, "cancelled", "已取消下载。");
            } else {
                emit_update_progress(&app, "error", &err);
            }
            Err(err)
        }
    }
}

#[tauri::command]
pub(crate) async fn apply_prepared_update(
    app: tauri::AppHandle,
    state: tauri::State<'_, UpdaterRuntimeState>,
    version: String,
    asset_name: String,
) -> Result<UpdateInstallResult, String> {
    if state.downloading.load(Ordering::SeqCst) {
        return Err("更新包仍在下载中，请稍候".to_string());
    }
    let updates_dir = get_updates_dir();
    let record = state
        .prepared
        .lock()
        .ok()
        .and_then(|g| g.clone())
        .or_else(|| load_prepared_from_disk(&updates_dir))
        .ok_or_else(|| "未找到已校验的待安装更新，请先下载更新".to_string())?;

    let app_handle = app.clone();
    let expected_ver = version.clone();
    let expected_asset = asset_name.clone();
    let result = tauri::async_runtime::spawn_blocking(move || -> Result<UpdateInstallResult, String> {
        let downloaded_file =
            validate_prepared_update(&record, &expected_ver, &expected_asset, &updates_dir)?;
        let name = record.asset_name.clone();

        #[cfg(target_os = "macos")]
        {
            if name.ends_with(".app.tar.gz") {
                let target_app = find_current_app_bundle()
                    .unwrap_or_else(|| PathBuf::from("/Applications/OhMySkills.app"));
                let target_str = target_app.to_string_lossy();
                if target_str.contains("/AppTranslocation/") {
                    return Err(format!(
                        "当前应用运行在只读临时路径（App Translocation），无法原地覆盖。请先移至 /Applications 或手动打开已校验包：{}",
                        downloaded_file.display()
                    ));
                }
                let target_parent = target_app.parent().unwrap_or_else(|| Path::new("/Applications"));
                check_directory_writable(target_parent).map_err(|e| {
                    format!(
                        "{e}。已校验安装包保留在 {}，可手动打开替换。",
                        downloaded_file.display()
                    )
                })?;

                emit_update_progress(&app_handle, "installing", "正在解压并签名新版本应用...");
                let extract_dir = updates_dir.join("extracted");
                if extract_dir.exists() {
                    let _ = fs::remove_dir_all(&extract_dir);
                }
                fs::create_dir_all(&extract_dir)
                    .map_err(|e| format!("无法创建解压目录: {e}"))?;
                let tar_status = Command::new("tar")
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

                let _ = Command::new("xattr")
                    .args(["-cr"])
                    .arg(&new_app)
                    .status();
                let sign_status = Command::new("codesign")
                    .args(["--force", "--deep", "--sign", "-"])
                    .arg(&new_app)
                    .status();
                if let Ok(st) = sign_status {
                    if !st.success() {
                        return Err("新版本本地签名验证失败，已中止替换".to_string());
                    }
                }

                let pid = std::process::id();
                let script_path = updates_dir.join("apply_update.sh");
                let backup_app = updates_dir.join("OhMySkills.app.bak");
                let log_path = updates_dir.join("apply_update.log");
                let script_content = format!(
                    "#!/bin/bash\nset -e\nLOG_FILE={log_file}\nexec >>\"$LOG_FILE\" 2>&1\necho \"[$(date -u +%FT%TZ)] apply_update start\"\nPID={pid}\nNEW_APP={new_app}\nTARGET_APP={target_app}\nBACKUP_APP={backup_app}\nfor _ in $(seq 1 50); do\n  if ! kill -0 \"$PID\" 2>/dev/null; then break; fi\n  sleep 0.2\ndone\nif [ -d \"$TARGET_APP\" ]; then\n  rm -rf \"$BACKUP_APP\"\n  mv \"$TARGET_APP\" \"$BACKUP_APP\"\nfi\nif mv \"$NEW_APP\" \"$TARGET_APP\"; then\n  xattr -cr \"$TARGET_APP\" 2>/dev/null || true\n  rm -rf \"$BACKUP_APP\"\n  echo \"[$(date -u +%FT%TZ)] apply_update ok -> open $TARGET_APP\"\n  open -n \"$TARGET_APP\"\nelse\n  echo \"[$(date -u +%FT%TZ)] apply_update failed, restoring backup\"\n  if [ -d \"$BACKUP_APP\" ] && [ ! -d \"$TARGET_APP\" ]; then\n    mv \"$BACKUP_APP\" \"$TARGET_APP\"\n  fi\n  exit 1\nfi\n",
                    log_file = shell_single_quote(&log_path.to_string_lossy()),
                    pid = pid,
                    new_app = shell_single_quote(&new_app.to_string_lossy()),
                    target_app = shell_single_quote(&target_app.to_string_lossy()),
                    backup_app = shell_single_quote(&backup_app.to_string_lossy()),
                );
                fs::write(&script_path, script_content)
                    .map_err(|e| format!("无法写入升级脚本: {e}"))?;
                let _ = Command::new("chmod")
                    .args(["+x"])
                    .arg(&script_path)
                    .status();

                remove_prepared_metadata(&updates_dir);
                emit_update_progress_detail(
                    &app_handle,
                    "restarting",
                    "更新准备就绪，即将自动重启...",
                    Some(record.byte_size),
                    Some(record.byte_size),
                    Some(100.0),
                    None,
                    Some(0),
                );
                Command::new("nohup")
                    .arg("bash")
                    .arg(&script_path)
                    .stdin(Stdio::null())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .spawn()
                    .map_err(|e| format!("无法启动后台升级脚本: {e}"))?;

                return Ok(UpdateInstallResult {
                    action: "restarting".to_string(),
                    message: "更新已校验通过，正在自动替换并重启应用...".to_string(),
                    file_path: Some(target_app.to_string_lossy().to_string()),
                });
            }

            let _ = Command::new("xattr")
                .args(["-d", "com.apple.quarantine"])
                .arg(&downloaded_file)
                .status();
            Command::new("open")
                .arg(&downloaded_file)
                .spawn()
                .map_err(|e| format!("无法打开安装包: {e}"))?;
            remove_prepared_metadata(&updates_dir);
            #[allow(clippy::needless_return)]
            return Ok(UpdateInstallResult {
                action: "opened_installer".to_string(),
                message: "已校验安装包，已为您打开安装程序。".to_string(),
                file_path: Some(downloaded_file.to_string_lossy().to_string()),
            });
        }

        #[cfg(target_os = "windows")]
        {
            emit_update_progress(&app_handle, "installing", "正在启动安装向导...");
            let mut cmd = Command::new("cmd");
            hide_console_window(&mut cmd);
            cmd.args(["/C", "start", ""])
                .arg(&downloaded_file)
                .spawn()
                .map_err(|e| format!("无法启动安装程序: {e}"))?;
            remove_prepared_metadata(&updates_dir);
            return Ok(UpdateInstallResult {
                action: "restarting".to_string(),
                message: "已校验安装包，正在启动安装向导...".to_string(),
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
                    check_directory_writable(parent).map_err(|_| {
                        format!(
                            "当前 AppImage 所在目录不可写（{}），请手动使用 {} 替换",
                            parent.display(),
                            downloaded_file.display()
                        )
                    })?;

                    let pid = std::process::id();
                    let script_path = updates_dir.join("apply_update.sh");
                    let log_path = updates_dir.join("apply_update.log");
                    let script_content = format!(
                        "#!/bin/bash\nset -e\nLOG_FILE={log_file}\nexec >>\"$LOG_FILE\" 2>&1\necho \"[$(date -u +%FT%TZ)] apply_update start\"\nPID={pid}\nNEW_IMG={new_img}\nTARGET_IMG={target_img}\nfor _ in $(seq 1 50); do\n  if ! kill -0 \"$PID\" 2>/dev/null; then break; fi\n  sleep 0.2\ndone\nmv -f \"$NEW_IMG\" \"$TARGET_IMG\" 2>/dev/null || cp -f \"$NEW_IMG\" \"$TARGET_IMG\"\nchmod +x \"$TARGET_IMG\"\necho \"[$(date -u +%FT%TZ)] apply_update ok -> launch $TARGET_IMG\"\nnohup \"$TARGET_IMG\" >/dev/null 2>&1 &\n",
                        log_file = shell_single_quote(&log_path.to_string_lossy()),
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
                    remove_prepared_metadata(&updates_dir);
                    emit_update_progress_detail(
                        &app_handle,
                        "restarting",
                        "更新准备就绪，即将自动重启...",
                        Some(record.byte_size),
                        Some(record.byte_size),
                        Some(100.0),
                        None,
                        Some(0),
                    );
                    Command::new("nohup")
                        .arg("bash")
                        .arg(&script_path)
                        .stdin(Stdio::null())
                        .stdout(Stdio::null())
                        .stderr(Stdio::null())
                        .spawn()
                        .map_err(|e| format!("无法启动升级脚本: {e}"))?;
                    return Ok(UpdateInstallResult {
                        action: "restarting".to_string(),
                        message: "更新已校验通过，正在自动替换并重启...".to_string(),
                        file_path: Some(target.to_string_lossy().to_string()),
                    });
                }
            }

            remove_prepared_metadata(&updates_dir);
            if Command::new("xdg-open")
                .arg(&downloaded_file)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .is_ok()
            {
                return Ok(UpdateInstallResult {
                    action: "opened_installer".to_string(),
                    message: format!("安装包已校验通过，已拉起系统打开 {}", downloaded_file.to_string_lossy()),
                    file_path: Some(downloaded_file.to_string_lossy().to_string()),
                });
            }
            return Ok(UpdateInstallResult {
                action: "downloaded".to_string(),
                message: format!("安装包已校验至 {}", downloaded_file.to_string_lossy()),
                file_path: Some(downloaded_file.to_string_lossy().to_string()),
            });
        }
    })
    .await
    .map_err(|e| format!("更新任务异常: {e}"))??;

    if let Ok(mut guard) = state.prepared.lock() {
        *guard = None;
    }

    if result.action == "restarting" {
        let exit_app = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(350));
            exit_app.exit(0);
        });
    }
    Ok(result)
}

#[tauri::command]
pub(crate) fn get_update_state() -> UpdateStatePayload {
    build_update_state_payload(load_update_state())
}

#[tauri::command]
pub(crate) fn set_skipped_version(version: Option<String>) -> Result<UpdateStatePayload, String> {
    let mut state = load_update_state();
    state.skipped_version = version
        .map(|v| v.trim().trim_start_matches('v').to_string())
        .filter(|v| !v.is_empty());
    save_update_state(&state)?;
    Ok(build_update_state_payload(state))
}

#[tauri::command]
pub(crate) fn save_update_check_state(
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
pub(crate) fn focus_update_window(app: tauri::AppHandle) -> Result<(), String> {
    let Some(win) = app.get_webview_window("main") else {
        return Ok(());
    };
    let needs_raise = win.is_minimized().unwrap_or(false)
        || !win.is_visible().unwrap_or(true)
        || !win.is_focused().unwrap_or(false);
    if !needs_raise {
        return Ok(());
    }
    let _ = win.unminimize();
    let _ = win.show();
    let _ = win.set_focus();
    let _ = win.request_user_attention(Some(UserAttentionType::Critical));
    let _ = win.set_always_on_top(true);
    let win_clone = win.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(180));
        let _ = win_clone.set_always_on_top(false);
    });
    Ok(())
}

