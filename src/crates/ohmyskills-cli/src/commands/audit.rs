//! Project rule audit CLI command with optional safe deterministic `--fix [--dry-run]`.

use crate::{parse_directory_with_options, telemetry};
use ohmyskills_core::{
    apply_rule_fixes, diagnose_skills_in_dir, format_sarif, DiagnosticReport,
};
use std::path::Path;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AuditFormat {
    Text,
    Json,
    Sarif,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AuditFailOn {
    None,
    Error,
    Warning,
    Info,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AuditArgs {
    pub dir: String,
    pub format: AuditFormat,
    pub fail_on: AuditFailOn,
    pub all_md: bool,
    pub fix: bool,
    pub dry_run: bool,
    pub help: bool,
}

pub fn print_audit_help() {
    eprintln!(
        r#"用法: ohmyskills audit [dir] [--json] [--format <text|json|sarif>] [--fail-on <none|error|warning|info>] [--all-md] [--fix] [--dry-run]

选项:
  --json                           以 JSON 格式输出（等同于 --format json）
  --format <text|json|sarif>       报告输出格式（默认 text；sarif 为 SARIF 2.1.0）
  --fail-on <none|error|warning|info>
                                   达到指定级别时返回退出码 1（默认 none）
  --all-md                         同时审计普通 Markdown 文件
  --fix                            应用安全、确定性、幂等的自动修复（不改规则正文与安全警告）
  --dry-run                        配合 --fix 预览修复计划而不写入磁盘"#
    );
}

fn parse_audit_format(val: &str) -> Result<AuditFormat, String> {
    match val.trim().to_ascii_lowercase().as_str() {
        "text" => Ok(AuditFormat::Text),
        "json" => Ok(AuditFormat::Json),
        "sarif" => Ok(AuditFormat::Sarif),
        other => Err(format!("不支持的 --format 值: '{}'（可选: text, json, sarif）", other)),
    }
}

fn parse_audit_fail_on(val: &str) -> Result<AuditFailOn, String> {
    match val.trim().to_ascii_lowercase().as_str() {
        "none" => Ok(AuditFailOn::None),
        "error" => Ok(AuditFailOn::Error),
        "warning" | "warn" => Ok(AuditFailOn::Warning),
        "info" | "note" => Ok(AuditFailOn::Info),
        other => Err(format!("不支持的 --fail-on 值: '{}'（可选: none, error, warning, info）", other)),
    }
}

pub fn parse_audit_args(args: &[String]) -> Result<AuditArgs, String> {
    let mut dir: Option<String> = None;
    let mut format = AuditFormat::Text;
    let mut fail_on = AuditFailOn::None;
    let mut all_md = false;
    let mut fix = false;
    let mut dry_run = false;
    let mut i = 0;

    while i < args.len() {
        let arg = args[i].as_str();
        if arg == "-h" || arg == "--help" {
            return Ok(AuditArgs {
                dir: ".".to_string(),
                format,
                fail_on,
                all_md,
                fix,
                dry_run,
                help: true,
            });
        } else if arg == "--json" {
            format = AuditFormat::Json;
            i += 1;
        } else if arg == "--all-md" {
            all_md = true;
            i += 1;
        } else if arg == "--fix" {
            fix = true;
            i += 1;
        } else if arg == "--dry-run" {
            dry_run = true;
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
        fix,
        dry_run,
        help: false,
    })
}

pub fn should_fail_audit(report: &DiagnosticReport, fail_on: AuditFailOn) -> bool {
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

pub fn run_audit(opts: &AuditArgs) -> i32 {
    let root = Path::new(&opts.dir);
    if !root.exists() || !root.is_dir() {
        eprintln!("错误: 审计目录不存在或不可读: {}", opts.dir);
        return 2;
    }

    let mut skills = parse_directory_with_options(&opts.dir, opts.all_md);
    let fix_report = if opts.fix {
        let fr = apply_rule_fixes(&skills, opts.dry_run);
        if !opts.dry_run && fr.modified_files > 0 {
            skills = parse_directory_with_options(&opts.dir, opts.all_md);
        }
        Some(fr)
    } else {
        None
    };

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

            if let Some(ref fr) = fix_report {
                println!(
                    "\n--- AUTO-FIX PLAN ({}) ---",
                    if fr.dry_run { "dry-run" } else { "applied" }
                );
                if fr.actions.is_empty() {
                    println!("No safe deterministic fixes needed.");
                } else {
                    println!(
                        "Actions: {} | Modified files: {} | Skipped files: {}",
                        fr.actions.len(),
                        fr.modified_files,
                        fr.skipped_files
                    );
                    for (idx, act) in fr.actions.iter().enumerate() {
                        println!(
                            "{}. [{}] {} ({}): {}",
                            idx + 1,
                            act.rule_code,
                            if act.applied { "applied" } else { "planned" },
                            act.path,
                            act.summary_zh
                        );
                    }
                }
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
            let mut payload = serde_json::json!({
                "directory": opts.dir,
                "skills": skills,
                "report": report,
            });
            if let Some(ref fr) = fix_report {
                payload["fixes"] = serde_json::to_value(fr).unwrap_or(serde_json::Value::Null);
            }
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

#[cfg(test)]
mod tests {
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
        assert!(!parsed.fix);
        assert!(!parsed.dry_run);
        assert!(!parsed.help);

        let parsed_eq = parse_audit_args(&s(&["--json", "--all-md", "--fix", "--dry-run", "--fail-on=warning", "rules"]))
            .expect("valid eq args");
        assert_eq!(parsed_eq.dir, "rules");
        assert_eq!(parsed_eq.format, AuditFormat::Json);
        assert_eq!(parsed_eq.fail_on, AuditFailOn::Warning);
        assert!(parsed_eq.all_md);
        assert!(parsed_eq.fix);
        assert!(parsed_eq.dry_run);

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
