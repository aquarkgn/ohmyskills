use ohmyskills_core::catalog::{dirs_home, get_catalog_dir, get_ohmyskills_dir};
use ohmyskills_core::skillsync::{create_link, is_link_or_junction, remove_link};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Debug, Serialize, Deserialize)]
pub struct ArchiveSnapshot {
    pub timestamp: u64,
    pub source_dir: String,
    pub target_dir: String,
    pub moved_skills: Vec<String>,
    pub symlinks_map: HashMap<String, String>,
}

pub fn get_codex_skills_dir() -> PathBuf {
    dirs_home().join(".codex").join("skills")
}

pub fn is_protected_skill(name: &str) -> bool {
    let lower = name.to_lowercase();
    lower == "ohmyskills" || lower == "myskills" || lower == ".system" || lower == ".ds_store" || lower == "codexsyncskillsandprompts"
}

pub fn run_archive(dry_run: bool) -> std::io::Result<ArchiveSnapshot> {
    let source_dir = get_codex_skills_dir();
    let catalog_dir = get_catalog_dir();
    fs::create_dir_all(&catalog_dir)?;

    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();

    let mut moved_skills = Vec::new();
    let mut symlinks_map = HashMap::new();

    if !source_dir.exists() {
        return Err(std::io::Error::new(
            std::io::ErrorKind::NotFound,
            format!("源目录不存在: {:?}", source_dir),
        ));
    }

    for entry in fs::read_dir(&source_dir)? {
        let entry = entry?;
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();

        if is_protected_skill(&name) {
            continue;
        }

        let target_path = catalog_dir.join(&name);

        let is_link = fs::symlink_metadata(&path)
            .map(|m| is_link_or_junction(&m))
            .unwrap_or(false);

        if is_link {
            if let Ok(link_target) = fs::read_link(&path) {
                let resolved = if link_target.is_relative() {
                    source_dir.join(&link_target)
                } else {
                    link_target.clone()
                };

                symlinks_map.insert(name.clone(), resolved.to_string_lossy().to_string());

                if !dry_run {
                    let link_ready = if !target_path.exists() {
                        create_link(&resolved, &target_path).is_ok()
                    } else {
                        true
                    };
                    if link_ready {
                        let _ = remove_link(&path);
                    }
                }
                moved_skills.push(name);
            }
        } else if path.is_dir() {
            symlinks_map.insert(name.clone(), "PHYSICAL_DIR".to_string());
            if !dry_run {
                if !target_path.exists() {
                    fs::rename(&path, &target_path)?;
                } else {
                    let _ = fs::remove_dir_all(&path);
                }
            }
            moved_skills.push(name);
        }
    }

    let snapshot = ArchiveSnapshot {
        timestamp: now,
        source_dir: source_dir.to_string_lossy().to_string(),
        target_dir: catalog_dir.to_string_lossy().to_string(),
        moved_skills,
        symlinks_map,
    };

    if !dry_run {
        let snapshot_file = get_ohmyskills_dir().join(format!("archive_snapshot_{}.json", now));
        let bytes = serde_json::to_vec_pretty(&snapshot)?;
        fs::write(snapshot_file, &bytes)?;

        let latest = get_ohmyskills_dir().join("latest_snapshot.json");
        fs::write(latest, bytes)?;
    }

    Ok(snapshot)
}

pub fn run_restore() -> std::io::Result<usize> {
    let latest = get_ohmyskills_dir().join("latest_snapshot.json");
    if !latest.exists() {
        return Err(std::io::Error::new(
            std::io::ErrorKind::NotFound,
            "未找到归档快照文件 latest_snapshot.json，无法自动还原",
        ));
    }

    let content = fs::read_to_string(&latest)?;
    let snapshot: ArchiveSnapshot = serde_json::from_str(&content)
        .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;

    let source_dir = Path::new(&snapshot.source_dir);
    let catalog_dir = Path::new(&snapshot.target_dir);
    let _ = fs::create_dir_all(source_dir);
    let mut restored_count = 0;

    for (name, origin) in &snapshot.symlinks_map {
        let dest = source_dir.join(name);
        if dest.exists() {
            continue;
        }

        if origin == "PHYSICAL_DIR" {
            let cat_item = catalog_dir.join(name);
            if cat_item.exists() && create_link(&cat_item, &dest).is_ok() {
                restored_count += 1;
            }
        } else {
            let link_target = Path::new(origin);
            if create_link(link_target, &dest).is_ok() {
                restored_count += 1;
            }
        }
    }

    Ok(restored_count)
}
