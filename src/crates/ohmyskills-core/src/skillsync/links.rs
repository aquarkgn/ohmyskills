use super::{
    get_backup_dir, path_string, targets::is_ignored_name, unix_ts, EditorReport, EditorTarget,
    SourceSkill, SyncEntry,
};
use std::fs;
#[cfg(windows)]
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

pub(crate) fn backup_link(editor_id: &str, dest: &Path, previous: &str) -> std::io::Result<PathBuf> {
    let backup_dir = get_backup_dir().join(editor_id).join(unix_ts().to_string());
    fs::create_dir_all(&backup_dir)?;
    let name = dest
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "unknown".to_string());
    let file = backup_dir.join(format!("{}.link", name));
    fs::write(&file, format!("{}\n", previous))?;
    Ok(file)
}

/// 目标目录在 dry-run 下也不存在的端，只报告将创建。
pub(crate) fn link_one(
    skill: &SourceSkill,
    target: &EditorTarget,
    dry_run: bool,
    report: &mut EditorReport,
) {
    let dest = target.dir.join(&skill.name);
    let entry_detail = |status: &str, detail: String, report: &mut EditorReport| {
        report.entries.push(SyncEntry {
            name: skill.name.clone(),
            source: path_string(&skill.path),
            status: status.to_string(),
            detail,
        });
    };

    match fs::symlink_metadata(&dest) {
        Ok(meta) => {
            if is_link_or_junction(&meta) {
                let current = fs::read_link(&dest).unwrap_or_default();
                let current_clean = crate::paths::strip_verbatim_prefix(&current);
                let skill_clean = crate::paths::strip_verbatim_prefix(&skill.path);
                if current_clean == skill_clean && fs::metadata(&dest).is_ok() {
                    report.kept += 1;
                    entry_detail("kept", "链接已正确，无需处理".into(), report);
                    return;
                }
                let current_slash = path_string(&current_clean).replace('\\', "/");
                if current_clean != skill_clean
                    && current_slash.contains("/.kymo/")
                    && fs::metadata(&dest).is_ok()
                {
                    report.conflicts += 1;
                    entry_detail(
                        "platform_kept",
                        format!(
                            "已由 Kymo 平台注册（{}），保留平台版本不覆盖",
                            path_string(&current)
                        ),
                        report,
                    );
                    return;
                }
                // 悬空链（真身 relocate/删除）或指向别处：先备份再重建。
                let reason = if fs::metadata(&dest).is_err() {
                    format!("悬空链接 -> {}", path_string(&current))
                } else {
                    format!("链接指向他处 -> {}", path_string(&current))
                };
                if dry_run {
                    report.repaired += 1;
                    entry_detail("repaired", format!("[dry-run] {}", reason), report);
                    return;
                }
                let pre_delete = if fs::metadata(&dest).is_err() {
                    // 悬空链：确认旧目标真的不存在才允许删除。
                    let old_target = if current_clean.is_absolute() {
                        current_clean.clone()
                    } else {
                        target.dir.join(&current_clean)
                    };
                    if fs::metadata(&old_target).is_ok() {
                        report.skipped += 1;
                        entry_detail(
                            "backed_up_skip",
                            format!("旧目标仍存在，保守跳过：{}", reason),
                            report,
                        );
                        return;
                    }
                    Some(path_string(&old_target))
                } else {
                    Some(path_string(&current_clean))
                };
                if let Some(prev) = pre_delete {
                    if let Err(e) = backup_link(&target.id, &dest, &prev) {
                        report.skipped += 1;
                        entry_detail("backed_up_skip", format!("备份失败跳过: {}", e), report);
                        return;
                    }
                }
                let _ = remove_link(&dest);
                if fs::create_dir_all(&target.dir).is_err() || create_link(&skill.path, &dest).is_err() {
                    report.skipped += 1;
                    entry_detail("backed_up_skip", format!("重建链接失败: {}", reason), report);
                    return;
                }
                report.repaired += 1;
                entry_detail("repaired", format!("已重建（{}）", reason), report);
                return;
            }
            // 实体目录/实体文件：视为独立安装，不覆盖、不删除。
            report.conflicts += 1;
            entry_detail(
                "conflict",
                format!(
                    "目标端已存在实体{}，视为独立安装，保留不动",
                    if meta.is_dir() { "目录" } else { "文件" }
                ),
                report,
            );
        }
        Err(_) => {
            if dry_run {
                report.created += 1;
                entry_detail("linked", "[dry-run] 将新建链接".into(), report);
                return;
            }
            if let Err(e) = fs::create_dir_all(&target.dir).and_then(|_| create_link(&skill.path, &dest)) {
                report.skipped += 1;
                entry_detail("backed_up_skip", format!("建链失败: {}", e), report);
                return;
            }
            report.created += 1;
            entry_detail("linked", "已新建链接".into(), report);
        }
    }
}

/// 判断元数据是否指向符号链接（含 Windows 目录联接点 NTFS Junction）。
pub fn is_link_or_junction(meta: &fs::Metadata) -> bool {
    if meta.file_type().is_symlink() {
        return true;
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x0400;
        if (meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT) != 0 {
            return true;
        }
    }
    false
}

/// 跨平台创建目录/文件软链接；Windows 非特权模式下目录自动回退为 NTFS Junction，文件回退硬链接。
pub fn create_link(src: &Path, dest: &Path) -> std::io::Result<()> {
    #[cfg(unix)]
    {
        std::os::unix::fs::symlink(src, dest)
    }
    #[cfg(windows)]
    {
        let is_file_src = fs::metadata(src).map(|m| m.is_file()).unwrap_or_else(|_| {
            src.extension()
                .and_then(|e| e.to_str())
                .map_or(false, |ext| ext.eq_ignore_ascii_case("md"))
        });

        if is_file_src {
            match std::os::windows::fs::symlink_file(src, dest) {
                Ok(()) => return Ok(()),
                Err(err) if err.raw_os_error() == Some(1314) || err.kind() == ErrorKind::PermissionDenied => {
                    return fs::hard_link(src, dest);
                }
                Err(err) => return Err(err),
            }
        }

        match std::os::windows::fs::symlink_dir(src, dest) {
            Ok(()) => Ok(()),
            Err(err) if err.raw_os_error() == Some(1314) || err.kind() == ErrorKind::PermissionDenied => {
                // Windows 未启用开发者模式时，mklink /J 无需管理员权限即可创建目录联接
                let mut cmd = std::process::Command::new("cmd");
                crate::paths::hide_console_window(&mut cmd);
                let out = cmd
                    .arg("/C")
                    .arg("mklink")
                    .arg("/J")
                    .arg(dest)
                    .arg(src)
                    .output()?;
                if out.status.success() {
                    Ok(())
                } else {
                    Err(std::io::Error::new(
                        ErrorKind::PermissionDenied,
                        format!(
                            "mklink /J 失败: {}",
                            String::from_utf8_lossy(&out.stderr).trim()
                        ),
                    ))
                }
            }
            Err(err) => Err(err),
        }
    }
}

/// 跨平台删除链接本身（绝不递归删除目标目录内容）。
pub fn remove_link(path: &Path) -> std::io::Result<()> {
    #[cfg(unix)]
    {
        fs::remove_file(path)
    }
    #[cfg(windows)]
    {
        match fs::symlink_metadata(path) {
            Ok(meta) => {
                if meta.is_dir() {
                    fs::remove_dir(path)
                } else {
                    fs::remove_file(path).or_else(|_| fs::remove_dir(path))
                }
            }
            Err(e) => Err(e),
        }
    }
}

/// 回读校验：逐个确认目标端链接可解析到真身。
pub(crate) fn verify_target(target: &EditorTarget) -> (usize, Vec<String>) {
    let mut ok = 0usize;
    let mut broken = Vec::new();
    let entries = match fs::read_dir(&target.dir) {
        Ok(e) => e,
        Err(_) => return (0, Vec::new()),
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if is_ignored_name(&name) {
            continue;
        }
        let meta = match fs::symlink_metadata(&path) {
            Ok(m) => m,
            Err(_) => continue,
        };
        if is_link_or_junction(&meta) {
            if fs::metadata(&path).is_ok() {
                ok += 1;
            } else {
                broken.push(name);
            }
        }
    }
    (ok, broken)
}
