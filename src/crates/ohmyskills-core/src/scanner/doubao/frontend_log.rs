use super::{
    is_valid_doubao_title,
    parse_json_i64, parse_json_id, stable_hash, valid_unix_ts, DoubaoConvTitle,
    DoubaoMessageRecord,
};
use super::workspace::extract_doubao_message_text;
use crate::catalog::dirs_home;
use crate::scanner::normalize_session_title;
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::fs::{self, File};
use std::io::{BufRead, BufReader};
use std::path::PathBuf;

#[derive(Debug)]
pub(crate) enum FrontendLogEvent {
    ConvInfo {
        conversation_id: String,
        title: String,
        last_time: i64,
    },
    Deleted(Vec<String>),
    Message(DoubaoMessageRecord),
}


pub(crate) fn parse_conversation_info_obj(ci: &Value) -> Option<FrontendLogEvent> {
    let cid = ci.get("conversation_id").and_then(parse_json_id)?;
    let conv_status = ci
        .get("conversation_status")
        .and_then(parse_json_i64)
        .unwrap_or(0);
    let status = ci.get("status").and_then(parse_json_i64).unwrap_or(0);
    if conv_status == 8 || status == 8 {
        return Some(FrontendLogEvent::Deleted(vec![cid]));
    }
    let name_raw = ci.get("name").and_then(|v| v.as_str()).unwrap_or("");
    let title = normalize_session_title(name_raw);
    if title.is_empty() || !is_valid_doubao_title(&title) {
        return None;
    }
    let ct = ci
        .get("create_time")
        .and_then(parse_json_i64)
        .map(valid_unix_ts)
        .unwrap_or(0);
    let ut = ci
        .get("update_time")
        .and_then(parse_json_i64)
        .map(valid_unix_ts)
        .unwrap_or(0);
    let ver = ci
        .get("version")
        .and_then(parse_json_i64)
        .map(valid_unix_ts)
        .unwrap_or(0);
    let last_time = [ct, ut, ver].into_iter().max().unwrap_or(0);
    Some(FrontendLogEvent::ConvInfo {
        conversation_id: cid,
        title,
        last_time,
    })
}

pub(crate) fn parse_doubao_frontend_log_line(line: &str) -> Option<FrontendLogEvent> {
    let has_status_change = line.contains("\"conversation_status_change_notify\"");
    let has_conv = line.contains("\"update_conv_info_notify\"");
    let has_conv_info = line.contains("\"conversation_info\"");
    let has_msg = line.contains("\"new_message_notify\"");
    if !has_status_change && !has_conv && !has_conv_info && !has_msg {
        return None;
    }
    let start = line.find('{')?;
    let mut de = serde_json::Deserializer::from_str(&line[start..]).into_iter::<Value>();
    let obj = de.next()?.ok()?;

    if has_status_change {
        if let Some(scn) = obj.get("conversation_status_change_notify") {
            let status = scn.get("status").and_then(parse_json_i64).unwrap_or(0);
            if status == 8 {
                let mut deleted = Vec::new();
                if let Some(list) = scn.get("conversation_list").and_then(|v| v.as_array()) {
                    for item in list {
                        if let Some(cid) = item.get("conversation_id").and_then(parse_json_id) {
                            deleted.push(cid);
                        }
                    }
                }
                if !deleted.is_empty() {
                    return Some(FrontendLogEvent::Deleted(deleted));
                }
            }
            return None;
        }
    }

    if has_conv {
        if let Some(ci) = obj
            .get("update_conv_info_notify")
            .and_then(|n| n.get("conversation_info"))
        {
            return parse_conversation_info_obj(ci);
        }
    }

    if has_conv_info {
        if let Some(meta_ci) = obj.get("meta").and_then(|m| m.get("conversation_info")) {
            if let Some(s) = meta_ci.as_str() {
                if let Ok(parsed_ci) = serde_json::from_str::<Value>(s) {
                    return parse_conversation_info_obj(&parsed_ci);
                }
            } else if meta_ci.is_object() {
                return parse_conversation_info_obj(meta_ci);
            }
        }
    }

    if has_msg {
        if let Some(msg) = obj
            .get("new_message_notify")
            .and_then(|n| n.get("message"))
        {
            let cid = msg.get("conversation_id").and_then(parse_json_id)?;
            let mid = msg
                .get("message_id")
                .and_then(parse_json_id)
                .unwrap_or_default();
            let user_type = msg
                .get("user_type")
                .and_then(|v| {
                    v.as_str()
                        .map(|s| s.to_string())
                        .or_else(|| v.as_i64().map(|i| i.to_string()))
                })
                .unwrap_or_default();
            let ts = msg
                .get("create_time")
                .and_then(parse_json_i64)
                .map(valid_unix_ts)
                .unwrap_or(0);
            let text = extract_doubao_message_text(msg);
            if text.is_empty() {
                return None;
            }
            return Some(FrontendLogEvent::Message(DoubaoMessageRecord {
                conversation_id: cid,
                message_id: mid,
                user_type,
                timestamp: ts,
                text,
                source_app: None,
            }));
        }
    }

    None
}

pub(crate) fn candidate_doubao_log_sources() -> Vec<(PathBuf, &'static str)> {
    let home = dirs_home();
    #[allow(unused_mut)]
    let mut dirs = vec![
        (
            home.join("Library")
                .join("Application Support")
                .join("Doubao")
                .join("sdk_storage")
                .join("log"),
            "doubao",
        ),
        (
            home.join("Library")
                .join("Application Support")
                .join("DoubaoWork")
                .join("sdk_storage")
                .join("log"),
            "doubaowork",
        ),
    ];
    #[cfg(target_os = "windows")]
    {
        for (tpl, src) in [
            ("%LOCALAPPDATA%/Doubao/User Data/sdk_storage/log", "doubao"),
            ("%LOCALAPPDATA%/Doubao/sdk_storage/log", "doubao"),
            ("%APPDATA%/Doubao/sdk_storage/log", "doubao"),
            ("%LOCALAPPDATA%/DoubaoWork/User Data/sdk_storage/log", "doubaowork"),
            ("%LOCALAPPDATA%/DoubaoWork/sdk_storage/log", "doubaowork"),
            ("%APPDATA%/DoubaoWork/sdk_storage/log", "doubaowork"),
        ] {
            dirs.push((crate::paths::resolve_platform_path(tpl), src));
        }
    }
    #[cfg(target_os = "linux")]
    {
        for (tpl, src) in [
            ("$XDG_CONFIG_HOME/Doubao/sdk_storage/log", "doubao"),
            ("~/.config/Doubao/sdk_storage/log", "doubao"),
            ("$XDG_CONFIG_HOME/DoubaoWork/sdk_storage/log", "doubaowork"),
            ("~/.config/DoubaoWork/sdk_storage/log", "doubaowork"),
        ] {
            dirs.push((crate::paths::resolve_platform_path(tpl), src));
        }
    }
    dirs
}

pub(crate) fn candidate_doubao_log_dirs() -> Vec<PathBuf> {
    candidate_doubao_log_sources()
        .into_iter()
        .map(|(p, _)| p)
        .collect()
}

pub(crate) fn scan_doubao_frontend_logs(
    log_sources: &[(PathBuf, &'static str)],
    conv_titles: &mut HashMap<String, DoubaoConvTitle>,
    messages_by_conv: &mut HashMap<String, Vec<DoubaoMessageRecord>>,
    deleted_cids: &mut HashSet<String>,
) {
    let mut seen_msg_ids: HashSet<(String, String)> = HashSet::new();
    let mut seen_dirs: HashSet<PathBuf> = HashSet::new();

    for (dir, source_app) in log_sources {
        if !seen_dirs.insert(dir.clone()) || !dir.is_dir() {
            continue;
        }
        let Ok(entries) = fs::read_dir(dir) else {
            continue;
        };
        let mut log_files: Vec<PathBuf> = entries
            .flatten()
            .map(|e| e.path())
            .filter(|p| {
                let name = p.file_name().and_then(|s| s.to_str()).unwrap_or("");
                name.starts_with("saman_frontend_") && name.ends_with(".log")
            })
            .collect();
        log_files.sort();

        for path in log_files {
            let Ok(file) = File::open(&path) else {
                continue;
            };
            let reader = BufReader::new(file);
            for line in reader.lines().map_while(Result::ok) {
                if !line.contains("conversation_status_change_notify")
                    && !line.contains("update_conv_info_notify")
                    && !line.contains("conversation_info")
                    && !line.contains("new_message_notify")
                {
                    continue;
                }
                let Some(ev) = parse_doubao_frontend_log_line(&line) else {
                    continue;
                };
                match ev {
                    FrontendLogEvent::Deleted(cids) => {
                        for cid in cids {
                            deleted_cids.insert(cid);
                        }
                    }
                    FrontendLogEvent::ConvInfo {
                        conversation_id,
                        title,
                        last_time,
                    } => {
                        conv_titles
                            .entry(conversation_id)
                            .and_modify(|e| {
                                if last_time > e.last_time {
                                    e.title = title.clone();
                                    e.last_time = last_time;
                                    e.source_app = Some((*source_app).to_string());
                                } else if last_time == e.last_time {
                                    if !title.is_empty() {
                                        e.title = title.clone();
                                    }
                                    if e.source_app.is_none() {
                                        e.source_app = Some((*source_app).to_string());
                                    }
                                }
                            })
                            .or_insert(DoubaoConvTitle {
                                title,
                                last_time,
                                source_app: Some((*source_app).to_string()),
                            });
                    }
                    FrontendLogEvent::Message(mut msg) => {
                        if msg.timestamp == 0 {
                            continue;
                        }
                        msg.source_app = Some((*source_app).to_string());
                        let dedup_key = if !msg.message_id.is_empty() {
                            (msg.conversation_id.clone(), msg.message_id.clone())
                        } else {
                            (
                                msg.conversation_id.clone(),
                                format!("{}-{}", msg.timestamp, stable_hash(&msg.text)),
                            )
                        };
                        if !seen_msg_ids.insert(dedup_key) {
                            continue;
                        }
                        messages_by_conv
                            .entry(msg.conversation_id.clone())
                            .or_default()
                            .push(msg);
                    }
                }
            }
        }
    }
}

