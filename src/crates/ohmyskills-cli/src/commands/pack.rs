//! CLI commands for TeamPack (`*.ompack.json`) creation, inspection, deep-link validation, and fail-closed install.

use ohmyskills_core::catalog::get_catalog_dir;
use ohmyskills_core::{
    inspect_team_pack, install_team_pack, pack_team_pack, TeamPackManifest,
    TeamPackSecurityPolicy,
};
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct ParsedInstallDeepLink {
    pub source: String,
    pub is_remote_https: bool,
    pub sha256: Option<String>,
    pub name: Option<String>,
}

fn parse_flag_value(args: &[String], flag: &str) -> Option<String> {
    args.iter()
        .position(|a| a == flag)
        .and_then(|pos| args.get(pos + 1))
        .cloned()
}

fn parse_multi_flag(args: &[String], flag: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut i = 0;
    while i < args.len() {
        if args[i] == flag {
            if let Some(val) = args.get(i + 1) {
                out.push(val.clone());
                i += 2;
                continue;
            }
        }
        i += 1;
    }
    out
}

fn percent_decode(raw: &str) -> Result<String, String> {
    let bytes = raw.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            if i + 2 >= bytes.len() {
                return Err("Invalid percent-encoding in deep link.".to_string());
            }
            let hex = std::str::from_utf8(&bytes[i + 1..i + 3])
                .map_err(|_| "Invalid UTF-8 hex in deep link.".to_string())?;
            let val = u8::from_str_radix(hex, 16)
                .map_err(|_| "Invalid hex digit in deep link.".to_string())?;
            out.push(val);
            i += 3;
        } else if bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).map_err(|_| "Deep link parameter is not valid UTF-8.".to_string())
}

fn is_hex_sha256(s: &str) -> bool {
    s.len() == 64 && s.bytes().all(|b| b.is_ascii_hexdigit())
}

/// Strictly parse an `ohmyskills://install?...` deep link.
/// Never executes commands; rejects non-HTTPS remote URLs and unpinned remote sources.
pub fn parse_install_deep_link(uri: &str) -> Result<ParsedInstallDeepLink, String> {
    let trimmed = uri.trim();
    if trimmed.chars().any(|c| c.is_control()) {
        return Err("Deep link contains forbidden control characters.".to_string());
    }
    let Some(query) = trimmed.strip_prefix("ohmyskills://install?") else {
        return Err("Deep link must start with 'ohmyskills://install?'.".to_string());
    };
    let mut source: Option<String> = None;
    let mut sha256: Option<String> = None;
    let mut name: Option<String> = None;
    for pair in query.split('&') {
        if pair.is_empty() {
            continue;
        }
        let (k, v) = pair
            .split_once('=')
            .ok_or_else(|| "Malformed deep link query parameter.".to_string())?;
        let val = percent_decode(v)?;
        match k {
            "source" => source = Some(val),
            "sha256" => sha256 = Some(val),
            "name" => name = Some(val),
            other => {
                return Err(format!("Unsupported deep link parameter '{other}'."));
            }
        }
    }
    let source = source
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Deep link is missing required 'source' parameter.".to_string())?;

    if let Some(pin) = sha256.as_deref() {
        if !is_hex_sha256(pin) {
            return Err("Deep link 'sha256' must be a 64-character hex digest.".to_string());
        }
    }

    let lower = source.to_ascii_lowercase();
    let is_remote_https = lower.starts_with("https://");
    if is_remote_https {
        if sha256.is_none() {
            return Err("Remote https:// deep link requires a pinned 64-hex 'sha256' digest.".to_string());
        }
    } else if lower.contains("://") {
        return Err(format!(
            "Unsupported source scheme in deep link (only https:// or explicit local file allowed): '{source}'"
        ));
    }

    Ok(ParsedInstallDeepLink {
        source,
        is_remote_https,
        sha256,
        name,
    })
}

pub fn handle_pack(args: &[String]) -> i32 {
    let Some(sub) = args.first().map(String::as_str) else {
        eprintln!("用法: ohmyskills pack <init|export|inspect|install> ...");
        return 2;
    };
    let as_json = args.iter().any(|a| a == "--json");

    match sub {
        "init" => {
            let Some(pack_id) = args.get(1).filter(|a| !a.starts_with('-')) else {
                eprintln!("错误: 请指定 pack_id，例如: ohmyskills pack init my-team --out my-team.manifest.json");
                return 2;
            };
            let out_path = parse_flag_value(args, "--out")
                .map(PathBuf::from)
                .unwrap_or_else(|| PathBuf::from(format!("{pack_id}.manifest.json")));
            let manifest = TeamPackManifest {
                pack_id: pack_id.to_string(),
                name: format!("{pack_id} Pack"),
                role: "Describe the role this pack equips".to_string(),
                description: "Starter TeamPack manifest (no plaintext secrets allowed).".to_string(),
                rule_guidelines: vec![
                    "Keep rules concise and scoped via globs; avoid alwaysApply bloat.".to_string(),
                ],
                recommended_mcp_tools: vec!["route_skills".to_string(), "doctor_summary".to_string()],
                security_policy: TeamPackSecurityPolicy::default(),
                estimated_static_tokens_saved: 0,
            };
            let json = match serde_json::to_string_pretty(&manifest) {
                Ok(j) => j,
                Err(e) => {
                    eprintln!("错误: 序列化失败: {e}");
                    return 1;
                }
            };
            if let Err(e) = fs::write(&out_path, format!("{json}\n")) {
                eprintln!("错误: 写入清单失败: {e}");
                return 1;
            }
            if as_json {
                println!("{json}");
            } else {
                println!("已生成 TeamPack 清单骨架: {}", out_path.display());
            }
            0
        }
        "export" => {
            let Some(manifest_path) = parse_flag_value(args, "--manifest").map(PathBuf::from) else {
                eprintln!("错误: 缺少 --manifest <manifest.json>");
                return 2;
            };
            let Some(out_path) = parse_flag_value(args, "--out").map(PathBuf::from) else {
                eprintln!("错误: 缺少 --out <output.ompack.json>");
                return 2;
            };
            let skill_dirs: Vec<PathBuf> = parse_multi_flag(args, "--skill")
                .into_iter()
                .map(PathBuf::from)
                .collect();
            if skill_dirs.is_empty() {
                eprintln!("错误: 至少需要一个 --skill <dir>");
                return 2;
            }
            let raw = match fs::read_to_string(&manifest_path) {
                Ok(s) => s,
                Err(e) => {
                    eprintln!("错误: 读取清单失败: {e}");
                    return 1;
                }
            };
            let manifest: TeamPackManifest = match serde_json::from_str(&raw) {
                Ok(m) => m,
                Err(e) => {
                    eprintln!("错误: 清单 JSON 无效: {e}");
                    return 1;
                }
            };
            match pack_team_pack(manifest, &skill_dirs, &out_path) {
                Ok(report) => {
                    if as_json {
                        println!("{}", serde_json::to_string_pretty(&report).unwrap_or_default());
                    } else {
                        println!(
                            "已导出 TeamPack '{}' ({} 技能, {} 文件, sha256={}) -> {}",
                            report.pack_id,
                            report.skill_names.len(),
                            report.file_count,
                            report.pack_sha256,
                            report.pack_path
                        );
                    }
                    0
                }
                Err(e) => {
                    eprintln!("错误: {e}");
                    1
                }
            }
        }
        "inspect" => {
            let Some(target) = args.get(1).filter(|a| !a.starts_with('-')) else {
                eprintln!("错误: 请指定 *.ompack.json 文件路径或 ohmyskills://install?... 链接");
                return 2;
            };
            let pin = parse_flag_value(args, "--sha256");
            if target.starts_with("ohmyskills://") {
                return match parse_install_deep_link(target) {
                    Ok(parsed) => {
                        if parsed.is_remote_https {
                            if as_json {
                                println!("{}", serde_json::to_string_pretty(&parsed).unwrap_or_default());
                            } else {
                                println!(
                                    "已解析深链 (只读，不自动下载): source={} sha256={}",
                                    parsed.source,
                                    parsed.sha256.unwrap_or_default()
                                );
                            }
                            0
                        } else {
                            let effective_pin = pin.as_deref().or(parsed.sha256.as_deref());
                            match inspect_team_pack(Path::new(&parsed.source), effective_pin) {
                                Ok(report) => {
                                    if as_json {
                                        println!("{}", serde_json::to_string_pretty(&report).unwrap_or_default());
                                    } else {
                                        println!(
                                            "TeamPack '{}' ({}) | {} 技能 | blocked={} | sha256={}",
                                            report.pack_id,
                                            report.role,
                                            report.skill_names.len(),
                                            report.blocked,
                                            report.pack_sha256
                                        );
                                    }
                                    i32::from(report.blocked)
                                }
                                Err(e) => {
                                    eprintln!("错误: {e}");
                                    1
                                }
                            }
                        }
                    }
                    Err(e) => {
                        eprintln!("错误: {e}");
                        1
                    }
                };
            }
            match inspect_team_pack(Path::new(target), pin.as_deref()) {
                Ok(report) => {
                    if as_json {
                        println!("{}", serde_json::to_string_pretty(&report).unwrap_or_default());
                    } else {
                        println!(
                            "TeamPack '{}' ({}) | 技能: {} | findings={} | blocked={} | sha256={}",
                            report.pack_id,
                            report.role,
                            report.skill_names.join(", "),
                            report.security_findings.len(),
                            report.blocked,
                            report.pack_sha256
                        );
                    }
                    i32::from(report.blocked)
                }
                Err(e) => {
                    eprintln!("错误: {e}");
                    1
                }
            }
        }
        "install" => {
            let Some(target) = args.get(1).filter(|a| !a.starts_with('-')) else {
                eprintln!("错误: 请指定 *.ompack.json 文件路径或本地深链");
                return 2;
            };
            let mut pin = parse_flag_value(args, "--sha256");
            let file_path = if target.starts_with("ohmyskills://") {
                match parse_install_deep_link(target) {
                    Ok(parsed) => {
                        if parsed.is_remote_https {
                            eprintln!("错误: 为确保安全，远程 https:// 深链不会自动下载执行；请先下载文件并校验 sha256 后再运行 pack install <file> --sha256 <pin> --apply");
                            return 1;
                        }
                        if pin.is_none() {
                            pin = parsed.sha256;
                        }
                        parsed.source
                    }
                    Err(e) => {
                        eprintln!("错误: {e}");
                        return 1;
                    }
                }
            } else {
                target.to_string()
            };

            let target_dir = parse_flag_value(args, "--dir")
                .map(PathBuf::from)
                .unwrap_or_else(get_catalog_dir);
            let apply = args.iter().any(|a| a == "--apply");
            let dry_run = !apply || args.iter().any(|a| a == "--dry-run");
            let force = args.iter().any(|a| a == "--force");
            match install_team_pack(Path::new(&file_path), &target_dir, pin.as_deref(), dry_run, force) {
                Ok(report) => {
                    if as_json {
                        println!("{}", serde_json::to_string_pretty(&report).unwrap_or_default());
                    } else if dry_run {
                        println!(
                            "[DRY-RUN] TeamPack '{}' 校验通过，将安装 {} 技能至 {}（追加 --apply 实际写入）",
                            report.pack_id,
                            report.skill_names.join(", "),
                            target_dir.display()
                        );
                    } else {
                        println!(
                            "已安装 TeamPack '{}' ({}) 至 {}",
                            report.pack_id,
                            report.skill_names.join(", "),
                            target_dir.display()
                        );
                    }
                    0
                }
                Err(e) => {
                    eprintln!("错误: {e}");
                    1
                }
            }
        }
        other => {
            eprintln!("未知 pack 子命令: {other}（支持 init|export|inspect|install）");
            2
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deep_link_parser_accepts_pinned_https_and_rejects_unsafe() {
        let valid_sha = "a".repeat(64);
        let parsed = parse_install_deep_link(&format!(
            "ohmyskills://install?source=https%3A%2F%2Fexample.com%2Fteam.ompack.json&sha256={valid_sha}&name=team"
        ))
        .expect("valid https pinned deep link");
        assert!(parsed.is_remote_https);
        assert_eq!(parsed.source, "https://example.com/team.ompack.json");

        assert!(parse_install_deep_link("ohmyskills://install?source=https://example.com/a.json").is_err());
        assert!(parse_install_deep_link("ohmyskills://install?source=http://example.com/a.json&sha256=abc").is_err());
        assert!(parse_install_deep_link("ohmyskills://exec?cmd=id").is_err());
        assert!(parse_install_deep_link("ohmyskills://install?source=file:///etc/passwd").is_err());
    }
}
