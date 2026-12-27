use super::{
    base64_encode, compute_tree_sha256, expand_local_path, is_valid_skill_slug,
    load_lockfile_from_path, load_sources_config_from_path, save_lockfile_to_path, unix_now,
    validate_source_name, RegistryPaths, SkillSource, SkillSyncAction, SourceKind,
    SourceLockEntry, SourceSyncOptions, SourceSyncReport, LOCKFILE_SCHEMA_VERSION,
};
use crate::paths::hide_console_window;
use crate::security::scan_skill_security;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};

pub fn sync_source(name: &str, opts: SourceSyncOptions) -> Result<SourceSyncReport, String> {
    sync_source_with_paths(&RegistryPaths::default_paths(), name, opts)
}

pub fn sync_source_with_paths(
    paths: &RegistryPaths,
    name: &str,
    opts: SourceSyncOptions,
) -> Result<SourceSyncReport, String> {
    let clean_name = validate_source_name(name)?;
    let cfg = load_sources_config_from_path(&paths.sources_file)?;
    let source = cfg
        .sources
        .into_iter()
        .find(|s| s.name == clean_name)
        .ok_or_else(|| format!("未找到私有源 '{}'", clean_name))?;
    if !source.enabled {
        return Err(format!("私有源 '{}' 当前处于禁用状态", clean_name));
    }

    let (repo_root, commit_sha) = match source.kind {
        SourceKind::LocalDir => {
            let expanded = expand_local_path(&source.location);
            if !expanded.is_dir() {
                return Err(format!("本地源目录不存在: {}", expanded.display()));
            }
            (expanded, None)
        }
        SourceKind::GitRepo => {
            let repo_dir = prepare_git_source(&source, &paths.cache_dir)?;
            let sha = read_git_head_sha(&repo_dir)?;
            (repo_dir, Some(sha))
        }
    };

    let scan_root = match source.subdir.as_deref() {
        Some(sub) => {
            let joined = repo_root.join(sub);
            if !joined.is_dir() {
                return Err(format!("源子目录不存在: {}", joined.display()));
            }
            joined
        }
        None => repo_root.clone(),
    };

    let discovered = discover_source_skills(&source, &scan_root)?;
    if discovered.is_empty() {
        return Err(format!(
            "源 '{}' 中未发现包含 SKILL.md 的技能目录: {}",
            source.name,
            scan_root.display()
        ));
    }

    let mut lock = load_lockfile_from_path(&paths.lock_file)?;
    let mut report = SourceSyncReport {
        source_name: source.name.clone(),
        source_kind: source.kind,
        dry_run: opts.dry_run,
        commit_sha: commit_sha.clone(),
        added: 0,
        updated: 0,
        unchanged: 0,
        blocked: 0,
        conflicts: 0,
        actions: Vec::new(),
        findings: Vec::new(),
    };

    if !opts.dry_run {
        fs::create_dir_all(&paths.catalog_dir).map_err(|e| {
            format!(
                "创建技能冷库目录失败 ({}): {}",
                paths.catalog_dir.display(),
                e
            )
        })?;
    }

    let now = unix_now();
    for (skill_name, skill_src_dir) in discovered {
        let findings = scan_skill_security(&skill_src_dir)?;
        let err_count = findings.iter().filter(|f| f.level == "error").count();
        let warn_count = findings.iter().filter(|f| f.level == "warning").count();
        if !findings.is_empty() {
            report.findings.extend(findings);
        }
        if err_count > 0 && !opts.allow_unsafe {
            report.blocked += 1;
            report.actions.push(SkillSyncAction {
                skill_name,
                status: "blocked_unsafe".to_string(),
                detail: format!(
                    "安全快检发现 {} 项 error / {} 项 warning，已默认拦截（确认风险可加 --allow-unsafe）",
                    err_count, warn_count
                ),
                security_errors: err_count,
                security_warnings: warn_count,
            });
            continue;
        }

        let remote_sha = compute_tree_sha256(&skill_src_dir)?;
        let dest_dir = paths.catalog_dir.join(&skill_name);
        let lock_idx = lock.entries.iter().position(|e| e.skill_name == skill_name);

        if dest_dir.exists() {
            let local_sha = compute_tree_sha256(&dest_dir)?;
            if local_sha == remote_sha {
                report.unchanged += 1;
                report.actions.push(SkillSyncAction {
                    skill_name: skill_name.clone(),
                    status: "unchanged".to_string(),
                    detail: "内容哈希与远端一致".to_string(),
                    security_errors: err_count,
                    security_warnings: warn_count,
                });
                if !opts.dry_run {
                    let entry = SourceLockEntry {
                        skill_name,
                        source_name: source.name.clone(),
                        source_kind: source.kind,
                        commit_sha: commit_sha.clone(),
                        tree_sha256: remote_sha,
                        synced_at: now,
                        local_path: dest_dir.to_string_lossy().to_string(),
                        security_warnings: warn_count,
                    };
                    match lock_idx {
                        Some(i) => lock.entries[i] = entry,
                        None => lock.entries.push(entry),
                    }
                }
                continue;
            }

            // Local modification or unmanaged skill conflict check.
            let is_conflict = match lock_idx {
                Some(i) => lock.entries[i].tree_sha256 != local_sha,
                None => true,
            };
            if is_conflict && !opts.force {
                report.conflicts += 1;
                report.actions.push(SkillSyncAction {
                    skill_name,
                    status: "conflict_skipped".to_string(),
                    detail: "检测到本地已修改或未受 lockfile 跟踪的同名技能，已跳过（强制覆盖可加 --force）".to_string(),
                    security_errors: err_count,
                    security_warnings: warn_count,
                });
                continue;
            }

            if !opts.dry_run {
                replace_dir_copy(&skill_src_dir, &dest_dir)?;
                let entry = SourceLockEntry {
                    skill_name: skill_name.clone(),
                    source_name: source.name.clone(),
                    source_kind: source.kind,
                    commit_sha: commit_sha.clone(),
                    tree_sha256: remote_sha,
                    synced_at: now,
                    local_path: dest_dir.to_string_lossy().to_string(),
                    security_warnings: warn_count,
                };
                match lock_idx {
                    Some(i) => lock.entries[i] = entry,
                    None => lock.entries.push(entry),
                }
            }
            report.updated += 1;
            report.actions.push(SkillSyncAction {
                skill_name,
                status: "updated".to_string(),
                detail: if opts.dry_run {
                    "dry-run：将更新本地技能".to_string()
                } else {
                    "已更新本地技能并刷新 lockfile".to_string()
                },
                security_errors: err_count,
                security_warnings: warn_count,
            });
        } else {
            if !opts.dry_run {
                replace_dir_copy(&skill_src_dir, &dest_dir)?;
                let entry = SourceLockEntry {
                    skill_name: skill_name.clone(),
                    source_name: source.name.clone(),
                    source_kind: source.kind,
                    commit_sha: commit_sha.clone(),
                    tree_sha256: remote_sha,
                    synced_at: now,
                    local_path: dest_dir.to_string_lossy().to_string(),
                    security_warnings: warn_count,
                };
                match lock_idx {
                    Some(i) => lock.entries[i] = entry,
                    None => lock.entries.push(entry),
                }
            }
            report.added += 1;
            report.actions.push(SkillSyncAction {
                skill_name,
                status: "added".to_string(),
                detail: if opts.dry_run {
                    "dry-run：将新增到本地冷库".to_string()
                } else {
                    "已安装到本地冷库并写入 lockfile".to_string()
                },
                security_errors: err_count,
                security_warnings: warn_count,
            });
        }
    }

    if !opts.dry_run {
        lock.entries.sort_by(|a, b| a.skill_name.cmp(&b.skill_name));
        lock.schema_version = LOCKFILE_SCHEMA_VERSION;
        save_lockfile_to_path(&paths.lock_file, &lock)?;
    }

    Ok(report)
}

pub(crate) fn discover_source_skills(source: &SkillSource, root: &Path) -> Result<Vec<(String, PathBuf)>, String> {
    if root.join("SKILL.md").is_file() {
        let slug = source
            .subdir
            .as_deref()
            .and_then(|s| Path::new(s).file_name())
            .and_then(|n| n.to_str())
            .filter(|s| is_valid_skill_slug(s))
            .unwrap_or(&source.name)
            .to_string();
        return Ok(vec![(slug, root.to_path_buf())]);
    }
    let mut out = Vec::new();
    let entries = fs::read_dir(root)
        .map_err(|e| format!("读取源目录失败 ({}): {}", root.display(), e))?;
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if !is_valid_skill_slug(name) {
            continue;
        }
        if path.join("SKILL.md").is_file() {
            out.push((name.to_string(), path));
        }
    }
    out.sort_by(|a, b| a.0.cmp(&b.0));
    Ok(out)
}

pub(crate) fn apply_git_auth_env(cmd: &mut Command, auth_env: Option<&str>, location: &str) -> Result<(), String> {
    cmd.env("GIT_TERMINAL_PROMPT", "0");
    let Some(env_name) = auth_env else {
        return Ok(());
    };
    let token = env::var(env_name)
        .ok()
        .filter(|v| !v.trim().is_empty())
        .ok_or_else(|| format!("缺少凭据环境变量 '{}'（请先在环境中导出）", env_name))?;
    if location.starts_with("http://") || location.starts_with("https://") {
        let basic = base64_encode(format!("oauth2:{}", token).as_bytes());
        cmd.env("GIT_CONFIG_COUNT", "1");
        cmd.env("GIT_CONFIG_KEY_0", "http.extraheader");
        cmd.env("GIT_CONFIG_VALUE_0", format!("AUTHORIZATION: Basic {}", basic));
    }
    Ok(())
}

pub(crate) fn prepare_git_source(source: &SkillSource, cache_dir: &Path) -> Result<PathBuf, String> {
    fs::create_dir_all(cache_dir)
        .map_err(|e| format!("创建源缓存目录失败 ({}): {}", cache_dir.display(), e))?;
    let repo_dir = cache_dir.join(&source.name);

    if repo_dir.join(".git").is_dir() {
        let mut fetch = Command::new("git");
        hide_console_window(&mut fetch);
        fetch.arg("-C").arg(&repo_dir).args(["fetch", "--depth", "1", "origin"]);
        if let Some(r) = source.git_ref.as_deref() {
            fetch.arg(r);
        }
        apply_git_auth_env(&mut fetch, source.auth_env.as_deref(), &source.location)?;
        let out = fetch
            .output()
            .map_err(|e| format!("调用 git fetch 失败（请确认已安装 git）: {}", e))?;
        if !out.status.success() {
            let stderr = String::from_utf8_lossy(&out.stderr);
            return Err(format!("git fetch 失败: {}", stderr.trim()));
        }
        let mut reset = Command::new("git");
        hide_console_window(&mut reset);
        reset
            .arg("-C")
            .arg(&repo_dir)
            .args(["reset", "--hard", "FETCH_HEAD"]);
        let out_reset = reset
            .output()
            .map_err(|e| format!("调用 git reset 失败: {}", e))?;
        if !out_reset.status.success() {
            let stderr = String::from_utf8_lossy(&out_reset.stderr);
            return Err(format!("git reset 失败: {}", stderr.trim()));
        }
        return Ok(repo_dir);
    }

    if repo_dir.exists() {
        let _ = fs::remove_dir_all(&repo_dir);
    }
    let mut clone = Command::new("git");
    hide_console_window(&mut clone);
    clone.args(["clone", "--depth", "1"]);
    if let Some(r) = source.git_ref.as_deref() {
        clone.args(["--branch", r]);
    }
    clone.arg("--").arg(&source.location).arg(&repo_dir);
    apply_git_auth_env(&mut clone, source.auth_env.as_deref(), &source.location)?;
    let out = clone
        .output()
        .map_err(|e| format!("调用 git clone 失败（请确认已安装 git）: {}", e))?;
    if !out.status.success() {
        let stderr = String::from_utf8_lossy(&out.stderr);
        return Err(format!("git clone 失败: {}", stderr.trim()));
    }
    Ok(repo_dir)
}

pub(crate) fn read_git_head_sha(repo_dir: &Path) -> Result<String, String> {
    let mut cmd = Command::new("git");
    hide_console_window(&mut cmd);
    let out = cmd
        .arg("-C")
        .arg(repo_dir)
        .args(["rev-parse", "HEAD"])
        .output()
        .map_err(|e| format!("读取 git HEAD 失败: {}", e))?;
    if !out.status.success() {
        let stderr = String::from_utf8_lossy(&out.stderr);
        return Err(format!("git rev-parse HEAD 失败: {}", stderr.trim()));
    }
    Ok(String::from_utf8_lossy(&out.stdout).trim().to_string())
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    fs::create_dir_all(dst).map_err(|e| format!("创建目录失败 ({}): {}", dst.display(), e))?;
    let entries =
        fs::read_dir(src).map_err(|e| format!("读取目录失败 ({}): {}", src.display(), e))?;
    for entry in entries.flatten() {
        let p = entry.path();
        let name = entry.file_name();
        let name_str = name.to_string_lossy();
        if matches!(name_str.as_ref(), ".git" | ".DS_Store" | "node_modules") {
            continue;
        }
        let target = dst.join(&name);
        let ft = entry
            .file_type()
            .map_err(|e| format!("读取文件类型失败 ({}): {}", p.display(), e))?;
        if ft.is_dir() {
            copy_dir_recursive(&p, &target)?;
        } else if ft.is_file() {
            fs::copy(&p, &target)
                .map_err(|e| format!("复制文件失败 ({}): {}", p.display(), e))?;
        }
    }
    Ok(())
}

fn replace_dir_copy(src: &Path, dst: &Path) -> Result<(), String> {
    let parent = dst
        .parent()
        .ok_or_else(|| format!("目标目录无父路径: {}", dst.display()))?;
    let name = dst
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| format!("目标目录名非法: {}", dst.display()))?;
    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let staging = parent.join(format!(".oms-tmp-{}-{}", name, nonce));
    copy_dir_recursive(src, &staging)?;
    if dst.exists() {
        fs::remove_dir_all(dst).map_err(|e| {
            let _ = fs::remove_dir_all(&staging);
            format!("清理旧技能目录失败 ({}): {}", dst.display(), e)
        })?;
    }
    fs::rename(&staging, dst).map_err(|e| {
        let _ = fs::remove_dir_all(&staging);
        format!("替换技能目录失败 ({}): {}", dst.display(), e)
    })?;
    Ok(())
}
