mod route;

use ohmyskills_core::{
    compile_router, diagnose_skills, estimate_tokens, get_default_sponsor, parse_file, SkillModel,
};
use std::env;
use std::fs;
use std::path::{Path, PathBuf};

fn main() {
    let args: Vec<String> = env::args().collect();

    if args.len() < 2 {
        print_help();
        return;
    }

    match args[1].as_str() {
        "scan" => {
            let dir = if args.len() > 2 { &args[2] } else { "." };
            run_scan(dir);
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
            let query = if args.len() > 2 { args[2].as_str() } else { "" };
            let limit = parse_limit(&args).unwrap_or(5);
            if route::run(query, limit) != 0 {
                std::process::exit(1);
            }
        }
        "--version" | "-v" | "version" => {
            println!("ohmyskills CLI v{} (Business Source License 1.1)", env!("CARGO_PKG_VERSION"));
            println!("Copyright (c) 2026 OhMySkills Contributors");
        }
        _ => {
            print_help();
        }
    }
}

/// Read `--limit N` (clamped to 1..=50) from the trailing arguments.
fn parse_limit(args: &[String]) -> Option<usize> {
    let pos = args.iter().position(|a| a == "--limit" || a == "-n")?;
    args.get(pos + 1)?.parse::<usize>().ok().map(|n| n.clamp(1, 50))
}

fn print_help() {
    println!("OhMySkills ⚡ - Native AI Agent Rules & Prompt Governance CLI");
    println!("Usage:");
    println!("  ohmyskills scan [dir]                  Audit rules, estimate token bloat, health grade");
    println!("  ohmyskills compile [dir] [--target id] Compile on-demand meta-router (cursor|claude|antigravity)");
    println!("  ohmyskills route \"<request>\" [--limit N]  Rank catalog skills with past-usage weighting");
    println!("  ohmyskills tokens <text|file>          Estimate token consumption accurately");
    println!("  ohmyskills sponsor                     View ecosystem sponsors and featured rules");
    println!("  ohmyskills --version                   Display version and license info");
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

fn run_scan(dir: &str) {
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
