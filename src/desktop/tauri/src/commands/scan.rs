use ohmyskills_core::catalog::{
    load_scan_rules_config,
    save_scan_rules_config,
};
use ohmyskills_core::models::{
    AutoScanConfig, ScanRecord,
    ScanRulesConfig,
};
use ohmyskills_core::scanner::{
    clear_scan_history as core_clear_scan_history, execute_tracked_scan,
    load_auto_scan_config as core_load_auto_scan_config,
    load_scan_history as core_load_scan_history,
    save_auto_scan_config as core_save_auto_scan_config,
};
use ohmyskills_core::skillsync::default_targets;
#[cfg(target_os = "windows")]
use ohmyskills_core::paths::hide_console_window;

use super::workbench::{load_workbench_snapshot, DetectedEditor, WorkbenchPayload};

#[tauri::command]
pub(crate) async fn run_full_scan(trigger: Option<String>) -> Result<WorkbenchPayload, String> {
    let trig = trigger.unwrap_or_else(|| "manual".to_string());
    tauri::async_runtime::spawn_blocking(move || {
        execute_tracked_scan(&trig)?;
        Ok(load_workbench_snapshot())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub(crate) async fn get_scan_history() -> Result<Vec<ScanRecord>, String> {
    tauri::async_runtime::spawn_blocking(core_load_scan_history)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub(crate) fn clear_scan_history() -> Result<Vec<ScanRecord>, String> {
    core_clear_scan_history().map_err(|e| e.to_string())?;
    Ok(Vec::new())
}

#[tauri::command]
pub(crate) fn get_auto_scan_config() -> AutoScanConfig {
    core_load_auto_scan_config()
}

#[tauri::command]
pub(crate) fn set_auto_scan_config(config: AutoScanConfig) -> Result<AutoScanConfig, String> {
    core_save_auto_scan_config(&config).map_err(|e| e.to_string())?;
    Ok(core_load_auto_scan_config())
}


#[tauri::command]
pub(crate) fn get_custom_scan_dirs() -> Vec<ohmyskills_core::catalog::CustomScanDir> {
    ohmyskills_core::catalog::load_custom_scan_dirs()
}

#[tauri::command]
pub(crate) fn set_custom_scan_dirs(
    dirs: Vec<ohmyskills_core::catalog::CustomScanDir>,
) -> Result<Vec<ohmyskills_core::catalog::CustomScanDir>, String> {
    ohmyskills_core::catalog::save_custom_scan_dirs(&dirs).map_err(|e| e.to_string())?;
    Ok(ohmyskills_core::catalog::load_custom_scan_dirs())
}

#[tauri::command]
pub(crate) fn get_scan_rules_config() -> ScanRulesConfig {
    load_scan_rules_config()
}

#[tauri::command]
pub(crate) fn set_scan_rules_config(config: ScanRulesConfig) -> Result<ScanRulesConfig, String> {
    save_scan_rules_config(&config).map_err(|e| e.to_string())
}

#[tauri::command]
pub(crate) fn get_default_scan_targets() -> Vec<DetectedEditor> {
    default_targets()
        .into_iter()
        .filter(|t| t.installed || t.dir.exists() || t.default_enabled)
        .map(|t| DetectedEditor {
            id: t.id,
            name: t.name,
            dir: t.dir.to_string_lossy().to_string(),
            installed: t.installed || t.dir.exists(),
            default_enabled: t.default_enabled,
            vendor: t.vendor,
            region: t.region,
            sync_mode: t.sync_mode,
        })
        .collect()
}

fn normalize_dialog_title(title: Option<&str>, fallback: &str) -> String {
    let cleaned: String = title
        .unwrap_or("")
        .chars()
        .filter(|c| !c.is_control())
        .collect();
    let trimmed = cleaned.trim();
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed.chars().take(80).collect()
    }
}

#[tauri::command]
pub(crate) async fn pick_scan_directory(title: Option<String>) -> Result<Option<String>, String> {
    let prompt = normalize_dialog_title(title.as_deref(), "选择自定义技能扫描目录");
    #[cfg(target_os = "macos")]
    {
        let output = tauri::async_runtime::spawn_blocking(move || {
            std::process::Command::new("osascript")
                .args([
                    "-e",
                    "on run argv\nPOSIX path of (choose folder with prompt (item 1 of argv))\nend run",
                    "--",
                    &prompt,
                ])
                .output()
        })
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())?;

        if output.status.success() {
            let p = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if !p.is_empty() {
                return Ok(Some(p.trim_end_matches('/').to_string()));
            }
        }
        #[allow(clippy::needless_return)]
        {
            return Ok(None);
        }
    }
    #[cfg(target_os = "windows")]
    {
        let output = tauri::async_runtime::spawn_blocking(move || {
            let script = r#"
Add-Type -AssemblyName System.Windows.Forms
$owner = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true; ShowInTaskbar = $false; Width = 1; Height = 1; StartPosition = 'Manual'; Location = New-Object System.Drawing.Point(-32000, -32000) }
$dlg = New-Object System.Windows.Forms.FolderBrowserDialog
$dlg.Description = $env:OMS_PICK_TITLE
$dlg.UseDescriptionForTitle = $true
if ($dlg.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) {
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  Write-Output $dlg.SelectedPath
}
$owner.Dispose()
"#;
            let mut cmd = std::process::Command::new("powershell");
            hide_console_window(&mut cmd);
            cmd.env("OMS_PICK_TITLE", &prompt);
            cmd.args(["-NoProfile", "-Sta", "-Command", script])
                .output()
        })
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| format!("无法拉起 Windows 目录选择器: {e}"))?;

        if output.status.success() {
            let p = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if !p.is_empty() {
                return Ok(Some(p));
            }
        }
        return Ok(None);
    }
    #[cfg(target_os = "linux")]
    {
        let res = tauri::async_runtime::spawn_blocking(move || -> Result<Option<String>, String> {
            let zenity_title = format!("--title={prompt}");
            match std::process::Command::new("zenity")
                .args([
                    "--file-selection",
                    "--directory",
                    &zenity_title,
                ])
                .output()
            {
                Ok(out) => {
                    if out.status.success() {
                        let p = String::from_utf8_lossy(&out.stdout).trim().to_string();
                        if !p.is_empty() {
                            return Ok(Some(p));
                        }
                    }
                    return Ok(None);
                }
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
                Err(e) => return Err(format!("调用 zenity 目录选择器失败: {e}")),
            }

            let home = ohmyskills_core::catalog::dirs_home();
            match std::process::Command::new("kdialog")
                .args([
                    "--getexistingdirectory",
                    &home.to_string_lossy(),
                    "--title",
                    &prompt,
                ])
                .output()
            {
                Ok(out) => {
                    if out.status.success() {
                        let p = String::from_utf8_lossy(&out.stdout).trim().to_string();
                        if !p.is_empty() {
                            return Ok(Some(p));
                        }
                    }
                    Ok(None)
                }
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => Err(
                    "未检测到系统目录选择工具（zenity 或 kdialog），请在输入框直接填写路径"
                        .to_string(),
                ),
                Err(e) => Err(format!("调用 kdialog 目录选择器失败: {e}")),
            }
        })
        .await
        .map_err(|e| e.to_string())??;
        Ok(res)
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
    {
        Ok(None)
    }
}

