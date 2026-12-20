//! Skill catalog discovery and ranking shared by every surface.
//!
//! The catalog lives in `~/Skills/catalog`; indexes, usage history and session
//! analytics live in the single data root `~/.ohmyskills`. The CLI, the desktop
//! app and the editor panels (DSH plugin) all resolve those paths here so they
//! can never drift apart.

use std::fs;
use std::path::{Path, PathBuf};

/// Legacy data root used before the 2026 rename; migrated once into the new root.
const LEGACY_DATA_DIR: &str = ".myskills";
/// Current data root, also the place `ohmyskills` writes `registry.json`,
/// `history.json` and `analytics.json`.
pub const DATA_DIR: &str = ".ohmyskills";
/// Root of the modular skill tree scanned for `SKILL.md` documents.
pub const CATALOG_SUBDIR: &str = "Skills/catalog";

/// The user's home directory, checking Windows/Unix environment variables with a
/// safe temporary-directory fallback so non-macOS environments never point to
/// a hardcoded user path.
pub fn home_dir() -> PathBuf {
    #[cfg(windows)]
    {
        if let Some(profile) = std::env::var_os("USERPROFILE") {
            if !profile.is_empty() {
                return PathBuf::from(profile);
            }
        }
        if let (Some(drive), Some(path)) = (std::env::var_os("HOMEDRIVE"), std::env::var_os("HOMEPATH"))
        {
            let mut combined = drive.to_string_lossy().to_string();
            combined.push_str(&path.to_string_lossy());
            if !combined.is_empty() {
                return PathBuf::from(combined);
            }
        }
    }
    if let Some(home) = std::env::var_os("HOME") {
        if !home.is_empty() {
            return PathBuf::from(home);
        }
    }
    std::env::temp_dir()
}

/// Strip Windows extended-length verbatim prefixes (`\\?\` or `\??\`) so
/// canonicalized paths compare cleanly against normal drive-letter paths.
pub fn strip_verbatim_prefix(path: &Path) -> PathBuf {
    #[cfg(windows)]
    {
        let raw = path.to_string_lossy();
        if let Some(rest) = raw.strip_prefix(r"\\?\UNC\") {
            return PathBuf::from(format!(r"\\{}", rest));
        }
        if let Some(rest) = raw
            .strip_prefix(r"\\?\")
            .or_else(|| raw.strip_prefix(r"\??\"))
        {
            return PathBuf::from(rest);
        }
    }
    path.to_path_buf()
}

/// Configure a child process so console-host tools never flash a terminal window on Windows.
pub fn hide_console_window(cmd: &mut std::process::Command) -> &mut std::process::Command {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
}

/// `~/Skills/catalog` — where skill directories and loose `.md` files live.
pub fn catalog_dir() -> PathBuf {
    home_dir().join(CATALOG_SUBDIR)
}

/// `~/.ohmyskills`, renamed once from the legacy `~/.myskills` when it is the
/// only copy that exists, and created on first use.
pub fn data_dir() -> PathBuf {
    let new_dir = home_dir().join(DATA_DIR);
    if !new_dir.exists() {
        let old_dir = home_dir().join(LEGACY_DATA_DIR);
        if old_dir.exists() {
            let _ = fs::rename(&old_dir, &new_dir);
        }
    }
    if !new_dir.exists() {
        let _ = fs::create_dir_all(&new_dir);
    }
    new_dir
}

/// `~/.ohmyskills/<name>`.
pub fn data_file(name: &str) -> PathBuf {
    data_dir().join(name)
}

/// Resolve cross-platform path templates (`~/...`, `~\...`, `%USERPROFILE%`,
/// `%APPDATA%`, `%LOCALAPPDATA%`, `$XDG_CONFIG_HOME`) into an absolute `PathBuf`.
pub fn resolve_platform_path(template: &str) -> PathBuf {
    let home = home_dir();
    let home_str = home.to_string_lossy();
    let trimmed_home = home_str.trim_end_matches(['/', '\\']);
    let mut resolved = template.trim().to_string();

    if resolved == "~" {
        return home;
    }
    if let Some(rest) = resolved
        .strip_prefix("~/")
        .or_else(|| resolved.strip_prefix("~\\"))
    {
        resolved = format!("{}/{}", trimmed_home, rest);
    }

    if resolved.contains("%USERPROFILE%") {
        let up = std::env::var("USERPROFILE").unwrap_or_else(|_| trimmed_home.to_string());
        resolved = resolved.replace("%USERPROFILE%", up.trim_end_matches(['/', '\\']));
    }
    if resolved.contains("%APPDATA%") {
        let appdata = std::env::var("APPDATA")
            .unwrap_or_else(|_| format!("{}/AppData/Roaming", trimmed_home));
        resolved = resolved.replace("%APPDATA%", appdata.trim_end_matches(['/', '\\']));
    }
    if resolved.contains("%LOCALAPPDATA%") {
        let local = std::env::var("LOCALAPPDATA")
            .unwrap_or_else(|_| format!("{}/AppData/Local", trimmed_home));
        resolved = resolved.replace("%LOCALAPPDATA%", local.trim_end_matches(['/', '\\']));
    }
    if resolved.contains("$XDG_CONFIG_HOME") {
        let xdg = std::env::var("XDG_CONFIG_HOME")
            .unwrap_or_else(|_| format!("{}/.config", trimmed_home));
        resolved = resolved.replace("$XDG_CONFIG_HOME", xdg.trim_end_matches(['/', '\\']));
    }

    PathBuf::from(resolved)
}

/// Return `true` when `path` is one of the catalog entries worth scanning:
/// a skill directory, or a loose Markdown file.
pub fn is_catalog_entry(path: &Path) -> bool {
    path.is_dir() || path.extension().map_or(false, |ext| ext == "md")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn catalog_and_data_paths_share_the_home_root() {
        let home = home_dir();
        assert!(catalog_dir().starts_with(&home));
        assert!(data_dir().starts_with(&home));
        assert!(catalog_dir().ends_with(CATALOG_SUBDIR));
        assert!(data_dir().ends_with(DATA_DIR));
    }

    #[test]
    fn catalog_entries_are_dirs_or_markdown() {
        // Anything without a `.md` extension that is not a directory is skipped;
        // borrowing real temp dirs keeps this test independent of HOME.
        let dir = std::env::temp_dir();
        assert!(is_catalog_entry(&dir));
        assert!(!is_catalog_entry(Path::new("catalog-archive.json")));
    }

    #[test]
    fn legacy_data_root_name_is_not_the_current_one() {
        assert_ne!(LEGACY_DATA_DIR, DATA_DIR);
    }

    #[test]
    fn resolve_platform_path_expands_tilde_and_xdg() {
        let p = resolve_platform_path("~/.cursor/skills");
        assert!(p.starts_with(home_dir()));
        assert!(p.ends_with(".cursor/skills"));

        let xdg = resolve_platform_path("$XDG_CONFIG_HOME/opencode/skills");
        assert!(xdg.ends_with("opencode/skills"));

        let backslash_tilde = resolve_platform_path("~\\Skills\\catalog");
        assert!(backslash_tilde.starts_with(home_dir()));
    }

    #[test]
    fn home_dir_never_returns_hardcoded_personal_path_when_env_set() {
        assert!(!home_dir().as_os_str().is_empty());
    }
}