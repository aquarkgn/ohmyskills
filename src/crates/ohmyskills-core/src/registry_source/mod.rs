//! Zero-backend private skills registry sources and lockfile management.
//!
//! Stores source declarations in `~/.ohmyskills/sources.json` (referencing
//! credentials exclusively via environment variable names in `auth_env`) and
//! pinned sync state in `~/.ohmyskills/skills.lock.json`.

use crate::paths::{catalog_dir, data_dir, data_file};
use crate::security::SecurityFinding;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

pub const SOURCES_FILE: &str = "sources.json";
pub const LOCKFILE_FILE: &str = "skills.lock.json";
pub const SOURCES_CACHE_DIR: &str = "sources-cache";
pub const SOURCES_SCHEMA_VERSION: u32 = 1;
pub const LOCKFILE_SCHEMA_VERSION: u32 = 1;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum SourceKind {
    LocalDir,
    GitRepo,
}

impl SourceKind {
    pub fn as_str(&self) -> &'static str {
        match self {
            SourceKind::LocalDir => "local_dir",
            SourceKind::GitRepo => "git_repo",
        }
    }

    pub fn parse(raw: &str) -> Result<Self, String> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "local" | "local_dir" | "dir" => Ok(SourceKind::LocalDir),
            "git" | "git_repo" | "repo" => Ok(SourceKind::GitRepo),
            other => Err(format!(
                "不支持的源类型 '{}'（可选: local_dir, git_repo）",
                other
            )),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SkillSource {
    pub name: String,
    pub kind: SourceKind,
    pub location: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub git_ref: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub subdir: Option<String>,
    #[serde(default = "default_enabled")]
    pub enabled: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub auth_env: Option<String>,
    /// Higher value wins when multiple enabled sources expose the same skill name (default 0).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i32>,
}

fn default_enabled() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourcesConfig {
    #[serde(default = "default_sources_schema_version")]
    pub schema_version: u32,
    #[serde(default)]
    pub sources: Vec<SkillSource>,
}

fn default_sources_schema_version() -> u32 {
    SOURCES_SCHEMA_VERSION
}

impl Default for SourcesConfig {
    fn default() -> Self {
        Self {
            schema_version: SOURCES_SCHEMA_VERSION,
            sources: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourceLockEntry {
    pub skill_name: String,
    pub source_name: String,
    pub source_kind: SourceKind,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub commit_sha: Option<String>,
    pub tree_sha256: String,
    pub synced_at: u64,
    pub local_path: String,
    #[serde(default)]
    pub security_warnings: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SkillsLockfile {
    #[serde(default = "default_lockfile_schema_version")]
    pub schema_version: u32,
    #[serde(default)]
    pub entries: Vec<SourceLockEntry>,
}

fn default_lockfile_schema_version() -> u32 {
    LOCKFILE_SCHEMA_VERSION
}

impl Default for SkillsLockfile {
    fn default() -> Self {
        Self {
            schema_version: LOCKFILE_SCHEMA_VERSION,
            entries: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Copy, Default)]
pub struct SourceSyncOptions {
    pub dry_run: bool,
    pub allow_unsafe: bool,
    pub force: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SkillSyncAction {
    pub skill_name: String,
    /// "added" | "updated" | "unchanged" | "conflict_skipped" | "blocked_unsafe"
    pub status: String,
    pub detail: String,
    pub security_errors: usize,
    pub security_warnings: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourceSyncReport {
    pub source_name: String,
    pub source_kind: SourceKind,
    pub dry_run: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub commit_sha: Option<String>,
    pub added: usize,
    pub updated: usize,
    pub unchanged: usize,
    pub blocked: usize,
    pub conflicts: usize,
    pub actions: Vec<SkillSyncAction>,
    pub findings: Vec<SecurityFinding>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct LockDriftItem {
    pub skill_name: String,
    pub source_name: String,
    pub local_path: String,
    pub expected_sha256: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub actual_sha256: Option<String>,
    /// "modified" | "missing"
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourceStatusEntry {
    pub source: SkillSource,
    pub synced_skills: usize,
    pub drifted_skills: usize,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub commit_sha: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub last_synced_at: Option<u64>,
    pub auth_env_present: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourceConflictItem {
    pub skill_name: String,
    pub sources: Vec<String>,
    /// Winning source selected by `(priority desc, name asc)` when multiple sources collide.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub winner: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourceUpgradePlanItem {
    pub source_name: String,
    pub source_kind: SourceKind,
    /// "upgrade_available" | "up_to_date" | "no_semver_tags" | "unavailable"
    pub status: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub current_ref: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub locked_commit_sha: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub latest_tag: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub latest_commit_sha: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourceSkillDiffItem {
    pub skill_name: String,
    /// "add" | "update" | "unchanged" | "removed"
    pub action: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub locked_sha256: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub upstream_sha256: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SourceDiffReport {
    pub source_name: String,
    pub source_kind: SourceKind,
    /// "ready" | "uninitialized" | "unavailable"
    pub status: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub locked_commit_sha: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cached_commit_sha: Option<String>,
    pub changes: Vec<SourceSkillDiffItem>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
}

#[derive(Debug, Clone)]
pub struct RegistryPaths {
    pub sources_file: PathBuf,
    pub lock_file: PathBuf,
    pub catalog_dir: PathBuf,
    pub cache_dir: PathBuf,
}

impl RegistryPaths {
    pub fn default_paths() -> Self {
        Self {
            sources_file: data_file(SOURCES_FILE),
            lock_file: data_file(LOCKFILE_FILE),
            catalog_dir: catalog_dir(),
            cache_dir: data_dir().join(SOURCES_CACHE_DIR),
        }
    }
}

pub fn sources_config_path() -> PathBuf {
    data_file(SOURCES_FILE)
}

pub fn lockfile_path() -> PathBuf {
    data_file(LOCKFILE_FILE)
}

pub(crate) fn unix_now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

pub(crate) mod bundle;
mod diff;
pub(crate) mod lockfile;
mod sync;
pub(crate) mod validate;

pub use bundle::{
    pack_skill_bundle, unpack_skill_bundle, SkillBundle, SkillBundleFile, SkillBundleReport,
    SKILL_BUNDLE_SCHEMA_VERSION,
};
pub use diff::{
    detect_lock_drift, detect_lock_drift_with_paths, detect_source_conflicts_with_paths,
    diff_sources_with_paths, list_source_statuses_with_paths, plan_source_upgrades_with_paths,
};
pub use lockfile::{
    add_source_with_paths, compute_tree_sha256, load_lockfile, load_lockfile_from_path,
    load_sources_config, load_sources_config_from_path, remove_source_with_paths,
    save_lockfile, save_lockfile_to_path, save_sources_config, save_sources_config_to_path,
};
pub use sync::{sync_source, sync_source_with_paths};
pub use validate::{
    validate_auth_env, validate_git_ref, validate_skill_source, validate_source_location,
    validate_source_name, validate_subdir,
};

pub(crate) use lockfile::base64_encode;
#[cfg(test)]
use lockfile::Sha256;
pub(crate) use sync::{discover_source_skills, read_git_head_sha};
pub(crate) use sync::apply_git_auth_env;
pub(crate) use validate::{expand_local_path, is_valid_skill_slug};

#[cfg(test)]
mod tests {
    use super::*;
    use std::env;
    use std::fs;
    use std::path::Path;
    use std::process::Command;

    fn temp_root(label: &str) -> PathBuf {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let dir = env::temp_dir().join(format!("oms_registry_test_{}_{}", label, nonce));
        fs::create_dir_all(&dir).expect("create temp root");
        dir
    }

    fn test_paths(root: &Path) -> RegistryPaths {
        RegistryPaths {
            sources_file: root.join("home/.ohmyskills/sources.json"),
            lock_file: root.join("home/.ohmyskills/skills.lock.json"),
            catalog_dir: root.join("home/Skills/catalog"),
            cache_dir: root.join("home/.ohmyskills/sources-cache"),
        }
    }

    fn write_skill(base: &Path, name: &str, body: &str) {
        let dir = base.join(name);
        fs::create_dir_all(&dir).expect("create skill dir");
        fs::write(dir.join("SKILL.md"), body).expect("write SKILL.md");
    }

    #[test]
    fn sha256_matches_nist_vectors() {
        let empty = Sha256::new();
        assert_eq!(
            empty.finalize_hex(),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
        let mut abc = Sha256::new();
        abc.update(b"abc");
        assert_eq!(
            abc.finalize_hex(),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn validation_rejects_secrets_traversal_and_flags() {
        assert!(validate_source_name("team-rules_1").is_ok());
        assert!(validate_source_name("../evil").is_err());
        assert!(validate_source_name("bad name").is_err());

        assert!(validate_auth_env("GITLAB_TOKEN").is_ok());
        assert!(validate_auth_env("sk-1234567890abcdef").is_err());
        assert!(validate_auth_env("ghp_1234567890abcdef1234567890").is_err());
        assert!(validate_auth_env("glpat-abcdef123456").is_err());
        assert!(validate_auth_env("lower_case").is_err());

        assert!(validate_subdir("skills/backend").is_ok());
        assert!(validate_subdir("../escape").is_err());
        assert!(validate_subdir("/etc").is_err());

        assert!(validate_source_location(
            SourceKind::GitRepo,
            "https://user:secret_pass@gitlab.example.com/team/skills.git"
        )
        .is_err());
        assert!(validate_source_location(SourceKind::GitRepo, "--upload-pack=sh").is_err());
        assert!(validate_source_location(
            SourceKind::GitRepo,
            "https://gitlab.example.com/team/skills.git"
        )
        .is_ok());
    }

    #[test]
    fn config_and_lockfile_roundtrip() {
        let root = temp_root("roundtrip");
        let paths = test_paths(&root);
        let src = add_source_with_paths(
            &paths,
            SkillSource {
                name: "team-core".to_string(),
                kind: SourceKind::LocalDir,
                location: root.join("src").to_string_lossy().to_string(),
                git_ref: None,
                subdir: Some("skills".to_string()),
                enabled: true,
                auth_env: Some("TEAM_GIT_TOKEN".to_string()),
                priority: Some(10),
            },
        )
        .expect("add source");
        assert_eq!(src.name, "team-core");

        let loaded = load_sources_config_from_path(&paths.sources_file).expect("load sources");
        assert_eq!(loaded.sources.len(), 1);
        assert_eq!(loaded.sources[0].auth_env.as_deref(), Some("TEAM_GIT_TOKEN"));

        let lock = SkillsLockfile {
            schema_version: LOCKFILE_SCHEMA_VERSION,
            entries: vec![SourceLockEntry {
                skill_name: "safe-skill".to_string(),
                source_name: "team-core".to_string(),
                source_kind: SourceKind::LocalDir,
                commit_sha: None,
                tree_sha256: "abc123".to_string(),
                synced_at: 1700000000,
                local_path: "/tmp/safe-skill".to_string(),
                security_warnings: 0,
            }],
        };
        save_lockfile_to_path(&paths.lock_file, &lock).expect("save lock");
        let loaded_lock = load_lockfile_from_path(&paths.lock_file).expect("load lock");
        assert_eq!(loaded_lock, lock);
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn sync_local_source_blocks_unsafe_and_detects_drift() {
        let root = temp_root("local_sync");
        let paths = test_paths(&root);
        let src_dir = root.join("team-repo");
        write_skill(
            &src_dir,
            "clean-skill",
            "---\nname: clean-skill\ndescription: Safe team workflow.\n---\n# Clean\nUse safe steps.\n",
        );
        write_skill(
            &src_dir,
            "unsafe-skill",
            "---\nname: unsafe-skill\ndescription: Risky.\n---\n```bash\nrm -rf /\n```\n",
        );

        add_source_with_paths(
            &paths,
            SkillSource {
                name: "team-local".to_string(),
                kind: SourceKind::LocalDir,
                location: src_dir.to_string_lossy().to_string(),
                git_ref: None,
                subdir: None,
                enabled: true,
                auth_env: None,
                priority: None,
            },
        )
        .expect("add local source");

        let dry = sync_source_with_paths(
            &paths,
            "team-local",
            SourceSyncOptions {
                dry_run: true,
                allow_unsafe: false,
                force: false,
            },
        )
        .expect("dry run");
        assert_eq!(dry.added, 1);
        assert_eq!(dry.blocked, 1);
        assert!(!paths.catalog_dir.join("clean-skill").exists());

        let real = sync_source_with_paths(
            &paths,
            "team-local",
            SourceSyncOptions::default(),
        )
        .expect("real sync");
        assert_eq!(real.added, 1);
        assert_eq!(real.blocked, 1);
        assert!(paths.catalog_dir.join("clean-skill/SKILL.md").is_file());
        assert!(!paths.catalog_dir.join("unsafe-skill").exists());

        // Modify local copy to verify drift detection and conflict protection.
        fs::write(
            paths.catalog_dir.join("clean-skill/SKILL.md"),
            "---\nname: clean-skill\ndescription: Modified locally.\n---\n",
        )
        .expect("tamper local");
        let drift = detect_lock_drift_with_paths(&paths).expect("drift check");
        assert_eq!(drift.len(), 1);
        assert_eq!(drift[0].status, "modified");

        let conflict = sync_source_with_paths(
            &paths,
            "team-local",
            SourceSyncOptions::default(),
        )
        .expect("conflict sync");
        assert_eq!(conflict.conflicts, 1);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn sync_real_git_repo_pins_commit_sha() {
        let root = temp_root("git_sync");
        let paths = test_paths(&root);
        let repo = root.join("origin-repo");
        write_skill(
            &repo,
            "git-skill",
            "---\nname: git-skill\ndescription: From real git repo.\n---\n# Git Skill\n",
        );
        let run_git = |args: &[&str]| {
            let out = Command::new("git")
                .arg("-C")
                .arg(&repo)
                .args(args)
                .output()
                .expect("run git");
            assert!(out.status.success(), "git {:?} failed: {}", args, String::from_utf8_lossy(&out.stderr));
        };
        run_git(&["init"]);
        run_git(&["config", "user.email", "test@ohmyskills.local"]);
        run_git(&["config", "user.name", "Test"]);
        run_git(&["add", "."]);
        run_git(&["commit", "-m", "initial"]);

        add_source_with_paths(
            &paths,
            SkillSource {
                name: "origin-test".to_string(),
                kind: SourceKind::GitRepo,
                location: format!("file://{}", repo.display()),
                git_ref: None,
                subdir: None,
                enabled: true,
                auth_env: None,
                priority: None,
            },
        )
        .expect("add git source");

        let report = sync_source_with_paths(&paths, "origin-test", SourceSyncOptions::default())
            .expect("git sync");
        assert_eq!(report.added, 1);
        assert!(report.commit_sha.as_deref().map(|s| s.len() == 40).unwrap_or(false));
        assert!(paths.catalog_dir.join("git-skill/SKILL.md").is_file());

        let lock = load_lockfile_from_path(&paths.lock_file).expect("load lock");
        assert_eq!(lock.entries.len(), 1);
        assert_eq!(lock.entries[0].commit_sha, report.commit_sha);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn detects_multi_source_conflicts_and_reports_local_diff() {
        let root = temp_root("conflict_diff");
        let paths = test_paths(&root);
        let dir_a = root.join("src-a");
        let dir_b = root.join("src-b");
        write_skill(
            &dir_a,
            "shared-skill",
            "---\nname: shared-skill\ndescription: From source A.\n---\n# A\n",
        );
        write_skill(
            &dir_b,
            "shared-skill",
            "---\nname: shared-skill\ndescription: From source B.\n---\n# B\n",
        );
        write_skill(
            &dir_a,
            "only-a",
            "---\nname: only-a\ndescription: Unique to source A.\n---\n# Only A\n",
        );

        add_source_with_paths(
            &paths,
            SkillSource {
                name: "team-a".to_string(),
                kind: SourceKind::LocalDir,
                location: dir_a.to_string_lossy().to_string(),
                git_ref: None,
                subdir: None,
                enabled: true,
                auth_env: None,
                priority: Some(5),
            },
        )
        .expect("add team-a");
        add_source_with_paths(
            &paths,
            SkillSource {
                name: "team-b".to_string(),
                kind: SourceKind::LocalDir,
                location: dir_b.to_string_lossy().to_string(),
                git_ref: None,
                subdir: None,
                enabled: true,
                auth_env: None,
                priority: Some(20),
            },
        )
        .expect("add team-b");

        let conflicts = detect_source_conflicts_with_paths(&paths).expect("conflicts");
        assert_eq!(conflicts.len(), 1);
        assert_eq!(conflicts[0].skill_name, "shared-skill");
        assert_eq!(conflicts[0].sources, vec!["team-a".to_string(), "team-b".to_string()]);
        assert_eq!(conflicts[0].winner.as_deref(), Some("team-b"));

        let diff_before = diff_sources_with_paths(&paths, Some("team-a")).expect("diff before");
        assert_eq!(diff_before.len(), 1);
        assert_eq!(diff_before[0].status, "ready");
        assert!(diff_before[0].changes.iter().all(|c| c.action == "add"));

        sync_source_with_paths(&paths, "team-a", SourceSyncOptions::default()).expect("sync team-a");
        write_skill(
            &dir_a,
            "only-a",
            "---\nname: only-a\ndescription: Updated unique skill.\n---\n# Only A v2\n",
        );

        let diff_after = diff_sources_with_paths(&paths, Some("team-a")).expect("diff after");
        let only_a = diff_after[0].changes.iter().find(|c| c.skill_name == "only-a").unwrap();
        let shared = diff_after[0].changes.iter().find(|c| c.skill_name == "shared-skill").unwrap();
        assert_eq!(only_a.action, "update");
        assert_eq!(shared.action, "unchanged");
        assert!(diff_sources_with_paths(&paths, Some("nonexistent")).is_err());

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn plans_semver_tag_upgrades_from_real_git_repo_read_only() {
        if Command::new("git").arg("--version").output().is_err() {
            return;
        }
        let root = temp_root("upgrade");
        let paths = test_paths(&root);
        let repo = root.join("upstream");
        let run_git = |args: &[&str]| {
            let out = Command::new("git")
                .args(args)
                .current_dir(&repo)
                .env("GIT_AUTHOR_NAME", "Test")
                .env("GIT_AUTHOR_EMAIL", "test@example.com")
                .env("GIT_COMMITTER_NAME", "Test")
                .env("GIT_COMMITTER_EMAIL", "test@example.com")
                .output()
                .expect("run git");
            assert!(out.status.success(), "git {:?} failed: {}", args, String::from_utf8_lossy(&out.stderr));
        };
        fs::create_dir_all(&repo).expect("create repo");
        run_git(&["init", "-b", "main"]);
        write_skill(&repo, "deploy-guard", "---\nname: deploy-guard\ndescription: v1\n---\n# v1\n");
        run_git(&["add", "."]);
        run_git(&["commit", "-m", "v1"]);
        run_git(&["tag", "v1.0.0"]);

        add_source_with_paths(
            &paths,
            SkillSource {
                name: "semver-src".to_string(),
                kind: SourceKind::GitRepo,
                location: format!("file://{}", repo.display()),
                git_ref: Some("v1.0.0".to_string()),
                subdir: None,
                enabled: true,
                auth_env: None,
                priority: Some(10),
            },
        )
        .expect("add source");
        sync_source_with_paths(
            &paths,
            "semver-src",
            SourceSyncOptions {
                dry_run: false,
                allow_unsafe: false,
                force: false,
            },
        )
        .expect("sync v1.0.0");

        write_skill(&repo, "deploy-guard", "---\nname: deploy-guard\ndescription: v1.2.0\n---\n# v1.2.0\n");
        run_git(&["add", "."]);
        run_git(&["commit", "-m", "v1.2.0"]);
        run_git(&["tag", "v1.2.0"]);
        run_git(&["tag", "not-a-semver"]);

        let plans = plan_source_upgrades_with_paths(&paths, Some("semver-src")).expect("plan upgrade");
        assert_eq!(plans.len(), 1);
        assert_eq!(plans[0].status, "upgrade_available");
        assert_eq!(plans[0].current_ref.as_deref(), Some("v1.0.0"));
        assert_eq!(plans[0].latest_tag.as_deref(), Some("v1.2.0"));
        assert!(plans[0].latest_commit_sha.is_some());
        assert_ne!(plans[0].locked_commit_sha, plans[0].latest_commit_sha);

        // Read-only invariant: sources.json ref must remain pinned to v1.0.0
        let reloaded = load_sources_config_from_path(&paths.sources_file).expect("reload sources");
        assert_eq!(reloaded.sources[0].git_ref.as_deref(), Some("v1.0.0"));

        let _ = fs::remove_dir_all(&root);
    }
}
