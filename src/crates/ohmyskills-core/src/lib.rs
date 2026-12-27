//! OhMySkills Core Engine
//! Unified native engine for skill catalog, cross-editor session analytics,
//! symlink sync, rule auditing, and meta-router compilation.

pub mod catalog;
pub mod doctor;
pub mod handoff;
pub mod history;
pub mod models;
pub mod parser;
pub mod paths;
pub mod ranking;
pub mod registry_source;
pub mod router;
pub mod routines;
pub mod scanner;
pub mod security;
pub mod skillsync;
pub mod sponsor;
pub mod team_pack;

pub use models::UpdateState;
pub use doctor::{
    apply_rule_fixes, apply_rule_fixes_filtered, collect_rule_files,
    collect_rule_files_with_config, collect_rule_files_with_options, diagnose_skills,
    diagnose_skills_in_dir, diagnose_skills_with_options, format_sarif, is_rule_file_candidate,
    plan_rule_fixes, rule_catalog, DiagnoseOptions, DiagnosticIssue, DiagnosticReport,
    RuleDiscoveryOptions, RuleFixAction, RuleFixReport, RuleSpec,
    DEFAULT_ALWAYS_APPLY_BLOAT_THRESHOLD, DEFAULT_RULE_SCAN_SKIP_DIRS,
};
pub use parser::{
    estimate_tokens, infer_domain, parse_file, validate_frontmatter, FrontmatterError, SkillModel,
};
pub use paths::{catalog_dir, data_dir, data_file, home_dir, is_catalog_entry};
pub use ranking::{explain_no_match, rank, score_skill, usage_multiplier, Match};
pub use registry_source::{
    add_source_with_paths, compute_tree_sha256, detect_lock_drift, detect_lock_drift_with_paths,
    detect_source_conflicts_with_paths, diff_sources_with_paths, list_source_statuses_with_paths,
    load_lockfile, load_sources_config, lockfile_path, pack_skill_bundle,
    plan_source_upgrades_with_paths, remove_source_with_paths, save_lockfile, save_sources_config,
    sources_config_path, sync_source, sync_source_with_paths, unpack_skill_bundle, LockDriftItem,
    RegistryPaths, SkillBundle, SkillBundleFile, SkillBundleReport, SkillSource, SkillSyncAction,
    SkillsLockfile, SourceConflictItem, SourceDiffReport, SourceKind, SourceLockEntry,
    SourceSkillDiffItem, SourceStatusEntry, SourceSyncOptions, SourceSyncReport,
    SourceUpgradePlanItem, SourcesConfig, SKILL_BUNDLE_SCHEMA_VERSION,
};
pub use router::{compile_router, ROUTER_TARGETS};
pub use handoff::{
    build_handoff_card, load_session_for_handoff, render_handoff_markdown, HandoffCard,
    HandoffOptions, HandoffTurn, HANDOFF_SCHEMA_VERSION,
};
pub use routines::{
    load_routines_report, run_routines_snapshot, save_routines_report, RoutineCheckItem,
    RoutinesReport, ROUTINES_REPORT_FILE, ROUTINES_SCHEMA_VERSION,
};
pub use security::{redact_sensitive_text, scan_skill_security, SecurityFinding};
pub use sponsor::{get_default_sponsor, SponsorInfo};
pub use team_pack::{
    inspect_team_pack, install_team_pack, pack_team_pack, TeamPack, TeamPackInspectReport,
    TeamPackManifest, TeamPackSecurityPolicy, TeamPackSkillEntry, TEAM_PACK_SCHEMA_VERSION,
};

use std::fs;
use std::path::Path;

const UPDATE_STATE_FILE: &str = "update_state.json";

/// 从指定路径读取更新状态，文件不存在或解析失败时返回默认配置。
pub fn load_update_state_from_path(path: &Path) -> UpdateState {
    if !path.exists() {
        return UpdateState::default();
    }
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

/// 将更新状态写入指定路径。
pub fn save_update_state_to_path(path: &Path, state: &UpdateState) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("创建数据目录失败: {}", e))?;
    }
    let json = serde_json::to_string_pretty(state)
        .map_err(|e| format!("序列化更新状态失败: {}", e))?;
    fs::write(path, json).map_err(|e| format!("写入更新状态失败: {}", e))
}

/// 读取 `~/.ohmyskills/update_state.json`。
pub fn load_update_state() -> UpdateState {
    load_update_state_from_path(&data_file(UPDATE_STATE_FILE))
}

/// 保存 `~/.ohmyskills/update_state.json`。
pub fn save_update_state(state: &UpdateState) -> Result<(), String> {
    save_update_state_to_path(&data_file(UPDATE_STATE_FILE), state)
}

#[cfg(test)]
mod update_state_tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn update_state_defaults_enable_auto_check() {
        let state = UpdateState::default();
        assert!(state.auto_check_enabled);
        assert!(state.skipped_version.is_none());
        assert!(state.last_checked_at.is_none());
    }

    #[test]
    fn update_state_roundtrip_persists_skipped_version() {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let temp_path = std::env::temp_dir().join(format!("ohmyskills_update_test_{}.json", nonce));
        let state = UpdateState {
            skipped_version: Some("0.3.0".to_string()),
            last_checked_at: Some(1796890226),
            auto_check_enabled: false,
        };
        save_update_state_to_path(&temp_path, &state).expect("save should succeed");
        let loaded = load_update_state_from_path(&temp_path);
        assert_eq!(loaded.skipped_version.as_deref(), Some("0.3.0"));
        assert_eq!(loaded.last_checked_at, Some(1796890226));
        assert!(!loaded.auto_check_enabled);
        let _ = fs::remove_file(&temp_path);
    }
}
