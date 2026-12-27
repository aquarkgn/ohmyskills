use ohmyskills_core::{
    add_source_with_paths, detect_lock_drift_with_paths, detect_source_conflicts_with_paths,
    diff_sources_with_paths, list_source_statuses_with_paths, remove_source_with_paths,
    sync_source_with_paths, LockDriftItem, RegistryPaths, SkillSource, SourceConflictItem,
    SourceDiffReport, SourceStatusEntry, SourceSyncOptions, SourceSyncReport,
};
use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct RegistryOverviewPayload {
    pub sources: Vec<SourceStatusEntry>,
    pub drift: Vec<LockDriftItem>,
    pub conflicts: Vec<SourceConflictItem>,
}

#[tauri::command]
pub(crate) fn list_skill_sources() -> Result<RegistryOverviewPayload, String> {
    let paths = RegistryPaths::default_paths();
    let sources = list_source_statuses_with_paths(&paths)?;
    let drift = detect_lock_drift_with_paths(&paths)?;
    let conflicts = detect_source_conflicts_with_paths(&paths)?;
    Ok(RegistryOverviewPayload {
        sources,
        drift,
        conflicts,
    })
}

#[tauri::command]
pub(crate) async fn diff_skill_sources(
    name: Option<String>,
) -> Result<Vec<SourceDiffReport>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let paths = RegistryPaths::default_paths();
        let filter = name
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty());
        diff_sources_with_paths(&paths, filter)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub(crate) async fn detect_skill_source_conflicts() -> Result<Vec<SourceConflictItem>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let paths = RegistryPaths::default_paths();
        detect_source_conflicts_with_paths(&paths)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub(crate) fn add_skill_source(source: SkillSource) -> Result<SkillSource, String> {
    let paths = RegistryPaths::default_paths();
    add_source_with_paths(&paths, source)
}

#[tauri::command]
pub(crate) fn remove_skill_source(name: String) -> Result<bool, String> {
    let paths = RegistryPaths::default_paths();
    remove_source_with_paths(&paths, &name)
}

#[tauri::command]
pub(crate) fn sync_skill_source_cmd(
    name: String,
    dry_run: bool,
    allow_unsafe: bool,
    force: bool,
) -> Result<SourceSyncReport, String> {
    let paths = RegistryPaths::default_paths();
    sync_source_with_paths(
        &paths,
        &name,
        SourceSyncOptions {
            dry_run,
            allow_unsafe,
            force,
        },
    )
}
