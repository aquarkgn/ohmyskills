use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::{derive_session_title, format_unix_timestamp, normalize_session_title};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::fs::{self, File};
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

const MAX_SNAPPY_OUT_BYTES: usize = 30 * 1024 * 1024;

#[derive(Debug, Clone)]
struct DoubaoConvTitle {
    title: String,
    last_time: i64,
    source_app: Option<String>,
}

#[derive(Debug, Clone)]
struct DoubaoMessageRecord {
    conversation_id: String,
    message_id: String,
    user_type: String,
    timestamp: i64,
    text: String,
    source_app: Option<String>,
}

#[derive(Debug)]
enum FrontendLogEvent {
    ConvInfo {
        conversation_id: String,
        title: String,
        last_time: i64,
    },
    Deleted(Vec<String>),
    Message(DoubaoMessageRecord),
}

fn file_mtime_unix(path: &Path) -> i64 {
    fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

fn normalize_unix_ts(raw: i64) -> i64 {
    if raw > 1_000_000_000_000_000 {
        raw / 1_000_000
    } else if raw > 1_000_000_000_000 {
        raw / 1_000
    } else {
        raw
    }
}

fn valid_unix_ts(raw: i64) -> i64 {
    let t = normalize_unix_ts(raw);
    if t > 1_600_000_000 && t < 2_000_000_000 {
        t
    } else {
        0
    }
}

fn parse_json_i64(val: &Value) -> Option<i64> {
    val.as_i64()
        .or_else(|| val.as_u64().map(|u| u as i64))
        .or_else(|| val.as_str().and_then(|s| s.trim().parse::<i64>().ok()))
}

fn parse_json_id(val: &Value) -> Option<String> {
    if let Some(s) = val.as_str() {
        let t = s.trim();
        if !t.is_empty() {
            return Some(t.to_string());
        }
    }
    if let Some(u) = val.as_u64() {
        return Some(u.to_string());
    }
    if let Some(i) = val.as_i64() {
        if i > 0 {
            return Some(i.to_string());
        }
    }
    None
}

fn match_doubao_skills(text: &str, known_skills: &HashSet<String>) -> Vec<String> {
    let mut matched = Vec::new();
    let lower = text.to_lowercase();
    for skill in known_skills {
        let lower_skill = skill.to_lowercase();
        let slash = format!("/{}", lower_skill);
        let at_skill = format!("@{}", lower_skill);
        let skill_path = format!("skills/{}/", lower_skill);
        if lower.contains(&slash)
            || lower.contains(&at_skill)
            || lower.contains(&skill_path)
            || text.contains(skill.as_str())
        {
            matched.push(skill.clone());
        }
    }
    matched
}

fn is_valid_doubao_title(s: &str) -> bool {
    let trimmed = s.trim();
    if trimmed.chars().count() < 3 || trimmed.chars().count() > 48 {
        return false;
    }
    let ignored = [
        "豆包",
        "新对话",
        "温柔桃子（升级版）",
        "环境默认用户目录",
        "豆包 2.1 Auto",
        "豆包 2.2 Turbo",
        "Kimi K3.1 Pro",
        "Qwen 4 Max",
        "中文",
        "服务通知",
        "前台与后台页面",
        "技能源目录配置",
        "快速",
        "中",
        "低",
        "高",
    ];
    if ignored.contains(&trimmed) {
        return false;
    }
    let mut cjk_or_ascii_word = 0usize;
    for ch in trimmed.chars() {
        let code = ch as u32;
        if ch.is_control()
            || (0xE000..=0xF8FF).contains(&code)
            || (0x0E00..=0x1FFF).contains(&code)
        {
            return false;
        }
        // Reject corrupted Hangul / rare CJK compatibility blocks produced by non-text bytes
        if (0xAC00..=0xD7AF).contains(&code) || (0x3400..=0x4DBF).contains(&code) {
            return false;
        }
        if ('\u{4e00}'..='\u{9fff}').contains(&ch) || ch.is_ascii_alphanumeric() {
            cjk_or_ascii_word += 1;
        }
    }
    cjk_or_ascii_word >= 2
}

fn is_draft_workspace_file(stem: &str, trimmed_content: &str) -> bool {
    if trimmed_content.chars().count() < 30 {
        return true;
    }
    let lower = stem.trim().to_lowercase();
    let draft_names = ["confirm", "test", "draft", "untitled", "temp", "tmp", "demo", "note"];
    if draft_names.iter().any(|d| lower == *d || lower.starts_with(d) && lower[d.len()..].chars().all(|c| c.is_ascii_digit() || c == '_' || c == '-')) {
        return true;
    }
    let has_cjk = stem.chars().any(|c| ('\u{4e00}'..='\u{9fff}').contains(&c));
    if !has_cjk && stem.trim().len() <= 8 {
        return true;
    }
    false
}

fn scan_doubao_chat_workspace(
    chats_root: &Path,
    covered_titles: &HashSet<String>,
    known_skills: &HashSet<String>,
    results: &mut Vec<SessionInvocation>,
) {
    if !chats_root.exists() || !chats_root.is_dir() {
        return;
    }
    let date_entries = match fs::read_dir(chats_root) {
        Ok(e) => e,
        Err(_) => return,
    };

    for date_entry in date_entries.flatten() {
        let date_dir = date_entry.path();
        if !date_dir.is_dir() {
            continue;
        }
        let date_name = date_dir
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("")
            .to_string();
        let chat_entries = match fs::read_dir(&date_dir) {
            Ok(e) => e,
            Err(_) => continue,
        };
        for chat_entry in chat_entries.flatten() {
            let chat_dir = chat_entry.path();
            if !chat_dir.is_dir() {
                continue;
            }
            let chat_name = chat_dir
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("chat")
                .to_string();
            collect_doubao_workspace_files(
                &chat_dir,
                &format!("doubao-ws-{}-{}", date_name, chat_name),
                &date_name,
                covered_titles,
                known_skills,
                results,
            );
        }
    }
}

fn collect_doubao_workspace_files(
    dir: &Path,
    session_id: &str,
    date_label: &str,
    covered_titles: &HashSet<String>,
    known_skills: &HashSet<String>,
    results: &mut Vec<SessionInvocation>,
) {
    let entries = match fs::read_dir(dir) {
        Ok(e) => e,
        Err(_) => return,
    };
    let mut files: Vec<PathBuf> = Vec::new();
    for entry in entries.flatten() {
        let p = entry.path();
        if p.is_dir() {
            collect_doubao_workspace_files(
                &p,
                session_id,
                date_label,
                covered_titles,
                known_skills,
                results,
            );
        } else if p.is_file() {
            let ext = p
                .extension()
                .and_then(|e| e.to_str())
                .map(|s| s.to_lowercase())
                .unwrap_or_default();
            if matches!(ext.as_str(), "md" | "txt") {
                files.push(p);
            }
        }
    }

    for file_path in files {
        let Ok(content) = fs::read_to_string(&file_path) else {
            continue;
        };
        let trimmed = content.trim();
        if trimmed.is_empty() {
            continue;
        }
        let stem = file_path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("doubao-chat");
        if is_draft_workspace_file(stem, trimmed) {
            continue;
        }
        let ts = file_mtime_unix(&file_path);
        let formatted_time = format_unix_timestamp(ts);
        let title = derive_session_title(
            Some(stem),
            &format!("豆包会话 ({}) {}", date_label, stem),
        );
        if covered_titles.contains(&title) {
            continue;
        }
        let snippet: String = trimmed.lines().take(3).collect::<Vec<&str>>().join(" ");
        let prompt_snippet: String = snippet.chars().take(140).collect();
        let response: String = trimmed.chars().take(12000).collect();
        let matched = match_doubao_skills(&format!("{}\n{}", stem, trimmed), known_skills);
        let per_file_session = format!("{}-{}", session_id, stem);

        if matched.is_empty() {
            results.push(SessionInvocation {
                id: format!("doubao-{}-{}", per_file_session, ts),
                editor: "doubao".to_string(),
                session_id: per_file_session,
                session_title: title,
                timestamp: ts,
                formatted_time,
                user_input: format!("豆包会话产出文档：{}", stem),
                matched_skill: String::new(),
                prompt_snippet,
                assistant_response: response,
                images: Vec::new(),
                source_app: None,
            });
        } else {
            for skill in matched {
                results.push(SessionInvocation {
                    id: format!("doubao-{}-{}-{}", per_file_session, skill, ts),
                    editor: "doubao".to_string(),
                    session_id: per_file_session.clone(),
                    session_title: title.clone(),
                    timestamp: ts,
                    formatted_time: formatted_time.clone(),
                    user_input: format!("豆包会话产出文档：{}", stem),
                    matched_skill: skill,
                    prompt_snippet: prompt_snippet.clone(),
                    assistant_response: response.clone(),
                    images: Vec::new(),
                    source_app: None,
                });
            }
        }
    }
}

fn collect_text_blocks(val: &Value, out: &mut Vec<String>) {
    match val {
        Value::Array(arr) => {
            for item in arr {
                collect_text_blocks(item, out);
            }
        }
        Value::Object(map) => {
            if let Some(tb) = map.get("text_block").and_then(|v| v.as_object()) {
                if let Some(t) = tb.get("text").and_then(|v| v.as_str()) {
                    let trimmed = t.trim();
                    if !trimmed.is_empty() {
                        out.push(trimmed.to_string());
                    }
                }
            }
            if let Some(content) = map.get("content") {
                if let Some(s) = content.as_str() {
                    if let Ok(parsed) = serde_json::from_str::<Value>(s) {
                        collect_text_blocks(&parsed, out);
                    }
                } else {
                    collect_text_blocks(content, out);
                }
            }
        }
        _ => {}
    }
}

fn extract_doubao_message_text(msg: &Value) -> String {
    let mut texts = Vec::new();
    if let Some(content) = msg.get("content") {
        if let Some(s) = content.as_str() {
            let trimmed = s.trim();
            if let Ok(parsed) = serde_json::from_str::<Value>(trimmed) {
                collect_text_blocks(&parsed, &mut texts);
            } else if !trimmed.is_empty() && !trimmed.starts_with('{') && !trimmed.starts_with('[') {
                texts.push(trimmed.to_string());
            }
        } else {
            collect_text_blocks(content, &mut texts);
        }
    }
    if texts.is_empty() {
        if let Some(brief) = msg.get("brief").and_then(|v| v.as_str()) {
            let t = brief.trim();
            if !t.is_empty() {
                texts.push(t.to_string());
            }
        }
    }
    texts.join("\n").trim().to_string()
}

fn parse_conversation_info_obj(ci: &Value) -> Option<FrontendLogEvent> {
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

fn parse_doubao_frontend_log_line(line: &str) -> Option<FrontendLogEvent> {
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

fn scan_doubao_frontend_logs(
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
            for line in reader.lines().flatten() {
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

fn read_varint(buf: &[u8], mut pos: usize) -> Option<(u64, usize)> {
    let mut val = 0u64;
    let mut shift = 0u32;
    while pos < buf.len() && shift < 64 {
        let b = buf[pos];
        pos += 1;
        val |= ((b & 0x7f) as u64) << shift;
        if b & 0x80 == 0 {
            return Some((val, pos));
        }
        shift += 7;
    }
    None
}

/// 纯 Rust Snappy 块解压（用于解压 LevelDB SSTable `.ldb` 数据块）
pub fn snappy_uncompress(input: &[u8]) -> Option<Vec<u8>> {
    let (ulen_u64, mut i) = read_varint(input, 0)?;
    let ulen = usize::try_from(ulen_u64).ok()?;
    if ulen > MAX_SNAPPY_OUT_BYTES {
        return None;
    }
    let mut out = Vec::with_capacity(ulen.min(1024 * 1024));
    let n = input.len();
    while i < n {
        let tag = input[i];
        i += 1;
        match tag & 0x03 {
            0 => {
                // Literal
                let l = (tag >> 2) as usize;
                let len = if l < 60 {
                    l + 1
                } else {
                    let nb = l - 59;
                    if i + nb > n || nb > 4 {
                        return None;
                    }
                    let mut v = 0usize;
                    for b_idx in 0..nb {
                        v |= (input[i + b_idx] as usize) << (b_idx * 8);
                    }
                    i += nb;
                    v + 1
                };
                if i + len > n || out.len().saturating_add(len) > MAX_SNAPPY_OUT_BYTES {
                    return None;
                }
                out.extend_from_slice(&input[i..i + len]);
                i += len;
            }
            1 => {
                // Copy with 1-byte offset
                if i >= n {
                    return None;
                }
                let len = (((tag >> 2) & 0x07) as usize) + 4;
                let offset = (((tag >> 5) as usize) << 8) | (input[i] as usize);
                i += 1;
                if offset == 0 || offset > out.len() || out.len().saturating_add(len) > MAX_SNAPPY_OUT_BYTES {
                    return None;
                }
                for _ in 0..len {
                    let b = out[out.len() - offset];
                    out.push(b);
                }
            }
            2 => {
                // Copy with 2-byte offset
                if i + 2 > n {
                    return None;
                }
                let len = ((tag >> 2) as usize) + 1;
                let offset = u16::from_le_bytes([input[i], input[i + 1]]) as usize;
                i += 2;
                if offset == 0 || offset > out.len() || out.len().saturating_add(len) > MAX_SNAPPY_OUT_BYTES {
                    return None;
                }
                for _ in 0..len {
                    let b = out[out.len() - offset];
                    out.push(b);
                }
            }
            _ => {
                // Copy with 4-byte offset
                if i + 4 > n {
                    return None;
                }
                let len = ((tag >> 2) as usize) + 1;
                let offset =
                    u32::from_le_bytes([input[i], input[i + 1], input[i + 2], input[i + 3]])
                        as usize;
                i += 4;
                if offset == 0 || offset > out.len() || out.len().saturating_add(len) > MAX_SNAPPY_OUT_BYTES {
                    return None;
                }
                for _ in 0..len {
                    let b = out[out.len() - offset];
                    out.push(b);
                }
            }
        }
    }
    if out.len() != ulen {
        return None;
    }
    Some(out)
}

fn read_ldb_block(raw: &[u8], offset: usize, size: usize) -> Option<Vec<u8>> {
    if offset.checked_add(size)?.checked_add(1)? > raw.len() {
        return None;
    }
    let blk = &raw[offset..offset + size];
    let ctype = raw[offset + size];
    match ctype {
        0 => Some(blk.to_vec()),
        1 => snappy_uncompress(blk),
        _ => None,
    }
}

fn extract_ldb_data_blocks(path: &Path) -> Vec<Vec<u8>> {
    let mut blocks = Vec::new();
    let Ok(raw) = fs::read(path) else {
        return blocks;
    };
    if raw.len() < 48 {
        return blocks;
    }
    let footer = &raw[raw.len() - 48..];
    // metaindex handle (skip offset, size)
    let Some((_, p1)) = read_varint(footer, 0) else {
        return blocks;
    };
    let Some((_, p1)) = read_varint(footer, p1) else {
        return blocks;
    };
    // index handle
    let Some((idx_off, p2)) = read_varint(footer, p1) else {
        return blocks;
    };
    let Some((idx_sz, _)) = read_varint(footer, p2) else {
        return blocks;
    };
    let Some(idx_blk) = read_ldb_block(&raw, idx_off as usize, idx_sz as usize) else {
        return blocks;
    };
    if idx_blk.len() < 4 {
        return blocks;
    }
    let num_restarts = u32::from_le_bytes([
        idx_blk[idx_blk.len() - 4],
        idx_blk[idx_blk.len() - 3],
        idx_blk[idx_blk.len() - 2],
        idx_blk[idx_blk.len() - 1],
    ]) as usize;
    let footer_bytes = 4usize.saturating_add(num_restarts.saturating_mul(4));
    if footer_bytes > idx_blk.len() {
        return blocks;
    }
    let limit = idx_blk.len() - footer_bytes;
    let mut p = 0usize;
    while p < limit {
        let Some((_, p_next)) = read_varint(&idx_blk, p) else {
            break;
        };
        let Some((non_shared, p_next)) = read_varint(&idx_blk, p_next) else {
            break;
        };
        let Some((vlen, p_next)) = read_varint(&idx_blk, p_next) else {
            break;
        };
        let Some(val_start) = p_next.checked_add(non_shared as usize) else {
            break;
        };
        let Some(val_end) = val_start.checked_add(vlen as usize) else {
            break;
        };
        if val_end > limit {
            break;
        }
        let val = &idx_blk[val_start..val_end];
        p = val_end;
        if let Some((boff, vp)) = read_varint(val, 0) {
            if let Some((bsz, _)) = read_varint(val, vp) {
                if let Some(dblk) = read_ldb_block(&raw, boff as usize, bsz as usize) {
                    blocks.push(dblk);
                }
            }
        }
    }
    blocks
}

fn find_subslice(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    if needle.is_empty() || needle.len() > haystack.len() {
        return None;
    }
    haystack.windows(needle.len()).position(|w| w == needle)
}

fn parse_writebatch_kvs(rec: &[u8]) -> Vec<(Vec<u8>, Vec<u8>)> {
    let mut kvs = Vec::new();
    if rec.len() < 12 {
        return kvs;
    }
    let count = u32::from_le_bytes([rec[8], rec[9], rec[10], rec[11]]) as usize;
    if count == 0 || count > 100_000 {
        return kvs;
    }
    let mut p = 12usize;
    for _ in 0..count {
        if p >= rec.len() {
            break;
        }
        let tag = rec[p];
        p += 1;
        match tag {
            1 => {
                // Put
                let Some((klen, next_p)) = read_varint(rec, p) else {
                    break;
                };
                let Ok(klen) = usize::try_from(klen) else {
                    break;
                };
                let Some(kend) = next_p.checked_add(klen) else {
                    break;
                };
                if kend > rec.len() {
                    break;
                }
                let k = rec[next_p..kend].to_vec();
                let Some((vlen, next_p)) = read_varint(rec, kend) else {
                    break;
                };
                let Ok(vlen) = usize::try_from(vlen) else {
                    break;
                };
                let Some(vend) = next_p.checked_add(vlen) else {
                    break;
                };
                if vend > rec.len() {
                    break;
                }
                let v = rec[next_p..vend].to_vec();
                p = vend;
                kvs.push((k, v));
            }
            0 => {
                // Delete
                let Some((klen, next_p)) = read_varint(rec, p) else {
                    break;
                };
                let Ok(klen) = usize::try_from(klen) else {
                    break;
                };
                let Some(kend) = next_p.checked_add(klen) else {
                    break;
                };
                if kend > rec.len() {
                    break;
                }
                p = kend;
            }
            _ => break,
        }
    }
    kvs
}

fn extract_wal_kvs(path: &Path) -> Vec<(Vec<u8>, Vec<u8>)> {
    let mut kvs = Vec::new();
    let Ok(raw) = fs::read(path) else {
        return kvs;
    };
    if raw.is_empty() {
        return kvs;
    }
    for rec in extract_log_records(&raw) {
        kvs.extend(parse_writebatch_kvs(&rec));
    }
    if kvs.is_empty() {
        kvs.push((Vec::new(), raw));
    }
    kvs
}

fn extract_ldb_kvs(path: &Path) -> Vec<(Vec<u8>, Vec<u8>)> {
    let mut kvs = Vec::new();
    for db in extract_ldb_data_blocks(path) {
        if db.len() < 4 {
            continue;
        }
        let num_restarts = u32::from_le_bytes([
            db[db.len() - 4],
            db[db.len() - 3],
            db[db.len() - 2],
            db[db.len() - 1],
        ]) as usize;
        let footer_bytes = 4usize.saturating_add(num_restarts.saturating_mul(4));
        if footer_bytes > db.len() {
            continue;
        }
        let limit = db.len() - footer_bytes;
        let mut p = 0usize;
        let mut prev_k: Vec<u8> = Vec::new();
        while p < limit {
            let Some((shared, p_next)) = read_varint(&db, p) else {
                break;
            };
            let Some((non_shared, p_next)) = read_varint(&db, p_next) else {
                break;
            };
            let Some((vlen, p_next)) = read_varint(&db, p_next) else {
                break;
            };
            let (Ok(shared), Ok(non_shared), Ok(vlen)) = (
                usize::try_from(shared),
                usize::try_from(non_shared),
                usize::try_from(vlen),
            ) else {
                break;
            };
            if shared > prev_k.len() {
                break;
            }
            let Some(k_end) = p_next.checked_add(non_shared) else {
                break;
            };
            let Some(v_end) = k_end.checked_add(vlen) else {
                break;
            };
            if v_end > limit {
                break;
            }
            let mut key = Vec::with_capacity(shared + non_shared);
            key.extend_from_slice(&prev_k[..shared]);
            key.extend_from_slice(&db[p_next..k_end]);
            let val = db[k_end..v_end].to_vec();
            prev_k = key.clone();
            kvs.push((key, val));
            p = v_end;
        }
    }
    kvs
}

fn decompress_idb_value(val: &[u8]) -> Option<Vec<u8>> {
    let pos = find_subslice(val, b"\xff\x11\x02")?;
    snappy_uncompress(&val[pos + 3..])
}

fn read_v8_string(buf: &[u8], mut pos: usize) -> Option<(String, usize)> {
    if pos >= buf.len() {
        return None;
    }
    if buf[pos] == 0x00 {
        pos += 1;
    }
    if pos >= buf.len() {
        return None;
    }
    let tag = buf[pos];
    pos += 1;
    match tag {
        0x22 => {
            let (ln_u64, next_pos) = read_varint(buf, pos)?;
            let ln = usize::try_from(ln_u64).ok()?;
            let end = next_pos.checked_add(ln)?;
            if ln > 256 || end > buf.len() {
                return None;
            }
            let s: String = buf[next_pos..end].iter().map(|&b| b as char).collect();
            Some((s, end))
        }
        0x63 => {
            let (ln_u64, next_pos) = read_varint(buf, pos)?;
            let ln = usize::try_from(ln_u64).ok()?;
            let end = next_pos.checked_add(ln)?;
            if ln == 0 || ln > 256 || ln % 2 != 0 || end > buf.len() {
                return None;
            }
            let units: Vec<u16> = buf[next_pos..end]
                .chunks_exact(2)
                .map(|c| u16::from_le_bytes([c[0], c[1]]))
                .collect();
            let s = String::from_utf16(&units).ok()?;
            Some((s, end))
        }
        _ => None,
    }
}

fn read_v8_timestamp(chunk: &[u8], key: &[u8]) -> i64 {
    let Some(ki) = find_subslice(chunk, key) else {
        return 0;
    };
    let tpos = ki + key.len();
    if tpos >= chunk.len() {
        return 0;
    }
    match chunk[tpos] {
        0x22 => {
            if let Some((s, _)) = read_v8_string(chunk, tpos) {
                if let Ok(v) = s.trim().parse::<i64>() {
                    return valid_unix_ts(v);
                }
            }
        }
        0x4e if tpos + 9 <= chunk.len() => {
            let val = f64::from_le_bytes([
                chunk[tpos + 1],
                chunk[tpos + 2],
                chunk[tpos + 3],
                chunk[tpos + 4],
                chunk[tpos + 5],
                chunk[tpos + 6],
                chunk[tpos + 7],
                chunk[tpos + 8],
            ]);
            if val.is_finite() && val > 1e9 && val < 1e18 {
                return valid_unix_ts(val as i64);
            }
        }
        _ => {}
    }
    0
}

fn read_v8_smi(chunk: &[u8], key: &[u8]) -> Option<i64> {
    let ki = find_subslice(chunk, key)?;
    let tpos = ki + key.len();
    if tpos + 1 < chunk.len() && chunk[tpos] == 0x49 {
        let (raw_v, _) = read_varint(chunk, tpos + 1)?;
        return Some(((raw_v >> 1) as i64) ^ -((raw_v & 1) as i64));
    }
    None
}

fn extract_log_records(raw: &[u8]) -> Vec<Vec<u8>> {
    let mut out = Vec::new();
    let mut pos = 0usize;
    let mut cur = Vec::new();
    while pos + 7 <= raw.len() {
        let block_rem = 32768 - (pos % 32768);
        if block_rem < 7 {
            pos += block_rem;
            continue;
        }
        let rlen = u16::from_le_bytes([raw[pos + 4], raw[pos + 5]]) as usize;
        let rtype = raw[pos + 6];
        pos += 7;
        if rtype == 0 || pos + rlen > raw.len() || rlen > block_rem - 7 {
            pos += block_rem.saturating_sub(7);
            continue;
        }
        let chunk = &raw[pos..pos + rlen];
        pos += rlen;
        match rtype {
            1 => out.push(chunk.to_vec()),
            2 => cur = chunk.to_vec(),
            3 => cur.extend_from_slice(chunk),
            4 => {
                cur.extend_from_slice(chunk);
                out.push(std::mem::take(&mut cur));
            }
            _ => {}
        }
    }
    if out.is_empty() && !raw.is_empty() {
        out.push(raw.to_vec());
    }
    out
}

fn extract_v8_conversations_from_bytes(
    bytes: &[u8],
    source_app: Option<&str>,
    convs: &mut HashMap<String, DoubaoConvTitle>,
    deleted_cids: &mut HashSet<String>,
) {
    let marker = b"\"\x0fconversation_id\"";
    let name_key = b"\"\x04name";
    let create_key = b"\"\x0bcreate_time";
    let update_key = b"\"\x0bupdate_time";
    let version_key = b"\"\x0cconv_version";
    let status_key = b"\"\x13conversation_status";

    let mut pos = 0usize;
    while let Some(rel) = find_subslice(&bytes[pos..], marker) {
        let idx = pos + rel;
        let after_marker = idx + marker.len();
        pos = after_marker;

        let Some((clen_u64, p)) = read_varint(bytes, after_marker) else {
            continue;
        };
        let Ok(clen) = usize::try_from(clen_u64) else {
            continue;
        };
        if !(10..=24).contains(&clen) || p.saturating_add(clen) > bytes.len() {
            continue;
        }
        let cid_bytes = &bytes[p..p + clen];
        if !cid_bytes.iter().all(|b| b.is_ascii_digit()) {
            continue;
        }
        let Ok(cid) = std::str::from_utf8(cid_bytes) else {
            continue;
        };

        let chunk_start = p + clen;
        let max_end = (chunk_start + 8000).min(bytes.len());
        let chunk_end = find_subslice(&bytes[chunk_start..max_end], marker)
            .map(|next_rel| chunk_start + next_rel)
            .unwrap_or(max_end);
        let chunk = &bytes[chunk_start..chunk_end];

        let deleted = find_subslice(chunk, b"\"\x07deletedT").is_some()
            || read_v8_smi(chunk, status_key) == Some(8);
        if deleted {
            deleted_cids.insert(cid.to_string());
            continue;
        }

        let Some(ni) = find_subslice(chunk, name_key) else {
            continue;
        };
        let Some((title_raw, _)) = read_v8_string(chunk, ni + name_key.len()) else {
            continue;
        };
        let title = normalize_session_title(&title_raw);
        if !is_valid_doubao_title(&title) {
            continue;
        }

        let ct = read_v8_timestamp(chunk, create_key);
        let ut = read_v8_timestamp(chunk, update_key);
        let cv = read_v8_timestamp(chunk, version_key);
        let last_time = [ct, ut, cv].into_iter().max().unwrap_or(0);

        convs
            .entry(cid.to_string())
            .and_modify(|existing| {
                if last_time > existing.last_time {
                    existing.title = title.clone();
                    existing.last_time = last_time;
                    if let Some(src) = source_app {
                        existing.source_app = Some(src.to_string());
                    }
                } else if last_time == existing.last_time {
                    existing.title = title.clone();
                    if existing.source_app.is_none() {
                        existing.source_app = source_app.map(|s| s.to_string());
                    }
                }
            })
            .or_insert(DoubaoConvTitle {
                title,
                last_time,
                source_app: source_app.map(|s| s.to_string()),
            });
    }
}

/// 从 Chromium IndexedDB `.log` WAL 中解压 WriteBatch / Snappy 信封并按真实 `conversation_id` 提取会话标题与时间戳。
pub fn scan_doubao_indexeddb_log(
    log_path: &Path,
    known_skills: &HashSet<String>,
) -> Vec<SessionInvocation> {
    let path_lower = log_path.to_string_lossy().to_lowercase();
    let source_app = if path_lower.contains("doubaowork") {
        "doubaowork"
    } else {
        "doubao"
    };
    let mut convs: HashMap<String, DoubaoConvTitle> = HashMap::new();
    let mut deleted_cids: HashSet<String> = HashSet::new();
    for (_, val) in extract_wal_kvs(log_path) {
        if let Some(dec) = decompress_idb_value(&val) {
            extract_v8_conversations_from_bytes(&dec, Some(source_app), &mut convs, &mut deleted_cids);
        } else {
            extract_v8_conversations_from_bytes(&val, Some(source_app), &mut convs, &mut deleted_cids);
        }
    }
    let mut out = Vec::new();
    let mut sorted_cids: Vec<String> = convs.keys().cloned().collect();
    sorted_cids.sort();
    for cid in sorted_cids {
        if deleted_cids.contains(&cid) {
            continue;
        }
        let Some(entry) = convs.get(&cid) else {
            continue;
        };
        if entry.last_time <= 0 {
            continue;
        }
        push_doubao_title_only_invocation(
            &cid,
            &entry.title,
            entry.last_time,
            entry.source_app.as_deref(),
            known_skills,
            &mut out,
        );
    }
    out
}

fn push_doubao_title_only_invocation(
    cid: &str,
    title: &str,
    ts: i64,
    source_app: Option<&str>,
    known_skills: &HashSet<String>,
    out: &mut Vec<SessionInvocation>,
) {
    let formatted_time = format_unix_timestamp(ts);
    let matched = match_doubao_skills(title, known_skills);
    let src = source_app.map(|s| s.to_string());
    if matched.is_empty() {
        out.push(SessionInvocation {
            id: format!("doubao-idb-{}-{}", cid, ts),
            editor: "doubao".to_string(),
            session_id: cid.to_string(),
            session_title: title.to_string(),
            timestamp: ts,
            formatted_time,
            user_input: title.to_string(),
            matched_skill: String::new(),
            prompt_snippet: title.to_string(),
            assistant_response: String::new(),
            images: Vec::new(),
            source_app: src,
        });
    } else {
        for skill in matched {
            out.push(SessionInvocation {
                id: format!("doubao-idb-{}-{}-{}", cid, skill, ts),
                editor: "doubao".to_string(),
                session_id: cid.to_string(),
                session_title: title.to_string(),
                timestamp: ts,
                formatted_time: formatted_time.clone(),
                user_input: title.to_string(),
                matched_skill: skill,
                prompt_snippet: title.to_string(),
                assistant_response: String::new(),
                images: Vec::new(),
                source_app: src.clone(),
            });
        }
    }
}

fn merge_doubao_sources(
    conv_titles: &HashMap<String, DoubaoConvTitle>,
    messages_by_conv: &mut HashMap<String, Vec<DoubaoMessageRecord>>,
    idb_convs: &HashMap<String, DoubaoConvTitle>,
    deleted_cids: &HashSet<String>,
    known_skills: &HashSet<String>,
    results: &mut Vec<SessionInvocation>,
) -> HashSet<String> {
    let mut covered_titles: HashSet<String> = HashSet::new();

    // 按真实 conversation_id 融合 saman_frontend 与 IndexedDB 两通道元数据
    let mut merged_meta: HashMap<String, DoubaoConvTitle> = idb_convs.clone();
    for (cid, te) in conv_titles {
        merged_meta
            .entry(cid.clone())
            .and_modify(|existing| {
                if te.last_time > existing.last_time {
                    if !te.title.is_empty() {
                        existing.title = te.title.clone();
                    }
                    existing.last_time = te.last_time;
                    if te.source_app.is_some() {
                        existing.source_app = te.source_app.clone();
                    }
                } else if te.last_time == existing.last_time {
                    if !te.title.is_empty() {
                        existing.title = te.title.clone();
                    }
                    if te.source_app.is_some() {
                        existing.source_app = te.source_app.clone();
                    }
                } else if existing.title.is_empty() && !te.title.is_empty() {
                    existing.title = te.title.clone();
                    if existing.source_app.is_none() {
                        existing.source_app = te.source_app.clone();
                    }
                }
            })
            .or_insert_with(|| te.clone());
    }

    let mut all_cids: HashSet<String> = merged_meta.keys().cloned().collect();
    for cid in messages_by_conv.keys() {
        all_cids.insert(cid.clone());
    }
    let mut sorted_cids: Vec<String> = all_cids.into_iter().collect();
    sorted_cids.sort();

    for cid in sorted_cids {
        if deleted_cids.contains(&cid) {
            continue;
        }
        let title_entry = merged_meta.get(&cid);
        let msgs_opt = messages_by_conv.get_mut(&cid);

        if let Some(msgs) = msgs_opt {
            if !msgs.is_empty() {
                msgs.sort_by_key(|m| m.timestamp);
                let max_msg_ts = msgs.last().map(|m| m.timestamp).unwrap_or(0);
                let latest_msg_source = msgs.iter().rev().find_map(|m| m.source_app.clone());
                let resolved_source = match title_entry {
                    Some(te) if te.last_time > max_msg_ts && te.source_app.is_some() => {
                        te.source_app.clone()
                    }
                    _ => latest_msg_source
                        .or_else(|| title_entry.and_then(|te| te.source_app.clone())),
                };
                let first_user = msgs.iter().find(|m| !m.text.trim().is_empty());
                let title = title_entry
                    .map(|t| t.title.clone())
                    .filter(|t| !t.is_empty())
                    .unwrap_or_else(|| {
                        derive_session_title(
                            None,
                            first_user.map(|m| m.text.as_str()).unwrap_or(""),
                        )
                    });
                if title.is_empty() {
                    continue;
                }
                covered_titles.insert(title.clone());

                for m in msgs.iter() {
                    let formatted_time = format_unix_timestamp(m.timestamp);
                    let snippet: String = m
                        .text
                        .lines()
                        .take(3)
                        .collect::<Vec<&str>>()
                        .join(" ")
                        .chars()
                        .take(150)
                        .collect();
                    let matched =
                        match_doubao_skills(&format!("{}\n{}", title, m.text), known_skills);
                    let (user_input, assistant_response) =
                        if m.user_type == "1" || m.user_type.is_empty() {
                            (m.text.clone(), String::new())
                        } else {
                            (String::new(), m.text.clone())
                        };
                    if user_input.is_empty() && assistant_response.is_empty() {
                        continue;
                    }
                    let base_id = if !m.message_id.is_empty() {
                        format!("doubao-msg-{}-{}", cid, m.message_id)
                    } else {
                        format!("doubao-msg-{}-{}", cid, m.timestamp)
                    };
                    if matched.is_empty() {
                        results.push(SessionInvocation {
                            id: base_id,
                            editor: "doubao".to_string(),
                            session_id: cid.clone(),
                            session_title: title.clone(),
                            timestamp: m.timestamp,
                            formatted_time,
                            user_input,
                            matched_skill: String::new(),
                            prompt_snippet: snippet,
                            assistant_response,
                            images: Vec::new(),
                            source_app: resolved_source.clone(),
                        });
                    } else {
                        for skill in matched {
                            results.push(SessionInvocation {
                                id: format!("{}-{}", base_id, skill),
                                editor: "doubao".to_string(),
                                session_id: cid.clone(),
                                session_title: title.clone(),
                                timestamp: m.timestamp,
                                formatted_time: formatted_time.clone(),
                                user_input: user_input.clone(),
                                matched_skill: skill,
                                prompt_snippet: snippet.clone(),
                                assistant_response: assistant_response.clone(),
                                images: Vec::new(),
                                source_app: resolved_source.clone(),
                            });
                        }
                    }
                }
                continue;
            }
        }

        if let Some(te) = title_entry {
            if !te.title.is_empty() && te.last_time > 0 {
                covered_titles.insert(te.title.clone());
                push_doubao_title_only_invocation(
                    &cid,
                    &te.title,
                    te.last_time,
                    te.source_app.as_deref(),
                    known_skills,
                    results,
                );
            }
        }
    }

    covered_titles
}

fn stable_hash(s: &str) -> u64 {
    let mut h: u64 = 14695981039346656037;
    for b in s.as_bytes() {
        h ^= *b as u64;
        h = h.wrapping_mul(1099511628211);
    }
    h
}

pub(crate) fn candidate_doubao_idb_sources() -> Vec<(PathBuf, &'static str)> {
    let home = dirs_home();
    #[allow(unused_mut)]
    let mut idb_dirs = vec![
        (
            home.join("Library")
                .join("Application Support")
                .join("Doubao")
                .join("Default")
                .join("IndexedDB")
                .join("chrome_doubao-chat_0.indexeddb.leveldb"),
            "doubao",
        ),
        (
            home.join("Library")
                .join("Application Support")
                .join("DoubaoWork")
                .join("Default")
                .join("IndexedDB")
                .join("chrome_doubaowork-chat_0.indexeddb.leveldb"),
            "doubaowork",
        ),
    ];
    #[cfg(target_os = "windows")]
    {
        for (tpl, src) in [
            ("%LOCALAPPDATA%/Doubao/User Data/Default/IndexedDB/chrome_doubao-chat_0.indexeddb.leveldb", "doubao"),
            ("%LOCALAPPDATA%/Doubao/Default/IndexedDB/chrome_doubao-chat_0.indexeddb.leveldb", "doubao"),
            ("%APPDATA%/Doubao/Default/IndexedDB/chrome_doubao-chat_0.indexeddb.leveldb", "doubao"),
            ("%LOCALAPPDATA%/DoubaoWork/User Data/Default/IndexedDB/chrome_doubaowork-chat_0.indexeddb.leveldb", "doubaowork"),
            ("%LOCALAPPDATA%/DoubaoWork/Default/IndexedDB/chrome_doubaowork-chat_0.indexeddb.leveldb", "doubaowork"),
            ("%APPDATA%/DoubaoWork/Default/IndexedDB/chrome_doubaowork-chat_0.indexeddb.leveldb", "doubaowork"),
        ] {
            idb_dirs.push((crate::paths::resolve_platform_path(tpl), src));
        }
    }
    #[cfg(target_os = "linux")]
    {
        for (tpl, src) in [
            ("$XDG_CONFIG_HOME/Doubao/Default/IndexedDB/chrome_doubao-chat_0.indexeddb.leveldb", "doubao"),
            ("~/.config/Doubao/Default/IndexedDB/chrome_doubao-chat_0.indexeddb.leveldb", "doubao"),
            ("$XDG_CONFIG_HOME/DoubaoWork/Default/IndexedDB/chrome_doubaowork-chat_0.indexeddb.leveldb", "doubaowork"),
            ("~/.config/DoubaoWork/Default/IndexedDB/chrome_doubaowork-chat_0.indexeddb.leveldb", "doubaowork"),
        ] {
            idb_dirs.push((crate::paths::resolve_platform_path(tpl), src));
        }
    }
    idb_dirs
}

pub(crate) fn candidate_doubao_idb_dirs() -> Vec<PathBuf> {
    candidate_doubao_idb_sources()
        .into_iter()
        .map(|(p, _)| p)
        .collect()
}

pub fn scan_doubao(known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let home = dirs_home();
    let mut results = Vec::new();
    let mut deleted_cids: HashSet<String> = HashSet::new();

    // 主通道 1: saman_frontend_*.log 明文多轮消息 + 精确会话标题 + 删除事件
    let mut conv_titles: HashMap<String, DoubaoConvTitle> = HashMap::new();
    let mut messages_by_conv: HashMap<String, Vec<DoubaoMessageRecord>> = HashMap::new();
    let log_sources = candidate_doubao_log_sources();
    scan_doubao_frontend_logs(
        &log_sources,
        &mut conv_titles,
        &mut messages_by_conv,
        &mut deleted_cids,
    );

    // 主通道 2: Chromium IndexedDB LevelDB (.ldb SSTable + .log WAL) Snappy 解包与严格 conversation_id 锚定
    let idb_sources = candidate_doubao_idb_sources();

    let mut idb_convs: HashMap<String, DoubaoConvTitle> = HashMap::new();
    let mut seen_idb = HashSet::new();
    for (idb_dir, source_app) in idb_sources {
        if !seen_idb.insert(idb_dir.clone()) {
            continue;
        }
        if let Ok(entries) = fs::read_dir(&idb_dir) {
            let mut paths: Vec<PathBuf> = entries.flatten().map(|e| e.path()).collect();
            paths.sort();
            for p in paths {
                let kvs = match p.extension().and_then(|s| s.to_str()) {
                    Some("log") => extract_wal_kvs(&p),
                    Some("ldb") => extract_ldb_kvs(&p),
                    _ => continue,
                };
                for (_, val) in kvs {
                    if let Some(dec) = decompress_idb_value(&val) {
                        extract_v8_conversations_from_bytes(&dec, Some(source_app), &mut idb_convs, &mut deleted_cids);
                    } else {
                        extract_v8_conversations_from_bytes(&val, Some(source_app), &mut idb_convs, &mut deleted_cids);
                    }
                }
            }
        }
    }

    let covered_titles = merge_doubao_sources(
        &conv_titles,
        &mut messages_by_conv,
        &idb_convs,
        &deleted_cids,
        known_skills,
        &mut results,
    );

    for chat_dir in [home.join("Doubao").join("chats"), home.join("DoubaoWork").join("chats")] {
        scan_doubao_chat_workspace(&chat_dir, &covered_titles, known_skills, &mut results);
    }

    results
}

#[cfg(test)]
mod tests {
    use super::*;

    fn encode_varint(mut v: usize, out: &mut Vec<u8>) {
        loop {
            let mut b = (v & 0x7f) as u8;
            v >>= 7;
            if v != 0 {
                b |= 0x80;
            }
            out.push(b);
            if v == 0 {
                break;
            }
        }
    }

    fn encode_snappy_literal(data: &[u8]) -> Vec<u8> {
        let mut out = Vec::new();
        encode_varint(data.len(), &mut out);
        let len_m1 = data.len() - 1;
        if len_m1 < 60 {
            out.push(((len_m1 as u8) << 2) | 0);
        } else if len_m1 < 256 {
            out.push((60u8 << 2) | 0);
            out.push(len_m1 as u8);
        } else {
            out.push((61u8 << 2) | 0);
            out.extend_from_slice(&(len_m1 as u16).to_le_bytes());
        }
        out.extend_from_slice(data);
        out
    }

    fn build_v8_conv_record(cid: &str, name: &str, ct: &str, ut_f64: f64, cv_us: &str, status: i64) -> Vec<u8> {
        let mut buf = Vec::new();
        buf.extend_from_slice(b"o\"\x0fconversation_id\"");
        buf.push(cid.len() as u8);
        buf.extend_from_slice(cid.as_bytes());
        buf.extend_from_slice(b"\"\x04name\x00c");
        let utf16: Vec<u8> = name.encode_utf16().flat_map(|u| u.to_le_bytes()).collect();
        buf.push(utf16.len() as u8);
        buf.extend_from_slice(&utf16);
        buf.extend_from_slice(b"\"\x0bcreate_time\"");
        buf.push(ct.len() as u8);
        buf.extend_from_slice(ct.as_bytes());
        buf.extend_from_slice(b"\"\x0bupdate_timeN");
        buf.extend_from_slice(&ut_f64.to_le_bytes());
        buf.extend_from_slice(b"\"\x0cconv_version\"");
        buf.push(cv_us.len() as u8);
        buf.extend_from_slice(cv_us.as_bytes());
        buf.extend_from_slice(b"\"\x13conversation_statusI");
        let zz = ((status << 1) ^ (status >> 63)) as usize;
        encode_varint(zz, &mut buf);
        buf
    }

    #[test]
    fn parses_doubao_indexeddb_v8_title_and_timestamp() {
        let base = std::env::temp_dir().join("oms_test_doubao_idb");
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();
        let log_path = base.join("000001.log");

        let mut payload = Vec::new();
        // 噪声条目: skillDomainData.inputItems 无 conversation_id
        payload.extend_from_slice(b"o\"\x06itemId\"\x1145337547893174274\"\x04namec\x08");
        let vid_utf16: Vec<u8> = "视频生成".encode_utf16().flat_map(|u| u.to_le_bytes()).collect();
        payload.extend_from_slice(&vid_utf16);
        // 正常会话
        payload.extend_from_slice(&build_v8_conv_record(
            "38460557611211778",
            "云效流水线费用问题",
            "1797335442",
            1797335443000.0,
            "1797335456000000",
            1,
        ));
        // 已删除会话 (conversation_status = 8 -> ZigZag I\x10)
        payload.extend_from_slice(&build_v8_conv_record(
            "38461099070840322",
            "四季酒店钟点房及价格",
            "1797579152",
            1797579152000.0,
            "1797579948000000",
            8,
        ));

        fs::write(&log_path, &payload).unwrap();
        let items = scan_doubao_indexeddb_log(&log_path, &HashSet::new());
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].editor, "doubao");
        assert_eq!(items[0].session_id, "38460557611211778");
        assert_eq!(items[0].session_title, "云效流水线费用问题");
        assert_eq!(items[0].timestamp, 1797335456);

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn decompresses_chromium_idb_snappy_envelope_in_wal() {
        let base = std::env::temp_dir().join("oms_test_doubao_idb_snappy");
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();
        let log_path = base.join("000002.log");

        let v8_bytes = build_v8_conv_record(
            "38460808600696834",
            "询问公司执行事项",
            "1797410339",
            1797410340000.0,
            "1797412184751000",
            1,
        );
        let mut idb_val = vec![0xac, 0x8f, 0x03, 0xff, 0x11, 0x02];
        idb_val.extend_from_slice(&encode_snappy_literal(&v8_bytes));

        // 构造 LevelDB WriteBatch: seq(8) + count(4) + Put(1) + klen + key + vlen + val
        let mut batch = Vec::new();
        batch.extend_from_slice(&1u64.to_le_bytes());
        batch.extend_from_slice(&1u32.to_le_bytes());
        batch.push(1u8);
        let key = b"overall";
        encode_varint(key.len(), &mut batch);
        batch.extend_from_slice(key);
        encode_varint(idb_val.len(), &mut batch);
        batch.extend_from_slice(&idb_val);

        // 封装进 WAL FULL record: crc(4) + len(2) + type=1(1) + data
        let mut wal = Vec::new();
        wal.extend_from_slice(&0u32.to_le_bytes());
        wal.extend_from_slice(&(batch.len() as u16).to_le_bytes());
        wal.push(1u8);
        wal.extend_from_slice(&batch);

        fs::write(&log_path, &wal).unwrap();
        let items = scan_doubao_indexeddb_log(&log_path, &HashSet::new());
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].session_id, "38460808600696834");
        assert_eq!(items[0].session_title, "询问公司执行事项");
        assert_eq!(items[0].timestamp, 1797412184);

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn parses_doubao_frontend_log_lines_and_deduplicates() {
        let conv_line = r#"[1888:16577:1220/102357.254:INFO:FRONTEND(0)] [neotix] "Event: agent_runtime_chat_cmd_delivery {"phase":"payload_extracted","update_conv_info_notify":{"conversation_info":{"conversation_id":"38461263431038722","name":"屏幕内容查看","create_time":1797733422000}}} trailing"#;
        let logifier_line = r#"[70783:18943730:1218/174040.1:INFO:FRONTEND(0)] [neotix] "[webview][flow-web][logifier-report]: {"version":1,"message":"Cmd: ConversationUpdate","meta":{"conversation_id":"38460553676081410","conversation_info":"{\"conversation_id\":\"38460553676081410\",\"name\":\"飞书创建分组告警\",\"create_time\":1797321481000,\"update_time\":1797321509000,\"version\":1797321509123456}"}}"#;
        let delete_line = r#"[27898:4056861:1218/154548.821:INFO:FRONTEND(0)] [neotix] "Event: agent_runtime_chat_cmd_delivery {"conversation_status_change_notify":{"status":8,"conversation_list":[{"conversation_id":"38461099070840322","success":true}]}}"#;
        let msg_line = r#"[1888:16577:1220/102420.693:INFO:FRONTEND(0)] [neotix] "Event: agent_runtime_chat_cmd_delivery {"phase":"payload_extracted","new_message_notify":{"message":{"conversation_id":"38461263431038722","message_id":"64705059164331266","user_type":"1","create_time":"1797733451","content":"[{\"block_type\":10000,\"content\":{\"text_block\":{\"text\":\"Midjourney 的这四个套餐都有什么区别？\"}}}]"}}} trailing"#;
        let new_chat_line = r#"[1888:16577:1220/102300.000:INFO:FRONTEND(0)] [neotix] "Event: agent_runtime_chat_cmd_delivery {"update_conv_info_notify":{"conversation_info":{"conversation_id":"38461263431038722","name":"新对话","create_time":1797733422000}}}"#;

        match parse_doubao_frontend_log_line(conv_line) {
            Some(FrontendLogEvent::ConvInfo {
                conversation_id,
                title,
                last_time,
            }) => {
                assert_eq!(conversation_id, "38461263431038722");
                assert_eq!(title, "屏幕内容查看");
                assert_eq!(last_time, 1797733422);
            }
            other => panic!("expected ConvInfo, got {:?}", other),
        }

        match parse_doubao_frontend_log_line(logifier_line) {
            Some(FrontendLogEvent::ConvInfo {
                conversation_id,
                title,
                last_time,
            }) => {
                assert_eq!(conversation_id, "38460553676081410");
                assert_eq!(title, "飞书创建分组告警");
                assert_eq!(last_time, 1797321509);
            }
            other => panic!("expected logifier ConvInfo, got {:?}", other),
        }

        match parse_doubao_frontend_log_line(delete_line) {
            Some(FrontendLogEvent::Deleted(cids)) => {
                assert_eq!(cids, vec!["38461099070840322".to_string()]);
            }
            other => panic!("expected Deleted, got {:?}", other),
        }

        assert!(parse_doubao_frontend_log_line(new_chat_line).is_none());

        let msg_ev = match parse_doubao_frontend_log_line(msg_line) {
            Some(FrontendLogEvent::Message(m)) => m,
            other => panic!("expected Message, got {:?}", other),
        };
        assert_eq!(msg_ev.conversation_id, "38461263431038722");
        assert_eq!(msg_ev.text, "Midjourney 的这四个套餐都有什么区别？");

        let mut conv_titles = HashMap::new();
        conv_titles.insert(
            "38461263431038722".to_string(),
            DoubaoConvTitle {
                title: "屏幕内容查看".to_string(),
                last_time: 1797733422,
                source_app: Some("doubao".to_string()),
            },
        );
        let mut messages_by_conv = HashMap::new();
        messages_by_conv.insert("38461263431038722".to_string(), vec![msg_ev]);

        // 按真实 cid 合并并过滤已删除会话
        let mut idb_convs = HashMap::new();
        idb_convs.insert(
            "38461263431038722".to_string(),
            DoubaoConvTitle {
                title: "旧标题".to_string(),
                last_time: 1797733400,
                source_app: Some("doubaowork".to_string()),
            },
        );
        idb_convs.insert(
            "38460000000000001".to_string(),
            DoubaoConvTitle {
                title: "旧历史标题".to_string(),
                last_time: 1797000000,
                source_app: Some("doubaowork".to_string()),
            },
        );
        idb_convs.insert(
            "38461099070840322".to_string(),
            DoubaoConvTitle {
                title: "四季酒店钟点房及价格".to_string(),
                last_time: 1797579152,
                source_app: Some("doubao".to_string()),
            },
        );
        let mut deleted_cids = HashSet::new();
        deleted_cids.insert("38461099070840322".to_string());

        let mut out = Vec::new();
        merge_doubao_sources(
            &conv_titles,
            &mut messages_by_conv,
            &idb_convs,
            &deleted_cids,
            &HashSet::new(),
            &mut out,
        );
        assert_eq!(out.len(), 2);
        assert!(out.iter().any(|i| i.session_id == "38461263431038722"
            && i.session_title == "屏幕内容查看"
            && i.user_input.contains("Midjourney")
            && i.source_app.as_deref() == Some("doubao")));
        assert!(out
            .iter()
            .any(|i| i.session_id == "38460000000000001"
                && i.session_title == "旧历史标题"
                && i.source_app.as_deref() == Some("doubaowork")));
        assert!(!out.iter().any(|i| i.session_id == "38461099070840322"));
    }

    #[test]
    fn merge_doubao_sources_prefers_newer_time_and_message_source_on_tie() {
        let mut conv_titles = HashMap::new();
        conv_titles.insert(
            "10000000000000001".to_string(),
            DoubaoConvTitle {
                title: "同时间消息优先".to_string(),
                last_time: 1798000000,
                source_app: Some("doubaowork".to_string()),
            },
        );
        let mut idb_convs = HashMap::new();
        idb_convs.insert(
            "10000000000000001".to_string(),
            DoubaoConvTitle {
                title: "同时间IDB".to_string(),
                last_time: 1798000000,
                source_app: Some("doubao".to_string()),
            },
        );
        idb_convs.insert(
            "10000000000000002".to_string(),
            DoubaoConvTitle {
                title: "IDB时间更新".to_string(),
                last_time: 1798000500,
                source_app: Some("doubaowork".to_string()),
            },
        );
        let mut messages_by_conv = HashMap::new();
        messages_by_conv.insert(
            "10000000000000001".to_string(),
            vec![DoubaoMessageRecord {
                conversation_id: "10000000000000001".to_string(),
                message_id: "m1".to_string(),
                user_type: "1".to_string(),
                timestamp: 1798000000,
                text: "工作版消息".to_string(),
                source_app: Some("doubaowork".to_string()),
            }],
        );
        messages_by_conv.insert(
            "10000000000000002".to_string(),
            vec![DoubaoMessageRecord {
                conversation_id: "10000000000000002".to_string(),
                message_id: "m2".to_string(),
                user_type: "1".to_string(),
                timestamp: 1798000100,
                text: "较旧普通版消息".to_string(),
                source_app: Some("doubao".to_string()),
            }],
        );

        let mut out = Vec::new();
        merge_doubao_sources(
            &conv_titles,
            &mut messages_by_conv,
            &idb_convs,
            &HashSet::new(),
            &HashSet::new(),
            &mut out,
        );
        let s1 = out.iter().find(|i| i.session_id == "10000000000000001").unwrap();
        let s2 = out.iter().find(|i| i.session_id == "10000000000000002").unwrap();
        assert_eq!(s1.source_app.as_deref(), Some("doubaowork"));
        assert_eq!(s2.source_app.as_deref(), Some("doubaowork"));
    }

    #[test]
    fn snappy_uncompress_decodes_valid_and_rejects_corrupt() {
        // Literal "hello " (len 6 -> tag = (5 << 2) | 0 = 20) + copy-1 (len 6, offset 6) -> "hello hello "
        let mut compressed = vec![12u8]; // uncompressed length = 12
        compressed.push((5 << 2) | 0);
        compressed.extend_from_slice(b"hello ");
        // tag type 1: ((len - 4) << 2) | 1 | ((offset >> 8) << 5); len=6 -> 2<<2=8 | 1 = 9
        compressed.push(9u8);
        compressed.push(6u8);
        assert_eq!(snappy_uncompress(&compressed).as_deref(), Some(&b"hello hello "[..]));

        // Corrupt offset = 0 should fail safely
        let bad = vec![4u8, 1u8, 0u8];
        assert_eq!(snappy_uncompress(&bad), None);
    }

    #[test]
    fn draft_workspace_filter_skips_confirm_and_short_notes() {
        assert!(is_draft_workspace_file("confirm", &"a".repeat(200)));
        assert!(is_draft_workspace_file("confirm3", &"a".repeat(200)));
        assert!(is_draft_workspace_file("物业分析报告", "太短"));
        assert!(!is_draft_workspace_file("物业分析报告", &"正文内容".repeat(20)));
    }
}
