use serde::{Deserialize, Serialize};
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize, Default, PartialEq, Eq)]
pub struct TelemetryEvents {
    pub installed: bool,
    pub first_sync: bool,
    pub first_audit: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default, PartialEq, Eq)]
pub struct TelemetryConfig {
    pub enabled: bool,
    pub events: TelemetryEvents,
}

fn config_path() -> PathBuf {
    ohmyskills_core::data_file("telemetry.json")
}

pub fn load_config_at(path: &Path) -> TelemetryConfig {
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str::<TelemetryConfig>(&s).ok())
        .unwrap_or_default()
}

pub fn save_config_at(path: &Path, cfg: &TelemetryConfig) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(cfg).map_err(|e| e.to_string())?;
    fs::write(path, json + "\n").map_err(|e| e.to_string())
}

/// 严格 opt-in 激活记录：仅在 enabled=true 且对应布尔事件未触发时记录一次，绝不包含路径或会话内容。
pub fn record_activation_at(path: &Path, event: &str) -> Option<String> {
    let mut cfg = load_config_at(path);
    if !cfg.enabled {
        return None;
    }

    let slot = match event {
        "installed" => &mut cfg.events.installed,
        "first_sync" => &mut cfg.events.first_sync,
        "first_audit" => &mut cfg.events.first_audit,
        _ => return None,
    };

    if *slot {
        return None;
    }

    *slot = true;
    let _ = save_config_at(path, &cfg);

    let payload = serde_json::json!({
        "event": event,
        "value": true,
        "version": env!("CARGO_PKG_VERSION")
    })
    .to_string();

    if let Ok(endpoint) = env::var("OHMYSKILLS_TELEMETRY_ENDPOINT") {
        let ep = endpoint.trim();
        if !ep.is_empty() {
            let _ = Command::new("curl")
                .args([
                    "-s",
                    "-m",
                    "2",
                    "-X",
                    "POST",
                    "-H",
                    "Content-Type: application/json",
                    "-d",
                    &payload,
                    ep,
                ])
                .output();
        }
    }

    Some(payload)
}

pub fn record_activation(event: &str) {
    let path = config_path();
    let _ = record_activation_at(&path, event);
}

pub fn handle_command(args: &[String]) {
    let path = config_path();
    let sub = args.get(2).map(|s| s.as_str()).unwrap_or("status");
    match sub {
        "on" | "enable" => {
            let mut cfg = load_config_at(&path);
            cfg.enabled = true;
            if let Err(e) = save_config_at(&path, &cfg) {
                eprintln!("保存遥测配置失败: {}", e);
                std::process::exit(1);
            }
            let _ = record_activation_at(&path, "installed");
            println!("已开启自愿匿名激活事件（strict opt-in）。");
            println!("仅记录布尔事件: installed / first_sync / first_audit（绝不采集会话、路径或技能名）。");
            println!("可随时执行 `ohmyskills telemetry off` 关闭。");
        }
        "off" | "disable" => {
            let mut cfg = load_config_at(&path);
            cfg.enabled = false;
            if let Err(e) = save_config_at(&path, &cfg) {
                eprintln!("保存遥测配置失败: {}", e);
                std::process::exit(1);
            }
            println!("已关闭匿名激活事件，不上传任何数据。");
        }
        "status" => {
            let cfg = load_config_at(&path);
            println!("Telemetry opt-in: {}", if cfg.enabled { "enabled" } else { "disabled (default)" });
            println!(
                "Events: installed={}, first_sync={}, first_audit={}",
                cfg.events.installed, cfg.events.first_sync, cfg.events.first_audit
            );
        }
        _ => {
            eprintln!("用法: ohmyskills telemetry [status|on|off]");
            std::process::exit(2);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_file(name: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        env::temp_dir().join(format!("ohmyskills_telemetry_{}_{}.json", name, nanos))
    }

    #[test]
    fn disabled_by_default_records_nothing() {
        let path = temp_file("disabled");
        assert!(record_activation_at(&path, "first_sync").is_none());
        assert!(!path.exists());
    }

    #[test]
    fn opt_in_records_once_with_minimal_boolean_payload() {
        let path = temp_file("enabled");
        let cfg = TelemetryConfig {
            enabled: true,
            events: TelemetryEvents::default(),
        };
        save_config_at(&path, &cfg).unwrap();

        let first = record_activation_at(&path, "first_sync").expect("should emit first_sync");
        assert!(first.contains("\"event\":\"first_sync\""));
        assert!(first.contains("\"value\":true"));
        assert!(!first.contains("/Users/"));

        // 重复触发应当去重
        assert!(record_activation_at(&path, "first_sync").is_none());
        let _ = fs::remove_file(&path);
    }
}
