//! Deterministic multi-skill TeamPack (`*.ompack.json`) bundling with SHA-256 verification
//! and fail-closed `scan_skill_security` checks.

use crate::registry_source::bundle::{
    base64_decode, sha256_bytes, temp_staging_dir, validate_bundle_rel_path, SkillBundleFile,
};
use crate::registry_source::lockfile::{base64_encode, collect_tree_files, compute_tree_sha256, Sha256};
use crate::registry_source::validate::is_valid_skill_slug;
use crate::security::{scan_skill_security, SecurityFinding};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

pub const TEAM_PACK_SCHEMA_VERSION: u32 = 1;

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TeamPackSecurityPolicy {
    #[serde(default = "default_true")]
    pub fail_closed: bool,
    #[serde(default)]
    pub allow_plaintext_secrets: bool,
    #[serde(default = "default_true")]
    pub require_dry_run_preview: bool,
}

impl Default for TeamPackSecurityPolicy {
    fn default() -> Self {
        Self {
            fail_closed: true,
            allow_plaintext_secrets: false,
            require_dry_run_preview: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TeamPackManifest {
    pub pack_id: String,
    pub name: String,
    pub role: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub rule_guidelines: Vec<String>,
    #[serde(default)]
    pub recommended_mcp_tools: Vec<String>,
    #[serde(default)]
    pub security_policy: TeamPackSecurityPolicy,
    #[serde(default)]
    pub estimated_static_tokens_saved: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TeamPackSkillEntry {
    pub skill_name: String,
    pub tree_sha256: String,
    pub files: Vec<SkillBundleFile>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TeamPack {
    pub schema_version: u32,
    pub manifest: TeamPackManifest,
    pub pack_sha256: String,
    pub skills: Vec<TeamPackSkillEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TeamPackInspectReport {
    pub schema_version: u32,
    pub pack_id: String,
    pub name: String,
    pub role: String,
    pub pack_sha256: String,
    pub skill_names: Vec<String>,
    pub file_count: usize,
    pub total_bytes: u64,
    pub security_findings: Vec<SecurityFinding>,
    pub blocked: bool,
    pub pack_path: String,
    pub target_dir: Option<String>,
    pub installed: bool,
    pub dry_run: bool,
}

fn validate_manifest(manifest: &TeamPackManifest) -> Result<(), String> {
    if !is_valid_skill_slug(&manifest.pack_id) {
        return Err(format!("Invalid pack_id '{}'", manifest.pack_id));
    }
    if manifest.name.trim().is_empty() {
        return Err("TeamPack manifest name cannot be empty.".to_string());
    }
    if manifest.role.trim().is_empty() {
        return Err("TeamPack manifest role cannot be empty.".to_string());
    }
    if manifest.security_policy.allow_plaintext_secrets {
        return Err("TeamPack security policy forbids allow_plaintext_secrets=true.".to_string());
    }
    for tool in &manifest.recommended_mcp_tools {
        let trimmed = tool.trim();
        let valid = !trimmed.is_empty()
            && trimmed.len() <= 64
            && trimmed
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-');
        if !valid {
            return Err(format!(
                "Invalid recommended_mcp_tools entry '{}' (tool name only, no secrets or URLs).",
                trimmed
            ));
        }
    }
    Ok(())
}

fn compute_pack_sha256(manifest: &TeamPackManifest, skills: &[TeamPackSkillEntry]) -> Result<String, String> {
    let manifest_json = serde_json::to_string(manifest)
        .map_err(|e| format!("Failed serializing manifest for digest: {e}"))?;
    let mut hasher = Sha256::new();
    hasher.update(TEAM_PACK_SCHEMA_VERSION.to_be_bytes().as_slice());
    hasher.update(&[0]);
    hasher.update(manifest_json.as_bytes());
    hasher.update(&[0]);
    let mut ordered: Vec<&TeamPackSkillEntry> = skills.iter().collect();
    ordered.sort_by(|a, b| a.skill_name.cmp(&b.skill_name));
    for entry in ordered {
        hasher.update(entry.skill_name.as_bytes());
        hasher.update(&[0]);
        hasher.update(entry.tree_sha256.as_bytes());
        hasher.update(&[0]);
    }
    Ok(hasher.finalize_hex())
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    fs::create_dir_all(dst)
        .map_err(|e| format!("Failed creating dir {}: {e}", dst.display()))?;
    for entry in fs::read_dir(src).map_err(|e| format!("Failed reading dir {}: {e}", src.display()))? {
        let entry = entry.map_err(|e| format!("Failed reading dir entry: {e}"))?;
        let src_path = entry.path();
        let dst_path = dst.join(entry.file_name());
        let ft = entry
            .file_type()
            .map_err(|e| format!("Failed reading file type {}: {e}", src_path.display()))?;
        if ft.is_dir() {
            copy_dir_recursive(&src_path, &dst_path)?;
        } else if ft.is_file() {
            fs::copy(&src_path, &dst_path)
                .map_err(|e| format!("Failed copying {} -> {}: {e}", src_path.display(), dst_path.display()))?;
        }
    }
    Ok(())
}

/// Bundle a manifest and one or more local skill directories into a deterministic `*.ompack.json`.
pub fn pack_team_pack(
    manifest: TeamPackManifest,
    skill_dirs: &[PathBuf],
    out_file: &Path,
) -> Result<TeamPackInspectReport, String> {
    validate_manifest(&manifest)?;
    if skill_dirs.is_empty() {
        return Err("TeamPack requires at least one skill directory.".to_string());
    }

    let mut seen_names = BTreeSet::new();
    let mut skills = Vec::with_capacity(skill_dirs.len());
    let mut file_count = 0usize;
    let mut total_bytes = 0u64;
    let mut all_findings = Vec::new();

    for dir in skill_dirs {
        if !dir.is_dir() {
            return Err(format!("Skill directory does not exist: {}", dir.display()));
        }
        if !dir.join("SKILL.md").is_file() {
            return Err(format!("Missing SKILL.md inside {}", dir.display()));
        }
        let skill_name = dir
            .file_name()
            .and_then(|n| n.to_str())
            .map(str::trim)
            .unwrap_or("");
        if !is_valid_skill_slug(skill_name) {
            return Err(format!("Invalid skill directory name '{skill_name}'"));
        }
        if !seen_names.insert(skill_name.to_string()) {
            return Err(format!("Duplicate skill '{skill_name}' in TeamPack."));
        }

        let findings = scan_skill_security(dir)?;
        let errors: Vec<_> = findings.iter().filter(|f| f.level == "error").collect();
        if !errors.is_empty() {
            return Err(format!(
                "Security check blocked packing skill '{skill_name}': {} error finding(s) (first: {})",
                errors.len(),
                errors[0].code
            ));
        }
        all_findings.extend(findings);

        let mut tree = Vec::new();
        collect_tree_files(dir, dir, &mut tree)?;
        tree.sort_by(|a, b| a.0.cmp(&b.0));
        let mut files = Vec::with_capacity(tree.len());
        for (rel, full) in tree {
            validate_bundle_rel_path(&rel)?;
            let bytes = fs::read(&full)
                .map_err(|e| format!("Failed reading {}: {e}", full.display()))?;
            let size = bytes.len() as u64;
            total_bytes = total_bytes.saturating_add(size);
            file_count += 1;
            files.push(SkillBundleFile {
                path: rel,
                sha256: sha256_bytes(&bytes),
                size,
                content_base64: base64_encode(&bytes),
            });
        }
        let tree_sha256 = compute_tree_sha256(dir)?;
        skills.push(TeamPackSkillEntry {
            skill_name: skill_name.to_string(),
            tree_sha256,
            files,
        });
    }

    skills.sort_by(|a, b| a.skill_name.cmp(&b.skill_name));
    let pack_sha256 = compute_pack_sha256(&manifest, &skills)?;
    let skill_names: Vec<String> = skills.iter().map(|s| s.skill_name.clone()).collect();
    let pack = TeamPack {
        schema_version: TEAM_PACK_SCHEMA_VERSION,
        manifest: manifest.clone(),
        pack_sha256: pack_sha256.clone(),
        skills,
    };

    if let Some(parent) = out_file.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed creating output dir {}: {e}", parent.display()))?;
        }
    }
    let json = serde_json::to_string_pretty(&pack)
        .map_err(|e| format!("Failed serializing TeamPack: {e}"))?;
    fs::write(out_file, json)
        .map_err(|e| format!("Failed writing TeamPack {}: {e}", out_file.display()))?;

    Ok(TeamPackInspectReport {
        schema_version: TEAM_PACK_SCHEMA_VERSION,
        pack_id: manifest.pack_id,
        name: manifest.name,
        role: manifest.role,
        pack_sha256,
        skill_names,
        file_count,
        total_bytes,
        security_findings: all_findings,
        blocked: false,
        pack_path: out_file.to_string_lossy().to_string(),
        target_dir: None,
        installed: false,
        dry_run: false,
    })
}

struct StagedTeamPack {
    pack: TeamPack,
    stage: PathBuf,
    file_count: usize,
    total_bytes: u64,
    findings: Vec<SecurityFinding>,
    blocked: bool,
}

fn verify_pack_into_staging(
    pack_file: &Path,
    expected_sha256: Option<&str>,
) -> Result<StagedTeamPack, String> {
    let raw = fs::read_to_string(pack_file)
        .map_err(|e| format!("Failed reading TeamPack {}: {e}", pack_file.display()))?;
    let pack: TeamPack = serde_json::from_str(&raw)
        .map_err(|e| format!("Invalid TeamPack JSON ({}): {e}", pack_file.display()))?;

    if pack.schema_version != TEAM_PACK_SCHEMA_VERSION {
        return Err(format!(
            "Unsupported TeamPack schema_version {} (expected {}).",
            pack.schema_version, TEAM_PACK_SCHEMA_VERSION
        ));
    }
    validate_manifest(&pack.manifest)?;
    if pack.skills.is_empty() {
        return Err("TeamPack contains no skills.".to_string());
    }

    let computed_pack_sha = compute_pack_sha256(&pack.manifest, &pack.skills)?;
    if computed_pack_sha != pack.pack_sha256 {
        return Err(format!(
            "TeamPack digest mismatch: expected {}, got {}",
            pack.pack_sha256, computed_pack_sha
        ));
    }
    if let Some(pin) = expected_sha256.map(str::trim).filter(|s| !s.is_empty()) {
        if !pin.eq_ignore_ascii_case(&pack.pack_sha256) {
            return Err(format!(
                "TeamPack pinned SHA-256 mismatch: expected {}, got {}",
                pin, pack.pack_sha256
            ));
        }
    }

    let stage = temp_staging_dir(&format!("pack-{}", pack.manifest.pack_id));
    fs::create_dir_all(&stage).map_err(|e| format!("Failed creating staging dir: {e}"))?;

    let mut seen_skills = BTreeSet::new();
    let mut file_count = 0usize;
    let mut total_bytes = 0u64;
    let mut findings = Vec::new();

    let verify_result = (|| -> Result<(), String> {
        for skill in &pack.skills {
            if !is_valid_skill_slug(&skill.skill_name) {
                return Err(format!("Invalid skill_name in TeamPack: '{}'", skill.skill_name));
            }
            if !seen_skills.insert(skill.skill_name.clone()) {
                return Err(format!("Duplicate skill_name in TeamPack: '{}'", skill.skill_name));
            }
            if skill.files.is_empty() {
                return Err(format!("Skill '{}' in TeamPack has no files.", skill.skill_name));
            }
            let skill_stage = stage.join(&skill.skill_name);
            fs::create_dir_all(&skill_stage)
                .map_err(|e| format!("Failed creating skill staging dir: {e}"))?;

            let mut seen_files = BTreeSet::new();
            for entry in &skill.files {
                let rel = validate_bundle_rel_path(&entry.path)?;
                if !seen_files.insert(entry.path.clone()) {
                    return Err(format!(
                        "Duplicate file '{}' in skill '{}'",
                        entry.path, skill.skill_name
                    ));
                }
                let bytes = base64_decode(&entry.content_base64)?;
                if bytes.len() as u64 != entry.size {
                    return Err(format!(
                        "File size mismatch for '{}/{}'",
                        skill.skill_name, entry.path
                    ));
                }
                if sha256_bytes(&bytes) != entry.sha256 {
                    return Err(format!(
                        "SHA-256 mismatch for '{}/{}'",
                        skill.skill_name, entry.path
                    ));
                }
                let dest = skill_stage.join(&rel);
                if let Some(parent) = dest.parent() {
                    fs::create_dir_all(parent)
                        .map_err(|e| format!("Failed creating dir for '{}': {e}", entry.path))?;
                }
                fs::write(&dest, &bytes)
                    .map_err(|e| format!("Failed writing staged file '{}': {e}", entry.path))?;
                file_count += 1;
                total_bytes = total_bytes.saturating_add(entry.size);
            }

            if !skill_stage.join("SKILL.md").is_file() {
                return Err(format!("Skill '{}' is missing SKILL.md.", skill.skill_name));
            }
            let actual_tree_sha = compute_tree_sha256(&skill_stage)?;
            if actual_tree_sha != skill.tree_sha256 {
                return Err(format!(
                    "Tree SHA-256 mismatch for '{}': expected {}, got {}",
                    skill.skill_name, skill.tree_sha256, actual_tree_sha
                ));
            }
            findings.extend(scan_skill_security(&skill_stage)?);
        }
        Ok(())
    })();

    if let Err(err) = verify_result {
        let _ = fs::remove_dir_all(&stage);
        return Err(err);
    }

    let blocked = findings.iter().any(|f| f.level == "error");
    Ok(StagedTeamPack {
        pack,
        stage,
        file_count,
        total_bytes,
        findings,
        blocked,
    })
}

/// Read-only inspection of a `*.ompack.json` file (verifies integrity & reports security findings).
pub fn inspect_team_pack(
    pack_file: &Path,
    expected_sha256: Option<&str>,
) -> Result<TeamPackInspectReport, String> {
    let StagedTeamPack {
        pack,
        stage,
        file_count,
        total_bytes,
        findings,
        blocked,
    } = verify_pack_into_staging(pack_file, expected_sha256)?;
    let _ = fs::remove_dir_all(&stage);
    Ok(TeamPackInspectReport {
        schema_version: TEAM_PACK_SCHEMA_VERSION,
        pack_id: pack.manifest.pack_id,
        name: pack.manifest.name,
        role: pack.manifest.role,
        pack_sha256: pack.pack_sha256,
        skill_names: pack.skills.into_iter().map(|s| s.skill_name).collect(),
        file_count,
        total_bytes,
        security_findings: findings,
        blocked,
        pack_path: pack_file.to_string_lossy().to_string(),
        target_dir: None,
        installed: false,
        dry_run: true,
    })
}

/// Verify and optionally install all skills inside a `*.ompack.json` into `target_parent`.
/// Fail-closed: any `error` security finding blocks installation.
pub fn install_team_pack(
    pack_file: &Path,
    target_parent: &Path,
    expected_sha256: Option<&str>,
    dry_run: bool,
    force: bool,
) -> Result<TeamPackInspectReport, String> {
    let StagedTeamPack {
        pack,
        stage,
        file_count,
        total_bytes,
        findings,
        blocked,
    } = verify_pack_into_staging(pack_file, expected_sha256)?;
    let outcome = (|| -> Result<TeamPackInspectReport, String> {
        if blocked {
            let first_code = findings
                .iter()
                .find(|f| f.level == "error")
                .map(|f| f.code.as_str())
                .unwrap_or("SECURITY_ERROR");
            return Err(format!(
                "Security check blocked installing TeamPack '{}': first error finding '{}'",
                pack.manifest.pack_id, first_code
            ));
        }

        let skill_names: Vec<String> = pack.skills.iter().map(|s| s.skill_name.clone()).collect();
        if !dry_run {
            fs::create_dir_all(target_parent)
                .map_err(|e| format!("Failed creating target dir {}: {e}", target_parent.display()))?;
            for name in &skill_names {
                let dest = target_parent.join(name);
                if dest.exists() && !force {
                    return Err(format!(
                        "Destination '{}' already exists (re-run with --force to replace).",
                        dest.display()
                    ));
                }
            }
            for name in &skill_names {
                let src = stage.join(name);
                let dest = target_parent.join(name);
                if dest.exists() && force {
                    fs::remove_dir_all(&dest)
                        .map_err(|e| format!("Failed removing existing {}: {e}", dest.display()))?;
                }
                copy_dir_recursive(&src, &dest)?;
            }
        }

        Ok(TeamPackInspectReport {
            schema_version: TEAM_PACK_SCHEMA_VERSION,
            pack_id: pack.manifest.pack_id,
            name: pack.manifest.name,
            role: pack.manifest.role,
            pack_sha256: pack.pack_sha256,
            skill_names,
            file_count,
            total_bytes,
            security_findings: findings,
            blocked: false,
            pack_path: pack_file.to_string_lossy().to_string(),
            target_dir: Some(target_parent.to_string_lossy().to_string()),
            installed: !dry_run,
            dry_run,
        })
    })();
    let _ = fs::remove_dir_all(&stage);
    outcome
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn tmp(label: &str) -> PathBuf {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let dir = std::env::temp_dir().join(format!("oms-teampack-test-{label}-{nonce}"));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).expect("create temp dir");
        dir
    }

    fn sample_manifest() -> TeamPackManifest {
        TeamPackManifest {
            pack_id: "starter-review".to_string(),
            name: "Review Pack".to_string(),
            role: "Code review".to_string(),
            description: "Minimal review pack".to_string(),
            rule_guidelines: vec!["Verify evidence before approval".to_string()],
            recommended_mcp_tools: vec!["audit_project_rules".to_string()],
            security_policy: TeamPackSecurityPolicy::default(),
            estimated_static_tokens_saved: 1800,
        }
    }

    #[test]
    fn pack_inspect_install_dry_run_and_apply_roundtrip() {
        let root = tmp("roundtrip");
        let s1 = root.join("skill-alpha");
        fs::create_dir_all(&s1).unwrap();
        fs::write(
            s1.join("SKILL.md"),
            "---\nname: skill-alpha\ndescription: alpha helper\n---\n# Alpha\n",
        )
        .unwrap();
        let pack_file = root.join("starter-review.ompack.json");
        let packed = pack_team_pack(sample_manifest(), &[s1], &pack_file).expect("pack");
        assert_eq!(packed.skill_names, vec!["skill-alpha"]);

        let inspected = inspect_team_pack(&pack_file, Some(&packed.pack_sha256)).expect("inspect");
        assert!(!inspected.blocked);
        assert!(inspected.dry_run);

        let target = root.join("dest");
        let preview =
            install_team_pack(&pack_file, &target, Some(&packed.pack_sha256), true, false)
                .expect("dry run");
        assert!(!preview.installed);
        assert!(!target.join("skill-alpha").exists());

        let applied =
            install_team_pack(&pack_file, &target, Some(&packed.pack_sha256), false, false)
                .expect("apply");
        assert!(applied.installed);
        assert!(target.join("skill-alpha/SKILL.md").is_file());

        // Pin mismatch rejected
        let err = inspect_team_pack(&pack_file, Some("deadbeef")).unwrap_err();
        assert!(err.contains("pinned SHA-256 mismatch"));

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn team_pack_rejects_traversal_tamper_and_secret() {
        let root = tmp("negative");
        let s1 = root.join("skill-safe");
        fs::create_dir_all(&s1).unwrap();
        fs::write(
            s1.join("SKILL.md"),
            "---\nname: skill-safe\ndescription: safe helper\n---\n# Safe\n",
        )
        .unwrap();
        let pack_file = root.join("safe.ompack.json");
        pack_team_pack(sample_manifest(), &[s1], &pack_file).expect("pack");

        // 1. Traversal attack
        let mut parsed: TeamPack =
            serde_json::from_str(&fs::read_to_string(&pack_file).unwrap()).unwrap();
        parsed.skills[0].files[0].path = "../escape.md".to_string();
        parsed.pack_sha256 = compute_pack_sha256(&parsed.manifest, &parsed.skills).unwrap();
        let trav = root.join("trav.ompack.json");
        fs::write(&trav, serde_json::to_string(&parsed).unwrap()).unwrap();
        assert!(inspect_team_pack(&trav, None).unwrap_err().contains("Unsafe bundle"));

        // 2. Hash tamper
        let mut tampered: TeamPack =
            serde_json::from_str(&fs::read_to_string(&pack_file).unwrap()).unwrap();
        tampered.skills[0].files[0].content_base64 = base64_encode(b"tampered");
        let tamp = root.join("tampered.ompack.json");
        fs::write(&tamp, serde_json::to_string(&tampered).unwrap()).unwrap();
        assert!(inspect_team_pack(&tamp, None).is_err());

        // 3. Plaintext secret blocked at pack time
        let s_bad = root.join("skill-secret");
        fs::create_dir_all(&s_bad).unwrap();
        let fake_tok = ["ghp", "_", "1234567890abcdefghij1234"].concat();
        fs::write(
            s_bad.join("SKILL.md"),
            format!("---\nname: skill-secret\ndescription: bad\n---\ntoken={fake_tok}\n"),
        )
        .unwrap();
        let bad_err = pack_team_pack(sample_manifest(), &[s_bad], &root.join("bad.ompack.json"))
            .unwrap_err();
        assert!(bad_err.contains("Security check blocked"));

        // 4. Disallow allow_plaintext_secrets=true
        let mut m = sample_manifest();
        m.security_policy.allow_plaintext_secrets = true;
        assert!(validate_manifest(&m).unwrap_err().contains("allow_plaintext_secrets"));

        let _ = fs::remove_dir_all(&root);
    }
}
