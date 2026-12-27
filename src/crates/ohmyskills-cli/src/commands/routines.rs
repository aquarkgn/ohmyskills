//! CLI command `ohmyskills routines` for strictly read-only governance snapshots.

use ohmyskills_core::paths::data_file;
use ohmyskills_core::{
    run_routines_snapshot, save_routines_report, RegistryPaths, ROUTINES_REPORT_FILE,
};
use std::path::PathBuf;

fn parse_flag_value(args: &[String], flag: &str) -> Option<String> {
    args.iter()
        .position(|a| a == flag)
        .and_then(|pos| args.get(pos + 1))
        .cloned()
}

pub fn handle_routines(args: &[String]) -> i32 {
    let dir = parse_flag_value(args, "--dir")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."));
    let as_json = args.iter().any(|a| a == "--json");
    let save = args.iter().any(|a| a == "--save");
    let paths = RegistryPaths::default_paths();

    let report = match run_routines_snapshot(&dir, &paths) {
        Ok(r) => r,
        Err(e) => {
            eprintln!("错误: {e}");
            return 1;
        }
    };

    if save {
        let dest = data_file(ROUTINES_REPORT_FILE);
        if let Err(e) = save_routines_report(&dest, &report) {
            eprintln!("错误: 保存巡检快照失败: {e}");
            return 1;
        }
    }

    if as_json {
        println!("{}", serde_json::to_string_pretty(&report).unwrap_or_default());
    } else {
        println!(
            "OhMySkills 巡检快照 (read-only) | 健康分: {} | 规则错误/警告: {}/{} | 死链: {} | 注入风险: {} | 私有源漂移/冲突: {}/{}",
            report.health_score,
            report.rule_error_count,
            report.rule_warning_count,
            report.dead_ref_count,
            report.injection_risk_count,
            report.lock_drift_count,
            report.source_conflicts_count
        );
        for item in &report.checks {
            println!("  - [{}] {} (建议: {})", item.severity, item.summary, item.dry_run_hint);
        }
    }
    0
}
