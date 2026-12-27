//! Tauri desktop commands for TeamPack inspection/install, redacted Handoff cards,
//! and strictly read-only Routines snapshots.

use super::jump::launch_terminal_cli;
use ohmyskills_core::catalog::get_catalog_dir;
use ohmyskills_core::paths::data_file;
use ohmyskills_core::{
    build_handoff_card, inspect_team_pack, install_team_pack, load_routines_report,
    load_session_for_handoff, render_handoff_markdown, run_routines_snapshot, save_routines_report,
    scanner, HandoffCard, HandoffOptions, RegistryPaths, RoutinesReport, TeamPackInspectReport,
    ROUTINES_REPORT_FILE,
};
use serde::Serialize;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize)]
pub struct HandoffBundleResponse {
    pub card: HandoffCard,
    pub markdown: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct HandoffDeliveryResult {
    pub ok: bool,
    pub target: String,
    pub action: String,
    pub message: String,
}

/// Read-only inspection and fail-closed security check for a `*.ompack.json` file.
#[tauri::command]
pub(crate) async fn inspect_team_pack_cmd(
    pack_path: String,
    expected_sha256: Option<String>,
) -> Result<TeamPackInspectReport, String> {
    let path = pack_path.trim().to_string();
    if path.is_empty() {
        return Err("Pack file path is required.".to_string());
    }
    tauri::async_runtime::spawn_blocking(move || {
        inspect_team_pack(Path::new(&path), expected_sha256.as_deref())
    })
    .await
    .map_err(|e| format!("Inspect task failed: {e}"))?
}

/// Two-step install for a `*.ompack.json` file (defaults to `dry_run = true`).
#[tauri::command]
pub(crate) async fn install_team_pack_cmd(
    pack_path: String,
    target_dir: Option<String>,
    expected_sha256: Option<String>,
    dry_run: Option<bool>,
    force: Option<bool>,
) -> Result<TeamPackInspectReport, String> {
    let path = pack_path.trim().to_string();
    if path.is_empty() {
        return Err("Pack file path is required.".to_string());
    }
    let effective_dry_run = dry_run.unwrap_or(true);
    let effective_force = force.unwrap_or(false);
    let dest = target_dir
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(get_catalog_dir);
    tauri::async_runtime::spawn_blocking(move || {
        install_team_pack(
            Path::new(&path),
            &dest,
            expected_sha256.as_deref(),
            effective_dry_run,
            effective_force,
        )
    })
    .await
    .map_err(|e| format!("Install task failed: {e}"))?
}

/// Build a redacted, token-budgeted Context Handoff Card from local `analytics.json`.
#[tauri::command]
pub(crate) async fn build_session_handoff_cmd(
    session_id: String,
    editor: Option<String>,
    max_tokens: Option<usize>,
    max_messages: Option<usize>,
) -> Result<HandoffBundleResponse, String> {
    let sid = session_id.trim().to_string();
    if sid.is_empty() {
        return Err("Session ID is required.".to_string());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let analytics_path = scanner::get_analytics_path();
        let session = load_session_for_handoff(&analytics_path, &sid, editor.as_deref())?;
        let card = build_handoff_card(
            &session,
            &HandoffOptions {
                max_tokens: max_tokens.unwrap_or(1200),
                max_messages: max_messages.unwrap_or(6),
                include_assistant_summary: true,
            },
        );
        let markdown = render_handoff_markdown(&card);
        Ok(HandoffBundleResponse { card, markdown })
    })
    .await
    .map_err(|e| format!("Handoff task failed: {e}"))?
}

/// Launch a target local CLI using an argument array (no shell concatenation) with a redacted handoff card.
/// Defaults to `dry_run = true` so callers can preview before invoking the terminal.
#[tauri::command]
pub(crate) fn deliver_handoff_to_app_cmd(
    target: String,
    handoff_markdown: String,
    dry_run: Option<bool>,
) -> Result<HandoffDeliveryResult, String> {
    let normalized = target.trim().to_ascii_lowercase();
    let program = match normalized.as_str() {
        "codex" => "codex",
        "claude" | "claude-code" => "claude",
        "opencode" => "opencode",
        other => {
            return Err(format!(
                "Unsupported CLI handoff target '{other}' (supported: codex, claude, opencode)."
            ));
        }
    };
    let (sanitized, _) = ohmyskills_core::redact_sensitive_text(&handoff_markdown);
    if sanitized.trim().is_empty() {
        return Err("Handoff content is empty.".to_string());
    }
    if dry_run.unwrap_or(true) {
        return Ok(HandoffDeliveryResult {
            ok: true,
            target: normalized,
            action: "preview".to_string(),
            message: format!("Ready to launch `{program}` with redacted handoff ({} chars).", sanitized.len()),
        });
    }
    let args = vec![sanitized];
    launch_terminal_cli(program, &args)?;
    Ok(HandoffDeliveryResult {
        ok: true,
        target: normalized,
        action: "terminal".to_string(),
        message: format!("Launched `{program}` in terminal with redacted handoff."),
    })
}

/// Return a strictly read-only governance routines snapshot (optionally refreshed & saved).
#[tauri::command]
pub(crate) async fn get_routines_summary_cmd(
    project_dir: Option<String>,
    refresh: Option<bool>,
) -> Result<RoutinesReport, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let report_path = data_file(ROUTINES_REPORT_FILE);
        if !refresh.unwrap_or(false) {
            if let Some(cached) = load_routines_report(&report_path) {
                if project_dir.as_deref().map(|s| s.trim().is_empty()).unwrap_or(true) {
                    return Ok(cached);
                }
            }
        }
        let dir = project_dir
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .map(PathBuf::from)
            .unwrap_or_else(ohmyskills_core::paths::home_dir);
        let paths = RegistryPaths::default_paths();
        let report = run_routines_snapshot(&dir, &paths)?;
        let _ = save_routines_report(&report_path, &report);
        Ok(report)
    })
    .await
    .map_err(|e| format!("Routines task failed: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deliver_handoff_defaults_to_preview_and_rejects_unknown_target() {
        let res = deliver_handoff_to_app_cmd(
            "codex".to_string(),
            "Goal: continue auth refactor".to_string(),
            None,
        )
        .expect("preview ok");
        assert_eq!(res.action, "preview");
        assert_eq!(res.target, "codex");

        assert!(deliver_handoff_to_app_cmd("bash".to_string(), "echo hi".to_string(), Some(true)).is_err());
    }
}
