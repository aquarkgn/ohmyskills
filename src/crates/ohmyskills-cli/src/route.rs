//! `ohmyskills route <query>` — rank catalog skills for a plain-language request.
//!
//! Reads the registry written by `ohmyskills scan` (`~/.ohmyskills/registry.json`,
//! same path the desktop app and the editor panels read) and scores every skill
//! with the shared [`ohmyskills_core::ranking`] implementation, so the CLI and
//! the DSH plugin `/route` endpoint always agree.

use ohmyskills_core::ranking::{score_skill, usage_multiplier};
use serde::Deserialize;
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Deserialize, Default)]
struct RegistryFile {
    #[serde(default)]
    skills: serde_json::Map<String, serde_json::Value>,
}

#[derive(Debug, Clone)]
struct Entry {
    name: String,
    description: String,
    triggers: Vec<String>,
    domain_name: String,
}

#[derive(Debug, Deserialize, Default)]
struct HistoryFile {
    #[serde(default)]
    skills: HashMap<String, HistoryRow>,
}

#[derive(Debug, Deserialize, Default)]
struct HistoryRow {
    #[serde(default)]
    count: u32,
    #[serde(default)]
    last_used: i64,
}

/// Failure modes that should not abort the whole command.
pub enum RouteOutcome {
    /// Ranked rows, most relevant first.
    Rows(Vec<(String, f64, String)>),
    /// The registry exists but has no skills yet.
    EmptyRegistry(PathBuf),
    /// No registry: the user has not run `ohmyskills scan` yet.
    MissingRegistry(PathBuf),
}

fn registry_path() -> PathBuf {
    ohmyskills_core::data_file("registry.json")
}

fn history_path() -> PathBuf {
    ohmyskills_core::data_file("history.json")
}

fn load_entries() -> Result<Vec<Entry>, PathBuf> {
    let path = registry_path();
    if !path.exists() {
        return Err(path);
    }
    let raw = fs::read_to_string(&path).map_err(|_| path.clone())?;
    let file: RegistryFile = serde_json::from_str(&raw).map_err(|_| path.clone())?;

    let mut entries = Vec::new();
    for (key, value) in &file.skills {
        let name = value
            .get("name")
            .and_then(|v| v.as_str())
            .unwrap_or(key)
            .to_string();
        let description = value
            .get("description")
            .and_then(|v| v.as_str())
            .unwrap_or_default()
            .to_string();
        let triggers: Vec<String> = value
            .get("triggers")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|t| t.as_str())
                    .map(|t| t.to_string())
                    .collect()
            })
            .unwrap_or_default();
        let domain_name = value
            .get("domain_name")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        entries.push(Entry {
            name,
            description,
            triggers,
            domain_name,
        });
    }
    Ok(entries)
}

fn load_history() -> HashMap<String, HistoryRow> {
    let path = history_path();
    fs::read_to_string(&path)
        .ok()
        .and_then(|raw| serde_json::from_str::<HistoryFile>(&raw).ok())
        .map(|f| f.skills)
        .unwrap_or_default()
}

/// Rank catalog entries for `query`.
pub fn route(query: &str, limit: usize) -> RouteOutcome {
    let entries = match load_entries() {
        Ok(entries) if entries.is_empty() => return RouteOutcome::EmptyRegistry(registry_path()),
        Ok(entries) => entries,
        Err(path) => return RouteOutcome::MissingRegistry(path),
    };

    let history = load_history();
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);

    let mut rows: Vec<(String, f64, String)> = entries
        .iter()
        .map(|entry| {
            let trigger_refs: Vec<&str> = entry.triggers.iter().map(|t| t.as_str()).collect();
            let (base, reason) = score_skill(&entry.name, &trigger_refs, &entry.description, query);
            let multiplier = history
                .get(&entry.name)
                .map(|h| usage_multiplier(h.count, h.last_used, now))
                .unwrap_or(1.0);
            let label = if entry.domain_name.is_empty() {
                entry.name.clone()
            } else {
                format!("{} [{}]", entry.name, entry.domain_name)
            };
            let weighted_reason = if multiplier > 1.05 {
                format!("{} (历史使用加权 ×{:.2})", reason, multiplier)
            } else {
                reason
            };
            (label, base * multiplier, weighted_reason)
        })
        .filter(|(_, score, _)| *score > 0.0)
        .collect();

    rows.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal).then_with(|| a.2.cmp(&b.2)));
    rows.truncate(limit);
    RouteOutcome::Rows(rows)
}

/// CLI entry: print the ranking, or a clear hint when the registry is missing.
pub fn run(query: &str, limit: usize) -> i32 {
    if query.trim().is_empty() {
        eprintln!("用法: ohmyskills route \"<大白话需求>\" [--limit N]");
        return 2;
    }
    match route(query, limit) {
        RouteOutcome::Rows(rows) if rows.is_empty() => {
            println!("没有命中技能：{}", ohmyskills_core::explain_no_match(query));
            0
        }
        RouteOutcome::Rows(rows) => {
            println!("查询: {}\n", query.trim());
            for (index, (label, score, reason)) in rows.iter().enumerate() {
                println!("{}. {:<28} {:.2}", index + 1, label, score);
                if !reason.is_empty() {
                    println!("   {}", reason);
                }
            }
            0
        }
        RouteOutcome::EmptyRegistry(path) => {
            println!("技能索引为空：{}", path.display());
            println!("先运行 `ohmyskills scan` 扫描 ~/Skills/catalog 后再试。");
            1
        }
        RouteOutcome::MissingRegistry(path) => {
            println!("还没找到技能索引：{}", path.display());
            println!("先运行 `ohmyskills scan` 生成索引后再试。");
            1
        }
    }
}
