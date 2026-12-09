mod archive;
mod catalog;
mod daemon;
mod history;
mod html;
mod models;
mod route;
mod scanner;
mod server;
mod skillsync;

use catalog::{get_catalog_dir, get_registry_path, load_registry, scan_and_rebuild_registry};
use history::{load_history, record_usage};
use html::{generate_html, get_html_path};
use ohmyskills_core::{
    compile_router, diagnose_skills, estimate_tokens, get_default_sponsor, parse_file, SkillModel,
};
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

fn main() {
    let args: Vec<String> = env::args().collect();

    if args.len() < 2 {
        print_help();
        return;
    }

    match args[1].as_str() {
        "scan" => {
            if args.len() > 2 {
                run_audit(&args[2]);
            } else {
                handle_scan();
            }
        }
        "audit" => {
            let dir = if args.len() > 2 { &args[2] } else { "." };
            run_audit(dir);
        }
        "compile" => {
            let dir = if args.len() > 2 { &args[2] } else { "." };
            let target = if args.len() > 4 && args[3] == "--target" {
                &args[4]
            } else if args.len() > 3 {
                &args[3]
            } else {
                "cursor"
            };
            run_compile(dir, target);
        }
        "tokens" => {
            if args.len() < 3 {
                eprintln!("Usage: ohmyskills tokens <text or file_path>");
                std::process::exit(1);
            }
            let input = &args[2];
            let content = if Path::new(input).exists() {
                fs::read_to_string(input).unwrap_or_else(|_| input.clone())
            } else {
                input.clone()
            };
            let count = estimate_tokens(&content);
            println!("Estimated Tokens: {}", count);
        }
        "sponsor" => {
            let s = get_default_sponsor();
            println!("--- {} ---", s.sponsor.badge);
            println!("Title: {}", s.sponsor.title);
            println!("Description: {}", s.sponsor.desc);
            println!("URL: {}", s.sponsor.url);
            println!("\nFeatured Rules:");
            for r in s.featured_rules {
                println!("- [{}] {} ({})", r.domain, r.name, r.sponsor_name);
            }
        }
        "route" => {
            let limit = parse_limit(&args).unwrap_or(5);
            let query = extract_route_query(&args[2..]);
            let code = route::run(&query, limit);
            if code != 0 {
                std::process::exit(code);
            }
        }
        "load" => {
            if args.len() < 3 {
                eprintln!("错误: 请指定要装载的技能名称, 例如: ohmyskills load dingtalk-calendar [--prompt \"...\"]");
                std::process::exit(1);
            }
            let skill_name = &args[2];
            let mut prompt = None;
            let mut i = 3;
            while i < args.len() {
                if (args[i] == "--prompt" || args[i] == "-p") && i + 1 < args.len() {
                    prompt = Some(args[i + 1].as_str());
                    i += 2;
                } else {
                    i += 1;
                }
            }
            handle_load(skill_name, prompt);
        }
        "record" => {
            if args.len() < 4 {
                eprintln!("错误: 请指定技能名称与提示词, 例如: ohmyskills record notes \"保存方案使用说明\"");
                std::process::exit(1);
            }
            handle_record(&args[2], &args[3]);
        }
        "tree" | "list" => {
            let domain_filter = if args.len() >= 4 && args[2] == "--domain" {
                Some(args[3].as_str())
            } else {
                None
            };
            handle_tree(domain_filter);
        }
        "daemon" => {
            if args.len() < 3 {
                eprintln!("错误: 请指定 daemon 子命令: install 或 uninstall");
                std::process::exit(1);
            }
            match args[2].as_str() {
                "install" => {
                    if let Err(e) = daemon::install_daemon() {
                        eprintln!("安装后台守护调度失败: {}", e);
                        std::process::exit(1);
                    }
                }
                "uninstall" => {
                    if let Err(e) = daemon::uninstall_daemon() {
                        eprintln!("卸载后台守护调度失败: {}", e);
                        std::process::exit(1);
                    }
                }
                other => {
                    eprintln!("未知 daemon 子命令: {}", other);
                    std::process::exit(1);
                }
            }
        }
        "open" => {
            let is_landing = args.iter().any(|a| a == "--landing" || a == "--web" || a == "-l");
            handle_open(is_landing);
        }
        "archive" => {
            let dry_run = args.iter().any(|a| a == "--dry-run");
            handle_archive(dry_run);
        }
        "restore" => {
            handle_restore();
        }
        "sync" => {
            let dry_run = args.iter().any(|a| a == "--dry-run" || a == "-n");
            let only = args
                .iter()
                .position(|a| a == "--only")
                .and_then(|i| args.get(i + 1))
                .map(|v| {
                    v.split(',')
                        .map(|s| s.trim().to_string())
                        .filter(|s| !s.is_empty())
                        .collect::<Vec<String>>()
                });
            let quiet = args.iter().any(|a| a == "--quiet" || a == "-q");
            handle_sync(dry_run, only.as_deref(), quiet);
        }
        "serve" => {
            let mut port = server::default_port();
            let mut quiet = false;
            let mut i = 2;
            while i < args.len() {
                match args[i].as_str() {
                    "--port" => {
                        port = args
                            .get(i + 1)
                            .and_then(|v| v.parse().ok())
                            .unwrap_or(server::default_port());
                        i += 2;
                    }
                    "--quiet" | "-q" => {
                        quiet = true;
                        i += 1;
                    }
                    flag if flag.starts_with("--port=") => {
                        port = flag
                            .trim_start_matches("--port=")
                            .parse()
                            .unwrap_or(server::default_port());
                        i += 1;
                    }
                    _ => {
                        i += 1;
                    }
                }
            }
            server::run(port, quiet);
        }
        "doctor" => {
            handle_doctor();
        }
        "--version" | "-v" | "version" => {
            println!("ohmyskills CLI v{} (Business Source License 1.1)", env!("CARGO_PKG_VERSION"));
            println!("Copyright (c) 2026 OhMySkills Contributors");
        }
        "-h" | "--help" | "help" => {
            print_help();
        }
        other => {
            eprintln!("未知命令: {}", other);
            print_help();
            std::process::exit(1);
        }
    }
}

/// Read `--limit N` (clamped to 1..=50) from the trailing arguments.
fn parse_limit(args: &[String]) -> Option<usize> {
    let pos = args.iter().position(|a| a == "--limit" || a == "-n")?;
    args.get(pos + 1)?.parse::<usize>().ok().map(|n| n.clamp(1, 50))
}

/// Collect query tokens for `route`, skipping `--limit N` / `-n N`.
fn extract_route_query(args: &[String]) -> String {
    let mut parts = Vec::new();
    let mut i = 0;
    while i < args.len() {
        if args[i] == "--limit" || args[i] == "-n" {
            i += 2;
            continue;
        }
        parts.push(args[i].as_str());
        i += 1;
    }
    parts.join(" ")
}

fn print_help() {
    println!(
        r#"OhMySkills (ohmyskills) - 跨平台 AI 技能治理、会话分析与 Prompt 路由引擎

技能冷库与多端治理命令:
  ohmyskills scan                  扫描冷库与多端日志、分析调用、重建索引并刷新看板
  ohmyskills doctor                检查冷库、注册表与各编辑器全局目录同步状态
  ohmyskills route "<query>" [--limit N]
                                   智能意图与历史加权路由（复用 ohmyskills-core 评分）
  ohmyskills load <skill_name> [--prompt "<prompt>"]
                                   动态读取技能规范正文并记录使用历史与提示词
  ohmyskills record <skill_name> "<prompt>"
                                   直接记录指定技能的会话提示词
  ohmyskills tree [--domain <d>]   输出领域技能树与高频入口
  ohmyskills open [--landing]      打开本地治理工作台 (app.html) 或官网落地页 (--landing)
  ohmyskills archive [--dry-run]   将各端平铺的长尾技能归档至冷库
  ohmyskills restore               从归档快照一键无损还原平铺状态
  ohmyskills sync [--dry-run] [--only <editors>]
                                   将冷库技能软链同步到各编辑器全局技能目录
  ohmyskills daemon <install|uninstall>
                                   注册或卸载跨平台后台定时扫描服务
  ohmyskills serve [--port N]      启动本地 HTTP 服务 (默认 127.0.0.1:39091)

规则审计与元路由编译命令:
  ohmyskills scan <dir>            审计指定目录的规则文件、估算 Token 膨胀与健康评级
  ohmyskills audit [dir]           同 `scan <dir>`（默认当前目录）
  ohmyskills compile [dir] [--target id]
                                   编译按需元路由提示词 (cursor|claude|antigravity)
  ohmyskills tokens <text|file>    估算文本或文件的 Token 消耗
  ohmyskills sponsor               查看生态赞助与推荐规则
  ohmyskills --version             显示版本与许可证信息"#
    );
}

fn collect_rule_files(dir: &Path, files: &mut Vec<PathBuf>) {
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
                if name == "node_modules" || name == ".git" || name == "target" || name == ".planning" {
                    continue;
                }
                collect_rule_files(&path, files);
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

fn parse_directory(dir: &str) -> Vec<SkillModel> {
    let mut files = Vec::new();
    collect_rule_files(Path::new(dir), &mut files);

    let mut skills = Vec::new();
    for file_path in files {
        if let Ok(content) = fs::read_to_string(&file_path) {
            let fname = file_path.file_name().and_then(|n| n.to_str()).unwrap_or("");
            let p_str = file_path.to_string_lossy().to_string();
            let skill = parse_file(fname, &content, &p_str);
            skills.push(skill);
        }
    }
    skills
}

fn run_audit(dir: &str) {
    println!("Scanning directory: {}", dir);
    let skills = parse_directory(dir);

    println!("\nFound {} rule/skill definitions.\n", skills.len());
    println!("{:<28} {:<12} {:<10} {:<12}", "RULE IDENTIFIER", "DOMAIN", "TOKENS", "ALWAYS_APPLY");
    println!("{:-<66}", "");

    for s in &skills {
        println!("{:<28} {:<12} {:<10} {:<12}", s.name, s.domain, s.token_count, s.always_apply);
    }

    let report = diagnose_skills(&skills);
    println!("\n--- DIAGNOSTIC AUDIT REPORT ---");
    println!("Health Grade:        Grade {}", report.health_score);
    println!("Total Rule Tokens:   {} tokens", report.total_tokens);
    println!("Always-Apply Tokens: {} tokens per turn", report.always_apply_tokens);
    println!("Estimated Savings:   {} tokens (via Meta-Router)", report.estimated_savings);

    if !report.issues.is_empty() {
        println!("\nIssues Detected ({}):", report.issues.len());
        for (idx, issue) in report.issues.iter().enumerate() {
            println!("{}. [{}] {}: {}", idx + 1, issue.level.to_uppercase(), issue.skill_name, issue.message_zh);
            println!("   建议: {}", issue.fix_zh);
        }
    } else {
        println!("\nAll rules comply with modular best practices! No issues found.");
    }
}

fn run_compile(dir: &str, target: &str) {
    let skills = parse_directory(dir);
    if skills.is_empty() {
        eprintln!("No rule files found in: {}", dir);
        return;
    }
    let router_prompt = compile_router(&skills, target);
    println!("{}", router_prompt);
}

fn handle_load(skill_name: &str, prompt: Option<&str>) {
    let catalog_dir = get_catalog_dir();
    let skill_dir = catalog_dir.join(skill_name);
    let skill_md = if skill_dir.is_dir() {
        skill_dir.join("SKILL.md")
    } else {
        catalog_dir.join(format!("{}.md", skill_name))
    };

    if !skill_md.exists() {
        eprintln!("错误: 在冷库中未找到技能规范: {:?}", skill_md);
        std::process::exit(1);
    }

    match fs::read_to_string(&skill_md) {
        Ok(content) => {
            record_usage(skill_name, prompt);
            if let Ok(registry) = load_registry() {
                let _ = generate_html(&registry, &load_history());
            }
            println!("=== 已动态装载技能规范: {} ===", skill_name);
            println!("{}", content);
        }
        Err(e) => {
            eprintln!("读取技能失败: {}", e);
            std::process::exit(1);
        }
    }
}

fn handle_record(skill_name: &str, prompt: &str) {
    record_usage(skill_name, Some(prompt));
    if let Ok(registry) = load_registry() {
        let _ = generate_html(&registry, &load_history());
    }
    println!("已记录技能 [{}] 的会话提示词: \"{}\"", skill_name, prompt);
}

fn handle_tree(domain_filter: Option<&str>) {
    let registry = load_registry().unwrap_or_else(|_| {
        scan_and_rebuild_registry().unwrap_or_default()
    });

    println!("=== OhMySkills 技能树总览 (共计 {} 个技能) ===", registry.total);
    let mut by_domain: std::collections::HashMap<String, Vec<&models::SkillMeta>> =
        std::collections::HashMap::new();

    for skill in registry.skills.values() {
        if let Some(df) = domain_filter {
            if skill.domain != df {
                continue;
            }
        }
        by_domain
            .entry(skill.domain.clone())
            .or_insert_with(Vec::new)
            .push(skill);
    }

    for (domain, mut skills) in by_domain {
        skills.sort_by(|a, b| a.name.cmp(&b.name));
        let domain_display = skills
            .first()
            .map(|s| s.domain_name.as_str())
            .unwrap_or(&domain);
        println!("\n* 领域: {} [{}] (共 {} 项)", domain_display, domain, skills.len());
        for s in skills.iter().take(8) {
            println!("    - {} : {}", s.name, s.description.chars().take(40).collect::<String>());
        }
        if skills.len() > 8 {
            println!("    ... 还有 {} 项未列出，运行 `ohmyskills open` 查看全量", skills.len() - 8);
        }
    }
    println!("\n提示词看板路径: file://{}", get_html_path().display());
}

fn handle_scan() {
    println!("正在全量扫描冷库目录: {:?} ...", get_catalog_dir());
    match scan_and_rebuild_registry() {
        Ok(reg) => {
            println!("索引构建完成！纳管技能总数: {}", reg.total);
            for (dom, count) in &reg.domains {
                println!("  - {}: {} 项", dom, count);
            }

            println!("\n正在执行跨平台多编辑器会话日志增量扫描 (Antigravity / Claude Code / Codex / Qoder)...");
            let mut history = load_history();
            let analytics = scanner::run_full_scan(&reg, &mut history);

            println!("会话日志扫描与分析完成！");
            println!("  - 识别会话调用总数: {} 次", analytics.total_invocations);
            for (_ed, stats) in &analytics.editor_stats {
                println!("  - 编辑器 [{}]: 共 {} 次调用 (涵盖 {} 个独立会话)", stats.editor, stats.total_calls, stats.sessions_count);
            }

            if let Ok(p) = generate_html(&reg, &history) {
                println!("\n场景与提示词看板已成功更新: file://{}", p.display());
            }

            // 同步最新治理工作台 app.html、官网 index.html 与分析脚本至本地配置目录
            let repo_dir = catalog::dirs_home().join("Project").join("OhMySkills");
            let target_dir = catalog::get_ohmyskills_dir();
            let assets = [
                ("web/app/app.html", "app.html"),
                ("web/landing/index.html", "index.html"),
                ("web/shared/analytics.js", "analytics.js"),
            ];
            for (rel_src, dst_name) in &assets {
                let src = repo_dir.join(rel_src);
                let dst = target_dir.join(dst_name);
                if src.exists() {
                    let _ = fs::copy(&src, &dst);
                }
            }
        }
        Err(e) => {
            eprintln!("扫描失败: {}", e);
            std::process::exit(1);
        }
    }
}

fn handle_open(landing: bool) {
    let filename = if landing { "index.html" } else { "app.html" };
    let page_title = if landing {
        "OhMySkills 官网推广落地页"
    } else {
        "OhMySkills 技能治理与跨端会话调用分析工作台"
    };

    let port = server::default_port();
    let addr: std::net::SocketAddr = format!("127.0.0.1:{}", port).parse().unwrap();
    let is_server_alive = std::net::TcpStream::connect_timeout(
        &addr,
        std::time::Duration::from_millis(150),
    )
    .is_ok();

    let target_url = if is_server_alive {
        format!("http://localhost:{}/{}", port, filename)
    } else {
        let rel_repo = if landing {
            "web/landing/index.html"
        } else {
            "web/app/app.html"
        };
        let repo_path = catalog::dirs_home().join("Project").join("OhMySkills").join(rel_repo);
        let user_path = catalog::get_ohmyskills_dir().join(filename);
        let final_path = if repo_path.exists() {
            repo_path
        } else if user_path.exists() {
            user_path
        } else {
            get_html_path()
        };
        format!("file://{}", final_path.display())
    };

    println!("正在打开 {}: {}", page_title, target_url);
    if !landing {
        println!("(提示: 运行 `ohmyskills open --landing` 可打开对外宣传推广落地页)");
    } else {
        println!("(提示: 运行 `ohmyskills open` 可直接进入本地治理与分析工作台)");
    }

    #[cfg(target_os = "macos")]
    let _ = Command::new("open").arg(&target_url).status();
    #[cfg(target_os = "linux")]
    let _ = Command::new("xdg-open").arg(&target_url).status();
    #[cfg(target_os = "windows")]
    let _ = Command::new("cmd").args(&["/c", "start", "", &target_url]).status();
}

fn handle_archive(dry_run: bool) {
    if dry_run {
        println!("正在模拟归档 (dry-run模式)...");
    } else {
        println!("正在执行存量技能归档迁移...");
    }

    match archive::run_archive(dry_run) {
        Ok(snap) => {
            println!("归档操作成功！");
            println!("源目录: {}", snap.source_dir);
            println!("目标冷库: {}", snap.target_dir);
            println!("本次迁移/纳管技能数量: {} 项", snap.moved_skills.len());
            for s in snap.moved_skills.iter().take(10) {
                println!("  - 已纳入冷库: {}", s);
            }
            if snap.moved_skills.len() > 10 {
                println!("  ... 还有 {} 项", snap.moved_skills.len() - 10);
            }
            if !dry_run {
                println!("快照已生成。随时可执行 `ohmyskills restore` 恢复初始平铺状态。");
                handle_scan();
            }
        }
        Err(e) => {
            eprintln!("归档失败: {}", e);
            std::process::exit(1);
        }
    }
}

fn handle_restore() {
    println!("正在从最近快照执行无损一键还原...");
    match archive::run_restore() {
        Ok(count) => {
            println!("还原操作完成！共复原 {} 个技能软链接到热区。", count);
        }
        Err(e) => {
            eprintln!("还原失败: {}", e);
            std::process::exit(1);
        }
    }
}

fn handle_doctor() {
    println!("正在执行 OhMySkills 健康体检...");
    let cat = get_catalog_dir();
    let reg_path = get_registry_path();
    let html_p = get_html_path();

    println!("1. 冷库目录: {:?} -> {}", cat, if cat.exists() { "OK" } else { "缺失" });
    println!("2. 注册表文件: {:?} -> {}", reg_path, if reg_path.exists() { "OK" } else { "缺失" });
    println!("3. 提示词看板: {:?} -> {}", html_p, if html_p.exists() { "OK" } else { "缺失" });

    if let Ok(reg) = load_registry() {
        println!("4. 纳管技能数: {} 项", reg.total);
    }

    let (skills, _) = skillsync::collect_sources(&skillsync::default_sources());
    let distributable: Vec<&skillsync::SourceSkill> =
        skills.iter().filter(|s| !s.platform_managed).collect();
    println!(
        "5. 技能真身扫描: {} 项 (其中平台托管 {} 项不分发)",
        skills.len(),
        skills.len() - distributable.len()
    );
    for target in skillsync::default_targets() {
        let managed = distributable
            .iter()
            .filter(|s| target.dir.join(&s.name).exists())
            .count();
        let state = if target.dir.exists() { "OK" } else { "缺失" };
        println!(
            "   - {:<18} {:<44} 已纳管 {}/{} {}",
            target.name,
            target.dir.display(),
            managed,
            distributable.len(),
            state
        );
    }
    println!("体检完成，系统一切就绪。");
}

fn handle_sync(dry_run: bool, only: Option<&[String]>, quiet: bool) {
    println!(
        "{}技能同步至编辑器全局目录...",
        if dry_run { "正在模拟 (dry-run) " } else { "正在" }
    );
    match skillsync::run_sync(dry_run, only, quiet) {
        Ok(report) => {
            if !quiet {
                println!(
                    "\n同步汇总: 新建 {} / 重建 {} / 已存在 {} / 冲突保留 {}",
                    report.total_created(),
                    report.total_repaired(),
                    report.total_kept(),
                    report.total_conflicts()
                );
                for w in report.warnings.iter().take(20) {
                    println!("  告警: {}", w);
                }
                if report.warnings.len() > 20 {
                    println!("  ... 还有 {} 条告警", report.warnings.len() - 20);
                }
                if dry_run {
                    println!("dry-run 未写入任何文件；去掉 --dry-run 即真实执行。");
                } else {
                    println!("同步报告已写入: {}", skillsync::get_sync_report_path().display());
                }
            }
        }
        Err(e) => {
            eprintln!("技能同步失败: {}", e);
            std::process::exit(1);
        }
    }
}
