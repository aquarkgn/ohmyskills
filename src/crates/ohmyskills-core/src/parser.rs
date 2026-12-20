use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct SkillModel {
    pub id: String,
    pub name: String,
    pub description: String,
    pub platform: String,
    pub domain: String,
    pub globs: String,
    pub always_apply: bool,
    pub triggers: Vec<String>,
    pub tags: Vec<String>,
    pub token_count: usize,
    pub raw_content: String,
    pub path: String,
}

/// Split YAML frontmatter (`--- ... ---`) cleanly, handling UTF-8 BOM and CRLF.
pub fn split_frontmatter(raw: &str) -> Option<(&str, &str)> {
    let trimmed = raw.trim_start_matches('\u{FEFF}').trim_start();
    let after_open = trimmed.strip_prefix("---")?;
    let nl_pos = after_open.find('\n')?;
    if !after_open[..nl_pos].trim().is_empty() {
        return None;
    }

    let rest = &after_open[nl_pos + 1..];
    let mut offset = 0usize;
    for chunk in rest.split_inclusive('\n') {
        let line = chunk.trim_end_matches(&['\r', '\n'][..]);
        if line.trim() == "---" {
            let yaml_block = &rest[..offset];
            let body = rest[offset + chunk.len()..].trim_start_matches(['\r', '\n']);
            return Some((yaml_block, body));
        }
        offset += chunk.len();
    }

    None
}

/// Parse YAML frontmatter between `---` and `---`
pub fn parse_frontmatter(raw: &str) -> (HashMap<String, String>, Vec<String>, String) {
    let mut frontmatter = HashMap::new();
    let mut triggers = Vec::new();

    if let Some((yaml_block, body)) = split_frontmatter(raw) {
        let mut current_key: Option<String> = None;

        for line in yaml_block.lines() {
            let line_trim = line.trim();
            if line_trim.is_empty() || line_trim.starts_with('#') {
                continue;
            }

            // Array items: - item
            if let Some(stripped) = line_trim.strip_prefix("- ") {
                let item = stripped.trim().trim_matches(|c| c == '\'' || c == '"');
                if let Some(ref k) = current_key {
                    if k == "triggers" || k == "tags" {
                        triggers.push(item.to_string());
                    }
                }
                continue;
            }

            // Key-value pair: key: value
            if let Some(colon_pos) = line.find(':') {
                let key = line[..colon_pos].trim().to_string();
                let val = line[colon_pos + 1..].trim().trim_matches(|c| c == '\'' || c == '"').to_string();
                current_key = Some(key.clone());
                frontmatter.insert(key, val);
            }
        }

        (frontmatter, triggers, body.to_string())
    } else {
        (
            frontmatter,
            triggers,
            raw.trim_start_matches('\u{FEFF}').to_string(),
        )
    }
}

/// Token estimation matching OpenAI / Claude / Gemini heuristics
pub fn estimate_tokens(text: &str) -> usize {
    if text.is_empty() {
        return 0;
    }

    let mut cjk_count = 0;
    let mut non_cjk = String::with_capacity(text.len());

    for ch in text.chars() {
        if ('\u{4e00}'..='\u{9fa5}').contains(&ch)
            || ('\u{3040}'..='\u{30ff}').contains(&ch)
            || ('\u{ff00}'..='\u{ffef}').contains(&ch)
        {
            cjk_count += 1;
        } else {
            non_cjk.push(ch);
        }
    }

    let words = non_cjk.split_whitespace().count();
    let chars = non_cjk.len();

    let non_cjk_tokens = words.max((chars as f64 / 3.8).ceil() as usize);
    let cjk_tokens = (cjk_count as f64 * 1.5).ceil() as usize;

    non_cjk_tokens + cjk_tokens
}

/// Infer domain category based on filename and content
pub fn infer_domain(filename: &str, content: &str) -> String {
    let lower = format!("{} {}", filename, content).to_lowercase();

    if lower.contains("react") || lower.contains("vue") || lower.contains("next") || lower.contains("frontend") || lower.contains("css") || lower.contains("tailwind") || lower.contains("ui") || lower.contains("tsx") || lower.contains("jsx") {
        "Frontend".to_string()
    } else if lower.contains("sql") || lower.contains("postgres") || lower.contains("database") || lower.contains("backend") || lower.contains("api") || lower.contains("golang") || lower.contains("python") {
        "Backend".to_string()
    } else if lower.contains("docker") || lower.contains("k8s") || lower.contains("deploy") || lower.contains("devops") || lower.contains("ci") {
        "DevOps".to_string()
    } else if lower.contains("test") || lower.contains("jest") || lower.contains("vitest") || lower.contains("mock") {
        "Testing".to_string()
    } else if lower.contains("security") || lower.contains("auth") || lower.contains("token") || lower.contains("sanitize") {
        "Security".to_string()
    } else if lower.contains("git") || lower.contains("workflow") || lower.contains("commit") {
        "Workflow".to_string()
    } else {
        "General".to_string()
    }
}

/// Parse a raw rule file into SkillModel
pub fn parse_file(filename: &str, content: &str, path: &str) -> SkillModel {
    let (fm, triggers, body) = parse_frontmatter(content);

    let mut name = fm.get("name").cloned().unwrap_or_else(|| {
        let clean = filename.trim_end_matches(".mdc").trim_end_matches(".md");
        if clean == ".cursorrules" {
            "cursorrules-legacy".to_string()
        } else {
            clean.to_string()
        }
    });
    if name.is_empty() {
        name = "unnamed-skill".to_string();
    }

    let description = fm.get("description").cloned().unwrap_or_default();
    let globs = fm.get("globs").cloned().unwrap_or_else(|| "*".to_string());
    let always_apply = fm.get("alwaysApply").map(|v| v == "true").unwrap_or(false);

    let platform = if filename.ends_with(".mdc") {
        "cursor".to_string()
    } else if filename == "CLAUDE.md" || path.contains(".claude") {
        "claude".to_string()
    } else if filename == "AGENTS.md" {
        "antigravity".to_string()
    } else {
        "universal".to_string()
    };

    let domain = infer_domain(filename, &body);
    let token_count = estimate_tokens(content);

    let id = format!("{}-{}", name, domain.to_lowercase());

    SkillModel {
        id,
        name,
        description,
        platform,
        domain,
        globs,
        always_apply,
        triggers,
        tags: vec![],
        token_count,
        raw_content: content.to_string(),
        path: path.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_estimate_tokens_mixed() {
        let text = "Hello world, 这是测试内容 123";
        let tokens = estimate_tokens(text);
        assert!(tokens > 0);
    }

    #[test]
    fn test_parse_frontmatter() {
        let mdc = "---\nname: test-skill\ndescription: A test skill\nalwaysApply: true\n---\nBody content here";
        let (fm, _, body) = parse_frontmatter(mdc);
        assert_eq!(fm.get("name").unwrap(), "test-skill");
        assert_eq!(fm.get("alwaysApply").unwrap(), "true");
        assert_eq!(body, "Body content here");
    }

    #[test]
    fn test_parse_file() {
        let content = "---\nname: nextjs-best-practices\ndescription: Enforce Next.js App Router conventions\nglobs: app/**/*.tsx\n---\nUse server components by default.";
        let skill = parse_file("nextjs-best-practices.mdc", content, ".cursor/rules/nextjs-best-practices.mdc");
        assert_eq!(skill.name, "nextjs-best-practices");
        assert_eq!(skill.domain, "Frontend");
        assert_eq!(skill.platform, "cursor");
        assert!(skill.token_count > 0);
    }

    #[test]
    fn test_parse_frontmatter_handles_bom_crlf_and_body_hr() {
        let raw = "\u{FEFF}---\r\nname: \"win-skill\"\r\ndescription: \"value --- with dashes\"\r\n---\r\n\r\nBody intro\r\n---\r\nAfter hr\r\n";
        let (fm, _, body) = parse_frontmatter(raw);
        assert_eq!(fm.get("name").map(String::as_str), Some("win-skill"));
        assert_eq!(
            fm.get("description").map(String::as_str),
            Some("value --- with dashes")
        );
        assert!(body.starts_with("Body intro"));
        assert!(body.contains("After hr"));
    }
}
