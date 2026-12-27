//! Portless local MCP Server over stdio (JSON-RPC 2.0, newline-delimited).
//! Reuses `server.rs` query/doc/record helpers and `ohmyskills-core` Rule Audit.

use crate::{parse_directory, server};
use ohmyskills_core::history::{load_history, rank_skills};
use ohmyskills_core::registry_source::{
    detect_lock_drift_with_paths, detect_source_conflicts_with_paths,
    list_source_statuses_with_paths, RegistryPaths,
};
use ohmyskills_core::skillsync::export_project_rules;
use ohmyskills_core::{
    build_handoff_card, diagnose_skills_in_dir, format_sarif, load_session_for_handoff,
    render_handoff_markdown, run_routines_snapshot, scanner, HandoffOptions,
};
use serde_json::{json, Value};
use std::io::{self, BufRead, Write};
use std::path::Path;

const MCP_PROTOCOL_VERSION: &str = "2024-11-05";

pub fn format_mcp_config(target: &str) -> Result<String, String> {
    let bin = "ohmyskills";
    match target.trim().to_ascii_lowercase().as_str() {
        "codex" | "openai-codex" => Ok(format!(
            "[mcp_servers.ohmyskills]\ncommand = \"{}\"\nargs = [\"mcp\"]\n",
            bin
        )),
        "cursor" | "claude" | "claude-code" | "antigravity" | "gemini" => {
            let obj = json!({
                "mcpServers": {
                    "ohmyskills": {
                        "command": bin,
                        "args": ["mcp"]
                    }
                }
            });
            serde_json::to_string_pretty(&obj)
                .map(|s| s + "\n")
                .map_err(|e| format!("序列化 MCP 配置失败: {}", e))
        }
        other => Err(format!(
            "不支持的 MCP 目标 '{}'（可选: cursor, claude, codex, antigravity）",
            other
        )),
    }
}

fn tool_definitions() -> Value {
    json!([
        {
            "name": "route_skills",
            "description": "Rank local OhMySkills catalog entries for a user intent query using keyword and usage weighting.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "query": { "type": "string", "description": "User intent or task description." },
                    "limit": { "type": "integer", "minimum": 1, "maximum": 50, "default": 6 }
                },
                "required": ["query"]
            }
        },
        {
            "name": "get_skill_doc",
            "description": "Read the leading lines of a skill's SKILL.md documentation from the local catalog.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "name": { "type": "string", "description": "Skill identifier in the catalog." },
                    "lines": { "type": "integer", "minimum": 1, "maximum": 500, "default": 60 }
                },
                "required": ["name"]
            }
        },
        {
            "name": "audit_project_rules",
            "description": "Audit project AI rule files (.cursor/rules, CLAUDE.md, AGENTS.md) and return JSON or SARIF 2.1.0 diagnostics.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "dir": { "type": "string", "description": "Project directory path to audit." },
                    "format": { "type": "string", "enum": ["json", "sarif"], "default": "json" }
                },
                "required": ["dir"]
            }
        },
        {
            "name": "search_sessions",
            "description": "Search indexed cross-editor session history for matching prompts or skill invocations.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "query": { "type": "string", "description": "Search keywords." },
                    "limit": { "type": "integer", "minimum": 1, "maximum": 50, "default": 6 }
                },
                "required": ["query"]
            }
        },
        {
            "name": "record_skill_usage",
            "description": "Record a skill invocation event and optional prompt into local history.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "skill": { "type": "string", "description": "Skill identifier." },
                    "prompt": { "type": "string", "description": "Optional user prompt snippet." },
                    "source": { "type": "string", "description": "Optional caller source label.", "default": "mcp" }
                },
                "required": ["skill"]
            }
        },
        {
            "name": "list_sources",
            "description": "Read-only summary of configured private skill registry sources and lockfile drift status (no secret values).",
            "inputSchema": {
                "type": "object",
                "properties": {}
            }
        },
        {
            "name": "export_project_rules",
            "description": "Preview or export catalog skills as project-level AI rule files. Defaults to dry_run: true.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "target": { "type": "string", "description": "Target rule_file or project_export editor identifier (e.g. windsurf, cline, zed, devin, tabnine)." },
                    "dir": { "type": "string", "description": "Project directory path to export rules into." },
                    "dry_run": { "type": "boolean", "description": "Preview only without writing files.", "default": true }
                },
                "required": ["target", "dir"]
            }
        },
        {
            "name": "doctor_summary",
            "description": "Read-only combined health summary for a project rule directory plus local private source drift and conflict counts.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "dir": { "type": "string", "description": "Optional project directory path to audit.", "default": "." }
                }
            }
        },
        {
            "name": "list_packs",
            "description": "Read-only list of starter or local TeamPack manifest JSON files (*.pack.json / *.ompack.json) without installing anything.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "dir": { "type": "string", "description": "Optional directory containing pack JSON files.", "default": "examples/starter-packs" }
                }
            }
        },
        {
            "name": "create_handoff",
            "description": "Build a redacted, token-budgeted Context Handoff Card from local session history for cross-tool continuation.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "session_id": { "type": "string", "description": "Session ID from local analytics.json." },
                    "editor": { "type": "string", "description": "Optional editor ID filter (e.g. codex, claude, antigravity)." },
                    "max_tokens": { "type": "integer", "description": "Maximum token budget (150-8000).", "default": 1200 },
                    "format": { "type": "string", "enum": ["markdown", "json"], "default": "markdown" }
                },
                "required": ["session_id"]
            }
        },
        {
            "name": "routines_summary",
            "description": "Read-only governance routines snapshot covering rule drift, dead refs, prompt injection alerts, and private source drift/conflicts.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "dir": { "type": "string", "description": "Optional project directory path to inspect.", "default": "." }
                }
            }
        }
    ])
}

fn tool_text_result(text: String, is_error: bool) -> Value {
    json!({
        "content": [{ "type": "text", "text": text }],
        "isError": is_error
    })
}

fn call_tool(name: &str, args: &Value) -> Value {
    match name {
        "route_skills" => {
            let query = args.get("query").and_then(|v| v.as_str()).unwrap_or("").trim();
            if query.is_empty() {
                return tool_text_result("missing required argument: query".to_string(), true);
            }
            let limit = args
                .get("limit")
                .and_then(|v| v.as_u64())
                .map(|n| (n as usize).clamp(1, 50))
                .unwrap_or(6);
            let registry = server::registry_or_scan();
            let history = load_history();
            let candidates = rank_skills(query, &registry, &history, limit);
            tool_text_result(server::route_json(&candidates), false)
        }
        "get_skill_doc" => {
            let skill = args.get("name").and_then(|v| v.as_str()).unwrap_or("").trim();
            if skill.is_empty() {
                return tool_text_result("missing required argument: name".to_string(), true);
            }
            let lines = args
                .get("lines")
                .and_then(|v| v.as_u64())
                .map(|n| (n as usize).clamp(1, 500))
                .unwrap_or(60);
            match server::read_skill_doc(skill, lines) {
                Some(doc_json) => tool_text_result(doc_json, false),
                None => tool_text_result(format!("skill not found: {}", skill), true),
            }
        }
        "audit_project_rules" => {
            let dir = args.get("dir").and_then(|v| v.as_str()).unwrap_or("").trim();
            if dir.is_empty() {
                return tool_text_result("missing required argument: dir".to_string(), true);
            }
            let root = Path::new(dir);
            if !root.exists() || !root.is_dir() {
                return tool_text_result(format!("directory not found or unreadable: {}", dir), true);
            }
            let format = args
                .get("format")
                .and_then(|v| v.as_str())
                .unwrap_or("json")
                .to_ascii_lowercase();
            let skills = parse_directory(dir);
            let report = diagnose_skills_in_dir(&skills, root);
            let payload = if format == "sarif" {
                format_sarif(&report, Some(root), env!("CARGO_PKG_VERSION"))
            } else {
                json!({
                    "directory": dir,
                    "skills": skills,
                    "report": report
                })
            };
            tool_text_result(
                serde_json::to_string_pretty(&payload).unwrap_or_else(|_| "{}".to_string()),
                false,
            )
        }
        "search_sessions" => {
            let query = args.get("query").and_then(|v| v.as_str()).unwrap_or("").trim();
            let limit = args
                .get("limit")
                .and_then(|v| v.as_u64())
                .map(|n| (n as usize).clamp(1, 50))
                .unwrap_or(6);
            let registry = server::registry_or_scan();
            tool_text_result(server::search_sessions_json(query, &registry, limit), false)
        }
        "record_skill_usage" => {
            let skill = args.get("skill").and_then(|v| v.as_str()).unwrap_or("").trim();
            if skill.is_empty() {
                return tool_text_result("missing required argument: skill".to_string(), true);
            }
            let prompt = args.get("prompt").and_then(|v| v.as_str()).unwrap_or("");
            let source = args.get("source").and_then(|v| v.as_str()).unwrap_or("mcp");
            let body = json!({
                "skill": skill,
                "prompt": prompt,
                "source": source
            })
            .to_string();
            match server::record_json(&body) {
                Ok(res) => tool_text_result(res, false),
                Err(err) => tool_text_result(err, true),
            }
        }
        "list_sources" => {
            let paths = RegistryPaths::default_paths();
            match list_source_statuses_with_paths(&paths) {
                Ok(sources) => {
                    let drift = detect_lock_drift_with_paths(&paths).unwrap_or_default();
                    let payload = json!({
                        "sources": sources,
                        "drift": drift
                    });
                    tool_text_result(
                        serde_json::to_string_pretty(&payload).unwrap_or_else(|_| "{}".to_string()),
                        false,
                    )
                }
                Err(err) => tool_text_result(err, true),
            }
        }
        "export_project_rules" => {
            let target = args.get("target").and_then(|v| v.as_str()).unwrap_or("").trim();
            if target.is_empty() {
                return tool_text_result("missing required argument: target".to_string(), true);
            }
            let dir = args.get("dir").and_then(|v| v.as_str()).unwrap_or("").trim();
            if dir.is_empty() {
                return tool_text_result("missing required argument: dir".to_string(), true);
            }
            let dry_run = args.get("dry_run").and_then(|v| v.as_bool()).unwrap_or(true);
            match export_project_rules(target, Path::new(dir), dry_run) {
                Ok(report) => tool_text_result(
                    serde_json::to_string_pretty(&report).unwrap_or_else(|_| "{}".to_string()),
                    false,
                ),
                Err(err) => tool_text_result(err, true),
            }
        }
        "doctor_summary" => {
            let dir = args
                .get("dir")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or(".");
            let root = Path::new(dir);
            if !root.exists() || !root.is_dir() {
                return tool_text_result(format!("directory not found or unreadable: {}", dir), true);
            }
            let skills = parse_directory(dir);
            let report = diagnose_skills_in_dir(&skills, root);
            let error_count = report.issues.iter().filter(|i| i.level == "error").count();
            let warning_count = report.issues.iter().filter(|i| i.level == "warning").count();
            let paths = RegistryPaths::default_paths();
            let sources_count = list_source_statuses_with_paths(&paths)
                .map(|s| s.len())
                .unwrap_or(0);
            let lock_drift_count = detect_lock_drift_with_paths(&paths)
                .map(|d| d.len())
                .unwrap_or(0);
            let source_conflicts_count = detect_source_conflicts_with_paths(&paths)
                .map(|c| c.len())
                .unwrap_or(0);
            let payload = json!({
                "directory": dir,
                "health_score": report.health_score.to_string(),
                "total_skills": report.total_skills,
                "total_tokens": report.total_tokens,
                "always_apply_tokens": report.always_apply_tokens,
                "estimated_savings": report.estimated_savings,
                "error_count": error_count,
                "warning_count": warning_count,
                "sources_count": sources_count,
                "lock_drift_count": lock_drift_count,
                "source_conflicts_count": source_conflicts_count
            });
            tool_text_result(
                serde_json::to_string_pretty(&payload).unwrap_or_else(|_| "{}".to_string()),
                false,
            )
        }
        "list_packs" => {
            let dir = args
                .get("dir")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or("examples/starter-packs");
            let path = Path::new(dir);
            if !path.is_dir() {
                return tool_text_result(
                    serde_json::to_string_pretty(&json!({ "dir": dir, "packs": [] }))
                        .unwrap_or_else(|_| "{}".to_string()),
                    false,
                );
            }
            let mut packs = Vec::new();
            if let Ok(entries) = std::fs::read_dir(path) {
                for entry in entries.flatten() {
                    let p = entry.path();
                    let fname = p.file_name().and_then(|n| n.to_str()).unwrap_or("");
                    if !(fname.ends_with(".pack.json") || fname.ends_with(".ompack.json")) {
                        continue;
                    }
                    let Ok(raw) = std::fs::read_to_string(&p) else { continue };
                    let Ok(val) = serde_json::from_str::<Value>(&raw) else { continue };
                    let manifest = val.get("manifest").unwrap_or(&val);
                    packs.push(json!({
                        "file": fname,
                        "pack_id": manifest.get("pack_id").and_then(|v| v.as_str()).unwrap_or(""),
                        "name": manifest.get("name").and_then(|v| v.as_str()).unwrap_or(""),
                        "role": manifest.get("role").and_then(|v| v.as_str()).unwrap_or(""),
                        "schema_version": val.get("schema_version").and_then(|v| v.as_u64()).unwrap_or(1)
                    }));
                }
            }
            packs.sort_by(|a, b| {
                a.get("file")
                    .and_then(|v| v.as_str())
                    .cmp(&b.get("file").and_then(|v| v.as_str()))
            });
            tool_text_result(
                serde_json::to_string_pretty(&json!({ "dir": dir, "packs": packs }))
                    .unwrap_or_else(|_| "{}".to_string()),
                false,
            )
        }
        "create_handoff" => {
            let session_id = args
                .get("session_id")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim();
            if session_id.is_empty() {
                return tool_text_result("missing required argument: session_id".to_string(), true);
            }
            let editor = args.get("editor").and_then(|v| v.as_str());
            let max_tokens = args
                .get("max_tokens")
                .and_then(|v| v.as_u64())
                .map(|n| n as usize)
                .unwrap_or(1200);
            let format = args
                .get("format")
                .and_then(|v| v.as_str())
                .unwrap_or("markdown");
            let analytics_path = scanner::get_analytics_path();
            match load_session_for_handoff(&analytics_path, session_id, editor) {
                Ok(session) => {
                    let card = build_handoff_card(
                        &session,
                        &HandoffOptions {
                            max_tokens,
                            max_messages: 6,
                            include_assistant_summary: true,
                        },
                    );
                    let out = if format.eq_ignore_ascii_case("json") {
                        serde_json::to_string_pretty(&card).unwrap_or_else(|_| "{}".to_string())
                    } else {
                        render_handoff_markdown(&card)
                    };
                    tool_text_result(out, false)
                }
                Err(e) => tool_text_result(e, true),
            }
        }
        "routines_summary" => {
            let dir = args
                .get("dir")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or(".");
            let paths = RegistryPaths::default_paths();
            match run_routines_snapshot(Path::new(dir), &paths) {
                Ok(report) => tool_text_result(
                    serde_json::to_string_pretty(&report).unwrap_or_else(|_| "{}".to_string()),
                    false,
                ),
                Err(e) => tool_text_result(e, true),
            }
        }
        other => tool_text_result(format!("unknown tool: {}", other), true),
    }
}

pub(crate) fn handle_request(line: &str) -> Option<Value> {
    let req: Value = match serde_json::from_str(line) {
        Ok(v) => v,
        Err(e) => {
            return Some(json!({
                "jsonrpc": "2.0",
                "id": Value::Null,
                "error": { "code": -32700, "message": format!("Parse error: {}", e) }
            }));
        }
    };
    let id = req.get("id").cloned();
    let method = req.get("method").and_then(|v| v.as_str()).unwrap_or("");
    let params = req.get("params").cloned().unwrap_or_else(|| json!({}));

    // Notifications have no id and MUST NOT produce a response frame.
    if id.is_none() || id == Some(Value::Null) && method.starts_with("notifications/") {
        return None;
    }
    let req_id = id.unwrap_or(Value::Null);

    match method {
        "initialize" => Some(json!({
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "protocolVersion": MCP_PROTOCOL_VERSION,
                "capabilities": { "tools": {} },
                "serverInfo": {
                    "name": "ohmyskills",
                    "version": env!("CARGO_PKG_VERSION")
                }
            }
        })),
        "ping" => Some(json!({
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {}
        })),
        "tools/list" => Some(json!({
            "jsonrpc": "2.0",
            "id": req_id,
            "result": { "tools": tool_definitions() }
        })),
        "tools/call" => {
            let name = params.get("name").and_then(|v| v.as_str()).unwrap_or("");
            let args = params.get("arguments").cloned().unwrap_or_else(|| json!({}));
            Some(json!({
                "jsonrpc": "2.0",
                "id": req_id,
                "result": call_tool(name, &args)
            }))
        }
        other => Some(json!({
            "jsonrpc": "2.0",
            "id": req_id,
            "error": { "code": -32601, "message": format!("Method not found: {}", other) }
        })),
    }
}

pub fn run_stdio() -> i32 {
    let stdin = io::stdin();
    let mut stdout = io::stdout().lock();
    for line in stdin.lock().lines() {
        let Ok(raw) = line else { break };
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            continue;
        }
        if let Some(resp) = handle_request(trimmed) {
            if writeln!(stdout, "{}", resp).is_err() || stdout.flush().is_err() {
                return 1;
            }
        }
    }
    0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_mcp_protocol_lifecycle_and_audit_tool() {
        let init = handle_request(r#"{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}"#)
            .expect("initialize reply");
        assert_eq!(init["result"]["protocolVersion"], MCP_PROTOCOL_VERSION);
        assert_eq!(init["result"]["serverInfo"]["name"], "ohmyskills");

        assert!(handle_request(r#"{"jsonrpc":"2.0","method":"notifications/initialized"}"#).is_none());

        let list = handle_request(r#"{"jsonrpc":"2.0","id":2,"method":"tools/list"}"#)
            .expect("tools/list reply");
        let tools = list["result"]["tools"].as_array().expect("tools array");
        assert_eq!(tools.len(), 11);
        let names: Vec<&str> = tools.iter().filter_map(|t| t["name"].as_str()).collect();
        for expected in [
            "route_skills",
            "get_skill_doc",
            "audit_project_rules",
            "search_sessions",
            "record_skill_usage",
            "list_sources",
            "export_project_rules",
            "doctor_summary",
            "list_packs",
            "create_handoff",
            "routines_summary",
        ] {
            assert!(names.contains(&expected), "missing tool {}", expected);
        }

        let fixtures_dir = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../../tests/fixtures/rules");
        let call_req = json!({
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {
                "name": "audit_project_rules",
                "arguments": { "dir": fixtures_dir.to_string_lossy(), "format": "sarif" }
            }
        })
        .to_string();
        let call_res = handle_request(&call_req).expect("tools/call reply");
        assert_eq!(call_res["result"]["isError"], false);
        let text = call_res["result"]["content"][0]["text"].as_str().unwrap_or("");
        let sarif: Value = serde_json::from_str(text).expect("valid sarif json");
        assert_eq!(sarif["version"], "2.1.0");

        let bad_tool = handle_request(
            r#"{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"nope","arguments":{}}}"#,
        )
        .expect("unknown tool reply");
        assert_eq!(bad_tool["result"]["isError"], true);

        assert!(handle_request(r#"{"jsonrpc":"2.0","id":5,"method":"bogus"}"#).unwrap()["error"]["code"] == -32601);
        assert!(handle_request("{bad json").unwrap()["error"]["code"] == -32700);
    }

    #[test]
    fn test_format_mcp_config_all_targets() {
        for t in ["cursor", "claude", "antigravity"] {
            let cfg: Value = serde_json::from_str(&format_mcp_config(t).unwrap()).unwrap();
            assert_eq!(cfg["mcpServers"]["ohmyskills"]["command"], "ohmyskills");
        }
        let codex_cfg = format_mcp_config("codex").unwrap();
        assert!(codex_cfg.contains("[mcp_servers.ohmyskills]"));
        assert!(format_mcp_config("unknown-target").is_err());
    }

    #[test]
    fn test_mcp_list_sources_and_export_project_rules_dry_run() {
        let list_res = handle_request(
            r#"{"jsonrpc":"2.0","id":10,"method":"tools/call","params":{"name":"list_sources","arguments":{}}}"#,
        )
        .expect("list_sources reply");
        assert_eq!(list_res["result"]["isError"], false);
        let list_text = list_res["result"]["content"][0]["text"].as_str().unwrap_or("");
        let parsed: Value = serde_json::from_str(list_text).expect("valid sources json");
        assert!(parsed["sources"].is_array());
        assert!(parsed["drift"].is_array());

        let tmp = std::env::temp_dir().join(format!(
            "ohmyskills_mcp_export_test_{}",
            std::process::id()
        ));
        let _ = std::fs::remove_dir_all(&tmp);
        std::fs::create_dir_all(&tmp).expect("create tmp dir");
        let export_req = json!({
            "jsonrpc": "2.0",
            "id": 11,
            "method": "tools/call",
            "params": {
                "name": "export_project_rules",
                "arguments": {
                    "target": "windsurf",
                    "dir": tmp.to_string_lossy()
                }
            }
        })
        .to_string();
        let export_res = handle_request(&export_req).expect("export_project_rules reply");
        assert_eq!(export_res["result"]["isError"], false);
        let export_text = export_res["result"]["content"][0]["text"].as_str().unwrap_or("");
        assert!(export_text.contains("dry_run=true"));
        let _ = std::fs::remove_dir_all(&tmp);
    }

    #[test]
    fn test_mcp_doctor_summary() {
        let fixtures_dir = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../../tests/fixtures/rules");
        let req = json!({
            "jsonrpc": "2.0",
            "id": 20,
            "method": "tools/call",
            "params": {
                "name": "doctor_summary",
                "arguments": { "dir": fixtures_dir.to_string_lossy() }
            }
        })
        .to_string();
        let res = handle_request(&req).expect("doctor_summary reply");
        assert_eq!(res["result"]["isError"], false);
        let text = res["result"]["content"][0]["text"].as_str().unwrap_or("");
        let summary: Value = serde_json::from_str(text).expect("valid summary json");
        assert!(summary["health_score"].is_string());
        assert!(summary["total_skills"].is_number());
        assert!(summary["lock_drift_count"].is_number());
        assert!(summary["source_conflicts_count"].is_number());
    }
}
