use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine;
use minisign_verify::{PublicKey, Signature};
use ohmyskills_core::catalog::get_ohmyskills_dir;
use ohmyskills_core::paths::hide_console_window;
use ohmyskills_core::{
    load_update_state, save_update_state, UpdateState,
};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::fs;
use std::io::Read;
use std::path::Path;
#[cfg(not(target_os = "windows"))]
use std::path::PathBuf;
use tauri::Emitter;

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
}

#[derive(Debug, Serialize)]
pub struct UpdateInstallResult {
    pub action: String,
    pub message: String,
    pub file_path: Option<String>,
}

pub(crate) fn build_update_state_payload(state: UpdateState) -> UpdateStatePayload {
    UpdateStatePayload {
        current_version: env!("CARGO_PKG_VERSION").to_string(),
        repo: "aquarkgn/ohmyskills".to_string(),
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
    let _ = app.emit(
        "update-install-progress",
        UpdateProgressEvent {
            stage: stage.to_string(),
            message: message.to_string(),
        },
    );
}

pub(crate) fn download_file_via_curl(url: &str, dest: &Path) -> Result<(), String> {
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

pub(crate) fn compute_file_sha256(path: &Path) -> Result<String, String> {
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

pub(crate) fn verify_downloaded_sha256(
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
pub(crate) fn find_current_app_bundle() -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    for ancestor in exe.ancestors() {
        if ancestor.extension().and_then(|e| e.to_str()) == Some("app") {
            return Some(ancestor.to_path_buf());
        }
    }
    None
}

const TAURI_CONF_JSON: &str = include_str!("../../tauri.conf.json");

pub(crate) fn embedded_updater_pubkey() -> Result<String, String> {
    let conf: serde_json::Value = serde_json::from_str(TAURI_CONF_JSON)
        .map_err(|e| format!("解析内置更新配置失败: {e}"))?;
    let raw = conf
        .get("plugins")
        .and_then(|p| p.get("updater"))
        .and_then(|u| u.get("pubkey"))
        .and_then(|v| v.as_str())
        .ok_or_else(|| "内置更新配置缺少 plugins.updater.pubkey".to_string())?;
    Ok(raw.trim().to_string())
}

pub(crate) fn is_signature_required_asset(asset_name: &str) -> bool {
    let name = asset_name.trim();
    name.ends_with(".app.tar.gz")
        || name.ends_with(".AppImage")
        || name.ends_with(".deb")
        || name.ends_with(".rpm")
        || name.ends_with("-setup.exe")
        || name.ends_with(".msi")
}

fn decode_outer_base64_utf8(input: &str) -> Result<String, String> {
    let compact: String = input.chars().filter(|c| !c.is_ascii_whitespace()).collect();
    let bytes = BASE64_STANDARD
        .decode(compact.as_bytes())
        .map_err(|e| format!("Base64 解码失败: {e}"))?;
    String::from_utf8(bytes).map_err(|e| format!("签名数据不是合法 UTF-8: {e}"))
}

pub(crate) fn decode_minisign_pubkey(pubkey_b64: &str) -> Result<PublicKey, String> {
    let decoded = decode_outer_base64_utf8(pubkey_b64)
        .map_err(|e| format!("解析内置公钥失败: {e}"))?;
    let key_line = decoded
        .lines()
        .map(str::trim)
        .find(|line| !line.is_empty() && !line.starts_with("untrusted comment:"))
        .ok_or_else(|| "内置 Minisign 公钥缺少密钥正文".to_string())?;
    PublicKey::from_base64(key_line).map_err(|e| format!("非法 Minisign 公钥: {e}"))
}

pub(crate) fn decode_minisign_signature(raw_sig: &str) -> Result<Signature, String> {
    let trimmed = raw_sig.trim();
    if trimmed.is_empty() {
        return Err("签名文件内容为空".to_string());
    }
    if trimmed.starts_with("untrusted comment:") {
        return Signature::decode(trimmed).map_err(|e| format!("非法 Minisign 签名: {e}"));
    }
    let unwrapped = decode_outer_base64_utf8(trimmed)
        .map_err(|e| format!("解析签名内容失败: {e}"))?;
    Signature::decode(unwrapped.trim()).map_err(|e| format!("非法 Minisign 签名: {e}"))
}

pub(crate) fn verify_file_minisign(
    file_path: &Path,
    sig_text: &str,
    pubkey_b64: &str,
) -> Result<(), String> {
    let pk = decode_minisign_pubkey(pubkey_b64)?;
    let sig = decode_minisign_signature(sig_text)?;
    let mut file = fs::File::open(file_path).map_err(|e| format!("无法打开安装包进行验签: {e}"))?;
    let mut verifier = pk
        .verify_stream(&sig)
        .map_err(|e| format!("初始化 Ed25519/Minisign 验签器失败: {e}"))?;
    let mut buf = [0u8; 64 * 1024];
    loop {
        let n = file
            .read(&mut buf)
            .map_err(|e| format!("读取安装包进行验签失败: {e}"))?;
        if n == 0 {
            break;
        }
        verifier.update(&buf[..n]);
    }
    verifier
        .finalize()
        .map_err(|e| format!("Ed25519/Minisign 签名校验失败: {e}"))
}

pub(crate) fn verify_downloaded_signature(
    file_path: &Path,
    sig_url: &str,
    tmp_dir: &Path,
) -> Result<(), String> {
    let sig_path = tmp_dir.join("update.sig");
    if let Err(e) = download_file_via_curl(sig_url, &sig_path) {
        let _ = fs::remove_file(file_path);
        return Err(format!("下载更新签名文件失败，已删除未验签文件: {e}"));
    }
    let sig_text = match fs::read_to_string(&sig_path) {
        Ok(s) => s,
        Err(e) => {
            let _ = fs::remove_file(file_path);
            return Err(format!("读取更新签名文件失败，已删除未验签文件: {e}"));
        }
    };
    let pubkey_b64 = match embedded_updater_pubkey() {
        Ok(k) => k,
        Err(e) => {
            let _ = fs::remove_file(file_path);
            return Err(e);
        }
    };
    if let Err(e) = verify_file_minisign(file_path, &sig_text, &pubkey_b64) {
        let _ = fs::remove_file(file_path);
        return Err(format!("{e}，已自动删除未通过验签的安装包"));
    }
    Ok(())
}

pub(crate) fn resolve_effective_signature_url(
    download_url: &str,
    asset_name: &str,
    signature_url: Option<&str>,
) -> Result<Option<String>, String> {
    if let Some(raw) = signature_url {
        let trimmed = raw.trim();
        if !trimmed.is_empty() {
            if !is_allowed_release_download_url(trimmed) {
                return Err("不允许的签名文件地址".to_string());
            }
            return Ok(Some(trimmed.to_string()));
        }
    }
    if is_signature_required_asset(asset_name) {
        if !download_url.contains('?') {
            let derived = format!("{download_url}.sig");
            if is_allowed_release_download_url(&derived) {
                return Ok(Some(derived));
            }
        }
        return Err("自动更新包缺少可信 Ed25519 签名地址，已拒绝安装".to_string());
    }
    Ok(None)
}

#[tauri::command]
pub(crate) async fn install_release_update(
    app: tauri::AppHandle,
    download_url: String,
    asset_name: String,
    sha256_url: Option<String>,
    signature_url: Option<String>,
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
    let effective_sig_url =
        resolve_effective_signature_url(&url, &name, signature_url.as_deref())?;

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

        if let Some(ref sig_url) = effective_sig_url {
            emit_update_progress(&app_handle, "verifying", "正在验证发布者签名 (Ed25519)...");
            verify_downloaded_signature(&downloaded_file, sig_url, &updates_dir)?;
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

pub(crate) fn shell_single_quote(s: &str) -> String {
    format!("'{}'", s.replace('\'', "'\"'\"'"))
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

