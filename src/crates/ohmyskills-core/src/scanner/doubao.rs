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
    create_time: i64,
}

#[derive(Debug, Clone)]
struct DoubaoMessageRecord {
    conversation_id: String,
    message_id: String,
    user_type: String,
    timestamp: i64,
    text: String,
}

#[derive(Debug)]
enum FrontendLogEvent {
    ConvInfo {
        conversation_id: String,
        title: String,
        create_time: i64,
    },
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
    if raw > 1_000_000_000_000 {
        raw / 1000
    } else {
        raw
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
            collect_doubao_workspace_files(&p, session_id, date_label, known_skills, results);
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

fn parse_doubao_frontend_log_line(line: &str) -> Option<FrontendLogEvent> {
    let has_conv = line.contains("\"update_conv_info_notify\"");
    let has_msg = line.contains("\"new_message_notify\"");
    if !has_conv && !has_msg {
        return None;
    }
    let start = line.find('{')?;
    let mut de = serde_json::Deserializer::from_str(&line[start..]).into_iter::<Value>();
    let obj = de.next()?.ok()?;

    if has_conv {
        if let Some(ci) = obj
            .get("update_conv_info_notify")
            .and_then(|n| n.get("conversation_info"))
        {
            let cid = ci.get("conversation_id").and_then(parse_json_id)?;
            let name_raw = ci.get("name").and_then(|v| v.as_str()).unwrap_or("");
            let title = normalize_session_title(name_raw);
            if title.is_empty() || title == "新对话" || !is_valid_doubao_title(&title) {
                return None;
            }
            let ts = ci
                .get("create_time")
                .and_then(parse_json_i64)
                .map(normalize_unix_ts)
                .filter(|&t| t > 1_600_000_000 && t < 2_100_000_000)
                .unwrap_or(0);
            return Some(FrontendLogEvent::ConvInfo {
                conversation_id: cid,
                title,
                create_time: ts,
            });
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
                .map(normalize_unix_ts)
                .filter(|&t| t > 1_600_000_000 && t < 2_100_000_000)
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
            }));
        }
    }

    None
}

fn candidate_doubao_log_dirs() -> Vec<PathBuf> {
    let home = dirs_home();
    #[allow(unused_mut)]
    let mut dirs = vec![
        home.join("Library")
            .join("Application Support")
            .join("Doubao")
            .join("sdk_storage")
            .join("log"),
        home.join("Library")
            .join("Application Support")
            .join("DoubaoWork")
            .join("sdk_storage")
            .join("log"),
    ];
    #[cfg(target_os = "windows")]
    {
        for tpl in [
            "%LOCALAPPDATA%/Doubao/User Data/sdk_storage/log",
            "%LOCALAPPDATA%/Doubao/sdk_storage/log",
            "%APPDATA%/Doubao/sdk_storage/log",
            "%LOCALAPPDATA%/DoubaoWork/User Data/sdk_storage/log",
            "%LOCALAPPDATA%/DoubaoWork/sdk_storage/log",
            "%APPDATA%/DoubaoWork/sdk_storage/log",
        ] {
            dirs.push(crate::paths::resolve_platform_path(tpl));
        }
    }
    #[cfg(target_os = "linux")]
    {
        for tpl in [
            "$XDG_CONFIG_HOME/Doubao/sdk_storage/log",
            "~/.config/Doubao/sdk_storage/log",
            "$XDG_CONFIG_HOME/DoubaoWork/sdk_storage/log",
            "~/.config/DoubaoWork/sdk_storage/log",
        ] {
            dirs.push(crate::paths::resolve_platform_path(tpl));
        }
    }
    dirs
}

fn scan_doubao_frontend_logs(
    log_dirs: &[PathBuf],
    conv_titles: &mut HashMap<String, DoubaoConvTitle>,
    messages_by_conv: &mut HashMap<String, Vec<DoubaoMessageRecord>>,
) {
    let mut seen_msg_ids: HashSet<(String, String)> = HashSet::new();
    let mut seen_dirs: HashSet<PathBuf> = HashSet::new();

    for dir in log_dirs {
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
            let fallback_ts = file_mtime_unix(&path);
            let Ok(file) = File::open(&path) else {
                continue;
            };
            let reader = BufReader::new(file);
            for line in reader.lines().flatten() {
                if !line.contains("update_conv_info_notify") && !line.contains("new_message_notify")
                {
                    continue;
                }
                let Some(ev) = parse_doubao_frontend_log_line(&line) else {
                    continue;
                };
                match ev {
                    FrontendLogEvent::ConvInfo {
                        conversation_id,
                        title,
                        create_time,
                    } => {
                        let ts = if create_time > 0 {
                            create_time
                        } else {
                            fallback_ts
                        };
                        conv_titles
                            .entry(conversation_id)
                            .and_modify(|e| {
                                e.title = title.clone();
                                if ts > 0 && (e.create_time == 0 || ts < e.create_time) {
                                    e.create_time = ts;
                                }
                            })
                            .or_insert(DoubaoConvTitle {
                                title,
                                create_time: ts,
                            });
                    }
                    FrontendLogEvent::Message(mut msg) => {
                        if msg.timestamp == 0 {
                            msg.timestamp = fallback_ts;
                        }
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

fn extract_log_records(path: &Path) -> Vec<Vec<u8>> {
    let mut out = Vec::new();
    let Ok(raw) = fs::read(path) else {
        return out;
    };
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
        out.push(raw);
    }
    out
}

fn extract_v8_titles_from_bytes(
    bytes: &[u8],
    fallback_ts: i64,
    by_title: &mut HashMap<String, (String, i64)>,
) {
    let marker = b"\x04name";
    let mut i = 0usize;
    while i + marker.len() + 4 < bytes.len() {
        if &bytes[i..i + marker.len()] == marker {
            let mut pos = i + marker.len();
            if bytes[pos] == 0x00 {
                pos += 1;
            }
            if pos + 2 < bytes.len() && bytes[pos] == 0x63 {
                let blen = bytes[pos + 1] as usize;
                let str_start = pos + 2;
                if (4..=96).contains(&blen) && blen % 2 == 0 && str_start + blen <= bytes.len() {
                    let units: Vec<u16> = bytes[str_start..str_start + blen]
                        .chunks_exact(2)
                        .map(|c| u16::from_le_bytes([c[0], c[1]]))
                        .collect();
                    if let Ok(title_raw) = String::from_utf16(&units) {
                        let title = normalize_session_title(&title_raw);
                        if is_valid_doubao_title(&title) {
                            let tail_end = (str_start + blen + 180).min(bytes.len());
                            let tail = &bytes[str_start + blen..tail_end];
                            let head_start = i.saturating_sub(180);
                            let head = &bytes[head_start..i];
                            let cid = extract_ascii_digits_after(head, b"id\"\x11", 15, 20)
                                .or_else(|| extract_ascii_digits_after(head, b"id\"", 15, 20))
                                .unwrap_or_else(|| format!("doubao-idx-{}", stable_hash(&title)));
                            let ts = extract_ascii_digits_after(tail, b"create_time\"", 10, 10)
                                .and_then(|s| s.parse::<i64>().ok())
                                .filter(|&t| t > 1_600_000_000 && t < 2_000_000_000)
                                .unwrap_or(fallback_ts);

                            by_title
                                .entry(title)
                                .and_modify(|existing| {
                                    if ts > existing.1 {
                                        existing.1 = ts;
                                    }
                                    if existing.0.starts_with("doubao-idx-")
                                        && !cid.starts_with("doubao-idx-")
                                    {
                                        existing.0 = cid.clone();
                                    }
                                })
                                .or_insert((cid, ts));
                        }
                    }
                }
            }
        }
        i += 1;
    }
}

/// 从 Chromium IndexedDB `.log` WAL 中按 V8 TwoByteString 安全提取未压缩的会话标题与创建时间。
pub fn scan_doubao_indexeddb_log(
    log_path: &Path,
    known_skills: &HashSet<String>,
) -> Vec<SessionInvocation> {
    let fallback_ts = file_mtime_unix(log_path);
    let mut by_title: HashMap<String, (String, i64)> = HashMap::new();
    for rec in extract_log_records(log_path) {
        extract_v8_titles_from_bytes(&rec, fallback_ts, &mut by_title);
    }
    let mut out = Vec::new();
    for (title, (cid, ts)) in by_title {
        push_doubao_title_only_invocation(&cid, &title, ts, known_skills, &mut out);
    }
    out
}

fn push_doubao_title_only_invocation(
    cid: &str,
    title: &str,
    ts: i64,
    known_skills: &HashSet<String>,
    out: &mut Vec<SessionInvocation>,
) {
    let formatted_time = format_unix_timestamp(ts);
    let matched = match_doubao_skills(title, known_skills);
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
            });
        }
    }
}

fn merge_doubao_sources(
    conv_titles: &HashMap<String, DoubaoConvTitle>,
    messages_by_conv: &mut HashMap<String, Vec<DoubaoMessageRecord>>,
    idb_by_title: &HashMap<String, (String, i64)>,
    known_skills: &HashSet<String>,
    results: &mut Vec<SessionInvocation>,
) {
    let mut covered_cids: HashSet<String> = HashSet::new();
    let mut covered_titles: HashSet<String> = HashSet::new();

    // 1. 优先输出 saman_frontend 明文日志解析到的真实多轮会话
    let mut all_log_cids: HashSet<String> = conv_titles.keys().cloned().collect();
    for cid in messages_by_conv.keys() {
        all_log_cids.insert(cid.clone());
    }
    let mut sorted_cids: Vec<String> = all_log_cids.into_iter().collect();
    sorted_cids.sort();

    for cid in sorted_cids {
        let title_entry = conv_titles.get(&cid);
        let msgs_opt = messages_by_conv.get_mut(&cid);

        if let Some(msgs) = msgs_opt {
            if !msgs.is_empty() {
                msgs.sort_by_key(|m| m.timestamp);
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
                covered_cids.insert(cid.clone());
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
                    let matched = match_doubao_skills(&format!("{}\n{}", title, m.text), known_skills);
                    let (user_input, assistant_response) = if m.user_type == "1" || m.user_type.is_empty() {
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
                            });
                        }
                    }
                }
                continue;
            }
        }

        if let Some(te) = title_entry {
            if !te.title.is_empty() {
                covered_cids.insert(cid.clone());
                covered_titles.insert(te.title.clone());
                push_doubao_title_only_invocation(
                    &cid,
                    &te.title,
                    te.create_time,
                    known_skills,
                    results,
                );
            }
        }
    }

    // 2. 补充 IndexedDB `.ldb` / `.log` 中早于前端日志滚动期的历史会话（按 cid 与 title 严格去重）
    for (title, (cid, ts)) in idb_by_title {
        if covered_cids.contains(cid) || covered_titles.contains(title) {
            continue;
        }
        covered_cids.insert(cid.clone());
        covered_titles.insert(title.clone());
        push_doubao_title_only_invocation(cid, title, *ts, known_skills, results);
    }
}

fn extract_ascii_digits_after(
    haystack: &[u8],
    needle: &[u8],
    min_len: usize,
    max_len: usize,
) -> Option<String> {
    let pos = haystack.windows(needle.len()).position(|w| w == needle)?;
    let mut idx = pos + needle.len();
    for _ in 0..2 {
        if idx < haystack.len() && !haystack[idx].is_ascii_digit() {
            idx += 1;
        }
    }
    let mut digits = String::new();
    while idx < haystack.len() && haystack[idx].is_ascii_digit() && digits.len() < max_len {
        digits.push(haystack[idx] as char);
        idx += 1;
    }
    if digits.len() >= min_len {
        Some(digits)
    } else {
        None
    }
}

fn stable_hash(s: &str) -> u64 {
    let mut h: u64 = 14695981039346656037;
    for b in s.as_bytes() {
        h ^= *b as u64;
        h = h.wrapping_mul(1099511628211);
    }
    h
}

pub fn scan_doubao(known_skills: &HashSet<String>) -> Vec<SessionInvocation> {
    let home = dirs_home();
    let mut results = Vec::new();

    for chat_dir in [home.join("Doubao").join("chats"), home.join("DoubaoWork").join("chats")] {
        scan_doubao_chat_workspace(&chat_dir, known_skills, &mut results);
    }

    // 主通道 1: saman_frontend_*.log 明文多轮消息 + 精确会话标题
    let mut conv_titles: HashMap<String, DoubaoConvTitle> = HashMap::new();
    let mut messages_by_conv: HashMap<String, Vec<DoubaoMessageRecord>> = HashMap::new();
    let log_dirs = candidate_doubao_log_dirs();
    scan_doubao_frontend_logs(&log_dirs, &mut conv_titles, &mut messages_by_conv);

    // 主通道 2: Chromium IndexedDB LevelDB (.ldb SSTable + .log WAL) 纯 Rust Snappy 解压
    #[allow(unused_mut)]
    let mut idb_dirs = vec![
        home.join("Library")
            .join("Application Support")
            .join("Doubao")
            .join("Default")
            .join("IndexedDB")
            .join("chrome_doubao-chat_0.indexeddb.leveldb"),
        home.join("Library")
            .join("Application Support")
            .join("DoubaoWork")
            .join("Default")
            .join("IndexedDB")
            .join("chrome_doubaowork-chat_0.indexeddb.leveldb"),
    ];
    #[cfg(target_os = "windows")]
    {
        for tpl in [
            "%LOCALAPPDATA%/Doubao/User Data/Default/IndexedDB/chrome_doubao-chat_0.indexeddb.leveldb",
            "%LOCALAPPDATA%/Doubao/Default/IndexedDB/chrome_doubao-chat_0.indexeddb.leveldb",
            "%APPDATA%/Doubao/Default/IndexedDB/chrome_doubao-chat_0.indexeddb.leveldb",
            "%LOCALAPPDATA%/DoubaoWork/User Data/Default/IndexedDB/chrome_doubaowork-chat_0.indexeddb.leveldb",
            "%LOCALAPPDATA%/DoubaoWork/Default/IndexedDB/chrome_doubaowork-chat_0.indexeddb.leveldb",
            "%APPDATA%/DoubaoWork/Default/IndexedDB/chrome_doubaowork-chat_0.indexeddb.leveldb",
        ] {
            idb_dirs.push(crate::paths::resolve_platform_path(tpl));
        }
    }
    #[cfg(target_os = "linux")]
    {
        for tpl in [
            "$XDG_CONFIG_HOME/Doubao/Default/IndexedDB/chrome_doubao-chat_0.indexeddb.leveldb",
            "~/.config/Doubao/Default/IndexedDB/chrome_doubao-chat_0.indexeddb.leveldb",
            "$XDG_CONFIG_HOME/DoubaoWork/Default/IndexedDB/chrome_doubaowork-chat_0.indexeddb.leveldb",
            "~/.config/DoubaoWork/Default/IndexedDB/chrome_doubaowork-chat_0.indexeddb.leveldb",
        ] {
            idb_dirs.push(crate::paths::resolve_platform_path(tpl));
        }
    }

    let mut idb_by_title: HashMap<String, (String, i64)> = HashMap::new();
    let mut seen_idb = HashSet::new();
    for idb_dir in idb_dirs {
        if !seen_idb.insert(idb_dir.clone()) {
            continue;
        }
        if let Ok(entries) = fs::read_dir(&idb_dir) {
            for entry in entries.flatten() {
                let p = entry.path();
                let fallback_ts = file_mtime_unix(&p);
                match p.extension().and_then(|s| s.to_str()) {
                    Some("log") => {
                        for rec in extract_log_records(&p) {
                            extract_v8_titles_from_bytes(&rec, fallback_ts, &mut idb_by_title);
                        }
                    }
                    Some("ldb") => {
                        for blk in extract_ldb_data_blocks(&p) {
                            extract_v8_titles_from_bytes(&blk, fallback_ts, &mut idb_by_title);
                        }
                    }
                    _ => {}
                }
            }
        }
    }

    merge_doubao_sources(
        &conv_titles,
        &mut messages_by_conv,
        &idb_by_title,
        known_skills,
        &mut results,
    );

    results
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_doubao_indexeddb_v8_title_and_timestamp() {
        let base = std::env::temp_dir().join("oms_test_doubao_idb");
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();
        let log_path = base.join("000001.log");

        let mut payload = Vec::new();
        payload.extend_from_slice(b"id\"\x11");
        payload.extend_from_slice(b"38460557611211778");
        payload.extend_from_slice(b"\"\x04name\x00c");
        let utf16: Vec<u8> = "物业起诉应诉与权益保障"
            .encode_utf16()
            .flat_map(|u| u.to_le_bytes())
            .collect();
        payload.push(utf16.len() as u8);
        payload.extend_from_slice(&utf16);
        payload.extend_from_slice(b"\"\x0bcreate_time\"\n1795075460");

        fs::write(&log_path, &payload).unwrap();
        let items = scan_doubao_indexeddb_log(&log_path, &HashSet::new());
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].editor, "doubao");
        assert_eq!(items[0].session_id, "38460557611211778");
        assert_eq!(items[0].session_title, "物业起诉应诉与权益保障");
        assert_eq!(items[0].timestamp, 1795075460);

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn parses_doubao_frontend_log_lines_and_deduplicates() {
        let conv_line = r#"[1888:16577:1220/102357.254:INFO:FRONTEND(0)] [neotix] "Event: agent_runtime_chat_cmd_delivery {"phase":"payload_extracted","update_conv_info_notify":{"conversation_info":{"conversation_id":"38461263431038722","name":"屏幕内容查看","create_time":1797733422000}}} trailing"#;
        let msg_line = r#"[1888:16577:1220/102420.693:INFO:FRONTEND(0)] [neotix] "Event: agent_runtime_chat_cmd_delivery {"phase":"payload_extracted","new_message_notify":{"message":{"conversation_id":"38461263431038722","message_id":"64705059164331266","user_type":"1","create_time":"1797733451","content":"[{\"block_type\":10000,\"content\":{\"text_block\":{\"text\":\"Midjourney 的这四个套餐都有什么区别？\"}}}]"}}} trailing"#;
        let new_chat_line = r#"[1888:16577:1220/102300.000:INFO:FRONTEND(0)] [neotix] "Event: agent_runtime_chat_cmd_delivery {"update_conv_info_notify":{"conversation_info":{"conversation_id":"38461263431038722","name":"新对话","create_time":1797733422000}}}"#;

        match parse_doubao_frontend_log_line(conv_line) {
            Some(FrontendLogEvent::ConvInfo {
                conversation_id,
                title,
                create_time,
            }) => {
                assert_eq!(conversation_id, "38461263431038722");
                assert_eq!(title, "屏幕内容查看");
                assert_eq!(create_time, 1797733422);
            }
            other => panic!("expected ConvInfo, got {:?}", other),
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
                create_time: 1797733422,
            },
        );
        let mut messages_by_conv = HashMap::new();
        messages_by_conv.insert("38461263431038722".to_string(), vec![msg_ev]);

        // 同 conversation_id 与同标题不得从 IndexedDB 重复生成
        let mut idb_by_title = HashMap::new();
        idb_by_title.insert(
            "屏幕内容查看".to_string(),
            ("doubao-idx-999".to_string(), 1797733422),
        );
        idb_by_title.insert(
            "旧历史标题".to_string(),
            ("38460000000000001".to_string(), 1797000000),
        );

        let mut out = Vec::new();
        merge_doubao_sources(
            &conv_titles,
            &mut messages_by_conv,
            &idb_by_title,
            &HashSet::new(),
            &mut out,
        );
        assert_eq!(out.len(), 2);
        assert!(out
            .iter()
            .any(|i| i.session_id == "38461263431038722"
                && i.session_title == "屏幕内容查看"
                && i.user_input.contains("Midjourney")));
        assert!(out
            .iter()
            .any(|i| i.session_id == "38460000000000001" && i.session_title == "旧历史标题"));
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
