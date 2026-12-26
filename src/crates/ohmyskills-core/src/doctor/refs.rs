use regex::Regex;
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;

pub(crate) fn strip_html_comments(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut rest = input;
    while let Some(start) = rest.find("<!--") {
        out.push_str(&rest[..start]);
        if let Some(end) = rest[start + 4..].find("-->") {
            rest = &rest[start + 4 + end + 3..];
        } else {
            return out;
        }
    }
    out.push_str(rest);
    out
}

pub(crate) fn body_start_line_number(raw: &str, body: &str) -> usize {
    if body.is_empty() {
        return raw.lines().count().max(1);
    }
    let raw_ptr = raw.as_ptr() as usize;
    let body_ptr = body.as_ptr() as usize;
    if body_ptr >= raw_ptr && body_ptr <= raw_ptr + raw.len() {
        let offset = body_ptr - raw_ptr;
        return raw[..offset].bytes().filter(|&b| b == b'\n').count() + 1;
    }
    1
}

pub(crate) fn rule_parent_dir(root_dir: &Path, rule_path: &str) -> Option<PathBuf> {
    let p = Path::new(rule_path);
    if p.is_absolute() {
        p.parent().map(Path::to_path_buf)
    } else {
        root_dir.join(p).parent().map(Path::to_path_buf)
    }
}

fn is_fenced_marker(line: &str) -> Option<char> {
    let t = line.trim_start();
    if t.starts_with("```") {
        Some('`')
    } else if t.starts_with("~~~") {
        Some('~')
    } else {
        None
    }
}

fn is_ignorable_path_ref(candidate: &str) -> bool {
    let c = candidate.trim();
    if c.is_empty() || c.starts_with('#') || c == "." || c == ".." {
        return true;
    }
    let lower = c.to_ascii_lowercase();
    if lower.starts_with("http://")
        || lower.starts_with("https://")
        || lower.starts_with("mailto:")
        || lower.starts_with("file://")
        || lower.starts_with("conversation://")
        || lower.starts_with("data:")
        || lower.starts_with("tel:")
        || lower.contains("://")
    {
        return true;
    }
    c.contains('*')
        || c.contains('?')
        || c.contains('<')
        || c.contains('>')
        || c.contains('{')
        || c.contains('}')
        || c.contains('$')
        || c.contains("...")
}

fn clean_ref_target(raw: &str) -> String {
    let mut s = raw.trim();
    if let Some((before_ws, _)) = s.split_once(char::is_whitespace) {
        s = before_ws;
    }
    s = s.trim_matches(|c| c == '"' || c == '\'' || c == '`');
    if let Some((before_hash, _)) = s.split_once('#') {
        s = before_hash;
    }
    if let Some((before_q, _)) = s.split_once('?') {
        s = before_q;
    }
    s.trim_end_matches(|c| matches!(c, '.' | ',' | ';' | ':' | ')' | ']'))
        .to_string()
}

fn has_known_file_ext(path: &str) -> bool {
    const EXTS: &[&str] = &[
        ".md", ".mdc", ".rs", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".yaml",
        ".yml", ".toml", ".sql", ".py", ".go", ".sh", ".ps1", ".css", ".html", ".txt", ".xml",
    ];
    let lower = path.to_ascii_lowercase();
    EXTS.iter().any(|ext| lower.ends_with(ext))
}

pub(crate) fn extract_path_references(body: &str, start_line: usize) -> Vec<(usize, String, bool)> {
    static MD_LINK_RE: OnceLock<Regex> = OnceLock::new();
    static AT_REF_RE: OnceLock<Regex> = OnceLock::new();
    static BACKTICK_REL_RE: OnceLock<Regex> = OnceLock::new();

    let md_link_re = MD_LINK_RE.get_or_init(|| {
        Regex::new(r"\[[^\]]*\]\(([^)\n]+)\)").expect("valid markdown link regex")
    });
    let at_ref_re = AT_REF_RE.get_or_init(|| {
        Regex::new(r"(?:^|[\s(\[`])@(\.?\.?/?[A-Za-z0-9._-]+(?:/[A-Za-z0-9._-]+)+)").expect("valid @ref regex")
    });
    let backtick_rel_re = BACKTICK_REL_RE.get_or_init(|| {
        Regex::new(r"`(\.\.?/[A-Za-z0-9._/-]+)`").expect("valid backtick relative path regex")
    });

    let mut out = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();
    let mut active_fence: Option<char> = None;

    for (idx, line) in body.lines().enumerate() {
        let line_no = start_line + idx;
        if let Some(marker) = is_fenced_marker(line) {
            if active_fence == Some(marker) {
                active_fence = None;
            } else if active_fence.is_none() {
                active_fence = Some(marker);
            }
            continue;
        }
        if active_fence.is_some() {
            continue;
        }

        for cap in md_link_re.captures_iter(line) {
            let cleaned = clean_ref_target(&cap[1]);
            if !is_ignorable_path_ref(&cleaned) && seen.insert(cleaned.clone()) {
                out.push((line_no, cleaned, false));
            }
        }
        for cap in at_ref_re.captures_iter(line) {
            let cleaned = clean_ref_target(&cap[1]);
            let explicit_prefix = cleaned.starts_with("./")
                || cleaned.starts_with("../")
                || cleaned.starts_with(".cursor/")
                || cleaned.starts_with(".claude/")
                || cleaned.starts_with(".github/");
            if !is_ignorable_path_ref(&cleaned)
                && (explicit_prefix || has_known_file_ext(&cleaned))
                && seen.insert(cleaned.clone())
            {
                out.push((line_no, cleaned, true));
            }
        }
        for cap in backtick_rel_re.captures_iter(line) {
            let cleaned = clean_ref_target(&cap[1]);
            if !is_ignorable_path_ref(&cleaned) && seen.insert(cleaned.clone()) {
                out.push((line_no, cleaned, false));
            }
        }
    }

    out
}

pub(crate) fn path_ref_exists(
    raw_ref: &str,
    root_dir: &Path,
    rule_parent: Option<&Path>,
    prefer_root: bool,
) -> bool {
    let p = Path::new(raw_ref);
    if p.is_absolute() {
        return p.exists();
    }
    let rel = Path::new(raw_ref.trim_start_matches("./"));
    let check_root = || root_dir.join(rel).exists();
    let check_parent = || rule_parent.is_some_and(|dir| dir.join(p).exists());
    if prefer_root {
        check_root() || check_parent()
    } else {
        check_parent() || check_root()
    }
}

