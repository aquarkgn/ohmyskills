use super::{
    apply_git_auth_env, compute_tree_sha256, discover_source_skills, expand_local_path,
    load_lockfile_from_path, load_sources_config_from_path, read_git_head_sha, LockDriftItem,
    RegistryPaths, SkillSource, SkillsLockfile, SourceConflictItem, SourceDiffReport, SourceKind,
    SourceLockEntry, SourceSkillDiffItem, SourceStatusEntry, SourceUpgradePlanItem,
};
use crate::paths::hide_console_window;
use std::collections::{BTreeMap, BTreeSet};
use std::env;
use std::path::{Path, PathBuf};
use std::process::Command;

pub fn list_source_statuses_with_paths(paths: &RegistryPaths) -> Result<Vec<SourceStatusEntry>, String> {
    let cfg = load_sources_config_from_path(&paths.sources_file)?;
    let lock = load_lockfile_from_path(&paths.lock_file)?;
    let drift = detect_lock_drift_from_lock(&lock);

    Ok(cfg
        .sources
        .into_iter()
        .map(|source| {
            let entries: Vec<&SourceLockEntry> = lock
                .entries
                .iter()
                .filter(|e| e.source_name == source.name)
                .collect();
            let synced_skills = entries.len();
            let drifted_skills = drift
                .iter()
                .filter(|d| d.source_name == source.name)
                .count();
            let commit_sha = entries.iter().find_map(|e| e.commit_sha.clone());
            let last_synced_at = entries.iter().map(|e| e.synced_at).max();
            let auth_env_present = source
                .auth_env
                .as_deref()
                .map(|k| env::var(k).map(|v| !v.trim().is_empty()).unwrap_or(false));
            SourceStatusEntry {
                source,
                synced_skills,
                drifted_skills,
                commit_sha,
                last_synced_at,
                auth_env_present,
            }
        })
        .collect())
}

pub fn detect_lock_drift_with_paths(paths: &RegistryPaths) -> Result<Vec<LockDriftItem>, String> {
    let lock = load_lockfile_from_path(&paths.lock_file)?;
    Ok(detect_lock_drift_from_lock(&lock))
}

pub fn detect_lock_drift() -> Result<Vec<LockDriftItem>, String> {
    detect_lock_drift_with_paths(&RegistryPaths::default_paths())
}

/// Resolve the local inspectable root of a source without forcing network access.
fn inspectable_source_root(source: &SkillSource, cache_dir: &Path) -> Option<PathBuf> {
    match source.kind {
        SourceKind::LocalDir => {
            let p = expand_local_path(&source.location);
            if p.is_dir() {
                Some(p)
            } else {
                None
            }
        }
        SourceKind::GitRepo => {
            let p = cache_dir.join(&source.name);
            if p.join(".git").exists() {
                Some(p)
            } else {
                None
            }
        }
    }
}

/// Detect skills that are provided by more than one enabled source (without mutating disk).
pub fn detect_source_conflicts_with_paths(
    paths: &RegistryPaths,
) -> Result<Vec<SourceConflictItem>, String> {
    let cfg = load_sources_config_from_path(&paths.sources_file)?;
    let lock = load_lockfile_from_path(&paths.lock_file)?;
    let priorities: BTreeMap<String, i32> = cfg
        .sources
        .iter()
        .map(|s| (s.name.clone(), s.priority.unwrap_or(0)))
        .collect();
    let mut map: std::collections::BTreeMap<String, BTreeSet<String>> =
        std::collections::BTreeMap::new();

    for entry in &lock.entries {
        map.entry(entry.skill_name.clone())
            .or_default()
            .insert(entry.source_name.clone());
    }

    for source in cfg.sources.iter().filter(|s| s.enabled) {
        let Some(root) = inspectable_source_root(source, &paths.cache_dir) else {
            continue;
        };
        if let Ok(skills) = discover_source_skills(source, &root) {
            for (skill_name, _) in skills {
                map.entry(skill_name)
                    .or_default()
                    .insert(source.name.clone());
            }
        }
    }

    Ok(map
        .into_iter()
        .filter_map(|(skill_name, sources)| {
            if sources.len() >= 2 {
                let list: Vec<String> = sources.into_iter().collect();
                let winner = list
                    .iter()
                    .max_by(|a, b| {
                        let pa = priorities.get(*a).copied().unwrap_or(0);
                        let pb = priorities.get(*b).copied().unwrap_or(0);
                        pa.cmp(&pb).then_with(|| b.cmp(a))
                    })
                    .cloned();
                Some(SourceConflictItem {
                    skill_name,
                    sources: list,
                    winner,
                })
            } else {
                None
            }
        })
        .collect())
}

fn parse_semver_tag(raw: &str) -> Option<(u64, u64, u64)> {
    let trimmed = raw.trim();
    let no_v = trimmed.strip_prefix('v').unwrap_or(trimmed);
    let core = no_v.split(['-', '+']).next().unwrap_or(no_v);
    let mut parts = core.split('.');
    let major = parts.next()?.parse::<u64>().ok()?;
    let minor = parts.next()?.parse::<u64>().ok()?;
    let patch = parts.next()?.parse::<u64>().ok()?;
    if parts.next().is_some() {
        return None;
    }
    Some((major, minor, patch))
}

/// Compute a strictly read-only semver/tag upgrade plan for configured private sources.
pub fn plan_source_upgrades_with_paths(
    paths: &RegistryPaths,
    source_filter: Option<&str>,
) -> Result<Vec<SourceUpgradePlanItem>, String> {
    let cfg = load_sources_config_from_path(&paths.sources_file)?;
    let lock = load_lockfile_from_path(&paths.lock_file)?;
    let mut plans = Vec::new();

    for source in cfg.sources {
        if let Some(target) = source_filter {
            if source.name != target {
                continue;
            }
        }
        let locked_commit_sha = lock
            .entries
            .iter()
            .find(|e| e.source_name == source.name)
            .and_then(|e| e.commit_sha.clone());

        if source.kind != SourceKind::GitRepo {
            plans.push(SourceUpgradePlanItem {
                source_name: source.name,
                source_kind: source.kind,
                status: "no_semver_tags".to_string(),
                current_ref: source.git_ref,
                locked_commit_sha,
                latest_tag: None,
                latest_commit_sha: None,
                note: Some("local_dir sources do not track remote semver tags; use `source diff`.".to_string()),
            });
            continue;
        }

        let mut cmd = Command::new("git");
        hide_console_window(&mut cmd);
        cmd.args(["ls-remote", "--tags", "--refs", "--", &source.location]);
        if let Err(err) = apply_git_auth_env(&mut cmd, source.auth_env.as_deref(), &source.location) {
            plans.push(SourceUpgradePlanItem {
                source_name: source.name,
                source_kind: source.kind,
                status: "unavailable".to_string(),
                current_ref: source.git_ref,
                locked_commit_sha,
                latest_tag: None,
                latest_commit_sha: None,
                note: Some(err),
            });
            continue;
        }

        let output = match cmd.output() {
            Ok(out) if out.status.success() => out,
            Ok(out) => {
                let stderr = String::from_utf8_lossy(&out.stderr).trim().to_string();
                plans.push(SourceUpgradePlanItem {
                    source_name: source.name,
                    source_kind: source.kind,
                    status: "unavailable".to_string(),
                    current_ref: source.git_ref,
                    locked_commit_sha,
                    latest_tag: None,
                    latest_commit_sha: None,
                    note: Some(if stderr.is_empty() {
                        "git ls-remote failed".to_string()
                    } else {
                        stderr
                    }),
                });
                continue;
            }
            Err(e) => {
                plans.push(SourceUpgradePlanItem {
                    source_name: source.name,
                    source_kind: source.kind,
                    status: "unavailable".to_string(),
                    current_ref: source.git_ref,
                    locked_commit_sha,
                    latest_tag: None,
                    latest_commit_sha: None,
                    note: Some(format!("failed to run git ls-remote: {}", e)),
                });
                continue;
            }
        };

        let stdout = String::from_utf8_lossy(&output.stdout);
        let mut best: Option<((u64, u64, u64), String, String)> = None;
        for line in stdout.lines() {
            let mut cols = line.split_whitespace();
            let (Some(sha), Some(ref_name)) = (cols.next(), cols.next()) else {
                continue;
            };
            let Some(tag) = ref_name.strip_prefix("refs/tags/") else {
                continue;
            };
            let Some(ver) = parse_semver_tag(tag) else {
                continue;
            };
            if best.as_ref().is_none_or(|(bver, _, _)| ver > *bver) {
                best = Some((ver, tag.to_string(), sha.to_string()));
            }
        }

        let Some((_, latest_tag, latest_sha)) = best else {
            plans.push(SourceUpgradePlanItem {
                source_name: source.name,
                source_kind: source.kind,
                status: "no_semver_tags".to_string(),
                current_ref: source.git_ref,
                locked_commit_sha,
                latest_tag: None,
                latest_commit_sha: None,
                note: Some("No vX.Y.Z / X.Y.Z tags found.".to_string()),
            });
            continue;
        };

        let up_to_date = locked_commit_sha.as_deref() == Some(latest_sha.as_str())
            || source.git_ref.as_deref() == Some(latest_tag.as_str());
        plans.push(SourceUpgradePlanItem {
            source_name: source.name,
            source_kind: source.kind,
            status: if up_to_date {
                "up_to_date".to_string()
            } else {
                "upgrade_available".to_string()
            },
            current_ref: source.git_ref,
            locked_commit_sha,
            latest_tag: Some(latest_tag),
            latest_commit_sha: Some(latest_sha),
            note: None,
        });
    }

    Ok(plans)
}

/// Compute a read-only diff between locked entries and currently inspectable source roots.
pub fn diff_sources_with_paths(
    paths: &RegistryPaths,
    source_filter: Option<&str>,
) -> Result<Vec<SourceDiffReport>, String> {
    let cfg = load_sources_config_from_path(&paths.sources_file)?;
    let lock = load_lockfile_from_path(&paths.lock_file)?;
    let mut reports = Vec::new();

    for source in cfg.sources {
        if let Some(target) = source_filter {
            if source.name != target {
                continue;
            }
        }
        let locked_entries: std::collections::BTreeMap<String, &SourceLockEntry> = lock
            .entries
            .iter()
            .filter(|e| e.source_name == source.name)
            .map(|e| (e.skill_name.clone(), e))
            .collect();
        let locked_commit_sha = locked_entries
            .values()
            .find_map(|e| e.commit_sha.clone());

        let Some(root) = inspectable_source_root(&source, &paths.cache_dir) else {
            let status = match source.kind {
                SourceKind::GitRepo => "uninitialized",
                SourceKind::LocalDir => "unavailable",
            };
            let note = match source.kind {
                SourceKind::GitRepo => {
                    "本地 Git 缓存尚未初始化；请先执行 source sync --dry-run 或 source sync。".to_string()
                }
                SourceKind::LocalDir => {
                    format!("本地源目录不存在或不可读: {}", source.location)
                }
            };
            reports.push(SourceDiffReport {
                source_name: source.name,
                source_kind: source.kind,
                status: status.to_string(),
                locked_commit_sha,
                cached_commit_sha: None,
                changes: Vec::new(),
                note: Some(note),
            });
            continue;
        };

        let cached_commit_sha = if source.kind == SourceKind::GitRepo {
            read_git_head_sha(&root).ok()
        } else {
            None
        };
        let discovered = match discover_source_skills(&source, &root) {
            Ok(list) => list,
            Err(e) => {
                reports.push(SourceDiffReport {
                    source_name: source.name,
                    source_kind: source.kind,
                    status: "unavailable".to_string(),
                    locked_commit_sha,
                    cached_commit_sha,
                    changes: Vec::new(),
                    note: Some(e),
                });
                continue;
            }
        };

        let mut seen = BTreeSet::new();
        let mut changes = Vec::new();
        for (skill_name, skill_dir) in discovered {
            seen.insert(skill_name.clone());
            let upstream_sha256 = compute_tree_sha256(&skill_dir).ok();
            match locked_entries.get(&skill_name) {
                None => changes.push(SourceSkillDiffItem {
                    skill_name,
                    action: "add".to_string(),
                    locked_sha256: None,
                    upstream_sha256,
                }),
                Some(entry) => {
                    let action = if upstream_sha256.as_deref() == Some(entry.tree_sha256.as_str()) {
                        "unchanged"
                    } else {
                        "update"
                    };
                    changes.push(SourceSkillDiffItem {
                        skill_name,
                        action: action.to_string(),
                        locked_sha256: Some(entry.tree_sha256.clone()),
                        upstream_sha256,
                    });
                }
            }
        }
        for (skill_name, entry) in locked_entries {
            if !seen.contains(&skill_name) {
                changes.push(SourceSkillDiffItem {
                    skill_name,
                    action: "removed".to_string(),
                    locked_sha256: Some(entry.tree_sha256.clone()),
                    upstream_sha256: None,
                });
            }
        }
        changes.sort_by(|a, b| a.skill_name.cmp(&b.skill_name));

        reports.push(SourceDiffReport {
            source_name: source.name,
            source_kind: source.kind,
            status: "ready".to_string(),
            locked_commit_sha,
            cached_commit_sha,
            changes,
            note: None,
        });
    }

    if let Some(target) = source_filter {
        if reports.is_empty() {
            return Err(format!("未找到私有源 '{}'", target));
        }
    }
    Ok(reports)
}

pub(crate) fn detect_lock_drift_from_lock(lock: &SkillsLockfile) -> Vec<LockDriftItem> {
    let mut out = Vec::new();
    for entry in &lock.entries {
        let p = Path::new(&entry.local_path);
        if !p.exists() {
            out.push(LockDriftItem {
                skill_name: entry.skill_name.clone(),
                source_name: entry.source_name.clone(),
                local_path: entry.local_path.clone(),
                expected_sha256: entry.tree_sha256.clone(),
                actual_sha256: None,
                status: "missing".to_string(),
            });
            continue;
        }
        match compute_tree_sha256(p) {
            Ok(actual) if actual != entry.tree_sha256 => {
                out.push(LockDriftItem {
                    skill_name: entry.skill_name.clone(),
                    source_name: entry.source_name.clone(),
                    local_path: entry.local_path.clone(),
                    expected_sha256: entry.tree_sha256.clone(),
                    actual_sha256: Some(actual),
                    status: "modified".to_string(),
                });
            }
            Err(_) => {
                out.push(LockDriftItem {
                    skill_name: entry.skill_name.clone(),
                    source_name: entry.source_name.clone(),
                    local_path: entry.local_path.clone(),
                    expected_sha256: entry.tree_sha256.clone(),
                    actual_sha256: None,
                    status: "modified".to_string(),
                });
            }
            Ok(_) => {}
        }
    }
    out
}
