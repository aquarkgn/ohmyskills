//! Private skill registry source CLI commands (`add|list|status|diff|conflicts|sync|remove`).

use ohmyskills_core::{
    add_source_with_paths, detect_lock_drift_with_paths, detect_source_conflicts_with_paths,
    diff_sources_with_paths, list_source_statuses_with_paths, plan_source_upgrades_with_paths,
    remove_source_with_paths, sync_source_with_paths, RegistryPaths, SkillSource, SourceKind,
    SourceSyncOptions,
};

fn parse_flag_value(args: &[String], flag: &str) -> Option<String> {
    args.iter()
        .position(|a| a == flag)
        .and_then(|pos| args.get(pos + 1))
        .cloned()
}

pub fn handle_source(args: &[String]) -> i32 {
    let Some(sub) = args.first().map(String::as_str) else {
        eprintln!("用法: ohmyskills source <add|list|status|diff|conflicts|upgrade|sync|remove> ...");
        return 2;
    };
    let paths = RegistryPaths::default_paths();
    let as_json = args.iter().any(|a| a == "--json");

    match sub {
        "add" => {
            let Some(name) = args.get(1).filter(|a| !a.starts_with('-')) else {
                eprintln!("错误: 请指定源名称，例如: ohmyskills source add team-rules --kind git_repo --location <url>");
                return 2;
            };
            let Some(kind_raw) = parse_flag_value(args, "--kind") else {
                eprintln!("错误: 缺少 --kind <local_dir|git_repo>");
                return 2;
            };
            let kind = match SourceKind::parse(&kind_raw) {
                Ok(k) => k,
                Err(e) => {
                    eprintln!("错误: {}", e);
                    return 2;
                }
            };
            let Some(location) = parse_flag_value(args, "--location") else {
                eprintln!("错误: 缺少 --location <path|url>");
                return 2;
            };
            let source = SkillSource {
                name: name.to_string(),
                kind,
                location,
                git_ref: parse_flag_value(args, "--ref"),
                subdir: parse_flag_value(args, "--subdir"),
                enabled: !args.iter().any(|a| a == "--disabled"),
                auth_env: parse_flag_value(args, "--auth-env"),
                priority: parse_flag_value(args, "--priority").and_then(|v| v.parse::<i32>().ok()),
            };
            match add_source_with_paths(&paths, source) {
                Ok(saved) => {
                    if as_json {
                        println!(
                            "{}",
                            serde_json::to_string_pretty(&saved).unwrap_or_else(|_| "{}".to_string())
                        );
                    } else {
                        println!(
                            "已登记私有源 '{}' ({}) -> {}",
                            saved.name,
                            saved.kind.as_str(),
                            saved.location
                        );
                    }
                    0
                }
                Err(e) => {
                    eprintln!("错误: {}", e);
                    2
                }
            }
        }
        "list" | "status" => match list_source_statuses_with_paths(&paths) {
            Ok(statuses) => {
                let drift = detect_lock_drift_with_paths(&paths).unwrap_or_default();
                let conflicts = detect_source_conflicts_with_paths(&paths).unwrap_or_default();
                if as_json {
                    let payload = serde_json::json!({
                        "sources": statuses,
                        "drift": drift,
                        "conflicts": conflicts,
                    });
                    println!(
                        "{}",
                        serde_json::to_string_pretty(&payload).unwrap_or_else(|_| "{}".to_string())
                    );
                } else if statuses.is_empty() {
                    println!("尚未配置私有技能源。示例: ohmyskills source add team-rules --kind git_repo --location <url>");
                } else {
                    println!("已配置 {} 个私有技能源:", statuses.len());
                    for st in &statuses {
                        let sha = st
                            .commit_sha
                            .as_deref()
                            .map(|s| s.chars().take(10).collect::<String>())
                            .unwrap_or_else(|| "-".to_string());
                        let auth_note = match (st.source.auth_env.as_deref(), st.auth_env_present) {
                            (Some(k), Some(true)) => format!(" auth={} (已设置)", k),
                            (Some(k), Some(false)) => format!(" auth={} (未设置)", k),
                            _ => String::new(),
                        };
                        println!(
                            "  - [{}] {:<16} {:<9} synced={} drifted={} sha={}{}",
                            if st.source.enabled { "on" } else { "off" },
                            st.source.name,
                            st.source.kind.as_str(),
                            st.synced_skills,
                            st.drifted_skills,
                            sha,
                            auth_note
                        );
                    }
                    if !conflicts.is_empty() {
                        println!("检测到 {} 项多源同名技能冲突（详情运行 `ohmyskills source conflicts`）:", conflicts.len());
                        for c in &conflicts {
                            println!("  ! {}: {}", c.skill_name, c.sources.join(", "));
                        }
                    }
                }
                0
            }
            Err(e) => {
                eprintln!("错误: {}", e);
                1
            }
        },
        "diff" => {
            let filter = args.get(1).filter(|a| !a.starts_with('-')).map(String::as_str);
            match diff_sources_with_paths(&paths, filter) {
                Ok(reports) => {
                    if as_json {
                        println!(
                            "{}",
                            serde_json::to_string_pretty(&reports).unwrap_or_else(|_| "[]".to_string())
                        );
                    } else if reports.is_empty() {
                        println!("尚未配置私有技能源。");
                    } else {
                        for r in &reports {
                            let locked_sha = r
                                .locked_commit_sha
                                .as_deref()
                                .map(|s| s.chars().take(10).collect::<String>())
                                .unwrap_or_else(|| "-".to_string());
                            let cached_sha = r
                                .cached_commit_sha
                                .as_deref()
                                .map(|s| s.chars().take(10).collect::<String>())
                                .unwrap_or_else(|| "-".to_string());
                            println!(
                                "源 '{}' ({}) [{}] locked={} cached={}",
                                r.source_name,
                                r.source_kind.as_str(),
                                r.status,
                                locked_sha,
                                cached_sha
                            );
                            if let Some(ref note) = r.note {
                                println!("  说明: {}", note);
                            }
                            let pending: Vec<_> = r
                                .changes
                                .iter()
                                .filter(|c| c.action != "unchanged")
                                .collect();
                            if r.status == "ready" && pending.is_empty() {
                                println!("  无差异（与 lockfile 一致）。");
                            } else {
                                for ch in pending {
                                    println!("  - [{}] {}", ch.action, ch.skill_name);
                                }
                            }
                        }
                    }
                    0
                }
                Err(e) => {
                    eprintln!("错误: {}", e);
                    2
                }
            }
        }
        "conflicts" => match detect_source_conflicts_with_paths(&paths) {
            Ok(conflicts) => {
                if as_json {
                    println!(
                        "{}",
                        serde_json::to_string_pretty(&conflicts).unwrap_or_else(|_| "[]".to_string())
                    );
                } else if conflicts.is_empty() {
                    println!("未检测到多源同名技能冲突。");
                } else {
                    println!("检测到 {} 项多源同名技能冲突:", conflicts.len());
                    for c in &conflicts {
                        println!("  - {}: {}", c.skill_name, c.sources.join(", "));
                    }
                }
                0
            }
            Err(e) => {
                eprintln!("错误: {}", e);
                1
            }
        },
        "upgrade" => {
            let filter = args.get(1).filter(|a| !a.starts_with('-')).map(String::as_str);
            match plan_source_upgrades_with_paths(&paths, filter) {
                Ok(plans) => {
                    if as_json {
                        println!(
                            "{}",
                            serde_json::to_string_pretty(&plans).unwrap_or_else(|_| "[]".to_string())
                        );
                    } else if plans.is_empty() {
                        println!("未找到匹配的私有源。");
                    } else {
                        for p in &plans {
                            let cur = p.current_ref.as_deref().unwrap_or("-");
                            let latest = p.latest_tag.as_deref().unwrap_or("-");
                            println!(
                                "- {} [{}]: ref={} -> latest={} (read-only dry-run){}",
                                p.source_name,
                                p.status,
                                cur,
                                latest,
                                p.note.as_deref().map(|n| format!(" | {}", n)).unwrap_or_default()
                            );
                        }
                    }
                    0
                }
                Err(e) => {
                    eprintln!("错误: {}", e);
                    1
                }
            }
        }
        "remove" => {
            let Some(name) = args.get(1).filter(|a| !a.starts_with('-')) else {
                eprintln!("错误: 请指定要移除的源名称");
                return 2;
            };
            match remove_source_with_paths(&paths, name) {
                Ok(removed) => {
                    if as_json {
                        println!(
                            "{}",
                            serde_json::json!({ "name": name, "removed": removed })
                        );
                    } else if removed {
                        println!("已移除私有源 '{}'（本地已同步技能保留在冷库中）。", name);
                    } else {
                        println!("未找到私有源 '{}'", name);
                    }
                    if removed { 0 } else { 1 }
                }
                Err(e) => {
                    eprintln!("错误: {}", e);
                    2
                }
            }
        }
        "sync" => {
            let opts = SourceSyncOptions {
                dry_run: args.iter().any(|a| a == "--dry-run"),
                allow_unsafe: args.iter().any(|a| a == "--allow-unsafe"),
                force: args.iter().any(|a| a == "--force"),
            };
            let sync_all = args.iter().any(|a| a == "--all");
            let target_names: Vec<String> = if sync_all {
                match list_source_statuses_with_paths(&paths) {
                    Ok(list) => list
                        .into_iter()
                        .filter(|s| s.source.enabled)
                        .map(|s| s.source.name)
                        .collect(),
                    Err(e) => {
                        eprintln!("错误: {}", e);
                        return 1;
                    }
                }
            } else if let Some(name) = args.get(1).filter(|a| !a.starts_with('-')) {
                vec![name.to_string()]
            } else {
                eprintln!("错误: 请指定源名称或 --all");
                return 2;
            };
            if target_names.is_empty() {
                if as_json {
                    println!("[]");
                } else {
                    println!("没有可同步的已启用私有源。");
                }
                return 0;
            }
            let mut reports = Vec::new();
            let mut exit_code = 0;
            for target in &target_names {
                match sync_source_with_paths(&paths, target, opts) {
                    Ok(report) => {
                        if report.blocked > 0 && !opts.allow_unsafe {
                            exit_code = 1;
                        }
                        reports.push(report);
                    }
                    Err(e) => {
                        eprintln!("错误: 同步 '{}' 失败: {}", target, e);
                        exit_code = 1;
                    }
                }
            }
            if as_json {
                if !sync_all && reports.len() == 1 {
                    println!(
                        "{}",
                        serde_json::to_string_pretty(&reports[0]).unwrap_or_else(|_| "{}".to_string())
                    );
                } else {
                    println!(
                        "{}",
                        serde_json::to_string_pretty(&reports).unwrap_or_else(|_| "[]".to_string())
                    );
                }
            } else {
                for r in &reports {
                    let sha = r
                        .commit_sha
                        .as_deref()
                        .map(|s| s.chars().take(10).collect::<String>())
                        .unwrap_or_else(|| "-".to_string());
                    println!(
                        "源 '{}' ({}) sha={}: 新增 {} / 更新 {} / 未变 {} / 安全拦截 {} / 冲突跳过 {}",
                        r.source_name,
                        if r.dry_run { "dry-run" } else { "applied" },
                        sha,
                        r.added,
                        r.updated,
                        r.unchanged,
                        r.blocked,
                        r.conflicts
                    );
                    for a in &r.actions {
                        println!("  - [{}] {}: {}", a.status, a.skill_name, a.detail);
                    }
                }
            }
            exit_code
        }
        other => {
            eprintln!("未知 source 子命令 '{}'（可选: add, list, status, diff, conflicts, upgrade, sync, remove）", other);
            2
        }
    }
}
