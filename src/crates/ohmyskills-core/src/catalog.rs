use crate::models::{
    CustomDirScanDetail, PromptExample, Registry, ScanDirectoryEntry, ScanRuleOptions,
    ScanRulesConfig, SkillMeta,
};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct CustomScanDir {
    pub path: String,
    #[serde(default = "default_enabled_true")]
    pub enabled: bool,
    #[serde(default)]
    pub label: Option<String>,
}

fn default_enabled_true() -> bool {
    true
}

pub fn get_custom_scan_dirs_path() -> PathBuf {
    crate::paths::data_file("scan_dirs.json")
}

pub fn get_scan_rules_config_path() -> PathBuf {
    crate::paths::data_file("scan_rules.json")
}

pub fn expand_scan_path(raw: &str) -> PathBuf {
    crate::paths::resolve_platform_path(raw)
}

pub fn normalize_scan_rule_options(opts: &ScanRuleOptions) -> ScanRuleOptions {
    let mut patterns: Vec<String> = Vec::new();
    let mut seen_pat = HashSet::new();
    for p in &opts.file_patterns {
        let t = p.trim();
        if !t.is_empty() && seen_pat.insert(t.to_lowercase()) {
            patterns.push(t.to_string());
        }
    }
    if patterns.is_empty() {
        patterns = ScanRuleOptions::default().file_patterns;
    }

    let mut excludes: Vec<String> = Vec::new();
    let mut seen_exc = HashSet::new();
    for e in &opts.exclude_dirs {
        let t = e.trim();
        if !t.is_empty() && seen_exc.insert(t.to_lowercase()) {
            excludes.push(t.to_string());
        }
    }

    ScanRuleOptions {
        max_depth: opts.max_depth.min(6),
        file_patterns: patterns,
        exclude_dirs: excludes,
    }
}

pub fn format_rule_summary(rule: &ScanRuleOptions) -> String {
    let pats = if rule.file_patterns.is_empty() {
        "SKILL.md, *.md".to_string()
    } else {
        rule.file_patterns.join(", ")
    };
    format!(
        "深度≤{} | 匹配 {} | 排除 {} 项",
        rule.max_depth,
        pats,
        rule.exclude_dirs.len()
    )
}

pub fn load_custom_scan_dirs() -> Vec<CustomScanDir> {
    let path = get_custom_scan_dirs_path();
    if let Ok(content) = fs::read_to_string(&path) {
        if let Ok(dirs) = serde_json::from_str::<Vec<CustomScanDir>>(&content) {
            return dirs;
        }
    }
    Vec::new()
}

fn write_custom_scan_dirs_file(dirs: &[CustomScanDir]) -> std::io::Result<()> {
    let dir = get_ohmyskills_dir();
    fs::create_dir_all(&dir)?;
    let mut seen = HashSet::new();
    let cleaned: Vec<CustomScanDir> = dirs
        .iter()
        .filter_map(|d| {
            let trimmed = d.path.trim().to_string();
            if trimmed.is_empty() || !seen.insert(trimmed.clone()) {
                return None;
            }
            Some(CustomScanDir {
                path: trimmed,
                enabled: d.enabled,
                label: d.label.clone().filter(|s| !s.trim().is_empty()),
            })
        })
        .collect();
    let json = serde_json::to_vec_pretty(&cleaned)?;
    fs::write(get_custom_scan_dirs_path(), json)
}

pub fn save_custom_scan_dirs(dirs: &[CustomScanDir]) -> std::io::Result<()> {
    write_custom_scan_dirs_file(dirs)?;
    if get_scan_rules_config_path().exists() {
        let mut cfg = load_scan_rules_config();
        cfg.directories.retain(|d| d.kind != "custom");
        for d in dirs {
            let trimmed = d.path.trim().to_string();
            if trimmed.is_empty() {
                continue;
            }
            if cfg.directories.iter().any(|existing| existing.path == trimmed) {
                continue;
            }
            cfg.directories.push(ScanDirectoryEntry {
                id: format!("custom_{}", cfg.directories.len() + 1),
                path: trimmed.clone(),
                label: d.label.clone().unwrap_or_else(|| trimmed),
                kind: "custom".to_string(),
                enabled: d.enabled,
                include_in_auto_scan: true,
                rule_override: None,
                editor_id: None,
            });
        }
        let _ = write_scan_rules_config_file(&cfg);
    }
    Ok(())
}

fn write_scan_rules_config_file(config: &ScanRulesConfig) -> std::io::Result<()> {
    let dir = get_ohmyskills_dir();
    fs::create_dir_all(&dir)?;
    let json = serde_json::to_vec_pretty(config)?;
    fs::write(get_scan_rules_config_path(), json)
}

pub fn load_scan_rules_config() -> ScanRulesConfig {
    let path = get_scan_rules_config_path();
    let mut cfg = if let Ok(content) = fs::read_to_string(&path) {
        serde_json::from_str::<ScanRulesConfig>(&content).unwrap_or_default()
    } else {
        ScanRulesConfig::default()
    };

    cfg.default_rule = normalize_scan_rule_options(&cfg.default_rule);

    let catalog_path_str = get_catalog_dir().to_string_lossy().to_string();
    let mut seen_paths: HashSet<String> = cfg
        .directories
        .iter()
        .map(|d| expand_scan_path(&d.path).to_string_lossy().to_string())
        .collect();

    if !seen_paths.contains(&catalog_path_str) {
        cfg.directories.insert(
            0,
            ScanDirectoryEntry {
                id: "default_catalog".to_string(),
                path: catalog_path_str.clone(),
                label: "默认技能冷库".to_string(),
                kind: "default_catalog".to_string(),
                enabled: true,
                include_in_auto_scan: true,
                rule_override: Some(ScanRuleOptions {
                    max_depth: 1,
                    ..cfg.default_rule.clone()
                }),
                editor_id: None,
            },
        );
        seen_paths.insert(catalog_path_str.clone());
    }

    // Merge legacy scan_dirs.json entries if not yet present
    for custom in load_custom_scan_dirs() {
        let trimmed = custom.path.trim().to_string();
        if trimmed.is_empty() {
            continue;
        }
        let resolved = expand_scan_path(&trimmed).to_string_lossy().to_string();
        if seen_paths.insert(resolved) {
            cfg.directories.push(ScanDirectoryEntry {
                id: format!("custom_{}", cfg.directories.len() + 1),
                path: trimmed.clone(),
                label: custom.label.unwrap_or_else(|| trimmed),
                kind: "custom".to_string(),
                enabled: custom.enabled,
                include_in_auto_scan: true,
                rule_override: None,
                editor_id: None,
            });
        }
    }

    // Include installed AI assistant skill directories as toggleable entries (enabled by default)
    for target in crate::skillsync::default_targets() {
        let installed = target.installed || target.dir.exists();
        if !(installed || target.default_enabled) {
            continue;
        }
        let dir_str = target.dir.to_string_lossy().to_string();
        let resolved = expand_scan_path(&dir_str).to_string_lossy().to_string();
        if seen_paths.insert(resolved) {
            cfg.directories.push(ScanDirectoryEntry {
                id: format!("assistant_{}", target.id),
                path: dir_str,
                label: format!("{} 技能目录", target.name),
                kind: "assistant_dir".to_string(),
                enabled: true,
                include_in_auto_scan: true,
                rule_override: None,
                editor_id: Some(target.id),
            });
        }
    }

    cfg
}

pub fn save_scan_rules_config(config: &ScanRulesConfig) -> std::io::Result<ScanRulesConfig> {
    let default_rule = normalize_scan_rule_options(&config.default_rule);
    let mut seen = HashSet::new();
    let mut cleaned_dirs = Vec::new();

    for (idx, item) in config.directories.iter().enumerate() {
        let trimmed = item.path.trim().to_string();
        if trimmed.is_empty() {
            continue;
        }
        let resolved = expand_scan_path(&trimmed).to_string_lossy().to_string();
        if !seen.insert(resolved) {
            continue;
        }
        let kind = match item.kind.as_str() {
            "default_catalog" | "assistant_dir" | "custom" => item.kind.clone(),
            _ => "custom".to_string(),
        };
        cleaned_dirs.push(ScanDirectoryEntry {
            id: if item.id.trim().is_empty() {
                format!("{}_{}", kind, idx + 1)
            } else {
                item.id.trim().to_string()
            },
            path: trimmed.clone(),
            label: if item.label.trim().is_empty() {
                trimmed
            } else {
                item.label.trim().to_string()
            },
            kind,
            enabled: item.enabled,
            include_in_auto_scan: item.include_in_auto_scan,
            rule_override: item.rule_override.as_ref().map(normalize_scan_rule_options),
            editor_id: item.editor_id.clone().filter(|s| !s.trim().is_empty()),
        });
    }

    let final_cfg = ScanRulesConfig {
        default_rule,
        directories: cleaned_dirs,
    };
    write_scan_rules_config_file(&final_cfg)?;

    let custom_legacy: Vec<CustomScanDir> = final_cfg
        .directories
        .iter()
        .filter(|d| d.kind == "custom")
        .map(|d| CustomScanDir {
            path: d.path.clone(),
            enabled: d.enabled,
            label: Some(d.label.clone()),
        })
        .collect();
    write_custom_scan_dirs_file(&custom_legacy)?;

    Ok(load_scan_rules_config())
}

pub fn get_catalog_dir() -> PathBuf {
    crate::paths::catalog_dir()
}

pub fn get_ohmyskills_dir() -> PathBuf {
    crate::paths::data_dir()
}

pub fn get_registry_path() -> PathBuf {
    crate::paths::data_file("registry.json")
}

pub fn dirs_home() -> PathBuf {
    crate::paths::home_dir()
}

pub fn determine_domain(name: &str, desc: &str) -> (&'static str, &'static str) {
    let lower_name = name.to_lowercase();
    let lower_desc = desc.to_lowercase();

    if lower_name.starts_with("dingtalk-") || lower_desc.contains("钉钉") {
        ("dingtalk", "钉钉企业协同")
    } else if lower_name.starts_with("gstack-") || lower_name == "gstack" || lower_name == "_gstack-command" {
        ("gstack", "研发与质量工作流")
    } else if lower_name.starts_with("kymo") || lower_name.contains("postiz") || lower_name.contains("ubu") || lower_name.contains("unicom") || lower_name.contains("kydi") {
        ("platform", "企业平台与服务部署")
    } else if lower_name.contains("scrcpy") || lower_name.contains("android") || lower_name.contains("mod-switch") || lower_name.contains("ai-model") {
        ("hardware", "AI模型与设备外设")
    } else if lower_name.contains("report") || lower_name.contains("notes") || lower_name.contains("one-click") || lower_name.contains("mermaid") || lower_name.contains("research") || lower_name.contains("seo") {
        ("efficiency", "办公效能与分析图表")
    } else {
        ("governance", "技能治理与开发底座")
    }
}

/// Read a top-level YAML list (`key:` followed by `- item` lines) out of the
/// frontmatter block. Flat scalars are ignored; only list items are returned.
pub fn parse_frontmatter_list(content: &str, key: &str) -> Vec<String> {
    let mut items = Vec::new();
    let Some((yaml_block, _)) = crate::parser::split_frontmatter(content) else {
        return items;
    };
    let mut inside = false;
    for line in yaml_block.lines() {
        let trimmed = line.trim_end();
        if trimmed.trim_start().starts_with(&format!("{}:", key)) && !trimmed.starts_with(' ') {
            inside = true;
            continue;
        }
        if inside {
            let t = trimmed.trim_start();
            if let Some(item) = t.strip_prefix("- ") {
                let value = item.trim().trim_matches(|c| c == '"' || c == '\'');
                if !value.is_empty() {
                    items.push(value.to_string());
                }
            } else if !t.is_empty() && !trimmed.starts_with(' ') {
                break;
            }
        }
    }
    items
}

pub fn extract_triggers(name: &str, desc: &str) -> Vec<String> {
    let mut triggers = Vec::new();
    let lower_name = name.to_lowercase();
    triggers.push(lower_name.clone());

    let parts: Vec<&str> = lower_name.split(&['-', '_'][..]).collect();
    for p in parts {
        if p.len() >= 3 && !triggers.iter().any(|t| t == p) {
            triggers.push(p.to_string());
        }
    }

    if lower_name == "notes" {
        triggers.extend(vec![
            "笔记".to_string(),
            "文档".to_string(),
            "记录".to_string(),
            "知识库".to_string(),
            "环境变量".to_string(),
            "系统变量".to_string(),
            "prompt同步".to_string(),
            "规则同步".to_string(),
            "凭证".to_string(),
            "ssh".to_string(),
            "别名".to_string(),
        ]);
    }

    // 常用同义词映射与技术词拓展
    if lower_name.contains("calendar") {
        triggers.extend(vec!["日程".to_string(), "会议".to_string(), "日历".to_string()]);
    }
    if lower_name.contains("scrcpy") {
        triggers.extend(vec!["投屏".to_string(), "安卓".to_string(), "手机操控".to_string(), "红米".to_string()]);
    }
    if lower_name.contains("cso") || lower_name.contains("security") {
        triggers.extend(vec!["安全".to_string(), "安全审查".to_string(), "漏洞".to_string(), "审计".to_string()]);
    }
    if lower_name.contains("ship") || lower_name.contains("deploy") {
        triggers.extend(vec!["发版".to_string(), "上线".to_string(), "发布".to_string(), "部署".to_string()]);
    }
    if lower_name.contains("review") {
        triggers.extend(vec!["审查".to_string(), "走查".to_string(), "代码评审".to_string()]);
    }
    if lower_name.contains("qa") || lower_name.contains("test") {
        triggers.extend(vec!["测试".to_string(), "质量验收".to_string(), "验收".to_string()]);
    }
    if lower_name.contains("report") {
        triggers.extend(vec!["周报".to_string(), "日报".to_string(), "汇报".to_string()]);
    }
    if lower_name.contains("aitable") {
        triggers.extend(vec!["多维表".to_string(), "ai表格".to_string(), "数据表".to_string()]);
    }

    // 关键中文动词/名词提取
    let keywords = [
        "投屏", "安卓", "手机", "钉钉", "多维表", "日历", "日程", "会议", "待办", "听记", "审批",
        "周报", "日报", "模型下载", "模型切换", "发版", "测试", "部署", "知识库", "安全", "审查",
        "思维导图", "流程图", "架构图", "时序图", "笔记", "凭证", "同步", "密码"
    ];

    for kw in keywords {
        if desc.contains(kw) && !triggers.iter().any(|t| t == kw) {
            triggers.push(kw.to_string());
        }
    }

    triggers
}

pub fn generate_default_prompts(name: &str, desc: &str, domain: &str) -> Vec<PromptExample> {
    let mut prompts = Vec::new();
    match domain {
        "dingtalk" => {
            if name.contains("aitable") {
                prompts.push(PromptExample {
                    title: "查多维表记录".to_string(),
                    prompt: "帮我查询最近更新的钉钉多维表数据并按修改时间倒序排列".to_string(),
                    scenario: "数据查询".to_string(),
                });
            } else if name.contains("calendar") {
                prompts.push(PromptExample {
                    title: "安排会议日程".to_string(),
                    prompt: "帮我查看今天和明天的日程安排，并在下午找一个1小时空闲约会".to_string(),
                    scenario: "日程协同".to_string(),
                });
            } else {
                prompts.push(PromptExample {
                    title: "钉钉协同操作".to_string(),
                    prompt: format!("帮我使用 {} 完成日常协同任务", name),
                    scenario: "协同办公".to_string(),
                });
            }
        }
        "hardware" => {
            if name.contains("scrcpy") {
                prompts.push(PromptExample {
                    title: "一键无线投屏".to_string(),
                    prompt: "帮我把红米手机无线投屏到 Mac 电脑并开启控制".to_string(),
                    scenario: "手机控制".to_string(),
                });
            } else if name.contains("mod-switch") {
                prompts.push(PromptExample {
                    title: "本地模型切换".to_string(),
                    prompt: "帮我切换本地 Mac mini 的大模型服务状态".to_string(),
                    scenario: "服务管理".to_string(),
                });
            } else {
                prompts.push(PromptExample {
                    title: "下载AI模型".to_string(),
                    prompt: "帮我极速下载指定的 GGUF 模型到本地 ~/AI-Model 目录".to_string(),
                    scenario: "模型资产".to_string(),
                });
            }
        }
        "efficiency" => {
            if name == "notes" {
                prompts.push(PromptExample {
                    title: "记录文档到知识库".to_string(),
                    prompt: "帮我把刚才讨论的技术方案整理一份使用说明，保存到 notes 知识库中".to_string(),
                    scenario: "文档归口".to_string(),
                });
                prompts.push(PromptExample {
                    title: "自检系统环境变量".to_string(),
                    prompt: "帮我自检 notes/.mac 中的系统默认环境变量与 SSH 别名配置".to_string(),
                    scenario: "环境巡检".to_string(),
                });
            } else if name.contains("report") {
                prompts.push(PromptExample {
                    title: "自动生成周报".to_string(),
                    prompt: "帮我整理本周的项目改动和提交记录，生成一份精简格式的周报".to_string(),
                    scenario: "日报周报".to_string(),
                });
            } else if name.contains("one-click") || name.contains("mermaid") {
                prompts.push(PromptExample {
                    title: "生成系统流程图".to_string(),
                    prompt: "帮我画一个清晰的微服务请求流转 Mermaid 流程图并导出为图片".to_string(),
                    scenario: "图表绘制".to_string(),
                });
            } else {
                prompts.push(PromptExample {
                    title: "高效处理文档".to_string(),
                    prompt: format!("使用 {} 帮我整理当前资料", name),
                    scenario: "日常效能".to_string(),
                });
            }
        }
        "gstack" => {
            prompts.push(PromptExample {
                title: "研发流程执行".to_string(),
                prompt: format!("调用 {} 进行代码审查与自动化质量验收", name),
                scenario: "工程质量".to_string(),
            });
        }
        _ => {
            prompts.push(PromptExample {
                title: format!("执行 {}", name),
                prompt: format!("帮我运行技能 {}：{}", name, desc.chars().take(30).collect::<String>()),
                scenario: "常用操作".to_string(),
            });
        }
    }
    prompts
}

pub fn parse_skill_file(skill_path: &Path) -> Option<SkillMeta> {
    let skill_md = if skill_path.is_dir() {
        skill_path.join("SKILL.md")
    } else {
        skill_path.to_path_buf()
    };

    if !skill_md.exists() {
        return None;
    }

    let content = fs::read_to_string(&skill_md).ok()?;
    let mut name = skill_path.file_name()?.to_string_lossy().to_string();
    let mut description = String::new();
    let parsed_frontmatter = crate::parser::split_frontmatter(&content);
    let body_for_fallback = parsed_frontmatter
        .map(|(_, body)| body)
        .unwrap_or_else(|| content.trim_start_matches('\u{FEFF}'));

    // 解析 frontmatter (--- ... ---)
    if let Some((yaml, _)) = parsed_frontmatter {
        for line in yaml.lines() {
            let trimmed = line.trim();
            if let Some(rest) = trimmed.strip_prefix("name:") {
                let n = rest.trim().trim_matches(|c| c == '"' || c == '\'');
                if !n.is_empty() {
                    name = n.to_string();
                }
            } else if let Some(rest) = trimmed.strip_prefix("description:") {
                let raw = rest.trim();
                // `description: |` opens a block scalar; keep the following indented lines.
                if matches!(raw, "|" | ">" | "|-" | ">-" | "|+" | ">+") {
                    let mut block: Vec<&str> = Vec::new();
                    for line in yaml.lines().skip_while(|l| l.trim() != trimmed).skip(1) {
                        if line.trim().is_empty() {
                            block.push("");
                            continue;
                        }
                        if !line.starts_with(' ') && !line.starts_with('\t') {
                            break;
                        }
                        block.push(line.trim());
                    }
                    let joined = block.join(" ").trim().to_string();
                    if !joined.is_empty() {
                        description = joined;
                    }
                } else {
                    let d = raw.trim_matches(|c| c == '"' || c == '\'').to_string();
                    if !d.is_empty() {
                        description = d;
                    }
                }
            }
        }
    }

    if description.is_empty() {
        // 取第一段正文
        for line in body_for_fallback.lines() {
            let trimmed = line.trim();
            if !trimmed.starts_with('#') && !trimmed.starts_with("---") && !trimmed.is_empty() {
                description = trimmed.chars().take(80).collect();
                break;
            }
        }
    }

    let (domain, domain_name) = determine_domain(&name, &description);
    let mut triggers = extract_triggers(&name, &description);
    // Declared triggers are authoritative: put them first, then keep inferred ones.
    for explicit in parse_frontmatter_list(&content, "triggers") {
        if !triggers.iter().any(|t| t.eq_ignore_ascii_case(&explicit)) {
            triggers.insert(0, explicit);
        }
    }
    let prompts = generate_default_prompts(&name, &description, domain);

    Some(SkillMeta {
        name,
        description,
        domain: domain.to_string(),
        domain_name: domain_name.to_string(),
        triggers,
        path: skill_path.to_string_lossy().to_string(),
        prompts,
        installed_editors: Vec::new(),
    })
}

fn upsert_scanned_skill(
    registry: &mut Registry,
    domain_counts: &mut HashMap<String, usize>,
    mut meta: SkillMeta,
    editor_id: Option<&str>,
) {
    if let Some(ed) = editor_id.map(str::trim).filter(|s| !s.is_empty()) {
        if !meta.installed_editors.iter().any(|x| x == ed) {
            meta.installed_editors.push(ed.to_string());
        }
    }
    if let Some(existing) = registry.skills.get_mut(&meta.name) {
        for ed in meta.installed_editors {
            if !existing.installed_editors.contains(&ed) {
                existing.installed_editors.push(ed);
            }
        }
        return;
    }
    *domain_counts.entry(meta.domain.clone()).or_insert(0) += 1;
    registry.skills.insert(meta.name.clone(), meta);
}

pub fn matches_file_pattern(file_name: &str, patterns: &[String]) -> bool {
    if patterns.is_empty() {
        return file_name.eq_ignore_ascii_case("SKILL.md") || file_name.to_lowercase().ends_with(".md");
    }
    let lower_name = file_name.to_lowercase();
    for raw in patterns {
        let pat = raw.trim().to_lowercase();
        if pat.is_empty() {
            continue;
        }
        if pat == "*" {
            return true;
        }
        if let Some(suffix) = pat.strip_prefix('*') {
            if lower_name.ends_with(suffix) {
                return true;
            }
        } else if let Some(prefix) = pat.strip_suffix('*') {
            if lower_name.starts_with(prefix) {
                return true;
            }
        } else if let Some((pre, suf)) = pat.split_once('*') {
            if lower_name.starts_with(pre)
                && lower_name.ends_with(suf)
                && lower_name.len() >= pre.len() + suf.len()
            {
                return true;
            }
        } else if lower_name == pat {
            return true;
        }
    }
    false
}

fn is_known_assistant_dot_dir(name: &str) -> bool {
    matches!(
        name.to_ascii_lowercase().as_str(),
        ".cursor"
            | ".claude"
            | ".codex"
            | ".gemini"
            | ".agents"
            | ".opencode"
            | ".trae"
            | ".trae-cn"
            | ".trae-solo"
            | ".trae-solo-cn"
            | ".qoder"
            | ".qoder-cn"
            | ".workbuddy"
            | ".codebuddy"
            | ".codebuddy-cn"
            | ".kiro"
            | ".aws"
            | ".copilot"
            | ".windsurf"
            | ".cline"
            | ".doubao"
            | ".qwenworkcn"
            | ".kimi"
            | ".lingma"
            | ".comate"
            | ".codegeex"
            | ".codearts"
            | ".minimax"
            | ".amp"
            | ".augment"
            | ".warp"
            | ".factory"
            | ".tabnine"
            | ".marscode"
            | ".iflycode"
            | ".joycode"
            | ".grok"
            | ".junie"
    )
}

fn should_exclude_dir(name: &str, exclude_dirs: &[String]) -> bool {
    if exclude_dirs
        .iter()
        .any(|ex| ex.trim().eq_ignore_ascii_case(name))
    {
        return true;
    }
    if name.starts_with('.') && !is_known_assistant_dot_dir(name) {
        return true;
    }
    false
}

pub fn scan_dir_with_rule_for_editor(
    root: &Path,
    depth: usize,
    rule: &ScanRuleOptions,
    registry: &mut Registry,
    domain_counts: &mut HashMap<String, usize>,
    editor_id: Option<&str>,
) -> usize {
    if !root.exists() || !root.is_dir() {
        return 0;
    }
    let entries = match fs::read_dir(root) {
        Ok(e) => e,
        Err(_) => return 0,
    };
    let mut matched = 0usize;
    let wants_skill_md_dir = rule
        .file_patterns
        .iter()
        .any(|p| p.trim().eq_ignore_ascii_case("SKILL.md") || p.trim() == "*.md" || p.trim() == "*");

    for entry in entries.flatten() {
        let path = entry.path();
        let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
        if path.is_dir() {
            if should_exclude_dir(name, &rule.exclude_dirs) {
                continue;
            }
            if wants_skill_md_dir && path.join("SKILL.md").exists() {
                if let Some(meta) = parse_skill_file(&path) {
                    upsert_scanned_skill(registry, domain_counts, meta, editor_id);
                    matched += 1;
                }
            } else if depth < rule.max_depth {
                matched += scan_dir_with_rule_for_editor(
                    &path,
                    depth + 1,
                    rule,
                    registry,
                    domain_counts,
                    editor_id,
                );
            }
        } else if matches_file_pattern(name, &rule.file_patterns) {
            if let Some(meta) = parse_skill_file(&path) {
                upsert_scanned_skill(registry, domain_counts, meta, editor_id);
                matched += 1;
            }
        }
    }
    matched
}

pub fn scan_dir_with_rule(
    root: &Path,
    depth: usize,
    rule: &ScanRuleOptions,
    registry: &mut Registry,
    domain_counts: &mut HashMap<String, usize>,
) -> usize {
    scan_dir_with_rule_for_editor(root, depth, rule, registry, domain_counts, None)
}

pub fn scan_and_rebuild_registry_with_mode(
    is_auto: bool,
) -> std::io::Result<(Registry, Vec<CustomDirScanDetail>)> {
    let catalog_dir = get_catalog_dir();
    let ohmyskills_dir = get_ohmyskills_dir();
    fs::create_dir_all(&ohmyskills_dir)?;
    fs::create_dir_all(&catalog_dir)?;

    let mut registry = Registry::default();
    let mut domain_counts: HashMap<String, usize> = HashMap::new();
    let cfg = load_scan_rules_config();
    let mut dir_details = Vec::new();

    for dir_entry in &cfg.directories {
        let expanded = expand_scan_path(&dir_entry.path);
        let exists = expanded.exists() && expanded.is_dir();
        let effective_rule = dir_entry
            .rule_override
            .as_ref()
            .map(normalize_scan_rule_options)
            .unwrap_or_else(|| cfg.default_rule.clone());
        let rule_summary = format_rule_summary(&effective_rule);

        let mut skipped_reason = String::new();
        let mut matched_skills = 0usize;

        if !dir_entry.enabled {
            skipped_reason = "已禁用".to_string();
        } else if is_auto && !dir_entry.include_in_auto_scan {
            skipped_reason = "未勾选自动扫描".to_string();
        } else if !exists {
            skipped_reason = "目录不存在".to_string();
        } else {
            let inferred_editor = dir_entry.editor_id.as_deref().or_else(|| {
                if dir_entry.id.starts_with("assistant_") {
                    Some(dir_entry.id.trim_start_matches("assistant_"))
                } else {
                    None
                }
            });
            matched_skills = scan_dir_with_rule_for_editor(
                &expanded,
                0,
                &effective_rule,
                &mut registry,
                &mut domain_counts,
                inferred_editor,
            );
        }

        dir_details.push(CustomDirScanDetail {
            path: dir_entry.path.clone(),
            label: dir_entry.label.clone(),
            exists,
            enabled: dir_entry.enabled,
            kind: dir_entry.kind.clone(),
            include_in_auto_scan: dir_entry.include_in_auto_scan,
            skipped_reason,
            matched_skills,
            rule_summary,
        });
    }

    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();

    registry.updated_at = format!("{}", now);
    registry.total = registry.skills.len();
    registry.domains = domain_counts;

    let reg_path = get_registry_path();
    let json_bytes = serde_json::to_vec_pretty(&registry)?;
    fs::write(reg_path, json_bytes)?;

    Ok((registry, dir_details))
}

pub fn scan_and_rebuild_registry() -> std::io::Result<Registry> {
    scan_and_rebuild_registry_with_mode(false).map(|(reg, _)| reg)
}

pub fn load_registry() -> std::io::Result<Registry> {
    let reg_path = get_registry_path();
    if !reg_path.exists() {
        return scan_and_rebuild_registry();
    }
    let data = fs::read_to_string(reg_path)?;
    serde_json::from_str(&data).map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_scan_dir_into_registry_parses_skill_md() {
        let base = std::env::temp_dir().join("oms_test_custom_scan_dir");
        let _ = fs::remove_dir_all(&base);
        let skill_dir = base.join("my-custom-skill");
        fs::create_dir_all(&skill_dir).unwrap();
        fs::write(
            skill_dir.join("SKILL.md"),
            "---\nname: my-custom-skill\ndescription: Custom test skill\n---\n# My Custom Skill\n",
        )
        .unwrap();

        let mut reg = Registry::default();
        let mut counts = HashMap::new();
        let rule = ScanRuleOptions::default();
        let matched = scan_dir_with_rule(&base, 0, &rule, &mut reg, &mut counts);

        assert_eq!(matched, 1);
        assert!(reg.skills.contains_key("my-custom-skill"));
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn test_scan_dir_with_rule_respects_depth_patterns_and_excludes() {
        let base = std::env::temp_dir().join("oms_test_scan_rule_filters");
        let _ = fs::remove_dir_all(&base);

        // Included SKILL.md at depth 0 dir
        let valid_dir = base.join("valid-skill");
        fs::create_dir_all(&valid_dir).unwrap();
        fs::write(
            valid_dir.join("SKILL.md"),
            "---\nname: valid-skill\ndescription: Valid skill\n---\n# Valid\n",
        )
        .unwrap();

        // Excluded dir
        let ignored_dir = base.join("vendor_ignored").join("ignored-skill");
        fs::create_dir_all(&ignored_dir).unwrap();
        fs::write(
            ignored_dir.join("SKILL.md"),
            "---\nname: ignored-skill\ndescription: Should be ignored\n---\n# Ignored\n",
        )
        .unwrap();

        // Non-matching pattern file
        fs::write(
            base.join("plain-note.md"),
            "---\nname: plain-note\ndescription: Markdown note\n---\n# Note\n",
        )
        .unwrap();

        let rule = ScanRuleOptions {
            max_depth: 1,
            file_patterns: vec!["SKILL.md".to_string()],
            exclude_dirs: vec!["vendor_ignored".to_string()],
        };
        let mut reg = Registry::default();
        let mut counts = HashMap::new();
        let matched = scan_dir_with_rule(&base, 0, &rule, &mut reg, &mut counts);

        assert_eq!(matched, 1);
        assert!(reg.skills.contains_key("valid-skill"));
        assert!(!reg.skills.contains_key("ignored-skill"));
        assert!(!reg.skills.contains_key("plain-note"));

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn test_scan_dir_discovers_known_assistant_dot_dirs() {
        let base = std::env::temp_dir().join("oms_test_assistant_dot_dirs");
        let _ = fs::remove_dir_all(&base);
        let cursor_skill = base.join(".cursor").join("skills").join("dot-skill");
        fs::create_dir_all(&cursor_skill).unwrap();
        fs::write(
            cursor_skill.join("SKILL.md"),
            "---\nname: dot-skill\ndescription: Skill inside .cursor\n---\n# Dot\n",
        )
        .unwrap();
        let git_dir = base.join(".git").join("hidden-skill");
        fs::create_dir_all(&git_dir).unwrap();
        fs::write(
            git_dir.join("SKILL.md"),
            "---\nname: hidden-skill\ndescription: Should be skipped\n---\n",
        )
        .unwrap();

        let rule = ScanRuleOptions {
            max_depth: 3,
            ..ScanRuleOptions::default()
        };
        let mut reg = Registry::default();
        let mut counts = HashMap::new();
        let matched = scan_dir_with_rule(&base, 0, &rule, &mut reg, &mut counts);

        assert_eq!(matched, 1);
        assert!(reg.skills.contains_key("dot-skill"));
        assert!(!reg.skills.contains_key("hidden-skill"));
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn test_parse_skill_file_handles_bom_crlf_and_body_fallback() {
        let base = std::env::temp_dir().join("oms_test_bom_crlf_skill");
        let _ = fs::remove_dir_all(&base);
        let skill_dir = base.join("bom-skill");
        fs::create_dir_all(&skill_dir).unwrap();
        fs::write(
            skill_dir.join("SKILL.md"),
            "\u{FEFF}---\r\nname: \"bom-skill\"\r\ntriggers:\r\n  - win-bom\r\n---\r\n\r\n# Heading\r\nFirst real paragraph after --- marker\r\n",
        )
        .unwrap();

        let meta = parse_skill_file(&skill_dir).expect("should parse BOM SKILL.md");
        assert_eq!(meta.name, "bom-skill");
        assert_eq!(meta.description, "First real paragraph after --- marker");
        assert!(meta.triggers.iter().any(|t| t == "win-bom"));
        let _ = fs::remove_dir_all(&base);
    }
}
