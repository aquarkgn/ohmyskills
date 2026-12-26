//! Local HTTP surface for editor panels (DSH `ohmyskills-peek` and friends).
//!
//! The server is a thin read-only view over the same stores the CLI writes:
//! `registry.json` for skills, `history.json` for usage weighting and
//! `analytics.json` for cross-editor session history. It binds loopback only and
//! speaks a deliberately small HTTP/1.1 subset (one request per connection,
//! no keep-alive, no chunked bodies) so the binary stays dependency-free.
//!
//! Endpoints
//! - `GET  /health`                      liveness + catalog size
//! - `GET  /route?q=&limit=`             skill ranking (same scoring as `route`)
//! - `GET  /search?q=&kind=&limit=`      `session` history or `prompt` scenarios
//! - `GET  /skill/:name/doc?lines=`      first N lines of a skill's SKILL.md
//! - `POST /record`                      `{skill, prompt, source, outcome}`

use ohmyskills_core::catalog::{get_catalog_dir, load_registry, scan_and_rebuild_registry};
use ohmyskills_core::history::{load_history, rank_skills, record_usage};
use ohmyskills_core::models::{AnalyticsReport, Registry, RouteCandidate, SessionGroup};
use std::collections::HashMap;
use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

const DEFAULT_PORT: u16 = 39091;
const MAX_BODY_BYTES: usize = 64 * 1024;
const SESSION_SCAN_LIMIT: usize = 4000;
/// Serializes writes to `history.json` so the CLI and the server never interleave.
static HISTORY_LOCK: OnceLock<Mutex<()>> = OnceLock::new();

fn history_lock() -> &'static Mutex<()> {
    HISTORY_LOCK.get_or_init(|| Mutex::new(()))
}

/// Default loopback port of the panel service.
pub fn default_port() -> u16 {
    DEFAULT_PORT
}

/// Entry point for `ohmyskills serve`.
pub fn run(port: u16, quiet: bool) {
    let addr = format!("127.0.0.1:{}", port);
    let listener = match TcpListener::bind(&addr) {
        Ok(l) => l,
        Err(e) => {
            eprintln!("无法监听 {}: {} (端口可能已被占用)", addr, e);
            std::process::exit(1);
        }
    };

    // Refresh the registry when the store is missing; a present registry is trusted
    // so startup stays instant (the panel probes /health on every mount anyway).
    if load_registry().is_err() {
        let _ = scan_and_rebuild_registry();
    }

    if !quiet {
        let skills = load_registry().map(|r| r.total).unwrap_or(0);
        println!("OhMySkills 本地服务已启动: http://{}", addr);
        println!(
            "  技能数: {}  端点: /health /route /search /skill/:name/doc /record",
            skills
        );
        println!("  按 Ctrl+C 停止");
    }

    if !crate::daemon::is_daemon_installed() {
        if let Err(e) = crate::daemon::install_daemon() {
            if !quiet {
                eprintln!("提示: 后台定时扫描服务未能注册 ({}), 仅影响自动刷新，不影响本次服务", e);
            }
        } else if !quiet {
            println!("  已注册后台定时扫描，技能变更后会自行刷新索引");
        }
    }

    for stream in listener.incoming() {
        match stream {
            Ok(stream) => {
                std::thread::spawn(move || {
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(10)));
                    let _ = stream.set_write_timeout(Some(Duration::from_secs(10)));
                    let _ = handle_connection(stream);
                });
            }
            Err(e) => eprintln!("连接失败: {}", e),
        }
    }
}

struct Request {
    method: String,
    path: String,
    query: HashMap<String, String>,
    origin: Option<String>,
    body: Vec<u8>,
}

impl Request {
    fn param(&self, key: &str) -> Option<&str> {
        self.query.get(key).map(|s| s.as_str())
    }

    fn param_usize(&self, key: &str, default: usize) -> usize {
        self.param(key)
            .and_then(|v| v.parse::<usize>().ok())
            .map(|v| v.clamp(1, 50))
            .unwrap_or(default)
    }
}

fn handle_connection(mut stream: TcpStream) -> std::io::Result<()> {
    let mut reader = BufReader::new(stream.try_clone()?);

    let mut request_line = String::new();
    if reader.read_line(&mut request_line)? == 0 {
        return Ok(());
    }
    let mut parts = request_line.trim_end_matches(['\r', '\n']).split(' ');
    let method = parts.next().unwrap_or("").to_string();
    let target = parts.next().unwrap_or("/").to_string();

    let (raw_path, raw_query) = match target.split_once('?') {
        Some((path, query)) => (path.to_string(), query.to_string()),
        None => (target.clone(), String::new()),
    };

    let mut content_length = 0usize;
    let mut origin: Option<String> = None;
    loop {
        let mut line = String::new();
        if reader.read_line(&mut line)? == 0 {
            break;
        }
        let trimmed = line.trim_end_matches(['\r', '\n']);
        if trimmed.is_empty() {
            break;
        }
        if let Some((name, value)) = trimmed.split_once(':') {
            if name.eq_ignore_ascii_case("content-length") {
                content_length = value.trim().parse().unwrap_or(0);
            } else if name.eq_ignore_ascii_case("origin") {
                let v = value.trim();
                if !v.is_empty() {
                    origin = Some(v.to_string());
                }
            }
        }
    }
    if content_length > MAX_BODY_BYTES {
        return write_response(
            &mut stream,
            413,
            "application/json",
            "{\"error\":\"body too large\"}",
            origin.as_deref(),
        );
    }
    let mut body = vec![0u8; content_length];
    if content_length > 0 {
        reader.read_exact(&mut body)?;
    }

    let request = Request {
        method,
        path: percent_decode(&raw_path),
        query: parse_query(&raw_query),
        origin,
        body,
    };

    respond(&mut stream, request)
}

fn is_loopback_host(host_port: &str) -> bool {
    if host_port.starts_with('[') {
        let Some((host, rest)) = host_port.split_once(']') else {
            return false;
        };
        if host != "[::1" {
            return false;
        }
        return rest.is_empty()
            || rest
                .strip_prefix(':')
                .map(|p| !p.is_empty() && p.chars().all(|c| c.is_ascii_digit()))
                .unwrap_or(false);
    }
    let (host, port) = match host_port.split_once(':') {
        Some((h, p)) => (h, Some(p)),
        None => (host_port, None),
    };
    if !matches!(host, "127.0.0.1" | "localhost") {
        return false;
    }
    port.map(|p| !p.is_empty() && p.chars().all(|c| c.is_ascii_digit()))
        .unwrap_or(true)
}

fn is_allowed_origin_with_extra(origin: Option<&str>, extra_csv: &str) -> bool {
    let Some(raw) = origin else {
        return true;
    };
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return true;
    }
    if matches!(
        trimmed,
        "tauri://localhost" | "https://tauri.localhost" | "http://tauri.localhost"
    ) {
        return true;
    }
    if let Some(rest) = trimmed.strip_prefix("http://") {
        if is_loopback_host(rest) {
            return true;
        }
    }
    extra_csv
        .split(',')
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .any(|allowed| allowed == trimmed)
}

fn is_allowed_origin(origin: Option<&str>) -> bool {
    let extra = std::env::var("OHMYSKILLS_CORS_ORIGINS").unwrap_or_default();
    is_allowed_origin_with_extra(origin, &extra)
}

fn respond(stream: &mut TcpStream, req: Request) -> std::io::Result<()> {
    let req_origin = req.origin.as_deref();
    let allowed_origin = is_allowed_origin(req_origin);
    match (req.method.as_str(), req.path.as_str()) {
        ("GET", "/health") => {
            let skills = load_registry().map(|r| r.total).unwrap_or(0);
            let history = load_history();
            let payload = format!(
                "{{\"ok\":true,\"service\":\"ohmyskills\",\"version\":\"{}\",\"skills\":{},\"tracked_skills\":{}}}",
                env!("CARGO_PKG_VERSION"),
                skills,
                history.records.len()
            );
            write_response(stream, 200, "application/json", &payload, req_origin)
        }
        ("GET", "/route") => {
            let query = req.param("q").unwrap_or("").to_string();
            let limit = req.param_usize("limit", 5);
            let registry = registry_or_scan();
            let history = load_history();
            let candidates = rank_skills(&query, &registry, &history, limit);
            write_response(
                stream,
                200,
                "application/json",
                &route_json(&candidates),
                req_origin,
            )
        }
        ("GET", "/search") => {
            let query = req.param("q").unwrap_or("").to_string();
            let kind = req.param("kind").unwrap_or("session").to_string();
            let limit = req.param_usize("limit", 6);
            let registry = registry_or_scan();
            match kind.as_str() {
                "session" => write_response(
                    stream,
                    200,
                    "application/json",
                    &search_sessions_json(&query, &registry, limit),
                    req_origin,
                ),
                "prompt" => write_response(
                    stream,
                    200,
                    "application/json",
                    &search_prompts_json(&query, &registry, limit),
                    req_origin,
                ),
                other => write_response(
                    stream,
                    400,
                    "application/json",
                    &format!(
                        "{{\"error\":\"unknown kind '{}'\",\"kinds\":[\"session\",\"prompt\"]}}",
                        escape_json(other)
                    ),
                    req_origin,
                ),
            }
        }
        ("GET", path) if path.starts_with("/skill/") && path.ends_with("/doc") => {
            let name = path
                .trim_start_matches("/skill/")
                .trim_end_matches("/doc")
                .trim_end_matches('/');
            let lines = req.param_usize("lines", 40);
            match read_skill_doc(name, lines) {
                Some(json) => write_response(stream, 200, "application/json", &json, req_origin),
                None => write_response(
                    stream,
                    404,
                    "application/json",
                    &format!("{{\"error\":\"skill not found: {}\"}}", escape_json(name)),
                    req_origin,
                ),
            }
        }
        ("POST", "/record") => {
            if !allowed_origin {
                return write_response(
                    stream,
                    403,
                    "application/json",
                    "{\"error\":\"origin not allowed\"}",
                    None,
                );
            }
            let text = String::from_utf8_lossy(&req.body).to_string();
            match record_json(&text) {
                Ok(skill) => write_response(
                    stream,
                    200,
                    "application/json",
                    &format!("{{\"ok\":true,\"skill\":\"{}\"}}", escape_json(&skill)),
                    req_origin,
                ),
                Err(message) => write_response(
                    stream,
                    400,
                    "application/json",
                    &format!("{{\"error\":\"{}\"}}", escape_json(&message)),
                    req_origin,
                ),
            }
        }
        ("OPTIONS", _) => {
            if !allowed_origin {
                return write_response(
                    stream,
                    403,
                    "application/json",
                    "{\"error\":\"origin not allowed\"}",
                    None,
                );
            }
            write_response(stream, 204, "text/plain", "", req_origin)
        }
        ("GET", path) => {
            if !try_serve_static(stream, path, req_origin)? {
                write_response(
                    stream,
                    404,
                    "application/json",
                    "{\"error\":\"not found\"}",
                    req_origin,
                )?;
            }
            Ok(())
        }
        ("POST", _) => {
            write_response(
                stream,
                404,
                "application/json",
                "{\"error\":\"not found\"}",
                req_origin,
            )
        }
        _ => write_response(
            stream,
            404,
            "application/json",
            "{\"error\":\"not found\"}",
            req_origin,
        ),
    }
}

pub(crate) fn registry_or_scan() -> Registry {
    load_registry().unwrap_or_else(|_| scan_and_rebuild_registry().unwrap_or_default())
}

fn write_response(
    stream: &mut TcpStream,
    status: u16,
    content_type: &str,
    body: &str,
    origin: Option<&str>,
) -> std::io::Result<()> {
    write_bytes_response(stream, status, content_type, body.as_bytes(), origin)
}

fn write_bytes_response(
    stream: &mut TcpStream,
    status: u16,
    content_type: &str,
    body: &[u8],
    origin: Option<&str>,
) -> std::io::Result<()> {
    let reason = match status {
        200 => "OK",
        204 => "No Content",
        400 => "Bad Request",
        403 => "Forbidden",
        404 => "Not Found",
        413 => "Payload Too Large",
        _ => "OK",
    };
    let ct_header = if content_type.starts_with("text/")
        || content_type.contains("json")
        || content_type.contains("javascript")
    {
        format!("{}; charset=utf-8", content_type)
    } else {
        content_type.to_string()
    };
    let cors_headers = match origin {
        Some(o) if is_allowed_origin(Some(o)) => format!(
            "Access-Control-Allow-Origin: {}\r\nVary: Origin\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: content-type\r\n",
            o.trim()
        ),
        _ => String::new(),
    };
    let head = format!(
        "HTTP/1.1 {} {}\r\nContent-Type: {}\r\nContent-Length: {}\r\n{}Cache-Control: no-store\r\nConnection: close\r\n\r\n",
        status,
        reason,
        ct_header,
        body.len(),
        cors_headers
    );
    stream.write_all(head.as_bytes())?;
    stream.write_all(body)?;
    stream.flush()
}

fn content_type_for(path: &std::path::Path) -> &'static str {
    match path.extension().and_then(|e| e.to_str()).unwrap_or("") {
        "html" | "htm" => "text/html",
        "js" | "mjs" => "application/javascript",
        "json" => "application/json",
        "css" => "text/css",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "ico" => "image/x-icon",
        "txt" | "md" => "text/plain",
        _ => "application/octet-stream",
    }
}

fn try_serve_static(
    stream: &mut TcpStream,
    raw_path: &str,
    origin: Option<&str>,
) -> std::io::Result<bool> {
    let rel = raw_path.trim_start_matches('/');
    if rel.is_empty() || rel.contains("..") || rel.contains('\\') {
        return Ok(false);
    }

    // 仅向桌面端与本地工具提供 JSON 运行数据，不再在浏览器托管 HTML 页面。
    let allowed_json = [
        "registry.json",
        "analytics.json",
        "history.json",
        "sync_report.json",
    ];
    if !allowed_json.contains(&rel) {
        return Ok(false);
    }

    let path = ohmyskills_core::catalog::get_ohmyskills_dir().join(rel);
    if path.is_file() {
        if let Ok(bytes) = std::fs::read(&path) {
            write_bytes_response(stream, 200, content_type_for(&path), &bytes, origin)?;
            return Ok(true);
        }
    }
    Ok(false)
}

// ---------------------------------------------------------------------------
// Endpoint payload builders
// ---------------------------------------------------------------------------

pub(crate) fn route_json(candidates: &[RouteCandidate]) -> String {
    let mut out = String::from("{\"ok\":true,\"candidates\":[");
    for (index, candidate) in candidates.iter().enumerate() {
        if index > 0 {
            out.push(',');
        }
        let skill = &candidate.skill;
        let prompts: Vec<String> = skill
            .prompts
            .iter()
            .take(3)
            .map(|p| {
                format!(
                    "{{\"title\":\"{}\",\"prompt\":\"{}\",\"scenario\":\"{}\"}}",
                    escape_json(&p.title),
                    escape_json(&p.prompt),
                    escape_json(&p.scenario)
                )
            })
            .collect();
        out.push_str(&format!(
            "{{\"name\":\"{}\",\"domain\":\"{}\",\"domain_name\":\"{}\",\"description\":\"{}\",\"score\":{:.4},\"reason\":\"{}\",\"history_count\":{},\"path\":\"{}\",\"prompts\":[{}]}}",
            escape_json(&skill.name),
            escape_json(&skill.domain),
            escape_json(&skill.domain_name),
            escape_json(&truncate(&skill.description, 300)),
            candidate.score,
            escape_json(&candidate.match_reason),
            candidate.history_count,
            escape_json(&skill.path),
            prompts.join(",")
        ));
    }
    out.push_str("]}");
    out
}

fn load_analytics() -> Option<AnalyticsReport> {
    let path = ohmyskills_core::catalog::get_ohmyskills_dir().join("analytics.json");
    let data = fs::read_to_string(path).ok()?;
    serde_json::from_str(&data).ok()
}

pub(crate) fn search_sessions_json(query: &str, registry: &Registry, limit: usize) -> String {
    let analytics = load_analytics();
    let needle = query.trim().to_lowercase();
    let mut rows: Vec<(f64, &SessionGroup, String, String, i64, String)> = Vec::new();
    let mut seen: std::collections::HashSet<String> = std::collections::HashSet::new();

    if let Some(report) = analytics.as_ref() {
        // A keyword that maps onto a skill lets its past sessions inherit relevance.
        let mut trigger_skills: Vec<&str> = Vec::new();
        if !needle.is_empty() {
            for (name, skill) in &registry.skills {
                if skill
                    .triggers
                    .iter()
                    .any(|t| !t.is_empty() && needle.contains(&t.to_lowercase()))
                {
                    trigger_skills.push(name.as_str());
                }
            }
        }

        for group in report.sessions_tree.iter().take(SESSION_SCAN_LIMIT) {
            for message in group.messages.iter() {
                let prompt = message.user_prompt.trim();
                if prompt.is_empty() {
                    continue;
                }
                let lower_prompt = prompt.to_lowercase();
                let mut score: f64 = 0.0;

                if !needle.is_empty() {
                    if lower_prompt.contains(&needle) {
                        score += 1.6;
                    } else {
                        score += match longest_overlap(&lower_prompt, &needle) {
                            4..=usize::MAX => 1.4,
                            3 => 0.7,
                            2 => 0.25,
                            _ => 0.0,
                        };
                    }
                }

                let matched = message.matched_skill.trim();
                if !matched.is_empty() {
                    if !needle.is_empty() && matched.to_lowercase() == needle {
                        score += 0.6;
                    }
                    if trigger_skills.iter().any(|name| *name == matched) {
                        score += 0.45;
                    }
                }
                if score < 0.95 {
                    continue;
                }

                let age_secs = (now_secs() - message.timestamp).max(0) as f64;
                score += (0.3 - (age_secs / (90.0 * 86400.0)) * 0.3).max(0.0);

                let key: String = prompt.chars().take(80).collect();
                if !seen.insert(key) {
                    continue;
                }
                rows.push((
                    score,
                    group,
                    truncate(prompt, 220),
                    matched.to_string(),
                    message.timestamp,
                    group.editor.clone(),
                ));
            }
        }
    }

    rows.sort_by(|a, b| {
        b.0.partial_cmp(&a.0)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| b.4.cmp(&a.4))
    });

    let mut out = String::from("{\"ok\":true,\"kind\":\"session\",\"items\":[");
    for (index, (score, group, prompt, matched, stamp, editor)) in rows.iter().take(limit).enumerate() {
        if index > 0 {
            out.push(',');
        }
        out.push_str(&format!(
            "{{\"score\":{:.4},\"editor\":\"{}\",\"session_id\":\"{}\",\"timestamp\":{},\"snippet\":\"{}\",\"matched_skill\":\"{}\"}}",
            score,
            escape_json(editor),
            escape_json(&group.session_id),
            stamp,
            escape_json(prompt),
            escape_json(matched)
        ));
    }
    out.push_str("]}");
    out
}

/// Longest contiguous overlap (2..=6 chars) of `needle` found inside `haystack`.
fn longest_overlap(haystack: &str, needle: &str) -> usize {
    let hay: Vec<char> = haystack.chars().collect();
    let chars: Vec<char> = needle.chars().collect();
    let longest = chars.len().min(6);
    for size in (2..=longest).rev() {
        for start in 0..=(chars.len().saturating_sub(size)) {
            let piece: String = chars[start..start + size].iter().collect();
            if piece.trim().is_empty() {
                continue;
            }
            if contains_chars(&hay, &piece) {
                return size;
            }
        }
    }
    0
}

fn contains_chars(haystack: &[char], needle: &str) -> bool {
    let needle_chars: Vec<char> = needle.chars().collect();
    if needle_chars.is_empty() || needle_chars.len() > haystack.len() {
        return false;
    }
    haystack
        .windows(needle_chars.len())
        .any(|window| window == needle_chars.as_slice())
}

fn search_prompts_json(query: &str, registry: &Registry, limit: usize) -> String {
    let history = load_history();
    let routed = rank_skills(query, registry, &history, 10);
    let mut rank: HashMap<String, usize> = HashMap::new();
    for (index, candidate) in routed.iter().enumerate() {
        rank.insert(candidate.skill.name.clone(), index);
    }

    let needle = query.trim().to_lowercase();
    let copy_intent = ["整理", "文档", "保存", "记录", "总结", "归档"]
        .iter()
        .any(|word| needle.contains(word));
    let report_intent = ["周报", "日报", "月报", "汇报"]
        .iter()
        .any(|word| needle.contains(word));

    let mut rows: Vec<(f64, String, String, String, String)> = Vec::new();
    let mut seen: std::collections::HashSet<String> = std::collections::HashSet::new();
    for skill in registry.skills.values() {
        for prompt in skill.prompts.iter() {
            if prompt.prompt.is_empty() {
                continue;
            }
            let mut score = 0.0;
            if copy_intent && skill.name == "notes" {
                score += 1.2;
            }
            if report_intent && skill.name == "work-report" {
                score += 1.2;
            }
            if let Some(pos) = rank.get(&skill.name) {
                score += 1.4 - (*pos as f64) * 0.12;
            }
            let haystack =
                format!("{} {} {}", prompt.prompt, prompt.title, prompt.scenario).to_lowercase();
            if !needle.is_empty() && haystack.contains(&needle) {
                score += 1.2;
            }
            if score <= 0.0 {
                continue;
            }
            if !seen.insert(prompt.prompt.clone()) {
                continue;
            }
            rows.push((
                score,
                skill.name.clone(),
                prompt.title.clone(),
                prompt.prompt.clone(),
                prompt.scenario.clone(),
            ));
        }
    }
    rows.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));

    let mut out = String::from("{\"ok\":true,\"kind\":\"prompt\",\"items\":[");
    for (index, (score, skill, title, prompt, scenario)) in rows.iter().take(limit).enumerate() {
        if index > 0 {
            out.push(',');
        }
        out.push_str(&format!(
            "{{\"score\":{:.4},\"skill\":\"{}\",\"title\":\"{}\",\"prompt\":\"{}\",\"scenario\":\"{}\"}}",
            score,
            escape_json(skill),
            escape_json(title),
            escape_json(prompt),
            escape_json(scenario)
        ));
    }
    out.push_str("]}");
    out
}

/// Resolve a skill's `SKILL.md` and return its first `lines` lines.
pub(crate) fn read_skill_doc(name: &str, lines: usize) -> Option<String> {
    if name.is_empty() || name.contains('/') || name.contains('\\') || name.contains("..") {
        return None;
    }
    let base = get_catalog_dir();
    let candidates = [
        base.join(name).join("SKILL.md"),
        base.join(format!("{}.md", name)),
    ];
    let path = candidates.into_iter().find(|p| p.is_file())?;
    let content = fs::read_to_string(&path).ok()?;
    let total = content.lines().count();
    let head: String = content
        .lines()
        .take(lines.clamp(1, 400))
        .collect::<Vec<_>>()
        .join("\n");
    Some(format!(
        "{{\"ok\":true,\"name\":\"{}\",\"path\":\"{}\",\"lines_total\":{},\"head\":\"{}\"}}",
        escape_json(name),
        escape_json(&path.to_string_lossy()),
        total,
        escape_json(&head)
    ))
}

pub(crate) fn record_json(body: &str) -> Result<String, String> {
    let value: serde_json::Value =
        serde_json::from_str(body).map_err(|e| format!("invalid json: {}", e))?;
    let skill = value
        .get("skill")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "missing field 'skill'".to_string())?;
    if skill.contains('/') || skill.contains('\\') || skill.contains("..") {
        return Err("invalid skill name".to_string());
    }
    let prompt = value.get("prompt").and_then(|v| v.as_str()).unwrap_or("");
    let source = value
        .get("source")
        .and_then(|v| v.as_str())
        .unwrap_or("unknown");
    let outcome = value
        .get("outcome")
        .and_then(|v| v.as_str())
        .unwrap_or("fill");

    let _guard = history_lock()
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    record_usage(
        &skill,
        if prompt.trim().is_empty() {
            None
        } else {
            Some(prompt)
        },
    );

    // Append an audit line so the panel's carrier ("source") is recoverable later.
    let line = format!(
        "{{\"ts\":{},\"skill\":\"{}\",\"source\":\"{}\",\"outcome\":\"{}\",\"prompt\":\"{}\"}}\n",
        now_secs(),
        escape_json(&skill),
        escape_json(source),
        escape_json(outcome),
        escape_json(&truncate(prompt, 200))
    );
    let audit = ohmyskills_core::catalog::get_ohmyskills_dir().join("panel-events.jsonl");
    if let Ok(mut file) = fs::OpenOptions::new().create(true).append(true).open(audit) {
        let _ = file.write_all(line.as_bytes());
    }
    Ok(skill)
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

fn now_secs() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

fn truncate(text: &str, max: usize) -> String {
    let chars: Vec<char> = text.chars().collect();
    if chars.len() <= max {
        text.to_string()
    } else {
        let mut out: String = chars[..max.saturating_sub(1)].iter().collect();
        out.push('…');
        out
    }
}

fn escape_json(text: &str) -> String {
    let mut out = String::with_capacity(text.len() + 8);
    for ch in text.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out
}

fn percent_decode(text: &str) -> String {
    let bytes = text.as_bytes().to_vec();
    let mut out: Vec<u8> = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        match bytes[index] {
            b'%' if index + 2 < bytes.len() => {
                let hex = std::str::from_utf8(&bytes[index + 1..index + 3]).unwrap_or("");
                match u8::from_str_radix(hex, 16) {
                    Ok(byte) => {
                        out.push(byte);
                        index += 3;
                    }
                    Err(_) => {
                        out.push(b'%');
                        index += 1;
                    }
                }
            }
            byte => {
                out.push(byte);
                index += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).to_string()
}

fn parse_query(raw: &str) -> HashMap<String, String> {
    let mut map = HashMap::new();
    for pair in raw.split('&').filter(|s| !s.is_empty()) {
        let (key, value) = match pair.split_once('=') {
            Some((k, v)) => (k, v),
            None => (pair, ""),
        };
        // `+` is form-encoding for a space; query strings arrive either way.
        let value = value.replace('+', " ");
        map.insert(percent_decode(key), percent_decode(&value));
    }
    map
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_query_pairs() {
        let query = parse_query("q=%E6%97%A5%E7%A8%8B+%E9%87%8C&limit=3");
        assert_eq!(query.get("q").map(|s| s.as_str()), Some("日程 里"));
        assert_eq!(query.get("limit").map(|s| s.as_str()), Some("3"));
    }

    #[test]
    fn escapes_json_control_characters() {
        assert_eq!(escape_json("a\"b\\c\n"), "a\\\"b\\\\c\\n");
    }

    #[test]
    fn truncates_by_char_boundary() {
        assert_eq!(truncate("abcdef", 10), "abcdef");
        assert_eq!(truncate("abcdef", 4), "abc…");
    }

    #[test]
    fn rejects_path_traversal() {
        assert!(read_skill_doc("../etc/passwd", 10).is_none());
        assert!(read_skill_doc("a/b", 10).is_none());
        assert!(read_skill_doc("a\\b", 10).is_none());
        assert!(read_skill_doc("", 10).is_none());
    }

    #[test]
    fn record_json_rejects_traversal_and_empty_skill() {
        assert!(record_json(r#"{"skill":"../etc/passwd"}"#).is_err());
        assert!(record_json(r#"{"skill":"dir/skill"}"#).is_err());
        assert!(record_json(r#"{"skill":"dir\\skill"}"#).is_err());
        assert!(record_json(r#"{"skill":"   "}"#).is_err());
    }

    #[test]
    fn finds_char_windows() {
        let hay: Vec<char> = "帮我把方案整理成文档".chars().collect();
        assert!(contains_chars(&hay, "整理"));
        assert!(!contains_chars(&hay, "报表"));
    }

    #[test]
    fn overlap_prefers_the_longest_piece() {
        assert_eq!(longest_overlap("下一步处理文档归档", "整理文档"), 3);
        assert_eq!(longest_overlap("帮我把方案整理成文档", "整理成"), 3);
        assert_eq!(longest_overlap("帮我把方案整理成文档", "报表"), 0);
    }

    #[test]
    fn cors_origin_whitelist_allows_local_and_blocks_external() {
        assert!(is_allowed_origin_with_extra(None, ""));
        assert!(is_allowed_origin_with_extra(
            Some("http://127.0.0.1:39091"),
            ""
        ));
        assert!(is_allowed_origin_with_extra(
            Some("http://localhost:5173"),
            ""
        ));
        assert!(is_allowed_origin_with_extra(
            Some("http://[::1]:39090"),
            ""
        ));
        assert!(is_allowed_origin_with_extra(Some("tauri://localhost"), ""));
        assert!(is_allowed_origin_with_extra(
            Some("http://dsh.local:8080"),
            "http://dsh.local:8080"
        ));
        assert!(!is_allowed_origin_with_extra(
            Some("https://evil.example"),
            ""
        ));
        assert!(!is_allowed_origin_with_extra(
            Some("http://127.0.0.1.evil.example"),
            ""
        ));
    }

    #[test]
    fn respond_rejects_disallowed_origin_on_record_post() {
        let listener = TcpListener::bind("127.0.0.1:0").expect("bind loopback");
        let addr = listener.local_addr().expect("local addr");
        let handle = std::thread::spawn(move || {
            let (stream, _) = listener.accept().expect("accept");
            handle_connection(stream).expect("handle");
        });
        let mut client = TcpStream::connect(addr).expect("connect");
        client
            .write_all(
                b"POST /record HTTP/1.1\r\nHost: 127.0.0.1\r\nOrigin: https://evil.example\r\nContent-Type: application/json\r\nContent-Length: 2\r\n\r\n{}",
            )
            .expect("write");
        let mut resp = String::new();
        client.read_to_string(&mut resp).expect("read");
        handle.join().expect("join");
        assert!(resp.starts_with("HTTP/1.1 403 Forbidden"), "resp: {}", resp);
        assert!(!resp.contains("Access-Control-Allow-Origin"));
    }
}
