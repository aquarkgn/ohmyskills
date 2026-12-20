use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::{derive_session_title, format_unix_timestamp, normalize_session_title};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

fn file_mtime_unix(path: &Path) -> i64 {
    fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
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

fn is_valid_doubao_title(s: &str) -> bool {
    let trimmed = s.trim();
    if trimmed.chars().count() < 3 || trimmed.chars().count() > 48 {
        return false;
    }
    let ignored = [
        "豆包",
        "温柔桃子（升级版）",
        "环境默认用户目录",
        "豆包 2.1 Auto",
        "豆包 2.2 Turbo",
        "中文",
        "服务通知",
    ];
    if ignored.contains(&trimmed) {
        return false;
    }
    let mut cjk_or_ascii_word = 0usize;
    for ch in trimmed.chars() {
        let code = ch as u32;
        if ch.is_control() || (0xE000..=0xF8FF).contains(&code) || (0x0E00..=0x1FFF).contains(&code) {
            return false;
        }
        // Reject corrupted Hangul / rare CJK compatibility blocks produced by snappy chunks
        if (0xAC00..=0xD7AF).contains(&code) || (0x3400..=0x4DBF).contains(&code) {
            return false;
        }
        if ('\u{4e00}'..='\u{9fff}').contains(&ch) || ch.is_ascii_alphanumeric() {
            cjk_or_ascii_word += 1;
        }
    }
    cjk_or_ascii_word >= 2
}

/// 从 Chromium IndexedDB `.log` WAL 中按 V8 TwoByteString (`"\x04name\x00?c<len><utf16le>`)
/// 安全提取未压缩的会话标题与创建时间。
pub fn scan_doubao_indexeddb_log(
    log_path: &Path,
    known_skills: &HashSet<String>,
) -> Vec<SessionInvocation> {
    let Ok(bytes) = fs::read(log_path) else {
        return Vec::new();
    };
    let fallback_ts = file_mtime_unix(log_path);
    let marker = b"\"\x04name";
    let mut by_title: HashMap<String, (String, i64)> = HashMap::new();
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

    let mut out = Vec::new();
    for (title, (cid, ts)) in by_title {
        let formatted_time = format_unix_timestamp(ts);
        let matched = match_doubao_skills(&title, known_skills);
        if matched.is_empty() {
            out.push(SessionInvocation {
                id: format!("doubao-idb-{}-{}", cid, ts),
                editor: "doubao".to_string(),
                session_id: cid,
                session_title: title.clone(),
                timestamp: ts,
                formatted_time,
                user_input: title.clone(),
                matched_skill: String::new(),
                prompt_snippet: title,
                assistant_response: String::new(),
                images: Vec::new(),
            });
        } else {
            for skill in matched {
                out.push(SessionInvocation {
                    id: format!("doubao-idb-{}-{}-{}", cid, skill, ts),
                    editor: "doubao".to_string(),
                    session_id: cid.clone(),
                    session_title: title.clone(),
                    timestamp: ts,
                    formatted_time: formatted_time.clone(),
                    user_input: title.clone(),
                    matched_skill: skill,
                    prompt_snippet: title.clone(),
                    assistant_response: String::new(),
                    images: Vec::new(),
                });
            }
        }
    }
    out
}

fn extract_ascii_digits_after(
    haystack: &[u8],
    needle: &[u8],
    min_len: usize,
    max_len: usize,
) -> Option<String> {
    let pos = haystack.windows(needle.len()).position(|w| w == needle)?;
    let mut idx = pos + needle.len();
    // Skip at most 2 V8 string tag/length bytes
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

    let mut seen_idb = HashSet::new();
    for idb_dir in idb_dirs {
        if !seen_idb.insert(idb_dir.clone()) {
            continue;
        }
        if let Ok(entries) = fs::read_dir(&idb_dir) {
            for entry in entries.flatten() {
                let p = entry.path();
                if p.extension().and_then(|s| s.to_str()) == Some("log") {
                    results.extend(scan_doubao_indexeddb_log(&p, known_skills));
                }
            }
        }
    }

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
}
