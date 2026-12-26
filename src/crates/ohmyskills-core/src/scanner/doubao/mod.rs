use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::{derive_session_title, format_unix_timestamp};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::fs::{self};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;


mod frontend_log;
mod leveldb;
mod workspace;

pub(crate) use frontend_log::{
    candidate_doubao_log_dirs, candidate_doubao_log_sources, scan_doubao_frontend_logs,
};
pub(crate) use leveldb::{
    candidate_doubao_idb_dirs, candidate_doubao_idb_sources, decompress_idb_value, extract_ldb_kvs,
    extract_v8_conversations_from_bytes, extract_wal_kvs,
};
pub use leveldb::{scan_doubao_indexeddb_log, snappy_uncompress};
use workspace::{scan_doubao_chat_workspace};
#[cfg(test)]
use frontend_log::{parse_doubao_frontend_log_line, FrontendLogEvent};
#[cfg(test)]
use workspace::is_draft_workspace_file;

pub(crate) const MAX_SNAPPY_OUT_BYTES: usize = 30 * 1024 * 1024;

#[derive(Debug, Clone)]
pub(crate) struct DoubaoConvTitle {
    pub(crate) title: String,
    pub(crate) last_time: i64,
    pub(crate) source_app: Option<String>,
}

#[derive(Debug, Clone)]
pub(crate) struct DoubaoMessageRecord {
    pub(crate) conversation_id: String,
    pub(crate) message_id: String,
    pub(crate) user_type: String,
    pub(crate) timestamp: i64,
    pub(crate) text: String,
    pub(crate) source_app: Option<String>,
}

pub(crate) fn file_mtime_unix(path: &Path) -> i64 {
    fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

pub(crate) fn normalize_unix_ts(raw: i64) -> i64 {
    if raw > 1_000_000_000_000_000 {
        raw / 1_000_000
    } else if raw > 1_000_000_000_000 {
        raw / 1_000
    } else {
        raw
    }
}

pub(crate) fn valid_unix_ts(raw: i64) -> i64 {
    let t = normalize_unix_ts(raw);
    if t > 1_600_000_000 && t < 2_000_000_000 {
        t
    } else {
        0
    }
}

pub(crate) fn parse_json_i64(val: &Value) -> Option<i64> {
    val.as_i64()
        .or_else(|| val.as_u64().map(|u| u as i64))
        .or_else(|| val.as_str().and_then(|s| s.trim().parse::<i64>().ok()))
}

pub(crate) fn parse_json_id(val: &Value) -> Option<String> {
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

pub(crate) fn match_doubao_skills(text: &str, known_skills: &HashSet<String>) -> Vec<String> {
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

pub(crate) fn is_valid_doubao_title(s: &str) -> bool {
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


pub(crate) fn push_doubao_title_only_invocation(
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

pub(crate) fn merge_doubao_sources(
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

pub(crate) fn stable_hash(s: &str) -> u64 {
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
