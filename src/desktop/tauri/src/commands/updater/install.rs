use super::{
    is_safe_asset_name, normalize_version_str,
    verify::{compute_file_sha256, is_signature_required_asset},
    PreparedUpdateRecord, READY_METADATA_FILE,
};
#[cfg(target_os = "macos")]
use super::verify::find_current_app_bundle;
use ohmyskills_core::catalog::get_ohmyskills_dir;
use std::fs;
use std::path::{Path, PathBuf};

pub(crate) fn get_updates_dir() -> PathBuf {
    get_ohmyskills_dir().join("updates")
}

pub(crate) fn check_directory_writable(dir: &Path) -> Result<(), String> {
    if !dir.exists() {
        return Err(format!("目标目录不存在：{}", dir.display()));
    }
    let probe = dir.join(format!(".oms_write_probe_{}", std::process::id()));
    fs::OpenOptions::new()
        .create(true)
        .truncate(true)
        .write(true)
        .open(&probe)
        .map_err(|e| format!("目标目录不可写（{}）：{e}", dir.display()))?;
    let _ = fs::remove_file(&probe);
    Ok(())
}

pub(crate) fn resolve_install_target_and_mode(asset_name: &str) -> (Option<String>, String) {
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
        #[allow(clippy::needless_return)]
        {
            return (None, "open_package".to_string());
        }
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

pub(crate) fn save_prepared_metadata(updates_dir: &Path, record: &PreparedUpdateRecord) -> Result<(), String> {
    let json = serde_json::to_string_pretty(record)
        .map_err(|e| format!("序列化已验证更新元数据失败: {e}"))?;
    fs::write(updates_dir.join(READY_METADATA_FILE), json)
        .map_err(|e| format!("写入已验证更新元数据失败: {e}"))
}

pub(crate) fn remove_prepared_metadata(updates_dir: &Path) {
    let _ = fs::remove_file(updates_dir.join(READY_METADATA_FILE));
}

pub(crate) fn is_file_inside_dir(file_path: &Path, base_dir: &Path) -> bool {
    let Ok(base_canon) = fs::canonicalize(base_dir) else {
        return false;
    };
    let Ok(file_canon) = fs::canonicalize(file_path) else {
        return false;
    };
    file_canon.starts_with(&base_canon) && file_canon.is_file()
}

pub(crate) fn load_prepared_from_disk(updates_dir: &Path) -> Option<PreparedUpdateRecord> {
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

pub(crate) fn shell_single_quote(s: &str) -> String {
    format!("'{}'", s.replace('\'', "'\"'\"'"))
}
