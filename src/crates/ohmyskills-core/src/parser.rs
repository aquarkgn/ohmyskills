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

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FrontmatterError {
    pub line: usize,
    pub message: String,
    pub message_zh: String,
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

/// Return `(Option<yaml_block>, body)` without losing BOM stripping.
pub fn extract_frontmatter_and_body(raw: &str) -> (Option<&str>, &str) {
    if let Some((yaml, body)) = split_frontmatter(raw) {
        (Some(yaml), body)
    } else {
        (None, raw.trim_start_matches('\u{FEFF}'))
    }
}

fn starts_with_frontmatter_fence(raw: &str) -> Option<(usize, &str)> {
    let no_bom = raw.trim_start_matches('\u{FEFF}');
    let trimmed_start_len = no_bom.len() - no_bom.trim_start().len();
    let start_line = no_bom[..trimmed_start_len].bytes().filter(|&b| b == b'\n').count() + 1;
    let trimmed = &no_bom[trimmed_start_len..];
    let after_open = trimmed.strip_prefix("---")?;
    let nl_pos = after_open.find('\n')?;
    if !after_open[..nl_pos].trim().is_empty() {
        return None;
    }
    Some((start_line, &after_open[nl_pos + 1..]))
}

fn find_yaml_key_colon(line: &str) -> Option<usize> {
    let bytes = line.as_bytes();
    let mut in_single = false;
    let mut in_double = false;
    let mut escaped = false;
    for (i, &b) in bytes.iter().enumerate() {
        if escaped {
            escaped = false;
            continue;
        }
        if in_double {
            if b == b'\\' {
                escaped = true;
            } else if b == b'"' {
                in_double = false;
            }
            continue;
        }
        if in_single {
            if b == b'\'' {
                in_single = false;
            }
            continue;
        }
        match b {
            b'\'' => in_single = true,
            b'"' => in_double = true,
            b':' => {
                let next = bytes.get(i + 1).copied();
                if matches!(next, None | Some(b' ') | Some(b'\t') | Some(b'\r')) {
                    return Some(i);
                }
            }
            _ => {}
        }
    }
    None
}

fn looks_like_yaml_entry(line: &str) -> bool {
    let trimmed = line.trim();
    let Some(colon_pos) = find_yaml_key_colon(trimmed) else {
        return false;
    };
    let key = trimmed[..colon_pos].trim();
    !key.is_empty()
        && key
            .chars()
            .next()
            .is_some_and(|c| c.is_ascii_alphabetic() || c == '_')
        && key
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
}

fn has_unclosed_quote(raw_val: &str) -> bool {
    let val = raw_val.trim();
    let mut chars = val.chars().peekable();
    let Some(quote) = chars.next().filter(|&c| c == '"' || c == '\'') else {
        return false;
    };
    if quote == '"' {
        let mut escaped = false;
        while let Some(ch) = chars.next() {
            if escaped {
                escaped = false;
                continue;
            }
            if ch == '\\' {
                escaped = true;
                continue;
            }
            if ch == '"' {
                let rest: String = chars.collect();
                let rest_trim = rest.trim();
                return !(rest_trim.is_empty() || rest_trim.starts_with('#'));
            }
        }
        true
    } else {
        while let Some(ch) = chars.next() {
            if ch == '\'' {
                if chars.peek() == Some(&'\'') {
                    chars.next();
                    continue;
                }
                let rest: String = chars.collect();
                let rest_trim = rest.trim();
                return !(rest_trim.is_empty() || rest_trim.starts_with('#'));
            }
        }
        true
    }
}

fn has_unclosed_inline_array(raw_val: &str) -> bool {
    let val = raw_val.trim();
    if !val.starts_with('[') {
        return false;
    }
    let mut depth = 0i32;
    let mut in_single = false;
    let mut in_double = false;
    let mut escaped = false;
    for ch in val.chars() {
        if escaped {
            escaped = false;
            continue;
        }
        if in_double {
            if ch == '\\' {
                escaped = true;
            } else if ch == '"' {
                in_double = false;
            }
            continue;
        }
        if in_single {
            if ch == '\'' {
                in_single = false;
            }
            continue;
        }
        match ch {
            '"' => in_double = true,
            '\'' => in_single = true,
            '[' => depth += 1,
            ']' => depth -= 1,
            '#' if depth == 0 => break,
            _ => {}
        }
    }
    depth != 0 || in_single || in_double
}

fn strip_inline_comment(raw_val: &str) -> &str {
    let bytes = raw_val.as_bytes();
    let mut in_single = false;
    let mut in_double = false;
    let mut escaped = false;
    for (i, &b) in bytes.iter().enumerate() {
        if escaped {
            escaped = false;
            continue;
        }
        if in_double {
            if b == b'\\' {
                escaped = true;
            } else if b == b'"' {
                in_double = false;
            }
            continue;
        }
        if in_single {
            if b == b'\'' {
                in_single = false;
            }
            continue;
        }
        match b {
            b'"' => in_double = true,
            b'\'' => in_single = true,
            b'#' if i == 0 || bytes[i - 1].is_ascii_whitespace() => {
                return raw_val[..i].trim();
            }
            _ => {}
        }
    }
    raw_val.trim()
}

fn is_block_scalar_indicator(raw_val: &str) -> bool {
    let cleaned = strip_inline_comment(raw_val);
    let Some(first) = cleaned.chars().next() else {
        return false;
    };
    if first != '|' && first != '>' {
        return false;
    }
    cleaned[1..].chars().all(|c| c == '-' || c == '+' || c.is_ascii_digit())
}

/// Return true when a rule file opens frontmatter (`---`) without a matching closing fence.
pub fn has_unclosed_frontmatter(raw: &str, filename: &str) -> bool {
    if split_frontmatter(raw).is_some() {
        return false;
    }
    let Some((_, rest)) = starts_with_frontmatter_fence(raw) else {
        return false;
    };
    if filename.to_ascii_lowercase().ends_with(".mdc") {
        return true;
    }
    for line in rest.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            break;
        }
        if looks_like_yaml_entry(trimmed) {
            return true;
        }
    }
    false
}

/// Validate YAML frontmatter structure and common rule schema errors without changing `parse_frontmatter`.
pub fn validate_frontmatter(raw: &str, filename: &str) -> Vec<FrontmatterError> {
    let mut errors = Vec::new();
    if raw.is_empty() {
        return errors;
    }

    let is_mdc = filename.to_ascii_lowercase().ends_with(".mdc");
    let Some((start_line, _)) = starts_with_frontmatter_fence(raw) else {
        if is_mdc {
            errors.push(FrontmatterError {
                line: 1,
                message: "Cursor rule file (.mdc) is missing YAML frontmatter delimited by '---'.".to_string(),
                message_zh: "Cursor 规则文件 (.mdc) 缺少以 '---' 包裹的 YAML Frontmatter。".to_string(),
            });
        }
        return errors;
    };

    let Some((yaml_block, _)) = split_frontmatter(raw) else {
        if has_unclosed_frontmatter(raw, filename) {
            errors.push(FrontmatterError {
                line: start_line,
                message: "Frontmatter opening delimiter '---' has no matching closing '---'.".to_string(),
                message_zh: "Frontmatter 起始分隔符 '---' 缺少闭合分隔符 '---'。".to_string(),
            });
        }
        return errors;
    };

    let mut current_key: Option<(String, usize)> = None;
    let mut block_scalar_indent: Option<usize> = None;

    for (idx, line) in yaml_block.lines().enumerate() {
        let line_no = start_line + 1 + idx;
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }

        let leading_ws_len = line.len() - line.trim_start().len();
        let leading_ws = &line[..leading_ws_len];
        if leading_ws.contains('\t') {
            errors.push(FrontmatterError {
                line: line_no,
                message: format!("Tab indentation is invalid in YAML frontmatter (line {}).", line_no),
                message_zh: format!("YAML Frontmatter 第 {} 行使用了非法 Tab 缩进，请改用空格。", line_no),
            });
            continue;
        }

        if let Some(parent_indent) = block_scalar_indent {
            if leading_ws_len > parent_indent {
                continue;
            }
            block_scalar_indent = None;
        }

        if trimmed == "-" || trimmed.starts_with("- ") {
            if current_key.is_none() {
                errors.push(FrontmatterError {
                    line: line_no,
                    message: format!("List item on line {} appears before any YAML key.", line_no),
                    message_zh: format!("第 {} 行的列表项出现在任何 YAML 键之前。", line_no),
                });
            } else if let Some(item) = trimmed.strip_prefix("- ") {
                if has_unclosed_quote(item) {
                    errors.push(FrontmatterError {
                        line: line_no,
                        message: format!("Unclosed quote in frontmatter list item (line {}).", line_no),
                        message_zh: format!("Frontmatter 第 {} 行列表项存在未闭合引号。", line_no),
                    });
                }
            }
            continue;
        }

        if let Some(colon_pos) = find_yaml_key_colon(line) {
            let key = line[..colon_pos].trim();
            if key.is_empty() || (key.chars().any(char::is_whitespace) && !key.starts_with('"') && !key.starts_with('\'')) {
                errors.push(FrontmatterError {
                    line: line_no,
                    message: format!("Invalid YAML key '{}' on line {}.", key, line_no),
                    message_zh: format!("Frontmatter 第 {} 行存在非法 YAML 键 '{}'。", line_no, key),
                });
                continue;
            }

            let raw_val = line[colon_pos + 1..].trim();
            if is_block_scalar_indicator(raw_val) {
                block_scalar_indent = Some(leading_ws_len);
            } else if has_unclosed_quote(raw_val) {
                errors.push(FrontmatterError {
                    line: line_no,
                    message: format!("Unclosed quote for key '{}' on line {}.", key, line_no),
                    message_zh: format!("Frontmatter 第 {} 行键 '{}' 的值存在未闭合引号。", line_no, key),
                });
            } else if has_unclosed_inline_array(raw_val) {
                errors.push(FrontmatterError {
                    line: line_no,
                    message: format!("Unclosed inline array for key '{}' on line {}.", key, line_no),
                    message_zh: format!("Frontmatter 第 {} 行键 '{}' 的内联数组未闭合。", line_no, key),
                });
            } else if key == "alwaysApply" {
                let clean = strip_inline_comment(raw_val)
                    .trim_matches(|c| c == '\'' || c == '"');
                if !clean.is_empty() && clean != "true" && clean != "false" {
                    errors.push(FrontmatterError {
                        line: line_no,
                        message: format!(
                            "Invalid boolean '{}' for 'alwaysApply' on line {} (expected 'true' or 'false').",
                            clean, line_no
                        ),
                        message_zh: format!(
                            "Frontmatter 第 {} 行 'alwaysApply' 的布尔值 '{}' 无效（仅支持 'true' 或 'false'）。",
                            line_no, clean
                        ),
                    });
                }
            }

            current_key = Some((key.to_string(), leading_ws_len));
        } else if current_key
            .as_ref()
            .is_some_and(|(_, parent_indent)| leading_ws_len > *parent_indent)
        {
            // Plain multiline scalar continuation indented under its parent key.
            continue;
        } else {
            errors.push(FrontmatterError {
                line: line_no,
                message: format!("Malformed YAML entry on line {} (missing ':' separator).", line_no),
                message_zh: format!("Frontmatter 第 {} 行格式错误（缺少 ':' 键值分隔符）。", line_no),
            });
        }
    }

    errors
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
                    } else if k == "globs" && !item.is_empty() {
                        let entry: &mut String = frontmatter.entry("globs".to_string()).or_default();
                        if !entry.is_empty() {
                            entry.push_str(", ");
                        }
                        entry.push_str(item);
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

    #[test]
    fn test_validate_frontmatter_detects_syntax_and_schema_errors() {
        let unclosed = "---\nname: broken\ndescription: missing fence\nBody text";
        let errs = validate_frontmatter(unclosed, "broken.mdc");
        assert_eq!(errs.len(), 1);
        assert_eq!(errs[0].line, 1);

        let missing_mdc = "# Plain markdown without frontmatter\nFollow rules.";
        assert_eq!(validate_frontmatter(missing_mdc, "plain.mdc").len(), 1);
        assert!(validate_frontmatter(missing_mdc, "CLAUDE.md").is_empty());

        let bad_fields = "---\nname: bad\ndescription: \"unclosed\nalwaysApply: yes\n\tindented: true\n---\nBody";
        let errs = validate_frontmatter(bad_fields, "bad.mdc");
        assert!(errs.len() >= 3, "expected >=3 errors, got {:?}", errs);

        let valid_with_apostrophe_and_block = "---\nname: ok\ndescription: Don't break prod\nnotes: |\n  line one without colon\n  line two\nalwaysApply: false\nglobs:\n  - app/**/*.tsx\n  - components/**/*.tsx\n---\nBody";
        assert!(validate_frontmatter(valid_with_apostrophe_and_block, "ok.mdc").is_empty());
        let (fm, _, _) = parse_frontmatter(valid_with_apostrophe_and_block);
        assert_eq!(
            fm.get("globs").map(String::as_str),
            Some("app/**/*.tsx, components/**/*.tsx")
        );
    }
}
