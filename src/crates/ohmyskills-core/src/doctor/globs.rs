use crate::parser::SkillModel;

fn is_universal_wildcard(glob: &str) -> bool {
    matches!(glob.trim(), "*" | "**" | "**/*")
}

pub(crate) fn platforms_compatible(a: &str, b: &str) -> bool {
    a == b || a == "universal" || b == "universal"
}

pub(crate) fn split_globs(raw: &str) -> Vec<String> {
    let trimmed = raw.trim().trim_start_matches('[').trim_end_matches(']');
    if trimmed.is_empty() {
        return Vec::new();
    }
    let mut out = Vec::new();
    let mut current = String::new();
    let mut brace_depth = 0usize;
    let mut in_single = false;
    let mut in_double = false;

    for ch in trimmed.chars() {
        match ch {
            '\'' if !in_double => in_single = !in_single,
            '"' if !in_single => in_double = !in_double,
            '{' if !in_single && !in_double => {
                brace_depth += 1;
                current.push(ch);
            }
            '}' if !in_single && !in_double => {
                brace_depth = brace_depth.saturating_sub(1);
                current.push(ch);
            }
            ',' if brace_depth == 0 && !in_single && !in_double => {
                let norm = normalize_glob(&current);
                if !norm.is_empty() {
                    out.push(norm);
                }
                current.clear();
            }
            _ => current.push(ch),
        }
    }
    let norm = normalize_glob(&current);
    if !norm.is_empty() {
        out.push(norm);
    }
    out
}

fn normalize_glob(raw: &str) -> String {
    let mut s = raw
        .trim()
        .trim_matches(|c| c == '\'' || c == '"')
        .replace('\\', "/");
    while let Some(stripped) = s.strip_prefix("./") {
        s = stripped.to_string();
    }
    s.trim().to_string()
}

fn expand_braces(pattern: &str, max_variants: usize) -> Vec<String> {
    let Some(open) = pattern.find('{') else {
        return vec![pattern.to_string()];
    };
    let mut depth = 0usize;
    let mut close = None;
    for (offset, ch) in pattern[open..].char_indices() {
        match ch {
            '{' => depth += 1,
            '}' => {
                depth -= 1;
                if depth == 0 {
                    close = Some(open + offset);
                    break;
                }
            }
            _ => {}
        }
    }
    let Some(close_idx) = close else {
        return vec![pattern.to_string()];
    };

    let prefix = &pattern[..open];
    let suffix = &pattern[close_idx + 1..];
    let inner = &pattern[open + 1..close_idx];
    let mut parts = Vec::new();
    let mut cur = String::new();
    let mut inner_depth = 0usize;
    for ch in inner.chars() {
        match ch {
            '{' => {
                inner_depth += 1;
                cur.push(ch);
            }
            '}' => {
                inner_depth = inner_depth.saturating_sub(1);
                cur.push(ch);
            }
            ',' if inner_depth == 0 => {
                parts.push(std::mem::take(&mut cur));
            }
            _ => cur.push(ch),
        }
    }
    parts.push(cur);

    let mut out = Vec::new();
    for part in parts {
        let combined = format!("{}{}{}", prefix, part, suffix);
        for v in expand_braces(&combined, max_variants.saturating_sub(out.len())) {
            out.push(v);
            if out.len() >= max_variants {
                return out;
            }
        }
    }
    out
}

pub(crate) fn find_overlapping_glob_pair(
    a: &SkillModel,
    globs_a: &[String],
    b: &SkillModel,
    globs_b: &[String],
) -> Option<(String, String)> {
    for ga in globs_a {
        for gb in globs_b {
            let ua = is_universal_wildcard(ga);
            let ub = is_universal_wildcard(gb);
            if ua && ub {
                return Some((ga.clone(), gb.clone()));
            }
            // Skip comparing an always-apply meta-router wildcard against a scoped rule.
            if (ua && a.always_apply) || (ub && b.always_apply) {
                continue;
            }
            if globs_overlap(ga, gb) {
                return Some((ga.clone(), gb.clone()));
            }
        }
    }
    None
}

pub(crate) fn globs_overlap(a: &str, b: &str) -> bool {
    if a == b {
        return true;
    }
    let va = expand_braces(a, 16);
    let vb = expand_braces(b, 16);
    for pa in &va {
        let sa: Vec<&str> = pa.split('/').filter(|s| !s.is_empty()).collect();
        for pb in &vb {
            if pa == pb {
                return true;
            }
            let sb: Vec<&str> = pb.split('/').filter(|s| !s.is_empty()).collect();
            if segments_overlap(&sa, &sb) {
                return true;
            }
        }
    }
    false
}

fn segments_overlap(a: &[&str], b: &[&str]) -> bool {
    let m = a.len();
    let n = b.len();
    let mut dp = vec![vec![false; n + 1]; m + 1];
    dp[m][n] = true;

    for i in (0..=m).rev() {
        for j in (0..=n).rev() {
            if i == m && j == n {
                continue;
            }
            if i < m && a[i] == "**" {
                dp[i][j] = dp[i + 1][j] || (j < n && dp[i][j + 1]);
            } else if j < n && b[j] == "**" {
                dp[i][j] = dp[i][j + 1] || (i < m && dp[i + 1][j]);
            } else if i < m && j < n {
                if segment_patterns_overlap(a[i], b[j]) {
                    dp[i][j] = dp[i + 1][j + 1];
                }
            }
        }
    }
    dp[0][0]
}

fn segment_patterns_overlap(a: &str, b: &str) -> bool {
    let ca: Vec<char> = a.chars().collect();
    let cb: Vec<char> = b.chars().collect();
    let m = ca.len();
    let n = cb.len();
    let mut dp = vec![vec![false; n + 1]; m + 1];
    dp[m][n] = true;

    for i in (0..=m).rev() {
        for j in (0..=n).rev() {
            if i == m && j == n {
                continue;
            }
            if i < m && ca[i] == '*' {
                dp[i][j] = dp[i + 1][j] || (j < n && dp[i][j + 1]);
            } else if j < n && cb[j] == '*' {
                dp[i][j] = dp[i][j + 1] || (i < m && dp[i + 1][j]);
            } else if i < m && j < n {
                if ca[i] == '?' || cb[j] == '?' || ca[i] == cb[j] {
                    dp[i][j] = dp[i + 1][j + 1];
                }
            }
        }
    }
    dp[0][0]
}

pub(crate) fn find_glob_line(raw: &str) -> usize {
    for (idx, line) in raw.lines().enumerate() {
        if line.trim_start().starts_with("globs:") {
            return idx + 1;
        }
    }
    1
}

