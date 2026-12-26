use super::{rule_catalog, DiagnosticReport};
use std::collections::HashMap;
use std::path::Path;

pub fn format_sarif(
    report: &DiagnosticReport,
    base_dir: Option<&Path>,
    tool_version: &str,
) -> serde_json::Value {
    let catalog = rule_catalog();
    let rule_index_map: HashMap<&'static str, usize> = catalog
        .iter()
        .enumerate()
        .map(|(idx, r)| (r.id, idx))
        .collect();

    let rules_json: Vec<serde_json::Value> = catalog
        .iter()
        .map(|r| {
            serde_json::json!({
                "id": r.id,
                "name": r.name,
                "shortDescription": { "text": r.short_description },
                "fullDescription": { "text": r.full_description },
                "help": { "text": r.help },
                "defaultConfiguration": { "level": to_sarif_level(r.default_level) }
            })
        })
        .collect();

    let results_json: Vec<serde_json::Value> = report
        .issues
        .iter()
        .map(|issue| {
            let mut obj = serde_json::json!({
                "ruleId": issue.code,
                "level": to_sarif_level(&issue.level),
                "message": { "text": format!("{} Fix: {}", issue.message, issue.fix) },
                "properties": {
                    "skillId": issue.skill_id,
                    "skillName": issue.skill_name,
                    "messageZh": issue.message_zh,
                    "fix": issue.fix,
                    "fixZh": issue.fix_zh
                }
            });
            if let Some(idx) = rule_index_map.get(issue.code.as_str()) {
                obj["ruleIndex"] = serde_json::json!(idx);
            }
            if !issue.path.trim().is_empty() {
                let uri = normalize_sarif_uri(&issue.path, base_dir);
                let mut physical = serde_json::json!({
                    "artifactLocation": { "uri": uri }
                });
                if let Some(line) = issue.line.filter(|&l| l >= 1) {
                    physical["region"] = serde_json::json!({ "startLine": line });
                }
                obj["locations"] = serde_json::json!([{ "physicalLocation": physical }]);
            }
            obj
        })
        .collect();

    serde_json::json!({
        "$schema": "https://json.schemastore.org/sarif-2.1.0.json",
        "version": "2.1.0",
        "runs": [{
            "tool": {
                "driver": {
                    "name": "OhMySkills",
                    "version": tool_version,
                    "informationUri": "https://github.com/aquarkgn/ohmyskills",
                    "rules": rules_json
                }
            },
            "results": results_json,
            "properties": {
                "healthScore": report.health_score.to_string(),
                "totalSkills": report.total_skills,
                "totalTokens": report.total_tokens,
                "alwaysApplyTokens": report.always_apply_tokens,
                "estimatedSavings": report.estimated_savings
            }
        }]
    })
}

fn to_sarif_level(level: &str) -> &'static str {
    match level.to_ascii_lowercase().as_str() {
        "error" => "error",
        "warning" => "warning",
        _ => "note",
    }
}

fn normalize_sarif_uri(raw_path: &str, base_dir: Option<&Path>) -> String {
    let path = Path::new(raw_path);
    let chosen = if let Some(base) = base_dir {
        if let Ok(r) = path.strip_prefix(base) {
            r.to_string_lossy().to_string()
        } else if let (Ok(cb), Ok(cp)) = (base.canonicalize(), path.canonicalize()) {
            if let Ok(r) = cp.strip_prefix(&cb) {
                r.to_string_lossy().to_string()
            } else {
                raw_path.to_string()
            }
        } else {
            raw_path.to_string()
        }
    } else {
        raw_path.to_string()
    };

    chosen
        .replace('\\', "/")
        .trim_start_matches("./")
        .to_string()
}

