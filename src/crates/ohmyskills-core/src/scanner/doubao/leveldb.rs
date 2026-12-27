use super::{
    is_valid_doubao_title, push_doubao_title_only_invocation, valid_unix_ts,
    DoubaoConvTitle, MAX_SNAPPY_OUT_BYTES,
};
use crate::catalog::dirs_home;
use crate::models::SessionInvocation;
use crate::scanner::normalize_session_title;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

pub(crate) fn read_varint(buf: &[u8], mut pos: usize) -> Option<(u64, usize)> {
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

pub(crate) fn read_ldb_block(raw: &[u8], offset: usize, size: usize) -> Option<Vec<u8>> {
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

pub(crate) fn extract_ldb_data_blocks(path: &Path) -> Vec<Vec<u8>> {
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

pub(crate) fn find_subslice(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    if needle.is_empty() || needle.len() > haystack.len() {
        return None;
    }
    haystack.windows(needle.len()).position(|w| w == needle)
}

pub(crate) fn parse_writebatch_kvs(rec: &[u8]) -> Vec<(Vec<u8>, Vec<u8>)> {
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

pub(crate) fn extract_wal_kvs(path: &Path) -> Vec<(Vec<u8>, Vec<u8>)> {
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

pub(crate) fn extract_ldb_kvs(path: &Path) -> Vec<(Vec<u8>, Vec<u8>)> {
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

pub(crate) fn decompress_idb_value(val: &[u8]) -> Option<Vec<u8>> {
    let pos = find_subslice(val, b"\xff\x11\x02")?;
    snappy_uncompress(&val[pos + 3..])
}

pub(crate) fn read_v8_string(buf: &[u8], mut pos: usize) -> Option<(String, usize)> {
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
                .as_chunks::<2>()
                .0
                .iter()
                .map(|c| u16::from_le_bytes(*c))
                .collect();
            let s = String::from_utf16(&units).ok()?;
            Some((s, end))
        }
        _ => None,
    }
}

pub(crate) fn read_v8_timestamp(chunk: &[u8], key: &[u8]) -> i64 {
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

pub(crate) fn read_v8_smi(chunk: &[u8], key: &[u8]) -> Option<i64> {
    let ki = find_subslice(chunk, key)?;
    let tpos = ki + key.len();
    if tpos + 1 < chunk.len() && chunk[tpos] == 0x49 {
        let (raw_v, _) = read_varint(chunk, tpos + 1)?;
        return Some(((raw_v >> 1) as i64) ^ -((raw_v & 1) as i64));
    }
    None
}

pub(crate) fn extract_log_records(raw: &[u8]) -> Vec<Vec<u8>> {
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

pub(crate) fn extract_v8_conversations_from_bytes(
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

