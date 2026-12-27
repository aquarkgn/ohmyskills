//! Read-only background governance routines snapshot (`routines_report.json`).
//! Never mutates user project rule files or private skill sources.

use crate::doctor::{collect_rule_files, diagnose_skills_in_dir};
use crate::parser::parse_file;
use crate::registry_source::{
    detect_lock_drift_with_paths, detect_source_conflicts_with_paths,
    list_source_statuses_with_paths, RegistryPaths,
};
use crate::scanner::format_unix_timestamp;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

pub const ROUTINES_SCHEMA_VERSION: u32 = 1;
pub const ROUTINES_REPORT_FILE: &str = "routines_report.json";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RoutineCheckItem {
    pub id: String,
    pub category: String, // "rules" | "security" | "sources"
    pub severity: String, // "info" | "warning" | "error"
    pub summary: String,
    pub detail: String,
    pub count: usize,
    pub dry_run_hint: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RoutinesReport {
    pub schema_version: u32,
    pub generated_at: u64,
    pub formatted_generated_at: String,
    pub project_dir: String,
    pub health_score: String,
    pub total_skills: usize,
    pub rule_error_count: usize,
    pub rule_warning_count: usize,
    pub dead_ref_count: usize,
    pub injection_risk_count: usize,
    pub total_tokens: usize,
    pub always_apply_tokens: usize,
    pub estimated_savings: usize,
    pub sources_count: usize,
    pub lock_drift_count: usize,
    pub source_conflicts_count: usize,
    pub checks: Vec<RoutineCheckItem>,
    pub read_only: bool,
}

/// Produce a strictly read-only governance snapshot for `project_dir` and private `paths`.
pub fn run_routines_snapshot(
    project_dir: &Path,
    paths: &RegistryPaths,
) -> Result<RoutinesReport, String> {
    if !project_dir.exists() {
        return Err(format!(
            "Project directory does not exist: {}",
            project_dir.display()
        ));
    }

    let now_secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);

    let rule_files = collect_rule_files(project_dir);
    let mut parsed_skills = Vec::new();
    for file in rule_files {
        if let Ok(content) = fs::read_to_string(&file) {
            let fname = file.file_name().and_then(|n| n.to_str()).unwrap_or("");
            let p_str = file.to_string_lossy().to_string();
            parsed_skills.push(parse_file(fname, &content, &p_str));
        }
    }
    let diag = diagnose_skills_in_dir(&parsed_skills, project_dir);

    let mut rule_error_count = 0usize;
    let mut rule_warning_count = 0usize;
    let mut dead_ref_count = 0usize;
    let mut injection_risk_count = 0usize;
    for issue in &diag.issues {
        match issue.level.as_str() {
            "error" => rule_error_count += 1,
            "warning" => rule_warning_count += 1,
            _ => {}
        }
        if issue.code == "DEAD_PATH_REF" {
            dead_ref_count += 1;
        }
        if issue.code == "PROMPT_INJECTION_RISK" {
            injection_risk_count += 1;
        }
    }

    let sources_count = list_source_statuses_with_paths(paths)
        .map(|v| v.len())
        .unwrap_or(0);
    let lock_drift_count = detect_lock_drift_with_paths(paths)
        .map(|v| v.len())
        .unwrap_or(0);
    let source_conflicts_count = detect_source_conflicts_with_paths(paths)
        .map(|v| v.len())
        .unwrap_or(0);

    let mut checks = Vec::new();
    if injection_risk_count > 0 {
        checks.push(RoutineCheckItem {
            id: "prompt-injection".to_string(),
            category: "security".to_string(),
            severity: "error".to_string(),
            summary: format!("{} prompt injection risk(s) detected", injection_risk_count),
            detail: "Inspect project rule files before dispatching tasks to local agents.".to_string(),
            count: injection_risk_count,
            dry_run_hint: "ohmyskills audit . --format sarif".to_string(),
        });
    }
    if dead_ref_count > 0 {
        checks.push(RoutineCheckItem {
            id: "dead-path-refs".to_string(),
            category: "rules".to_string(),
            severity: "warning".to_string(),
            summary: format!("{} dead path reference(s) in rules", dead_ref_count),
            detail: "Referenced files no longer exist in the project tree.".to_string(),
            count: dead_ref_count,
            dry_run_hint: "ohmyskills audit . --fix --dry-run".to_string(),
        });
    }
    if diag.estimated_savings > 0 {
        checks.push(RoutineCheckItem {
            id: "token-bloat".to_string(),
            category: "rules".to_string(),
            severity: if diag.always_apply_tokens >= 2000 {
                "warning".to_string()
            } else {
                "info".to_string()
            },
            summary: format!("~{} static tokens/turn can be saved", diag.estimated_savings),
            detail: format!(
                "alwaysApply loads {} tokens across {} rule file(s).",
                diag.always_apply_tokens, diag.total_skills
            ),
            count: diag.estimated_savings,
            dry_run_hint: "ohmyskills compile . --target cursor".to_string(),
        });
    }
    if lock_drift_count > 0 {
        checks.push(RoutineCheckItem {
            id: "source-drift".to_string(),
            category: "sources".to_string(),
            severity: "warning".to_string(),
            summary: format!("{} private source lockfile drift item(s)", lock_drift_count),
            detail: "Local skill copies differ from pinned skills.lock.json digests.".to_string(),
            count: lock_drift_count,
            dry_run_hint: "ohmyskills source diff".to_string(),
        });
    }
    if source_conflicts_count > 0 {
        checks.push(RoutineCheckItem {
            id: "source-conflicts".to_string(),
            category: "sources".to_string(),
            severity: "warning".to_string(),
            summary: format!("{} skill name conflict(s) across sources", source_conflicts_count),
            detail: "Multiple private sources provide the same skill slug.".to_string(),
            count: source_conflicts_count,
            dry_run_hint: "ohmyskills source conflicts".to_string(),
        });
    }

    Ok(RoutinesReport {
        schema_version: ROUTINES_SCHEMA_VERSION,
        generated_at: now_secs,
        formatted_generated_at: format_unix_timestamp(now_secs as i64),
        project_dir: project_dir.to_string_lossy().to_string(),
        health_score: diag.health_score.to_string(),
        total_skills: diag.total_skills,
        rule_error_count,
        rule_warning_count,
        dead_ref_count,
        injection_risk_count,
        total_tokens: diag.total_tokens,
        always_apply_tokens: diag.always_apply_tokens,
        estimated_savings: diag.estimated_savings,
        sources_count,
        lock_drift_count,
        source_conflicts_count,
        checks,
        read_only: true,
    })
}

pub fn save_routines_report(path: &Path, report: &RoutinesReport) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed creating routines dir {}: {e}", parent.display()))?;
        }
    }
    let json = serde_json::to_string_pretty(report)
        .map_err(|e| format!("Failed serializing routines report: {e}"))?;
    fs::write(path, json)
        .map_err(|e| format!("Failed writing routines report {}: {e}", path.display()))
}

pub fn load_routines_report(path: &Path) -> Option<RoutinesReport> {
    let raw = fs::read_to_string(path).ok()?;
    let report: RoutinesReport = serde_json::from_str(&raw).ok()?;
    if report.schema_version != ROUTINES_SCHEMA_VERSION {
        return None;
    }
    Some(report)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::registry_source::{add_source_with_paths, sync_source_with_paths, SkillSource, SourceKind, SourceSyncOptions};
    use std::time::UNIX_EPOCH;

    #[test]
    fn routines_snapshot_reports_issues_without_mutating_project() {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let root = std::env::temp_dir().join(format!("oms-routines-test-{nonce}"));
        let project = root.join("proj");
        let rules = project.join(".cursor/rules");
        fs::create_dir_all(&rules).unwrap();
        let rule_path = rules.join("demo.mdc");
        let original = "---\nname: demo\ndescription: demo rule\nalwaysApply: true\n---\nSee `./missing/nonexistent.md`.\n";
        fs::write(&rule_path, original).unwrap();

        let src_dir = root.join("src_a");
        fs::create_dir_all(src_dir.join("shared-skill")).unwrap();
        fs::write(
            src_dir.join("shared-skill/SKILL.md"),
            "---\nname: shared-skill\ndescription: shared\n---\n# Shared\n",
        )
        .unwrap();
        let src_dir_b = root.join("src_b");
        fs::create_dir_all(src_dir_b.join("shared-skill")).unwrap();
        fs::write(
            src_dir_b.join("shared-skill/SKILL.md"),
            "---\nname: shared-skill\ndescription: shared b\n---\n# Shared B\n",
        )
        .unwrap();

        let paths = RegistryPaths {
            sources_file: root.join("sources.json"),
            lock_file: root.join("skills.lock.json"),
            cache_dir: root.join("cache"),
            catalog_dir: root.join("catalog"),
        };
        add_source_with_paths(
            &paths,
            SkillSource {
                name: "alpha".to_string(),
                kind: SourceKind::LocalDir,
                location: src_dir.to_string_lossy().to_string(),
                git_ref: None,
                subdir: None,
                auth_env: None,
                priority: Some(10),
                enabled: true,
            },
        )
        .unwrap();
        add_source_with_paths(
            &paths,
            SkillSource {
                name: "beta".to_string(),
                kind: SourceKind::LocalDir,
                location: src_dir_b.to_string_lossy().to_string(),
                git_ref: None,
                subdir: None,
                auth_env: None,
                priority: Some(5),
                enabled: true,
            },
        )
        .unwrap();
        sync_source_with_paths(
            &paths,
            "alpha",
            SourceSyncOptions {
                dry_run: false,
                allow_unsafe: false,
                force: true,
            },
        )
        .unwrap();
        // Introduce drift in local catalog copy
        fs::write(
            paths.catalog_dir.join("shared-skill/SKILL.md"),
            "---\nname: shared-skill\ndescription: drifted\n---\n# Drifted\n",
        )
        .unwrap();

        let report = run_routines_snapshot(&project, &paths).expect("snapshot");
        assert!(report.read_only);
        assert_eq!(report.schema_version, ROUTINES_SCHEMA_VERSION);
        assert!(report.dead_ref_count >= 1);
        assert_eq!(report.source_conflicts_count, 1);
        assert_eq!(report.lock_drift_count, 1);

        // Verify zero mutation to project rule file
        assert_eq!(fs::read_to_string(&rule_path).unwrap(), original);

        let report_path = root.join(ROUTINES_REPORT_FILE);
        save_routines_report(&report_path, &report).unwrap();
        let loaded = load_routines_report(&report_path).unwrap();
        assert_eq!(loaded, report);

        let _ = fs::remove_dir_all(&root);
    }
}
