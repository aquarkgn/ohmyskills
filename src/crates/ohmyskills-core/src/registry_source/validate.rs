use super::{SkillSource, SourceKind};
use std::path::{Component, Path, PathBuf};

pub fn validate_source_name(name: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err("源名称不能为空".to_string());
    }
    if trimmed.len() > 64 {
        return Err("源名称长度不能超过 64 个字符".to_string());
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Err(format!(
            "源名称 '{}' 非法（仅允许字母、数字、'-'、'_'）",
            trimmed
        ));
    }
    Ok(trimmed.to_string())
}

pub fn validate_auth_env(auth_env: &str) -> Result<String, String> {
    let trimmed = auth_env.trim();
    if trimmed.is_empty() {
        return Err("auth_env 不能为空字符串".to_string());
    }
    let lower = trimmed.to_ascii_lowercase();
    if lower.starts_with("sk-")
        || lower.starts_with("ghp_")
        || lower.starts_with("github_pat_")
        || lower.starts_with("glpat-")
        || lower.starts_with("xox")
        || lower.starts_with("akia")
        || trimmed.contains('=')
        || trimmed.contains(':')
        || trimmed.contains('/')
    {
        return Err("auth_env 只能填写环境变量名称，严禁写入明文 Token 或凭据".to_string());
    }
    let mut chars = trimmed.chars();
    let first = chars.next().unwrap_or('\0');
    if !(first.is_ascii_uppercase() || first == '_')
        || !chars.all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == '_')
    {
        return Err(format!(
            "auth_env '{}' 非法（须为大写环境变量名，例如 GITLAB_TOKEN）",
            trimmed
        ));
    }
    Ok(trimmed.to_string())
}

pub fn validate_subdir(subdir: &str) -> Result<String, String> {
    let trimmed = subdir.trim();
    if trimmed.is_empty() {
        return Err("subdir 不能为空字符串".to_string());
    }
    if trimmed.starts_with('/') || trimmed.starts_with('\\') || trimmed.starts_with('~') {
        return Err("subdir 必须为相对路径".to_string());
    }
    for comp in Path::new(trimmed).components() {
        match comp {
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(format!("subdir '{}' 存在非法路径跳转", trimmed));
            }
            _ => {}
        }
    }
    Ok(trimmed.to_string())
}

pub fn validate_git_ref(git_ref: &str) -> Result<String, String> {
    let trimmed = git_ref.trim();
    if trimmed.is_empty() {
        return Err("git_ref 不能为空字符串".to_string());
    }
    if trimmed.starts_with('-')
        || trimmed.contains("..")
        || trimmed.chars().any(|c| c.is_whitespace() || c.is_control())
    {
        return Err(format!("git_ref '{}' 非法", trimmed));
    }
    Ok(trimmed.to_string())
}

pub fn validate_source_location(kind: SourceKind, location: &str) -> Result<String, String> {
    let trimmed = location.trim();
    if trimmed.is_empty() {
        return Err("源地址不能为空".to_string());
    }
    if trimmed.starts_with('-') || trimmed.chars().any(|c| c.is_control()) {
        return Err(format!("源地址 '{}' 非法", trimmed));
    }
    if kind == SourceKind::GitRepo {
        if let Some(scheme_end) = trimmed.find("://") {
            let rest = &trimmed[scheme_end + 3..];
            let authority = rest.split('/').next().unwrap_or("");
            if let Some((userinfo, _host)) = authority.rsplit_once('@') {
                if userinfo.contains(':') && !userinfo.eq_ignore_ascii_case("git") {
                    return Err(
                        "Git URL 严禁内嵌明文账号密码或 Token，请改用 auth_env 指定环境变量名"
                            .to_string(),
                    );
                }
            }
        }
    }
    Ok(trimmed.to_string())
}

pub fn validate_skill_source(mut source: SkillSource) -> Result<SkillSource, String> {
    source.name = validate_source_name(&source.name)?;
    source.location = validate_source_location(source.kind, &source.location)?;
    source.git_ref = match source.git_ref {
        Some(r) if !r.trim().is_empty() => Some(validate_git_ref(&r)?),
        _ => None,
    };
    source.subdir = match source.subdir {
        Some(s) if !s.trim().is_empty() => Some(validate_subdir(&s)?),
        _ => None,
    };
    source.auth_env = match source.auth_env {
        Some(a) if !a.trim().is_empty() => Some(validate_auth_env(&a)?),
        _ => None,
    };
    Ok(source)
}

pub(crate) fn expand_local_path(raw: &str) -> PathBuf {
    if let Some(rest) = raw.strip_prefix("~/") {
        return crate::paths::home_dir().join(rest);
    }
    PathBuf::from(raw)
}

pub(crate) fn is_valid_skill_slug(name: &str) -> bool {
    !name.is_empty()
        && !name.starts_with('.')
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}
