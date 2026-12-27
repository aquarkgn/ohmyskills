use super::{download::download_file_via_curl, is_allowed_release_download_url};
use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine;
use minisign_verify::{PublicKey, Signature};
use sha2::{Digest, Sha256};
use std::fs;
use std::io::Read;
use std::path::Path;
#[cfg(target_os = "macos")]
use std::path::PathBuf;
use std::time::{Duration, Instant};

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

const TAURI_CONF_JSON: &str = include_str!("../../../tauri.conf.json");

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
