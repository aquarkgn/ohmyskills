use ohmyskills_core::{
    add_source_with_paths, detect_lock_drift_with_paths, list_source_statuses_with_paths,
    remove_source_with_paths, sync_source_with_paths, LockDriftItem, RegistryPaths, SkillSource,
    SourceStatusEntry, SourceSyncOptions, SourceSyncReport,
};
use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct RegistryOverviewPayload {
    pub sources: Vec<SourceStatusEntry>,
    pub drift: Vec<LockDriftItem>,
}

#[tauri::command]
pub(crate) fn list_skill_sources() -> Result<RegistryOverviewPayload, String> {
    let paths = RegistryPaths::default_paths();
    let sources = list_source_statuses_with_paths(&paths)?;
    let drift = detect_lock_drift_with_paths(&paths)?;
    Ok(RegistryOverviewPayload { sources, drift })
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
