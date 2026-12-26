mod archive;
mod daemon;
mod mcp;
mod route;
mod server;
mod telemetry;

use ohmyskills_core::catalog::{
    self, get_catalog_dir, get_registry_path, load_registry, scan_and_rebuild_registry,
};
use ohmyskills_core::history::record_usage;
use ohmyskills_core::{
    add_source_with_paths, collect_rule_files_with_options, compile_router,
    detect_lock_drift_with_paths, diagnose_skills_in_dir, estimate_tokens, format_sarif,
    get_default_sponsor, list_source_statuses_with_paths, models, parse_file,
    remove_source_with_paths, scan_skill_security, scanner, skillsync, sync_source_with_paths,
    DiagnosticReport, RegistryPaths, SkillModel, SkillSource, SourceKind, SourceSyncOptions,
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
            if let Some(bad) = args.iter().skip(2).find(|a| !a.starts_with('-')) {
                eprintln!(
                    "提示: `ohmyskills scan` 专责个人技能冷库与多端会话扫描；如需审计项目规则目录，请使用 `ohmyskills audit {}`。",
                    bad
                );
                std::process::exit(2);
            }
            let full_rescan = args.iter().skip(2).any(|a| a == "--full");
            handle_scan(full_rescan);
        }
        "audit" => {
            match parse_audit_args(&args[2..]) {
                Ok(parsed) => {
                    if parsed.help {
                        print_audit_help();
                        return;
                    }
                    let code = run_audit(&parsed);
                    if code != 0 {
                        std::process::exit(code);
                    }
                }
                Err(msg) => {
                    eprintln!("错误: {}", msg);
                    print_audit_help();
                    std::process::exit(2);
                }
            }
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
            let detect = args.iter().any(|a| a == "--detect");
            let all_flag = args.iter().any(|a| a == "--all");
            let mut only = args
                .iter()
                .position(|a| a == "--only")
                .and_then(|i| args.get(i + 1))
                .map(|v| {
                    v.split(',')
                        .map(|s| s.trim().to_string())
                        .filter(|s| !s.is_empty())
                        .collect::<Vec<String>>()
                });
            if all_flag && only.is_none() {
                only = Some(vec!["all".to_string()]);
            }
            let quiet = args.iter().any(|a| a == "--quiet" || a == "-q");
            handle_sync(dry_run, only.as_deref(), quiet, detect);
        }
        "export" => {
            let dry_run = args.iter().any(|a| a == "--dry-run" || a == "-n");
            let target = args
                .iter()
                .position(|a| a == "--target" || a == "-t")
                .and_then(|i| args.get(i + 1))
                .map(|s| s.as_str());
            let project = args
                .iter()
                .position(|a| a == "--project" || a == "-p")
                .and_then(|i| args.get(i + 1))
                .map(PathBuf::from)
                .unwrap_or_else(|| PathBuf::from("."));
            let Some(target_id) = target else {
                eprintln!("错误: 请指定导出目标, 例如: ohmyskills export --target devin --project . [--dry-run]");
                std::process::exit(2);
            };
            handle_export(target_id, &project, dry_run);
        }
        "telemetry" => {
            telemetry::handle_command(&args);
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
            let editors_mode = args.iter().skip(2).any(|a| a == "--editors");
            handle_doctor(editors_mode);
        }
        "skill" => {
            let code = handle_skill(&args[2..]);
            if code != 0 {
                std::process::exit(code);
            }
        }
        "source" => {
            let code = handle_source(&args[2..]);
            if code != 0 {
                std::process::exit(code);
            }
        }
        "mcp" => {
            if args.get(2).map(String::as_str) == Some("config") {
                let target = args
                    .iter()
                    .position(|a| a == "--target")
                    .and_then(|pos| args.get(pos + 1))
                    .map(String::as_str)
                    .unwrap_or("cursor");
                match mcp::format_mcp_config(target) {
                    Ok(out) => print!("{}", out),
                    Err(e) => {
                        eprintln!("错误: {}", e);
                        std::process::exit(2);
                    }
                }
            } else {
                let code = mcp::run_stdio();
                if code != 0 {
                    std::process::exit(code);
                }
            }
        }
        "--version" | "-v" | "version" => {
            println!("ohmyskills CLI v{} (MIT License)", env!("CARGO_PKG_VERSION"));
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
  ohmyskills scan                  扫描冷库与多端日志、分析调用并重建本地索引
  ohmyskills scan --full           忽略增量缓存，强制全量重新解析所有会话源
  ohmyskills doctor [--editors]    检查冷库、注册表与各编辑器全局目录同步状态（--editors 输出 44 端实证矩阵）
  ohmyskills route "<query>" [--limit N]
                                   智能意图与历史加权路由（复用 ohmyskills-core 评分）
  ohmyskills load <skill_name> [--prompt "<prompt>"]
                                   动态读取技能规范正文并记录使用历史与提示词
  ohmyskills record <skill_name> "<prompt>"
                                   直接记录指定技能的会话提示词
  ohmyskills tree [--domain <d>]   输出领域技能树与高频入口
  ohmyskills open [--landing]      打开桌面端应用 OhMySkills.app（--landing 打开官网）
  ohmyskills archive [--dry-run]   将平铺技能归档至冷库
  ohmyskills restore               从归档快照一键无损还原平铺状态
  ohmyskills sync [--dry-run] [--only <editors|all>]
                                   将冷库技能软链同步到各编辑器全局技能目录
  ohmyskills export --target <id> [--project <dir>] [--dry-run]
                                   将冷库技能导出为项目级规则文件（不写入用户主目录）
  ohmyskills daemon <install|uninstall>
                                   注册或卸载跨平台后台定时扫描服务
  ohmyskills serve [--port N]      启动本地 HTTP 服务 (默认 127.0.0.1:39091)
  ohmyskills mcp                   启动本地无端口 stdio JSON-RPC 2.0 MCP Server（5 个工具）
  ohmyskills mcp config --target <cursor|claude|codex|antigravity>
                                   输出对应助手的 MCP 配置片段
  ohmyskills skill init <name> [--dir <parent>]
                                   在冷库（或指定目录）生成符合规范的 SKILL.md 骨架
  ohmyskills skill diff [--only <editors|all>] [--json]
                                   对比冷库真身与各编辑器目录软链/实体副本漂移
  ohmyskills skill check [path] [--json]
                                   静态扫描危险 Shell、明文密钥与提示词注入风险
  ohmyskills source add <name> --kind <local_dir|git_repo> --location <path|url> [--ref <r>] [--subdir <s>] [--auth-env <ENV>] [--disabled] [--json]
                                   登记零后端私有技能源（仅存环境变量名，禁明文 Token）
  ohmyskills source <list|status> [--json]
                                   查看已登记私有源、锁定 commit SHA 与本地漂移状态
  ohmyskills source sync <name|--all> [--dry-run] [--allow-unsafe] [--force] [--json]
                                   同步私有源至冷库（默认 fail-closed 安全拦截）并更新 lockfile
  ohmyskills source remove <name> [--json]
                                   移除已登记私有源及其缓存

项目级规则审计与元路由编译:
  ohmyskills audit [dir] [--json] [--format <text|json|sarif>] [--fail-on <none|error|warning|info>]
                                   审计指定目录的规则文件、输出文本/JSON/SARIF 报告与 CI 门禁退出码
  ohmyskills compile [dir] [--target id]
                                   编译按需元路由提示词 (cursor|claude|antigravity|copilot|codex|windsurf|cline)
  ohmyskills tokens <text|file>    估算文本或文件的 Token 消耗
  ohmyskills sponsor               查看生态赞助与推荐规则
  ohmyskills --version             显示版本与许可证信息"#
    );
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum AuditFormat {
    Text,
    Json,
    Sarif,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum AuditFailOn {
    None,
    Error,
    Warning,
    Info,
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct AuditArgs {
    dir: String,
    format: AuditFormat,
    fail_on: AuditFailOn,
    all_md: bool,
    help: bool,
}

fn print_audit_help() {
    eprintln!(
        r#"用法: ohmyskills audit [dir] [--json] [--format <text|json|sarif>] [--fail-on <none|error|warning|info>] [--all-md]

选项:
  --json                           以 JSON 格式输出（等同于 --format json）
  --format <text|json|sarif>       报告输出格式（默认 text；sarif 为 SARIF 2.1.0）
  --fail-on <none|error|warning|info>
                                   达到指定级别时返回退出码 1（默认 none）
  --all-md                         额外扫描全部普通 .md 文档（默认仅聚焦 AI 规则与 SKILL.md）
  -h, --help                       显示 audit 命令帮助"#
    );
}

fn parse_audit_format(val: &str) -> Result<AuditFormat, String> {
    match val.to_ascii_lowercase().as_str() {
        "text" => Ok(AuditFormat::Text),
        "json" => Ok(AuditFormat::Json),
        "sarif" => Ok(AuditFormat::Sarif),
        other => Err(format!("不支持的输出格式 '{}'（可选: text, json, sarif）", other)),
    }
}

fn parse_audit_fail_on(val: &str) -> Result<AuditFailOn, String> {
    match val.to_ascii_lowercase().as_str() {
        "none" => Ok(AuditFailOn::None),
        "error" => Ok(AuditFailOn::Error),
        "warning" | "warn" => Ok(AuditFailOn::Warning),
        "info" | "note" => Ok(AuditFailOn::Info),
        other => Err(format!("不支持的 --fail-on 级别 '{}'（可选: none, error, warning, info）", other)),
    }
}

fn parse_audit_args(args: &[String]) -> Result<AuditArgs, String> {
    let mut dir: Option<String> = None;
    let mut format = AuditFormat::Text;
    let mut fail_on = AuditFailOn::None;
    let mut all_md = false;
    let mut i = 0;

    while i < args.len() {
        let arg = args[i].as_str();
        if arg == "-h" || arg == "--help" {
            return Ok(AuditArgs {
                dir: ".".to_string(),
                format,
                fail_on,
                all_md,
                help: true,
            });
        } else if arg == "--json" {
            format = AuditFormat::Json;
            i += 1;
        } else if arg == "--all-md" {
            all_md = true;
            i += 1;
        } else if arg == "--format" {
            let val = args
                .get(i + 1)
                .ok_or_else(|| "选项 --format 缺少参数值".to_string())?;
            format = parse_audit_format(val)?;
            i += 2;
        } else if let Some(val) = arg.strip_prefix("--format=") {
            format = parse_audit_format(val)?;
            i += 1;
        } else if arg == "--fail-on" {
            let val = args
                .get(i + 1)
                .ok_or_else(|| "选项 --fail-on 缺少参数值".to_string())?;
            fail_on = parse_audit_fail_on(val)?;
            i += 2;
        } else if let Some(val) = arg.strip_prefix("--fail-on=") {
            fail_on = parse_audit_fail_on(val)?;
            i += 1;
        } else if arg.starts_with('-') {
            return Err(format!("未知选项: {}", arg));
        } else if dir.is_none() {
            dir = Some(arg.to_string());
            i += 1;
        } else {
            return Err(format!("多余的位置参数: {}", arg));
        }
    }

    Ok(AuditArgs {
        dir: dir.unwrap_or_else(|| ".".to_string()),
        format,
        fail_on,
        all_md,
        help: false,
    })
}

fn should_fail_audit(report: &DiagnosticReport, fail_on: AuditFailOn) -> bool {
    match fail_on {
        AuditFailOn::None => false,
        AuditFailOn::Error => report.issues.iter().any(|i| i.level == "error"),
        AuditFailOn::Warning => report
            .issues
            .iter()
            .any(|i| i.level == "error" || i.level == "warning"),
        AuditFailOn::Info => !report.issues.is_empty(),
    }
}

pub(crate) fn parse_directory_with_options(dir: &str, include_all_md: bool) -> Vec<SkillModel> {
    let files = collect_rule_files_with_options(Path::new(dir), include_all_md);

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

pub(crate) fn parse_directory(dir: &str) -> Vec<SkillModel> {
    parse_directory_with_options(dir, false)
}

fn run_audit(opts: &AuditArgs) -> i32 {
    let root = Path::new(&opts.dir);
    if !root.exists() || !root.is_dir() {
        eprintln!("错误: 审计目录不存在或不可读: {}", opts.dir);
        return 2;
    }

    let skills = parse_directory_with_options(&opts.dir, opts.all_md);
    let report = diagnose_skills_in_dir(&skills, root);

    match opts.format {
        AuditFormat::Text => {
            println!("Scanning directory: {}", opts.dir);
            println!("\nFound {} rule/skill definitions.\n", skills.len());
            println!("{:<28} {:<12} {:<10} {:<12}", "RULE IDENTIFIER", "DOMAIN", "TOKENS", "ALWAYS_APPLY");
            println!("{:-<66}", "");

            for s in &skills {
                println!("{:<28} {:<12} {:<10} {:<12}", s.name, s.domain, s.token_count, s.always_apply);
            }

            println!("\n--- DIAGNOSTIC AUDIT REPORT ---");
            println!("Health Grade:        Grade {}", report.health_score);
            println!("Total Rule Tokens:   {} tokens", report.total_tokens);
            println!("Always-Apply Tokens: {} tokens per turn", report.always_apply_tokens);
            println!("Estimated Savings:   {} tokens (via Meta-Router)", report.estimated_savings);

            if !report.issues.is_empty() {
                println!("\nIssues Detected ({}):", report.issues.len());
                for (idx, issue) in report.issues.iter().enumerate() {
                    let loc = match (issue.path.is_empty(), issue.line) {
                        (false, Some(l)) => format!(" ({}:{})", issue.path, l),
                        (false, None) => format!(" ({})", issue.path),
                        _ => String::new(),
                    };
                    println!(
                        "{}. [{}] {} {}{}: {}",
                        idx + 1,
                        issue.level.to_uppercase(),
                        issue.code,
                        issue.skill_name,
                        loc,
                        issue.message_zh
                    );
                    println!("   建议: {}", issue.fix_zh);
                }
            } else {
                println!("\nAll rules comply with modular best practices! No issues found.");
            }
        }
        AuditFormat::Json => {
            let payload = serde_json::json!({
                "directory": opts.dir,
                "skills": skills,
                "report": report,
            });
            println!(
                "{}",
                serde_json::to_string_pretty(&payload).unwrap_or_else(|_| "{}".to_string())
            );
        }
        AuditFormat::Sarif => {
            let sarif = format_sarif(&report, Some(root), env!("CARGO_PKG_VERSION"));
            println!(
                "{}",
                serde_json::to_string_pretty(&sarif).unwrap_or_else(|_| "{}".to_string())
            );
        }
    }

    telemetry::record_activation("first_audit");
    if should_fail_audit(&report, opts.fail_on) {
        1
    } else {
        0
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
    println!("\n提示: 运行 `ohmyskills open` 在桌面端工作台查看全量分析。");
}

fn handle_scan(full_rescan: bool) {
    if full_rescan {
        println!("正在全量重扫冷库目录 (忽略增量缓存): {:?} ...", get_catalog_dir());
    } else {
        println!("正在增量扫描冷库目录: {:?} ...", get_catalog_dir());
    }
    match scanner::execute_tracked_scan_with_options("cli", full_rescan) {
        Ok((reg, analytics, record)) => {
            println!("索引构建完成！纳管技能总数: {} (耗时 {} ms)", reg.total, record.duration_ms);
            for (dom, count) in &reg.domains {
                println!("  - {}: {} 项", dom, count);
            }

            println!("\n会话日志扫描与分析完成！");
            println!("  - 识别会话调用总数: {} 次 (增量 {:+})", analytics.total_invocations, record.invocations_delta);
            for (_ed, stats) in &analytics.editor_stats {
                println!("  - 编辑器 [{}]: 共 {} 次调用 (涵盖 {} 个独立会话)", stats.editor, stats.total_calls, stats.sessions_count);
            }
            println!("\n本地索引、分析与扫描记录已写入: {:?}", catalog::get_ohmyskills_dir());
        }
        Err(e) => {
            eprintln!("扫描失败: {}", e);
            std::process::exit(1);
        }
    }
}

fn handle_open(landing: bool) {
    if landing {
        let local_site = PathBuf::from("dist-site/index.html");
        let target_url = if local_site.exists() {
            let abs = ohmyskills_core::paths::strip_verbatim_prefix(
                &fs::canonicalize(&local_site).unwrap_or(local_site),
            );
            #[cfg(windows)]
            {
                format!("file:///{}", abs.to_string_lossy().replace('\\', "/"))
            }
            #[cfg(not(windows))]
            {
                format!("file://{}", abs.display())
            }
        } else {
            "https://ohmyskills.dev".to_string()
        };
        println!("正在打开 OhMySkills 官网: {}", target_url);
        #[cfg(target_os = "macos")]
        let _ = Command::new("open").arg(&target_url).status();
        #[cfg(target_os = "linux")]
        let _ = Command::new("xdg-open").arg(&target_url).status();
        #[cfg(target_os = "windows")]
        {
            let mut cmd = Command::new("cmd");
            ohmyskills_core::paths::hide_console_window(&mut cmd);
            let _ = cmd.args(["/c", "start", "", &target_url]).status();
        }
        return;
    }

    #[cfg(target_os = "macos")]
    {
        let cwd_app = PathBuf::from("target/release/bundle/macos/OhMySkills.app");
        let sys_app = PathBuf::from("/Applications/OhMySkills.app");
        let user_app = catalog::dirs_home().join("Applications").join("OhMySkills.app");
        let app_path = [cwd_app, sys_app, user_app].into_iter().find(|p| p.exists());

        if let Some(app) = app_path {
            println!("正在启动 macOS 桌面应用: {}", app.display());
            let _ = Command::new("open").arg("-a").arg(&app).status();
            return;
        }
        eprintln!("未找到 macOS 桌面应用 OhMySkills.app（请将应用安装至 /Applications 或在仓库根目录执行 `bash scripts/release.sh --desktop`）。");
        std::process::exit(1);
    }

    #[cfg(target_os = "linux")]
    {
        let home = catalog::dirs_home();
        let mut candidates = vec![
            PathBuf::from("target/release/ohmyskills-desktop"),
            home.join(".local/bin/ohmyskills-desktop"),
            PathBuf::from("/usr/local/bin/ohmyskills-desktop"),
            PathBuf::from("/usr/bin/ohmyskills-desktop"),
        ];
        for dir in [home.join(".local/bin"), home.join("Applications")] {
            if let Ok(entries) = fs::read_dir(dir) {
                for entry in entries.flatten() {
                    let p = entry.path();
                    if let Some(name) = p.file_name().and_then(|n| n.to_str()) {
                        if name.starts_with("OhMySkills") && name.ends_with(".AppImage") {
                            candidates.push(p);
                        }
                    }
                }
            }
        }
        if let Some(bin) = candidates.into_iter().find(|p| p.is_file()) {
            println!("正在启动 Linux 桌面应用: {}", bin.display());
            if Command::new(&bin)
                .stdin(std::process::Stdio::null())
                .stdout(std::process::Stdio::null())
                .stderr(std::process::Stdio::null())
                .spawn()
                .is_ok()
            {
                return;
            }
        }
        if Command::new("ohmyskills-desktop")
            .stdin(std::process::Stdio::null())
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .spawn()
            .is_ok()
        {
            return;
        }
        eprintln!("未找到 Linux 桌面应用 OhMySkills（请安装 .deb/.rpm/.AppImage 或在仓库执行 `cargo run -p ohmyskills-desktop`）。");
        std::process::exit(1);
    }

    #[cfg(target_os = "windows")]
    {
        use ohmyskills_core::paths::resolve_platform_path;
        let candidates = [
            PathBuf::from(r"target\release\ohmyskills-desktop.exe"),
            resolve_platform_path(r"%LOCALAPPDATA%\OhMySkills\OhMySkills.exe"),
            resolve_platform_path(r"%LOCALAPPDATA%\OhMySkills\ohmyskills-desktop.exe"),
            resolve_platform_path(r"%LOCALAPPDATA%\Programs\OhMySkills\OhMySkills.exe"),
            PathBuf::from(r"C:\Program Files\OhMySkills\OhMySkills.exe"),
            PathBuf::from(r"C:\Program Files\OhMySkills\ohmyskills-desktop.exe"),
        ];
        if let Some(bin) = candidates.into_iter().find(|p| p.is_file()) {
            println!("正在启动 Windows 桌面应用: {}", bin.display());
            if Command::new(&bin).spawn().is_ok() {
                return;
            }
        }
        if Command::new("ohmyskills-desktop.exe").spawn().is_ok() {
            return;
        }
        eprintln!("未找到 Windows 桌面应用 OhMySkills.exe（请安装桌面端安装包或在仓库执行 `cargo run -p ohmyskills-desktop`）。");
        std::process::exit(1);
    }

    #[cfg(not(any(target_os = "macos", target_os = "linux", target_os = "windows")))]
    {
        eprintln!("请安装并启动对应平台的 OhMySkills 桌面端，或在仓库中运行 `cargo run -p ohmyskills-desktop`。");
        std::process::exit(1);
    }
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
                handle_scan(false);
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

fn is_valid_skill_slug(name: &str) -> bool {
    !name.is_empty()
        && !name.starts_with('.')
        && !name.contains("..")
        && !name.contains('/')
        && !name.contains('\\')
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

fn handle_skill(args: &[String]) -> i32 {
    let Some(sub) = args.first().map(String::as_str) else {
        eprintln!("用法: ohmyskills skill <init|diff|check> ...");
        return 2;
    };
    match sub {
        "init" => {
            let Some(name) = args.get(1).map(String::as_str) else {
                eprintln!("错误: 请指定技能名称，例如: ohmyskills skill init my-skill");
                return 2;
            };
            if !is_valid_skill_slug(name) {
                eprintln!("错误: 技能名称 '{}' 非法（仅允许字母、数字、'-'、'_'）", name);
                return 2;
            }
            let parent = args
                .iter()
                .position(|a| a == "--dir")
                .and_then(|i| args.get(i + 1))
                .map(PathBuf::from)
                .unwrap_or_else(get_catalog_dir);
            let skill_dir = parent.join(name);
            let skill_md = skill_dir.join("SKILL.md");
            if skill_md.exists() {
                eprintln!("错误: 目标文件已存在，拒绝覆盖: {}", skill_md.display());
                return 1;
            }
            if let Err(e) = fs::create_dir_all(&skill_dir) {
                eprintln!("错误: 创建技能目录失败: {}", e);
                return 1;
            }
            let template = format!(
                "---\nname: {name}\ndescription: Describe when and how AI agents should activate {name}.\ntriggers:\n  - {name}\ntags:\n  - workflow\n---\n\n# {name}\n\n## When to Use\n- Trigger this skill when ...\n\n## Procedure\n1. Inspect relevant files first.\n2. Execute the minimal safe change.\n3. Verify outputs before finishing.\n"
            );
            if let Err(e) = fs::write(&skill_md, template) {
                eprintln!("错误: 写入 SKILL.md 失败: {}", e);
                return 1;
            }
            println!("已创建技能骨架: {}", skill_md.display());
            0
        }
        "diff" => {
            let as_json = args.iter().any(|a| a == "--json");
            let only: Option<Vec<String>> = args
                .iter()
                .position(|a| a == "--only")
                .and_then(|i| args.get(i + 1))
                .map(|raw| {
                    raw.split(',')
                        .map(|s| s.trim().to_string())
                        .filter(|s| !s.is_empty())
                        .collect()
                });
            let drift = skillsync::diff_skill_targets(only.as_deref());
            if as_json {
                println!(
                    "{}",
                    serde_json::to_string_pretty(&drift).unwrap_or_else(|_| "[]".to_string())
                );
            } else if drift.is_empty() {
                println!("未发现技能软链或实体副本漂移。");
            } else {
                println!("检测到 {} 项技能漂移:", drift.len());
                for d in &drift {
                    println!(
                        "  - [{}] {:<14} {:<24} {} | {}",
                        d.status, d.editor_id, d.skill_name, d.target_path, d.detail
                    );
                }
            }
            0
        }
        "check" => {
            let as_json = args.iter().any(|a| a == "--json");
            let target_arg = args.iter().skip(1).find(|a| !a.starts_with('-'));
            let target = target_arg
                .map(PathBuf::from)
                .unwrap_or_else(get_catalog_dir);
            if !target.exists() {
                eprintln!("错误: 检查路径不存在: {}", target.display());
                return 2;
            }
            match scan_skill_security(&target) {
                Ok(findings) => {
                    let has_error = findings.iter().any(|f| f.level == "error");
                    if as_json {
                        println!(
                            "{}",
                            serde_json::to_string_pretty(&findings)
                                .unwrap_or_else(|_| "[]".to_string())
                        );
                    } else if findings.is_empty() {
                        println!("安全快检通过：{} 未发现高危命令、明文密钥或注入风险。", target.display());
                    } else {
                        println!("发现 {} 项安全风险:", findings.len());
                        for (i, f) in findings.iter().enumerate() {
                            println!(
                                "{}. [{}] {} ({}:{}): {}",
                                i + 1,
                                f.level.to_uppercase(),
                                f.code,
                                f.path,
                                f.line,
                                f.message_zh
                            );
                        }
                    }
                    if has_error { 1 } else { 0 }
                }
                Err(e) => {
                    eprintln!("错误: {}", e);
                    2
                }
            }
        }
        other => {
            eprintln!("未知 skill 子命令 '{}'（可选: init, diff, check）", other);
            2
        }
    }
}

fn parse_flag_value(args: &[String], flag: &str) -> Option<String> {
    args.iter()
        .position(|a| a == flag)
        .and_then(|i| args.get(i + 1))
        .cloned()
}

fn handle_source(args: &[String]) -> i32 {
    let Some(sub) = args.first().map(String::as_str) else {
        eprintln!("用法: ohmyskills source <add|list|status|sync|remove> ...");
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
                if as_json {
                    let drift = detect_lock_drift_with_paths(&paths).unwrap_or_default();
                    let payload = serde_json::json!({
                        "sources": statuses,
                        "drift": drift,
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
                }
                0
            }
            Err(e) => {
                eprintln!("错误: {}", e);
                1
            }
        },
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
            eprintln!("未知 source 子命令 '{}'（可选: add, list, status, sync, remove）", other);
            2
        }
    }
}

fn handle_doctor(editors_mode: bool) {
    if editors_mode {
        let targets = skillsync::default_targets();
        let mut verified_installed = Vec::new();
        let mut verified_missing = Vec::new();
        let mut unverified_installed = Vec::new();
        let mut unverified_missing = Vec::new();
        for t in targets {
            match (t.verified, t.installed) {
                (true, true) => verified_installed.push(t),
                (true, false) => verified_missing.push(t),
                (false, true) => unverified_installed.push(t),
                (false, false) => unverified_missing.push(t),
            }
        }
        let print_group = |title: &str, items: &[skillsync::EditorTarget], warn_dry_run: bool| {
            println!("\n{} ({}):", title, items.len());
            for t in items {
                let ev = t
                    .evidence
                    .as_deref()
                    .or(t.last_verified_at.as_deref())
                    .unwrap_or("");
                let ev_str = if ev.is_empty() {
                    String::new()
                } else {
                    format!(" | {}", ev)
                };
                let hint = if warn_dry_run {
                    " [建议先 --dry-run]"
                } else {
                    ""
                };
                println!(
                    "  - {:<16} [{}|{}] {}{}{}",
                    t.id,
                    t.sync_mode,
                    t.region,
                    t.dir.display(),
                    hint,
                    ev_str
                );
            }
        };
        println!("OhMySkills 编辑器实证矩阵诊断 (共 44 端):");
        print_group("已实证 & 本机已探测", &verified_installed, false);
        print_group("已实证 & 本机未探测", &verified_missing, false);
        print_group("未实证 & 本机存在路径", &unverified_installed, true);
        print_group("未实证 & 本机路径缺失", &unverified_missing, false);
        return;
    }
    println!("正在执行 OhMySkills 健康体检...");
    let cat = get_catalog_dir();
    let reg_path = get_registry_path();
    let analytics_p = scanner::get_analytics_path();

    println!("1. 冷库目录: {:?} -> {}", cat, if cat.exists() { "OK" } else { "缺失" });
    println!("2. 注册表文件: {:?} -> {}", reg_path, if reg_path.exists() { "OK" } else { "缺失" });
    println!("3. 会话分析文件: {:?} -> {}", analytics_p, if analytics_p.exists() { "OK" } else { "缺失（运行 ohmyskills scan 生成）" });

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
        if !target.default_enabled && !target.installed && !target.dir.exists() {
            continue;
        }
        let managed = distributable
            .iter()
            .filter(|s| target.dir.join(&s.name).exists())
            .count();
        let state = if target.dir.exists() { "OK" } else { "未初始化" };
        let tag = if target.default_enabled { "默认" } else { "已探测" };
        println!(
            "   - [{}|{}] {:<18} {:<40} 已纳管 {}/{} {}",
            tag,
            target.region,
            target.name,
            target.dir.display(),
            managed,
            distributable.len(),
            state
        );
    }
    match ohmyskills_core::detect_lock_drift() {
        Ok(drift) if drift.is_empty() => {
            println!("6. 私有源 lockfile 漂移检测: OK (无本地篡改)");
        }
        Ok(drift) => {
            println!("6. 私有源 lockfile 漂移检测: 发现 {} 项 [SOURCE_LOCK_DRIFT]", drift.len());
            for item in &drift {
                println!(
                    "   - [WARNING] SOURCE_LOCK_DRIFT {} (source={}): {} -> {} (建议: ohmyskills source sync {} --force)",
                    item.skill_name,
                    item.source_name,
                    item.status,
                    item.local_path,
                    item.source_name
                );
            }
        }
        Err(err) => {
            println!("6. 私有源 lockfile 漂移检测: 读取失败 ({})", err);
        }
    }
    println!("体检完成。");
}

fn handle_export(target_id: &str, project_dir: &Path, dry_run: bool) {
    println!(
        "{}导出项目规则 [{}] -> {} ...",
        if dry_run { "正在模拟 (dry-run) " } else { "正在" },
        target_id,
        project_dir.display()
    );
    match skillsync::export_project_rules(target_id, project_dir, dry_run) {
        Ok(report) => {
            println!(
                "导出完成: {} [{}] -> {} (新建 {} / 更新 {} / 已存在 {} / 冲突 {})",
                report.name,
                report.id,
                report.dir,
                report.created,
                report.repaired,
                report.kept,
                report.conflicts
            );
            if dry_run {
                println!("dry-run 未写入任何文件；去掉 --dry-run 即真实写入。");
            }
        }
        Err(e) => {
            eprintln!("导出失败: {}", e);
            std::process::exit(1);
        }
    }
}

#[cfg(test)]
mod audit_cli_tests {
    use super::*;
    use ohmyskills_core::DiagnosticIssue;

    fn s(list: &[&str]) -> Vec<String> {
        list.iter().map(|v| v.to_string()).collect()
    }

    fn issue_with_level(level: &str) -> DiagnosticIssue {
        DiagnosticIssue {
            level: level.to_string(),
            code: "TEST_RULE".to_string(),
            skill_id: "id".to_string(),
            skill_name: "name".to_string(),
            message: "msg".to_string(),
            message_zh: "消息".to_string(),
            fix: "fix".to_string(),
            fix_zh: "修复".to_string(),
            path: "a.mdc".to_string(),
            line: Some(1),
        }
    }

    #[test]
    fn test_parse_audit_args_variants() {
        let parsed = parse_audit_args(&s(&["tests/fixtures/rules", "--format", "sarif", "--fail-on", "error"]))
            .expect("valid args");
        assert_eq!(parsed.dir, "tests/fixtures/rules");
        assert_eq!(parsed.format, AuditFormat::Sarif);
        assert_eq!(parsed.fail_on, AuditFailOn::Error);
        assert!(!parsed.all_md);
        assert!(!parsed.help);

        let parsed_eq = parse_audit_args(&s(&["--json", "--all-md", "--fail-on=warning", "rules"])).expect("valid eq args");
        assert_eq!(parsed_eq.dir, "rules");
        assert_eq!(parsed_eq.format, AuditFormat::Json);
        assert_eq!(parsed_eq.fail_on, AuditFailOn::Warning);
        assert!(parsed_eq.all_md);

        assert!(parse_audit_args(&s(&["--format", "xml"])).is_err());
        assert!(parse_audit_args(&s(&["--fail-on"])).is_err());
        assert!(parse_audit_args(&s(&["--unknown"])).is_err());
        assert!(parse_audit_args(&s(&["a", "b"])).is_err());
    }

    #[test]
    fn test_should_fail_audit_thresholds() {
        let warn_report = DiagnosticReport {
            issues: vec![issue_with_level("warning")],
            total_skills: 1,
            total_tokens: 10,
            always_apply_tokens: 0,
            estimated_savings: 0,
            health_score: 'A',
        };
        assert!(!should_fail_audit(&warn_report, AuditFailOn::None));
        assert!(!should_fail_audit(&warn_report, AuditFailOn::Error));
        assert!(should_fail_audit(&warn_report, AuditFailOn::Warning));
        assert!(should_fail_audit(&warn_report, AuditFailOn::Info));

        let err_report = DiagnosticReport {
            issues: vec![issue_with_level("error")],
            ..warn_report.clone()
        };
        assert!(should_fail_audit(&err_report, AuditFailOn::Error));
    }
}

fn handle_sync(dry_run: bool, only: Option<&[String]>, quiet: bool, detect_only: bool) {
    println!(
        "{}技能同步至编辑器全局目录...",
        if dry_run { "正在模拟 (dry-run) " } else { "正在" }
    );
    match skillsync::run_sync_with_options(dry_run, only, quiet, detect_only) {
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
                    if !detect_only {
                        telemetry::record_activation("first_sync");
                    }
                }
            }
        }
        Err(e) => {
            eprintln!("技能同步失败: {}", e);
            std::process::exit(1);
        }
    }
}
