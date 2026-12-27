#[cfg(target_os = "windows")]
use ohmyskills_core::paths::{hide_console_window, resolve_platform_path};
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

use super::workbench::open_external_url;

#[derive(Debug, Clone, Serialize, Default, PartialEq, Eq)]
pub struct JumpCapabilities {
    pub os: String,
    pub doubao: bool,
    pub doubaowork: bool,
    pub codex_app: bool,
    pub codex_cli: bool,
    pub claude_cli: bool,
    pub agy_cli: bool,
    pub opencode_cli: bool,
    pub workbuddy: bool,
    pub qwenworkcn: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct OpenSessionResult {
    pub ok: bool,
    pub action: String, // "deep_link" | "browser" | "terminal" | "app_home" | "copy_command"
    pub target_used: String,
    pub url_or_command: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fallback_reason: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum SessionJumpPlan {
    DeepLink {
        target_used: &'static str,
        bundle_id: &'static str,
        url: String,
        fallback_browser_url: Option<String>,
        fallback_cli: Option<(&'static str, Vec<String>, String)>,
        fallback_reason: Option<&'static str>,
    },
    Browser {
        target_used: &'static str,
        url: String,
        fallback_reason: Option<&'static str>,
    },
    Terminal {
        target_used: &'static str,
        program: &'static str,
        args: Vec<String>,
        command_display: String,
        fallback_reason: Option<&'static str>,
    },
    #[allow(dead_code)]
    AppHome {
        target_used: &'static str,
        bundle_id: &'static str,
        scheme_url: &'static str,
        session_id: String,
    },
    CopyCommand {
        target_used: &'static str,
        text: String,
        fallback_reason: Option<&'static str>,
    },
}

pub(crate) fn is_valid_numeric_id(sid: &str) -> bool {
    !sid.is_empty() && sid.len() <= 32 && sid.chars().all(|c| c.is_ascii_digit())
}

pub(crate) fn is_valid_uuid(sid: &str) -> bool {
    if sid.len() != 36 {
        return false;
    }
    sid.bytes().enumerate().all(|(idx, b)| match idx {
        8 | 13 | 18 | 23 => b == b'-',
        _ => b.is_ascii_hexdigit(),
    })
}

pub(crate) fn is_valid_safe_token_id(sid: &str, max_len: usize, allow_dot: bool) -> bool {
    if sid.is_empty() || sid.len() > max_len || sid.starts_with('-') {
        return false;
    }
    sid.chars().all(|c| {
        c.is_ascii_alphanumeric() || c == '_' || c == '-' || (allow_dot && c == '.')
    })
}

pub(crate) fn find_cli_binary(name: &str) -> Option<PathBuf> {
    let mut candidate_dirs: Vec<PathBuf> = Vec::new();
    if let Some(path_var) = std::env::var_os("PATH") {
        candidate_dirs.extend(std::env::split_paths(&path_var));
    }
    let home = ohmyskills_core::catalog::dirs_home();
    #[cfg(not(target_os = "windows"))]
    {
        candidate_dirs.push(home.join(".local").join("bin"));
        candidate_dirs.push(home.join(".opencode").join("bin"));
        candidate_dirs.push(home.join(".npm-global").join("bin"));
        candidate_dirs.push(PathBuf::from("/opt/homebrew/bin"));
        candidate_dirs.push(PathBuf::from("/usr/local/bin"));
    }
    #[cfg(target_os = "windows")]
    {
        candidate_dirs.push(resolve_platform_path("%APPDATA%/npm"));
        candidate_dirs.push(resolve_platform_path("%LOCALAPPDATA%/Programs"));
        candidate_dirs.push(home.join(".local").join("bin"));
        candidate_dirs.push(home.join(".opencode").join("bin"));
    }

    for dir in candidate_dirs {
        #[cfg(target_os = "windows")]
        {
            for ext in ["exe", "cmd", "bat"] {
                let p = dir.join(format!("{name}.{ext}"));
                if p.is_file() {
                    return Some(p);
                }
            }
        }
        #[cfg(not(target_os = "windows"))]
        {
            let p = dir.join(name);
            if p.is_file() {
                return Some(p);
            }
        }
    }
    None
}

#[cfg(target_os = "macos")]
pub(crate) fn has_macos_app(app_names: &[&str]) -> bool {
    let home = ohmyskills_core::catalog::dirs_home();
    let roots = [PathBuf::from("/Applications"), home.join("Applications")];
    app_names.iter().any(|name| {
        let bundle_name = format!("{name}.app");
        roots.iter().any(|root| root.join(&bundle_name).exists())
    })
}

#[cfg(target_os = "windows")]
pub(crate) fn windows_has_url_scheme(scheme: &str) -> bool {
    if scheme.is_empty()
        || !scheme
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return false;
    }
    for key in [
        format!(r"HKCU\Software\Classes\{scheme}\shell\open\command"),
        format!(r"HKLM\Software\Classes\{scheme}\shell\open\command"),
    ] {
        let mut cmd = std::process::Command::new("reg");
        hide_console_window(&mut cmd);
        if let Ok(out) = cmd.args(["query", &key]).output() {
            if out.status.success() {
                let stdout = String::from_utf8_lossy(&out.stdout);
                if !stdout.trim().is_empty() {
                    return true;
                }
            }
        }
    }
    false
}

#[cfg(target_os = "windows")]
pub(crate) fn windows_has_known_exe(templates: &[&str]) -> bool {
    templates
        .iter()
        .any(|tpl| resolve_platform_path(tpl).is_file())
}

#[cfg(target_os = "linux")]
pub(crate) fn linux_has_url_scheme(scheme: &str) -> bool {
    if scheme.is_empty()
        || !scheme
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return false;
    }
    let Ok(out) = std::process::Command::new("xdg-mime")
        .args(["query", "default", &format!("x-scheme-handler/{scheme}")])
        .output()
    else {
        return false;
    };
    if !out.status.success() {
        return false;
    }
    let desktop = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if desktop.is_empty() || !desktop.ends_with(".desktop") {
        return false;
    }
    let home = ohmyskills_core::catalog::dirs_home();
    let mut app_dirs = vec![
        home.join(".local").join("share").join("applications"),
        PathBuf::from("/usr/local/share/applications"),
        PathBuf::from("/usr/share/applications"),
    ];
    if let Ok(xdg_dirs) = std::env::var("XDG_DATA_DIRS") {
        for d in xdg_dirs.split(':').filter(|s| !s.trim().is_empty()) {
            app_dirs.push(PathBuf::from(d).join("applications"));
        }
    }
    app_dirs.iter().any(|dir| dir.join(&desktop).is_file())
}

pub(crate) fn detect_jump_capabilities() -> JumpCapabilities {
    let os = std::env::consts::OS.to_string();
    let codex_cli = find_cli_binary("codex").is_some();
    let claude_cli = find_cli_binary("claude").is_some();
    let agy_cli = find_cli_binary("agy").is_some();
    let opencode_cli = find_cli_binary("opencode").is_some();

    #[cfg(target_os = "macos")]
    {
        #[allow(clippy::needless_return)]
        return JumpCapabilities {
            os,
            doubao: has_macos_app(&["Doubao"]),
            doubaowork: has_macos_app(&["DoubaoWork"]),
            codex_app: has_macos_app(&["ChatGPT", "Codex"]),
            codex_cli,
            claude_cli,
            agy_cli,
            opencode_cli,
            workbuddy: has_macos_app(&["WorkBuddy"]),
            qwenworkcn: has_macos_app(&["QwenWorkCN"]),
        };
    }
    #[cfg(target_os = "windows")]
    {
        return JumpCapabilities {
            os,
            doubao: windows_has_url_scheme("doubao")
                || windows_has_url_scheme("doubaoapp")
                || windows_has_known_exe(&[
                    "%LOCALAPPDATA%/Doubao/Application/Doubao.exe",
                    "%LOCALAPPDATA%/Programs/Doubao/Doubao.exe",
                    "%LOCALAPPDATA%/Doubao/Doubao.exe",
                ]),
            doubaowork: windows_has_url_scheme("doubaowork")
                || windows_has_url_scheme("doubaoworkapp")
                || windows_has_known_exe(&[
                    "%LOCALAPPDATA%/DoubaoWork/Application/DoubaoWork.exe",
                    "%LOCALAPPDATA%/Programs/DoubaoWork/DoubaoWork.exe",
                    "%LOCALAPPDATA%/DoubaoWork/DoubaoWork.exe",
                ]),
            codex_app: windows_has_url_scheme("codex"),
            codex_cli,
            claude_cli,
            agy_cli,
            opencode_cli,
            workbuddy: windows_has_url_scheme("workbuddy"),
            qwenworkcn: windows_has_url_scheme("qwenwork-cn"),
        };
    }
    #[cfg(target_os = "linux")]
    {
        JumpCapabilities {
            os,
            doubao: linux_has_url_scheme("doubao") || linux_has_url_scheme("doubaoapp"),
            doubaowork: linux_has_url_scheme("doubaowork") || linux_has_url_scheme("doubaoworkapp"),
            codex_app: linux_has_url_scheme("codex"),
            codex_cli,
            claude_cli,
            agy_cli,
            opencode_cli,
            workbuddy: linux_has_url_scheme("workbuddy"),
            qwenworkcn: linux_has_url_scheme("qwenwork-cn"),
        }
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
    {
        JumpCapabilities {
            os,
            codex_cli,
            claude_cli,
            agy_cli,
            opencode_cli,
            ..Default::default()
        }
    }
}

#[tauri::command]
pub(crate) fn get_jump_capabilities() -> JumpCapabilities {
    detect_jump_capabilities()
}

pub(crate) fn build_session_deep_link(editor: &str, session_id: &str, target: &str) -> Result<String, String> {
    let ed = editor.trim().to_lowercase();
    let sid = session_id.trim();
    match ed.as_str() {
        "doubao" => {
            if !is_valid_numeric_id(sid) {
                return Err("Invalid Doubao session_id: digits only (1-32 chars)".to_string());
            }
            match target.trim().to_lowercase().as_str() {
                "doubaowork" | "work" => Ok(format!("doubaowork://doubaowork-chat/chat/{sid}")),
                "web" => Ok(format!("https://www.doubao.com/chat/{sid}")),
                "" | "doubao" | "app" => Ok(format!("doubao://doubao-chat/chat/{sid}")),
                other => Err(format!("Unsupported jump target: {other}")),
            }
        }
        "codex" => {
            if !is_valid_uuid(sid) {
                return Err("Invalid Codex session_id: UUID required".to_string());
            }
            match target.trim().to_lowercase().as_str() {
                "" | "codex" | "app" | "codex_app" => Ok(format!("codex://threads/{sid}")),
                other => Err(format!("Unsupported Codex jump target: {other}")),
            }
        }
        "workbuddy" => {
            if !is_valid_uuid(sid) {
                return Err("Invalid WorkBuddy session_id: UUID required".to_string());
            }
            match target.trim().to_lowercase().as_str() {
                "" | "workbuddy" | "app" | "app_home" => Ok(format!("workbuddy://chat/{sid}")),
                other => Err(format!("Unsupported WorkBuddy jump target: {other}")),
            }
        }
        "qwenworkcn" => {
            if !is_valid_safe_token_id(sid, 64, false) {
                return Err("Invalid QwenWorkCN session_id".to_string());
            }
            match target.trim().to_lowercase().as_str() {
                "" | "qwenworkcn" | "app" | "app_home" => {
                    Ok(format!("qwenwork-cn://notification-click?chatId={sid}"))
                }
                other => Err(format!("Unsupported QwenWorkCN jump target: {other}")),
            }
        }
        _ => Err(format!("Unsupported assistant for deep-link jump: {ed}")),
    }
}

pub(crate) fn resolve_session_jump_plan(
    editor: &str,
    session_id: &str,
    target: Option<&str>,
    source_app: Option<&str>,
    caps: &JumpCapabilities,
) -> Result<SessionJumpPlan, String> {
    let ed = editor.trim().to_lowercase();
    let sid = session_id.trim();
    let req_target = target.unwrap_or("").trim().to_lowercase();
    let src = source_app.unwrap_or("").trim().to_lowercase();

    match ed.as_str() {
        "doubao" => {
            if !is_valid_numeric_id(sid) {
                return Err("Invalid Doubao session_id: digits only (1-32 chars)".to_string());
            }
            let web_url = build_session_deep_link("doubao", sid, "web")?;
            let doubao_url = build_session_deep_link("doubao", sid, "doubao")?;
            let work_url = build_session_deep_link("doubao", sid, "doubaowork")?;
            let preferred = match req_target.as_str() {
                "web" => "web",
                "doubaowork" | "work" => "doubaowork",
                "doubao" | "app" => "doubao",
                "" => {
                    if src == "doubaowork" {
                        "doubaowork"
                    } else {
                        "doubao"
                    }
                }
                other => return Err(format!("Unsupported jump target: {other}")),
            };
            match preferred {
                "web" => Ok(SessionJumpPlan::Browser {
                    target_used: "web",
                    url: web_url,
                    fallback_reason: None,
                }),
                "doubaowork" => {
                    if caps.doubaowork {
                        Ok(SessionJumpPlan::DeepLink {
                            target_used: "doubaowork",
                            bundle_id: "com.work.pc.doubao",
                            url: work_url,
                            fallback_browser_url: Some(web_url),
                            fallback_cli: None,
                            fallback_reason: None,
                        })
                    } else if caps.doubao {
                        Ok(SessionJumpPlan::DeepLink {
                            target_used: "doubao",
                            bundle_id: "com.bot.pc.doubao",
                            url: doubao_url,
                            fallback_browser_url: Some(web_url),
                            fallback_cli: None,
                            fallback_reason: Some("doubaowork_not_installed"),
                        })
                    } else {
                        Ok(SessionJumpPlan::Browser {
                            target_used: "web",
                            url: web_url,
                            fallback_reason: Some("client_not_installed"),
                        })
                    }
                }
                _ => {
                    if caps.doubao {
                        Ok(SessionJumpPlan::DeepLink {
                            target_used: "doubao",
                            bundle_id: "com.bot.pc.doubao",
                            url: doubao_url,
                            fallback_browser_url: Some(web_url),
                            fallback_cli: None,
                            fallback_reason: None,
                        })
                    } else if caps.doubaowork {
                        Ok(SessionJumpPlan::DeepLink {
                            target_used: "doubaowork",
                            bundle_id: "com.work.pc.doubao",
                            url: work_url,
                            fallback_browser_url: Some(web_url),
                            fallback_cli: None,
                            fallback_reason: Some("doubao_not_installed"),
                        })
                    } else {
                        Ok(SessionJumpPlan::Browser {
                            target_used: "web",
                            url: web_url,
                            fallback_reason: Some("client_not_installed"),
                        })
                    }
                }
            }
        }
        "codex" => {
            if !is_valid_uuid(sid) {
                return Err("Invalid Codex session_id: UUID required".to_string());
            }
            let cmd_display = format!("codex resume {sid}");
            let cli_args = vec!["resume".to_string(), sid.to_string()];
            if req_target == "copy" {
                return Ok(SessionJumpPlan::CopyCommand {
                    target_used: "codex_cli",
                    text: cmd_display,
                    fallback_reason: None,
                });
            }
            if req_target != "cli" && req_target != "terminal" && caps.codex_app {
                return Ok(SessionJumpPlan::DeepLink {
                    target_used: "codex_app",
                    bundle_id: "com.openai.codex",
                    url: build_session_deep_link("codex", sid, "codex")?,
                    fallback_browser_url: None,
                    fallback_cli: if caps.codex_cli {
                        Some(("codex", cli_args, cmd_display))
                    } else {
                        Some(("codex", Vec::new(), cmd_display))
                    },
                    fallback_reason: None,
                });
            }
            if caps.codex_cli {
                Ok(SessionJumpPlan::Terminal {
                    target_used: "codex_cli",
                    program: "codex",
                    args: cli_args,
                    command_display: cmd_display,
                    fallback_reason: if req_target == "cli" || req_target == "terminal" {
                        None
                    } else {
                        Some("codex_app_not_installed")
                    },
                })
            } else {
                Ok(SessionJumpPlan::CopyCommand {
                    target_used: "codex_cli",
                    text: cmd_display,
                    fallback_reason: Some("client_and_cli_not_installed"),
                })
            }
        }
        "claude" => {
            if !is_valid_uuid(sid) {
                return Err("Invalid Claude session_id: UUID required".to_string());
            }
            let cmd_display = format!("claude --resume {sid}");
            if req_target == "copy" {
                return Ok(SessionJumpPlan::CopyCommand {
                    target_used: "claude_cli",
                    text: cmd_display,
                    fallback_reason: None,
                });
            }
            if caps.claude_cli {
                Ok(SessionJumpPlan::Terminal {
                    target_used: "claude_cli",
                    program: "claude",
                    args: vec!["--resume".to_string(), sid.to_string()],
                    command_display: cmd_display,
                    fallback_reason: None,
                })
            } else {
                Ok(SessionJumpPlan::CopyCommand {
                    target_used: "claude_cli",
                    text: cmd_display,
                    fallback_reason: Some("cli_not_installed"),
                })
            }
        }
        "antigravity" => {
            if !is_valid_uuid(sid) {
                return Err("Invalid Antigravity session_id: UUID required".to_string());
            }
            let cmd_display = format!("agy --resume {sid}");
            if req_target == "copy" {
                return Ok(SessionJumpPlan::CopyCommand {
                    target_used: "agy_cli",
                    text: cmd_display,
                    fallback_reason: None,
                });
            }
            if caps.agy_cli {
                Ok(SessionJumpPlan::Terminal {
                    target_used: "agy_cli",
                    program: "agy",
                    args: vec!["--resume".to_string(), sid.to_string()],
                    command_display: cmd_display,
                    fallback_reason: None,
                })
            } else {
                Ok(SessionJumpPlan::CopyCommand {
                    target_used: "agy_cli",
                    text: cmd_display,
                    fallback_reason: Some("cli_not_installed"),
                })
            }
        }
        "opencode" => {
            if !is_valid_safe_token_id(sid, 128, true) {
                return Err("Invalid OpenCode session_id".to_string());
            }
            let cmd_display = format!("opencode --session {sid}");
            if req_target != "copy" && caps.opencode_cli {
                Ok(SessionJumpPlan::Terminal {
                    target_used: "opencode_cli",
                    program: "opencode",
                    args: vec!["--session".to_string(), sid.to_string()],
                    command_display: cmd_display,
                    fallback_reason: None,
                })
            } else {
                Ok(SessionJumpPlan::CopyCommand {
                    target_used: "opencode_cli",
                    text: cmd_display,
                    fallback_reason: if req_target == "copy" {
                        None
                    } else {
                        Some("cli_not_installed")
                    },
                })
            }
        }
        "workbuddy" => {
            if !is_valid_uuid(sid) {
                return Err("Invalid WorkBuddy session_id: UUID required".to_string());
            }
            if caps.workbuddy {
                Ok(SessionJumpPlan::DeepLink {
                    target_used: "workbuddy",
                    bundle_id: "com.tencent.workbuddy.mac",
                    url: build_session_deep_link("workbuddy", sid, "workbuddy")?,
                    fallback_browser_url: None,
                    fallback_cli: None,
                    fallback_reason: None,
                })
            } else {
                Ok(SessionJumpPlan::CopyCommand {
                    target_used: "workbuddy",
                    text: sid.to_string(),
                    fallback_reason: Some("client_not_installed"),
                })
            }
        }
        "qwenworkcn" => {
            if !is_valid_safe_token_id(sid, 64, false) {
                return Err("Invalid QwenWorkCN session_id".to_string());
            }
            if caps.qwenworkcn {
                Ok(SessionJumpPlan::DeepLink {
                    target_used: "qwenworkcn",
                    bundle_id: "cn.qwenwork.desktop.mac",
                    url: build_session_deep_link("qwenworkcn", sid, "qwenworkcn")?,
                    fallback_browser_url: None,
                    fallback_cli: None,
                    fallback_reason: None,
                })
            } else {
                Ok(SessionJumpPlan::CopyCommand {
                    target_used: "qwenworkcn",
                    text: sid.to_string(),
                    fallback_reason: Some("client_not_installed"),
                })
            }
        }
        "qoder" => Err("Qoder does not expose real conversation IDs for jumping".to_string()),
        other => Err(format!("Unsupported assistant for session jump: {other}")),
    }
}

pub(crate) fn launch_deep_link(bundle_id: &str, url: Option<&str>, scheme_fallback: Option<&str>) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        let _ = scheme_fallback;
        let mut cmd = std::process::Command::new("open");
        cmd.args(["-b", bundle_id]);
        if let Some(u) = url {
            cmd.arg(u);
        }
        let status = cmd
            .status()
            .map_err(|e| format!("Failed to invoke open -b {bundle_id}: {e}"))?;
        if !status.success() {
            return Err(format!("open -b {bundle_id} exited with status {status}"));
        }
        #[allow(clippy::needless_return)]
        {
            return Ok(());
        }
    }
    #[cfg(target_os = "linux")]
    {
        let _ = bundle_id;
        let target = url.or(scheme_fallback).ok_or_else(|| "Missing launch URL".to_string())?;
        std::process::Command::new("xdg-open")
            .arg(target)
            .spawn()
            .map_err(|e| format!("Failed to invoke xdg-open: {e}"))?;
        Ok(())
    }
    #[cfg(target_os = "windows")]
    {
        let _ = bundle_id;
        let target = url.or(scheme_fallback).ok_or_else(|| "Missing launch URL".to_string())?;
        let mut cmd = std::process::Command::new("cmd");
        hide_console_window(&mut cmd);
        cmd.args(["/C", "start", "", target])
            .spawn()
            .map_err(|e| format!("Failed to launch URL on Windows: {e}"))?;
        return Ok(());
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
    {
        let _ = (bundle_id, url, scheme_fallback);
        Err("Unsupported OS for client launch".to_string())
    }
}

#[cfg(target_os = "macos")]
pub(crate) fn posix_shell_quote(arg: &str) -> String {
    format!("'{}'", arg.replace('\'', "'\\''"))
}

pub(crate) fn extract_cwd_from_jsonl(path: &Path) -> Option<PathBuf> {
    use std::io::{BufRead, BufReader};
    let file = fs::File::open(path).ok()?;
    for line in BufReader::new(file).lines().take(20).flatten() {
        let trimmed = line.trim();
        if trimmed.is_empty() || !trimmed.contains("\"cwd\"") {
            continue;
        }
        let Ok(val) = serde_json::from_str::<serde_json::Value>(trimmed) else {
            continue;
        };
        let cwd_str = val
            .get("cwd")
            .and_then(|v| v.as_str())
            .or_else(|| {
                val.get("payload")
                    .and_then(|p| p.get("cwd"))
                    .and_then(|v| v.as_str())
            })
            .map(str::trim)
            .filter(|s| !s.is_empty());
        if let Some(s) = cwd_str {
            let p = PathBuf::from(s);
            if p.is_dir() {
                return Some(p);
            }
        }
    }
    None
}

pub(crate) fn find_file_with_suffix_recursive(dir: &Path, suffix: &str, depth: usize) -> Option<PathBuf> {
    if depth > 6 || !dir.is_dir() {
        return None;
    }
    let entries = fs::read_dir(dir).ok()?;
    for entry in entries.flatten() {
        let p = entry.path();
        if p.is_file() {
            if let Some(name) = p.file_name().and_then(|n| n.to_str()) {
                if name.ends_with(suffix) {
                    return Some(p);
                }
            }
        } else if p.is_dir() {
            if let Some(found) = find_file_with_suffix_recursive(&p, suffix, depth + 1) {
                return Some(found);
            }
        }
    }
    None
}

pub(crate) fn resolve_cli_session_cwd(program: &str, args: &[String]) -> Option<PathBuf> {
    let session_id = args.last().map(String::as_str)?;
    if !is_valid_uuid(session_id) {
        return None;
    }
    let home = ohmyskills_core::catalog::dirs_home();
    match program {
        "claude" => {
            let projects = home.join(".claude").join("projects");
            let suffix = format!("{session_id}.jsonl");
            let file = find_file_with_suffix_recursive(&projects, &suffix, 2)?;
            extract_cwd_from_jsonl(&file)
        }
        "codex" => {
            let sessions = home.join(".codex").join("sessions");
            let suffix = format!("-{session_id}.jsonl");
            let file = find_file_with_suffix_recursive(&sessions, &suffix, 5)?;
            extract_cwd_from_jsonl(&file)
        }
        _ => None,
    }
}

pub(crate) fn launch_terminal_cli(program: &str, args: &[String]) -> Result<(), String> {
    let bin_path = find_cli_binary(program)
        .ok_or_else(|| format!("CLI binary not found: {program}"))?;
    let session_cwd = resolve_cli_session_cwd(program, args);

    #[cfg(target_os = "macos")]
    {
        let mut parts = Vec::with_capacity(args.len() + 1);
        parts.push(posix_shell_quote(&bin_path.to_string_lossy()));
        for a in args {
            parts.push(posix_shell_quote(a));
        }
        let run_part = parts.join(" ");
        let cmd_line = if let Some(ref cwd) = session_cwd {
            format!("cd {} && {}", posix_shell_quote(&cwd.to_string_lossy()), run_part)
        } else {
            run_part
        };
        let status = std::process::Command::new("osascript")
            .args([
                "-e",
                "on run argv",
                "-e",
                "tell application \"Terminal\" to do script (item 1 of argv)",
                "-e",
                "tell application \"Terminal\" to activate",
                "-e",
                "end run",
                "--",
                &cmd_line,
            ])
            .status()
            .map_err(|e| format!("Failed to launch Terminal.app: {e}"))?;
        if !status.success() {
            return Err(format!("osascript exited with status {status}"));
        }
        #[allow(clippy::needless_return)]
        {
            return Ok(());
        }
    }
    #[cfg(target_os = "windows")]
    {
        if let Some(wt) = find_cli_binary("wt") {
            let mut cmd = std::process::Command::new(wt);
            cmd.arg("new-tab").arg("--").arg(&bin_path).args(args);
            if let Some(ref cwd) = session_cwd {
                cmd.current_dir(cwd);
            }
            cmd.spawn()
                .map_err(|e| format!("Failed to launch Windows Terminal: {e}"))?;
            return Ok(());
        }
        let mut cmd = std::process::Command::new("cmd");
        cmd.args(["/C", "start", "", "cmd", "/K"]).arg(&bin_path).args(args);
        if let Some(ref cwd) = session_cwd {
            cmd.current_dir(cwd);
        }
        cmd.spawn()
            .map_err(|e| format!("Failed to launch cmd terminal: {e}"))?;
        return Ok(());
    }
    #[cfg(target_os = "linux")]
    {
        let terminals: [(&str, &[&str]); 4] = [
            ("x-terminal-emulator", &["-e"]),
            ("gnome-terminal", &["--"]),
            ("konsole", &["-e"]),
            ("xterm", &["-e"]),
        ];
        for (term, sep) in terminals {
            if let Some(term_bin) = find_cli_binary(term) {
                let mut cmd = std::process::Command::new(term_bin);
                cmd.args(sep).arg(&bin_path).args(args);
                if let Some(ref cwd) = session_cwd {
                    cmd.current_dir(cwd);
                }
                if cmd.spawn().is_ok() {
                    return Ok(());
                }
            }
        }
        Err("No supported terminal emulator found on Linux".to_string())
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
    {
        let _ = (bin_path, args);
        Err("Unsupported OS for terminal launch".to_string())
    }
}

#[tauri::command]
pub(crate) fn open_session_in_app(
    editor: String,
    session_id: String,
    target: Option<String>,
    source_app: Option<String>,
) -> Result<OpenSessionResult, String> {
    let caps = detect_jump_capabilities();
    let plan = resolve_session_jump_plan(
        &editor,
        &session_id,
        target.as_deref(),
        source_app.as_deref(),
        &caps,
    )?;

    match plan {
        SessionJumpPlan::DeepLink {
            target_used,
            bundle_id,
            url,
            fallback_browser_url,
            fallback_cli,
            fallback_reason,
        } => match launch_deep_link(bundle_id, Some(&url), Some(&url)) {
            Ok(()) => Ok(OpenSessionResult {
                ok: true,
                action: "deep_link".to_string(),
                target_used: target_used.to_string(),
                url_or_command: url,
                fallback_reason: fallback_reason.map(|s| s.to_string()),
            }),
            Err(_launch_err) => {
                if let Some(web_url) = fallback_browser_url {
                    open_external_url(web_url.clone())?;
                    Ok(OpenSessionResult {
                        ok: true,
                        action: "browser".to_string(),
                        target_used: "web".to_string(),
                        url_or_command: web_url,
                        fallback_reason: Some("client_launch_failed".to_string()),
                    })
                } else if let Some((prog, args, display)) = fallback_cli {
                    if !args.is_empty() && launch_terminal_cli(prog, &args).is_ok() {
                        Ok(OpenSessionResult {
                            ok: true,
                            action: "terminal".to_string(),
                            target_used: "codex_cli".to_string(),
                            url_or_command: display,
                            fallback_reason: Some("client_launch_failed".to_string()),
                        })
                    } else {
                        Ok(OpenSessionResult {
                            ok: true,
                            action: "copy_command".to_string(),
                            target_used: "codex_cli".to_string(),
                            url_or_command: display,
                            fallback_reason: Some("client_launch_failed".to_string()),
                        })
                    }
                } else {
                    Err(_launch_err)
                }
            }
        },
        SessionJumpPlan::Browser {
            target_used,
            url,
            fallback_reason,
        } => {
            open_external_url(url.clone())?;
            Ok(OpenSessionResult {
                ok: true,
                action: "browser".to_string(),
                target_used: target_used.to_string(),
                url_or_command: url,
                fallback_reason: fallback_reason.map(|s| s.to_string()),
            })
        }
        SessionJumpPlan::Terminal {
            target_used,
            program,
            args,
            command_display,
            fallback_reason,
        } => match launch_terminal_cli(program, &args) {
            Ok(()) => Ok(OpenSessionResult {
                ok: true,
                action: "terminal".to_string(),
                target_used: target_used.to_string(),
                url_or_command: command_display,
                fallback_reason: fallback_reason.map(|s| s.to_string()),
            }),
            Err(_) => Ok(OpenSessionResult {
                ok: true,
                action: "copy_command".to_string(),
                target_used: target_used.to_string(),
                url_or_command: command_display,
                fallback_reason: Some("terminal_launch_failed".to_string()),
            }),
        },
        SessionJumpPlan::AppHome {
            target_used,
            bundle_id,
            scheme_url,
            session_id,
        } => match launch_deep_link(bundle_id, None, Some(scheme_url)) {
            Ok(()) => Ok(OpenSessionResult {
                ok: true,
                action: "app_home".to_string(),
                target_used: target_used.to_string(),
                url_or_command: session_id,
                fallback_reason: None,
            }),
            Err(_) => Ok(OpenSessionResult {
                ok: true,
                action: "copy_command".to_string(),
                target_used: target_used.to_string(),
                url_or_command: session_id,
                fallback_reason: Some("client_launch_failed".to_string()),
            }),
        },
        SessionJumpPlan::CopyCommand {
            target_used,
            text,
            fallback_reason,
        } => Ok(OpenSessionResult {
            ok: true,
            action: "copy_command".to_string(),
            target_used: target_used.to_string(),
            url_or_command: text,
            fallback_reason: fallback_reason.map(|s| s.to_string()),
        }),
    }
}

