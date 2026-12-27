use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine;
use minisign_verify::{PublicKey, Signature};
use ohmyskills_core::catalog::get_ohmyskills_dir;
use ohmyskills_core::paths::hide_console_window;
use ohmyskills_core::{
    load_update_state, save_update_state, UpdateState,
};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::VecDeque;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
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

fn normalize_version_str(v: &str) -> String {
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

pub(crate) fn parse_final_content_length(headers_text: &str) -> Option<u64> {
    let mut current_status: Option<u16> = None;
    let mut current_len: Option<u64> = None;
    let mut final_ok_len: Option<u64> = None;

    let flush_block = |status: Option<u16>, len: Option<u64>, out: &mut Option<u64>| {
        if matches!(status, Some(200) | Some(206)) {
            *out = len.filter(|&v| v > 0);
        }
    };

    for raw in headers_text.lines() {
        let line = raw.trim();
        if line.is_empty() {
            flush_block(current_status, current_len, &mut final_ok_len);
            current_status = None;
            current_len = None;
            continue;
        }
        if line.to_ascii_uppercase().starts_with("HTTP/") {
            flush_block(current_status, current_len, &mut final_ok_len);
            current_status = line
                .split_whitespace()
                .nth(1)
                .and_then(|code| code.parse::<u16>().ok());
            current_len = None;
            continue;
        }
        if let Some((name, value)) = line.split_once(':') {
            if name.trim().eq_ignore_ascii_case("content-length") {
                if let Ok(parsed) = value.trim().parse::<u64>() {
                    current_len = Some(parsed);
                }
            }
        }
    }
    flush_block(current_status, current_len, &mut final_ok_len);
    final_ok_len
}

pub(crate) fn compute_download_progress(
    downloaded_bytes: u64,
    total_bytes: Option<u64>,
    speed_bps: Option<u64>,
    finished: bool,
) -> (Option<f64>, Option<u64>) {
    if finished {
        return (Some(100.0), Some(0));
    }
    let Some(total) = total_bytes.filter(|&v| v > 0) else {
        return (None, None);
    };
    let pct = ((downloaded_bytes as f64 / total as f64) * 100.0).clamp(0.0, 99.9);
    let eta = speed_bps.filter(|&s| s > 0).map(|s| {
        let rem = total.saturating_sub(downloaded_bytes);
        (rem + s - 1) / s
    });
    (Some(pct), eta)
}

struct SpeedTracker {
    samples: VecDeque<(Instant, u64)>,
    window: Duration,
}

impl SpeedTracker {
    fn new(window: Duration) -> Self {
        Self {
            samples: VecDeque::new(),
            window,
        }
    }

    fn record(&mut self, now: Instant, bytes: u64) -> Option<u64> {
        if let Some(&(_, last_bytes)) = self.samples.back() {
            if bytes < last_bytes {
                self.samples.clear();
            }
        }
        self.samples.push_back((now, bytes));
        while self.samples.len() > 2 {
            if let Some(&(ts, _)) = self.samples.front() {
                if now.saturating_duration_since(ts) > self.window {
                    self.samples.pop_front();
                    continue;
                }
            }
            break;
        }
        let &(first_ts, first_bytes) = self.samples.front()?;
        let elapsed = now.saturating_duration_since(first_ts);
        if elapsed < Duration::from_millis(120) || bytes <= first_bytes {
            return None;
        }
        let delta_bytes = bytes - first_bytes;
        Some(((delta_bytes as f64) / elapsed.as_secs_f64()).round() as u64)
    }
}

fn read_capped_stderr<R: Read>(mut reader: R) -> String {
    let mut buf = Vec::new();
    let _ = reader.by_ref().take(4096).read_to_end(&mut buf);
    String::from_utf8_lossy(&buf).trim().to_string()
}

fn format_curl_error(code: Option<i32>, stderr_tail: &str) -> String {
    let cleaned = stderr_tail
        .lines()
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .last()
        .unwrap_or("");
    if cleaned.is_empty() {
        format!("下载失败（curl 退出码 {:?}）", code)
    } else {
        format!("下载失败（curl 退出码 {:?}）：{}", code, cleaned)
    }
}

pub(crate) fn download_file_via_curl(url: &str, dest: &Path) -> Result<(), String> {
    let mut cmd = Command::new("curl");
    hide_console_window(&mut cmd);
    let output = cmd
        .args([
            "-fSL",
            "-sS",
            "--connect-timeout",
            "15",
            "--max-time",
            "45",
            "--retry",
            "2",
            "-o",
        ])
        .arg(dest)
        .arg(url)
        .output()
        .map_err(|e| format!("无法启动下载器 curl: {e}"))?;
    if !output.status.success() {
        let stderr_text = String::from_utf8_lossy(&output.stderr);
        return Err(format_curl_error(output.status.code(), &stderr_text));
    }
    let meta = fs::metadata(dest).map_err(|e| format!("无法读取已下载文件: {e}"))?;
    if meta.len() == 0 {
        return Err("下载的文件为空".to_string());
    }
    Ok(())
}

pub(crate) fn download_file_with_progress<F>(
    url: &str,
    dest: &Path,
    expected_size: Option<u64>,
    cancel_flag: &AtomicBool,
    mut on_progress: F,
) -> Result<u64, String>
where
    F: FnMut(u64, Option<u64>, Option<f64>, Option<u64>, Option<u64>),
{
    let part_path = dest.with_file_name(format!(
        "{}.part",
        dest.file_name().and_then(|n| n.to_str()).unwrap_or("download")
    ));
    let headers_path = dest.with_file_name(format!(
        "{}.headers.txt",
        dest.file_name().and_then(|n| n.to_str()).unwrap_or("download")
    ));
    let _ = fs::remove_file(&part_path);
    let _ = fs::remove_file(&headers_path);

    let mut cmd = Command::new("curl");
    hide_console_window(&mut cmd);
    cmd.args([
        "-fSL",
        "-sS",
        "--connect-timeout",
        "15",
        "--max-time",
        "300",
        "--retry",
        "2",
        "-D",
    ])
    .arg(&headers_path)
    .arg("-o")
    .arg(&part_path)
    .arg(url)
    .stdin(Stdio::null())
    .stdout(Stdio::null())
    .stderr(Stdio::piped());

    let mut child = cmd.spawn().map_err(|e| format!("无法启动下载器 curl: {e}"))?;
    let stderr_handle = child
        .stderr
        .take()
        .map(|stderr| std::thread::spawn(move || read_capped_stderr(stderr)));

    let mut tracker = SpeedTracker::new(Duration::from_secs(2));
    let mut last_bytes: Option<u64> = None;
    let mut last_total: Option<u64> = expected_size.filter(|&v| v > 0);
    let mut last_emit = Instant::now() - Duration::from_secs(1);

    let status = loop {
        if cancel_flag.load(Ordering::SeqCst) {
            let _ = child.kill();
            let _ = child.wait();
            if let Some(handle) = stderr_handle {
                let _ = handle.join();
            }
            let _ = fs::remove_file(&part_path);
            let _ = fs::remove_file(&headers_path);
            return Err(DOWNLOAD_CANCELLED_ERR.to_string());
        }

        let header_total = fs::read_to_string(&headers_path)
            .ok()
            .and_then(|txt| parse_final_content_length(&txt));
        let effective_total = header_total.or(expected_size.filter(|&v| v > 0));
        let current_bytes = fs::metadata(&part_path).map(|m| m.len()).unwrap_or(0);
        let now = Instant::now();
        let speed = tracker.record(now, current_bytes);
        let changed = last_bytes != Some(current_bytes) || last_total != effective_total;
        if changed || last_emit.elapsed() >= Duration::from_millis(250) {
            let (pct, eta) = compute_download_progress(current_bytes, effective_total, speed, false);
            on_progress(current_bytes, effective_total, pct, speed, eta);
            last_bytes = Some(current_bytes);
            last_total = effective_total;
            last_emit = now;
        }

        match child.try_wait() {
            Ok(Some(st)) => break st,
            Ok(None) => std::thread::sleep(Duration::from_millis(150)),
            Err(e) => {
                let _ = child.kill();
                let _ = child.wait();
                if let Some(handle) = stderr_handle {
                    let _ = handle.join();
                }
                let _ = fs::remove_file(&part_path);
                let _ = fs::remove_file(&headers_path);
                return Err(format!("监控下载进程失败: {e}"));
            }
        }
    };

    let stderr_tail = stderr_handle
        .and_then(|h| h.join().ok())
        .unwrap_or_default();

    if cancel_flag.load(Ordering::SeqCst) {
        let _ = fs::remove_file(&part_path);
        let _ = fs::remove_file(&headers_path);
        return Err(DOWNLOAD_CANCELLED_ERR.to_string());
    }

    if !status.success() {
        let _ = fs::remove_file(&part_path);
        let _ = fs::remove_file(&headers_path);
        return Err(format_curl_error(status.code(), &stderr_tail));
    }

    let meta = fs::metadata(&part_path).map_err(|e| {
        let _ = fs::remove_file(&headers_path);
        format!("无法读取已下载文件: {e}")
    })?;
    let final_len = meta.len();
    if final_len == 0 {
        let _ = fs::remove_file(&part_path);
        let _ = fs::remove_file(&headers_path);
        return Err("下载的文件为空".to_string());
    }

    if dest.exists() {
        let _ = fs::remove_file(dest);
    }
    fs::rename(&part_path, dest).map_err(|e| {
        let _ = fs::remove_file(&part_path);
        let _ = fs::remove_file(&headers_path);
        format!("保存更新包失败: {e}")
    })?;
    let _ = fs::remove_file(&headers_path);

    let (pct, eta) = compute_download_progress(final_len, Some(final_len), None, true);
    on_progress(final_len, Some(final_len), pct, None, eta);
    Ok(final_len)
}

pub(crate) fn compute_file_sha256_with_progress<F>(
    path: &Path,
    mut on_progress: F,
) -> Result<String, String>
where
    F: FnMut(u64, u64, f64),
{
    let total = fs::metadata(path).map(|m| m.len()).unwrap_or(0);
    let mut file =
        fs::File::open(path).map_err(|e| format!("无法打开文件计算 SHA256: {e}"))?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 64 * 1024];
    let mut read_bytes: u64 = 0;
    let mut last_emit = Instant::now() - Duration::from_secs(1);
    loop {
        let n = file
            .read(&mut buf)
            .map_err(|e| format!("读取文件计算 SHA256 失败: {e}"))?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
        read_bytes += n as u64;
        if total > 0 && last_emit.elapsed() >= Duration::from_millis(120) {
            let pct = ((read_bytes as f64 / total as f64) * 100.0).clamp(0.0, 99.9);
            on_progress(read_bytes, total, pct);
            last_emit = Instant::now();
        }
    }
    on_progress(read_bytes, total.max(read_bytes), 100.0);
    let digest = hasher.finalize();
    Ok(digest.iter().map(|b| format!("{:02x}", b)).collect())
}

pub(crate) fn compute_file_sha256(path: &Path) -> Result<String, String> {
    compute_file_sha256_with_progress(path, |_, _, _| {})
}

pub(crate) fn verify_downloaded_sha256_with_progress<F>(
    file_path: &Path,
    asset_name: &str,
    sha256_url: Option<&str>,
    tmp_dir: &Path,
    on_progress: F,
) -> Result<(String, bool), String>
where
    F: FnMut(u64, u64, f64),
{
    let expected = if let Some(raw_url) = sha256_url.map(str::trim).filter(|s| !s.is_empty()) {
        let sums_path = tmp_dir.join("SHA256SUMS.txt");
        download_file_via_curl(raw_url, &sums_path)?;
        let sums_text =
            fs::read_to_string(&sums_path).map_err(|e| format!("读取校验清单失败: {e}"))?;
        sums_text.lines().find_map(|line| {
            let mut parts = line.split_whitespace();
            let hash = parts.next()?;
            let name = parts.next()?.trim_start_matches('*');
            if name == asset_name {
                Some(hash.to_ascii_lowercase())
            } else {
                None
            }
        })
    } else {
        None
    };

    let actual_hash = compute_file_sha256_with_progress(file_path, on_progress)?;
    if let Some(expected_hash) = expected {
        if actual_hash != expected_hash {
            let _ = fs::remove_file(file_path);
            return Err(format!(
                "安装包 SHA256 校验失败（期望 {}，实际 {}），已自动删除损坏文件",
                &expected_hash[..12.min(expected_hash.len())],
                &actual_hash[..12.min(actual_hash.len())]
            ));
        }
        return Ok((actual_hash, true));
    }
    Ok((actual_hash, false))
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

pub(crate) fn verify_file_minisign_with_progress<F>(
    file_path: &Path,
    sig_text: &str,
    pubkey_b64: &str,
    mut on_progress: F,
) -> Result<(), String>
where
    F: FnMut(u64, u64, f64),
{
    let pk = decode_minisign_pubkey(pubkey_b64)?;
    let sig = decode_minisign_signature(sig_text)?;
    let total = fs::metadata(file_path).map(|m| m.len()).unwrap_or(0);
    let mut file = fs::File::open(file_path).map_err(|e| format!("无法打开安装包进行验签: {e}"))?;
    let mut verifier = pk
        .verify_stream(&sig)
        .map_err(|e| format!("初始化 Ed25519/Minisign 验签器失败: {e}"))?;
    let mut buf = [0u8; 64 * 1024];
    let mut read_bytes: u64 = 0;
    let mut last_emit = Instant::now() - Duration::from_secs(1);
    loop {
        let n = file
            .read(&mut buf)
            .map_err(|e| format!("读取安装包进行验签失败: {e}"))?;
        if n == 0 {
            break;
        }
        verifier.update(&buf[..n]);
        read_bytes += n as u64;
        if total > 0 && last_emit.elapsed() >= Duration::from_millis(120) {
            let pct = ((read_bytes as f64 / total as f64) * 100.0).clamp(0.0, 99.9);
            on_progress(read_bytes, total, pct);
            last_emit = Instant::now();
        }
    }
    on_progress(read_bytes, total.max(read_bytes), 100.0);
    verifier
        .finalize()
        .map_err(|e| format!("Ed25519/Minisign 签名校验失败: {e}"))
}

#[cfg(test)]
pub(crate) fn verify_file_minisign(
    file_path: &Path,
    sig_text: &str,
    pubkey_b64: &str,
) -> Result<(), String> {
    verify_file_minisign_with_progress(file_path, sig_text, pubkey_b64, |_, _, _| {})
}

pub(crate) fn verify_downloaded_signature_with_progress<F>(
    file_path: &Path,
    sig_url: &str,
    tmp_dir: &Path,
    on_progress: F,
) -> Result<(), String>
where
    F: FnMut(u64, u64, f64),
{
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
    if let Err(e) = verify_file_minisign_with_progress(file_path, &sig_text, &pubkey_b64, on_progress) {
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

fn get_updates_dir() -> PathBuf {
    get_ohmyskills_dir().join("updates")
}

fn check_directory_writable(dir: &Path) -> Result<(), String> {
    if !dir.exists() {
        return Err(format!("目标目录不存在：{}", dir.display()));
    }
    let probe = dir.join(format!(".oms_write_probe_{}", std::process::id()));
    fs::OpenOptions::new()
        .create(true)
        .write(true)
        .open(&probe)
        .map_err(|e| format!("目标目录不可写（{}）：{e}", dir.display()))?;
    let _ = fs::remove_file(&probe);
    Ok(())
}

fn resolve_install_target_and_mode(asset_name: &str) -> (Option<String>, String) {
    #[cfg(target_os = "macos")]
    {
        if asset_name.ends_with(".app.tar.gz") {
            let target_app = find_current_app_bundle()
                .unwrap_or_else(|| PathBuf::from("/Applications/OhMySkills.app"));
            return (
                Some(target_app.to_string_lossy().to_string()),
                "replace_app".to_string(),
            );
        }
        return (None, "open_package".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        let _ = asset_name;
        return (None, "launch_installer".to_string());
    }
    #[cfg(target_os = "linux")]
    {
        if asset_name.ends_with(".AppImage") {
            if let Ok(appimage_path) = std::env::var("APPIMAGE") {
                if !appimage_path.trim().is_empty() {
                    return (Some(appimage_path), "replace_appimage".to_string());
                }
            }
        }
        (None, "open_package".to_string())
    }
}

fn save_prepared_metadata(updates_dir: &Path, record: &PreparedUpdateRecord) -> Result<(), String> {
    let json = serde_json::to_string_pretty(record)
        .map_err(|e| format!("序列化已验证更新元数据失败: {e}"))?;
    fs::write(updates_dir.join(READY_METADATA_FILE), json)
        .map_err(|e| format!("写入已验证更新元数据失败: {e}"))
}

fn remove_prepared_metadata(updates_dir: &Path) {
    let _ = fs::remove_file(updates_dir.join(READY_METADATA_FILE));
}

fn is_file_inside_dir(file_path: &Path, base_dir: &Path) -> bool {
    let Ok(base_canon) = fs::canonicalize(base_dir) else {
        return false;
    };
    let Ok(file_canon) = fs::canonicalize(file_path) else {
        return false;
    };
    file_canon.starts_with(&base_canon) && file_canon.is_file()
}

fn load_prepared_from_disk(updates_dir: &Path) -> Option<PreparedUpdateRecord> {
    let raw = fs::read_to_string(updates_dir.join(READY_METADATA_FILE)).ok()?;
    let record: PreparedUpdateRecord = serde_json::from_str(&raw).ok()?;
    if !is_safe_asset_name(&record.asset_name) {
        return None;
    }
    let file_path = PathBuf::from(&record.file_path);
    if !is_file_inside_dir(&file_path, updates_dir) {
        return None;
    }
    let meta = fs::metadata(&file_path).ok()?;
    if meta.len() != record.byte_size || record.byte_size == 0 {
        return None;
    }
    Some(record)
}

pub(crate) fn validate_prepared_update(
    record: &PreparedUpdateRecord,
    expected_version: &str,
    expected_asset_name: &str,
    updates_dir: &Path,
) -> Result<PathBuf, String> {
    if normalize_version_str(&record.version) != normalize_version_str(expected_version)
        || record.asset_name != expected_asset_name
    {
        return Err("待安装更新记录与当前确认版本不匹配，请重新下载".to_string());
    }
    if !is_safe_asset_name(&record.asset_name) {
        return Err("非法的安装包文件名".to_string());
    }
    if is_signature_required_asset(&record.asset_name) && !record.signature_verified {
        return Err("待安装更新缺少有效 Ed25519 签名校验标记，已拒绝安装".to_string());
    }
    let file_path = PathBuf::from(&record.file_path);
    if !is_file_inside_dir(&file_path, updates_dir) {
        return Err("待安装更新文件不存在或路径越界，请重新下载".to_string());
    }
    let meta = fs::metadata(&file_path).map_err(|e| format!("无法读取待安装文件: {e}"))?;
    if meta.len() != record.byte_size || record.byte_size == 0 {
        return Err("待安装更新文件大小已变化，已拒绝安装，请重新下载".to_string());
    }
    let actual_sha = compute_file_sha256(&file_path)?;
    if actual_sha != record.sha256 {
        let _ = fs::remove_file(&file_path);
        remove_prepared_metadata(updates_dir);
        return Err("待安装更新文件在安装前被修改（SHA256 不一致），已自动删除".to_string());
    }
    Ok(file_path)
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
        return Ok(());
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

