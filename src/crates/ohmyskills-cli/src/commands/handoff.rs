//! CLI command `ohmyskills handoff` for redacted cross-tool context handoff cards.

use ohmyskills_core::{
    build_handoff_card, load_session_for_handoff, render_handoff_markdown, scanner, HandoffOptions,
};
use std::fs;
use std::path::PathBuf;

fn parse_flag_value(args: &[String], flag: &str) -> Option<String> {
    args.iter()
        .position(|a| a == flag)
        .and_then(|pos| args.get(pos + 1))
        .cloned()
}

pub fn handle_handoff(args: &[String]) -> i32 {
    let Some(session_id) = parse_flag_value(args, "--session") else {
        eprintln!(
            "用法: ohmyskills handoff --session <id> [--editor <id>] [--max-tokens N] [--max-messages N] [--format json|md] [--out <file>]"
        );
        return 2;
    };
    let editor = parse_flag_value(args, "--editor");
    let max_tokens = parse_flag_value(args, "--max-tokens")
        .and_then(|v| v.parse::<usize>().ok())
        .unwrap_or(1200);
    let max_messages = parse_flag_value(args, "--max-messages")
        .and_then(|v| v.parse::<usize>().ok())
        .unwrap_or(6);
    let format = parse_flag_value(args, "--format").unwrap_or_else(|| "md".to_string());
    let out_file = parse_flag_value(args, "--out").map(PathBuf::from);
    let analytics_path = parse_flag_value(args, "--analytics")
        .map(PathBuf::from)
        .unwrap_or_else(scanner::get_analytics_path);

    let session = match load_session_for_handoff(&analytics_path, &session_id, editor.as_deref()) {
        Ok(s) => s,
        Err(e) => {
            eprintln!("错误: {e}");
            return 1;
        }
    };

    let card = build_handoff_card(
        &session,
        &HandoffOptions {
            max_tokens,
            max_messages,
            include_assistant_summary: true,
        },
    );

    let output = if format.eq_ignore_ascii_case("json") {
        match serde_json::to_string_pretty(&card) {
            Ok(s) => s,
            Err(e) => {
                eprintln!("错误: 序列化交接卡失败: {e}");
                return 1;
            }
        }
    } else {
        render_handoff_markdown(&card)
    };

    if let Some(dest) = out_file {
        if let Err(e) = fs::write(&dest, format!("{output}\n")) {
            eprintln!("错误: 写入输出文件失败: {e}");
            return 1;
        }
        println!(
            "已生成脱敏交接卡 ({} tokens, redacted={}) -> {}",
            card.estimated_tokens,
            card.redacted_count,
            dest.display()
        );
    } else {
        println!("{output}");
    }
    0
}
