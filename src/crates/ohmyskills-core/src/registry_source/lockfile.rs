use super::{
    lockfile_path, sources_config_path, validate_skill_source, validate_source_name,
    RegistryPaths, SkillSource, SkillsLockfile, SourcesConfig, SOURCES_SCHEMA_VERSION,
};
use std::fs;
use std::path::{Path, PathBuf};

pub fn load_sources_config_from_path(path: &Path) -> Result<SourcesConfig, String> {
    if !path.exists() {
        return Ok(SourcesConfig::default());
    }
    let raw = fs::read_to_string(path)
        .map_err(|e| format!("读取 sources.json 失败 ({}): {}", path.display(), e))?;
    serde_json::from_str(&raw)
        .map_err(|e| format!("解析 sources.json 失败 ({}): {}", path.display(), e))
}

pub fn save_sources_config_to_path(path: &Path, config: &SourcesConfig) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("创建数据目录失败 ({}): {}", parent.display(), e))?;
    }
    let json = serde_json::to_string_pretty(config)
        .map_err(|e| format!("序列化 sources.json 失败: {}", e))?;
    fs::write(path, json)
        .map_err(|e| format!("写入 sources.json 失败 ({}): {}", path.display(), e))
}

pub fn load_sources_config() -> Result<SourcesConfig, String> {
    load_sources_config_from_path(&sources_config_path())
}

pub fn save_sources_config(config: &SourcesConfig) -> Result<(), String> {
    save_sources_config_to_path(&sources_config_path(), config)
}

pub fn load_lockfile_from_path(path: &Path) -> Result<SkillsLockfile, String> {
    if !path.exists() {
        return Ok(SkillsLockfile::default());
    }
    let raw = fs::read_to_string(path)
        .map_err(|e| format!("读取 skills.lock.json 失败 ({}): {}", path.display(), e))?;
    serde_json::from_str(&raw)
        .map_err(|e| format!("解析 skills.lock.json 失败 ({}): {}", path.display(), e))
}

pub fn save_lockfile_to_path(path: &Path, lock: &SkillsLockfile) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("创建数据目录失败 ({}): {}", parent.display(), e))?;
    }
    let json = serde_json::to_string_pretty(lock)
        .map_err(|e| format!("序列化 skills.lock.json 失败: {}", e))?;
    fs::write(path, json)
        .map_err(|e| format!("写入 skills.lock.json 失败 ({}): {}", path.display(), e))
}

pub fn load_lockfile() -> Result<SkillsLockfile, String> {
    load_lockfile_from_path(&lockfile_path())
}

pub fn save_lockfile(lock: &SkillsLockfile) -> Result<(), String> {
    save_lockfile_to_path(&lockfile_path(), lock)
}

pub fn add_source_with_paths(paths: &RegistryPaths, source: SkillSource) -> Result<SkillSource, String> {
    let validated = validate_skill_source(source)?;
    let mut cfg = load_sources_config_from_path(&paths.sources_file)?;
    if let Some(existing) = cfg.sources.iter_mut().find(|s| s.name == validated.name) {
        *existing = validated.clone();
    } else {
        cfg.sources.push(validated.clone());
    }
    cfg.schema_version = SOURCES_SCHEMA_VERSION;
    save_sources_config_to_path(&paths.sources_file, &cfg)?;
    Ok(validated)
}

pub fn remove_source_with_paths(paths: &RegistryPaths, name: &str) -> Result<bool, String> {
    let clean = validate_source_name(name)?;
    let mut cfg = load_sources_config_from_path(&paths.sources_file)?;
    let before = cfg.sources.len();
    cfg.sources.retain(|s| s.name != clean);
    let removed = cfg.sources.len() != before;
    if removed {
        save_sources_config_to_path(&paths.sources_file, &cfg)?;
        let cached = paths.cache_dir.join(&clean);
        if cached.exists() {
            let _ = fs::remove_dir_all(&cached);
        }
    }
    Ok(removed)
}

pub(crate) fn collect_tree_files(root: &Path, cur: &Path, out: &mut Vec<(String, PathBuf)>) -> Result<(), String> {
    let entries =
        fs::read_dir(cur).map_err(|e| format!("遍历目录失败 ({}): {}", cur.display(), e))?;
    for entry in entries.flatten() {
        let p = entry.path();
        let name = entry.file_name();
        let name_str = name.to_string_lossy();
        if matches!(name_str.as_ref(), ".git" | ".DS_Store" | "node_modules") {
            continue;
        }
        let ft = entry
            .file_type()
            .map_err(|e| format!("读取文件类型失败 ({}): {}", p.display(), e))?;
        if ft.is_dir() {
            collect_tree_files(root, &p, out)?;
        } else if ft.is_file() {
            let rel = p
                .strip_prefix(root)
                .unwrap_or(&p)
                .to_string_lossy()
                .replace('\\', "/");
            out.push((rel, p));
        }
    }
    Ok(())
}

pub fn compute_tree_sha256(dir: &Path) -> Result<String, String> {
    if !dir.is_dir() {
        return Err(format!("目标不是目录: {}", dir.display()));
    }
    let mut files = Vec::new();
    collect_tree_files(dir, dir, &mut files)?;
    files.sort_by(|a, b| a.0.cmp(&b.0));

    let mut hasher = Sha256::new();
    for (rel, path) in files {
        let bytes = fs::read(&path)
            .map_err(|e| format!("读取文件失败 ({}): {}", path.display(), e))?;
        hasher.update(rel.as_bytes());
        hasher.update(&[0]);
        hasher.update(&(bytes.len() as u64).to_be_bytes());
        hasher.update(&[0]);
        hasher.update(&bytes);
    }
    Ok(hasher.finalize_hex())
}

pub(crate) fn base64_encode(input: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(input.len().div_ceil(3) * 4);
    for chunk in input.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((n >> 18) & 0x3f) as usize] as char);
        out.push(TABLE[((n >> 12) & 0x3f) as usize] as char);
        out.push(if chunk.len() > 1 {
            TABLE[((n >> 6) & 0x3f) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[(n & 0x3f) as usize] as char
        } else {
            '='
        });
    }
    out
}

// Minimal dependency-free FIPS 180-4 SHA-256 implementation.
pub(crate) struct Sha256 {
    state: [u32; 8],
    bit_len: u64,
    buf: [u8; 64],
    buf_len: usize,
}

impl Sha256 {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];

    pub(crate) fn new() -> Self {
        Self {
            state: [
                0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
                0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
            ],
            bit_len: 0,
            buf: [0u8; 64],
            buf_len: 0,
        }
    }

    fn compress(&mut self, block: &[u8; 64]) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                block[i * 4],
                block[i * 4 + 1],
                block[i * 4 + 2],
                block[i * 4 + 3],
            ]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut h] = self.state;
        for (k, &wi) in Self::K.iter().zip(w.iter()) {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let temp1 = h
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(*k)
                .wrapping_add(wi);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let temp2 = s0.wrapping_add(maj);
            h = g;
            g = f;
            f = e;
            e = d.wrapping_add(temp1);
            d = c;
            c = b;
            b = a;
            a = temp1.wrapping_add(temp2);
        }
        self.state[0] = self.state[0].wrapping_add(a);
        self.state[1] = self.state[1].wrapping_add(b);
        self.state[2] = self.state[2].wrapping_add(c);
        self.state[3] = self.state[3].wrapping_add(d);
        self.state[4] = self.state[4].wrapping_add(e);
        self.state[5] = self.state[5].wrapping_add(f);
        self.state[6] = self.state[6].wrapping_add(g);
        self.state[7] = self.state[7].wrapping_add(h);
    }

    pub(crate) fn update(&mut self, data: &[u8]) {
        let mut offset = 0;
        while offset < data.len() {
            let take = (64 - self.buf_len).min(data.len() - offset);
            self.buf[self.buf_len..self.buf_len + take].copy_from_slice(&data[offset..offset + take]);
            self.buf_len += take;
            offset += take;
            if self.buf_len == 64 {
                let block = self.buf;
                self.compress(&block);
                self.buf_len = 0;
            }
        }
        self.bit_len = self.bit_len.wrapping_add((data.len() as u64) * 8);
    }

    pub(crate) fn finalize_hex(mut self) -> String {
        let bit_len = self.bit_len;
        self.buf[self.buf_len] = 0x80;
        self.buf_len += 1;
        if self.buf_len > 56 {
            while self.buf_len < 64 {
                self.buf[self.buf_len] = 0;
                self.buf_len += 1;
            }
            let block = self.buf;
            self.compress(&block);
            self.buf_len = 0;
        }
        while self.buf_len < 56 {
            self.buf[self.buf_len] = 0;
            self.buf_len += 1;
        }
        self.buf[56..64].copy_from_slice(&bit_len.to_be_bytes());
        let block = self.buf;
        self.compress(&block);
        let mut hex = String::with_capacity(64);
        for word in self.state {
            hex.push_str(&format!("{:08x}", word));
        }
        hex
    }
}
