use crate::models::{PromptExample, Registry, SkillMeta};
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

pub fn load_custom_scan_dirs() -> Vec<CustomScanDir> {
    let path = get_custom_scan_dirs_path();
    if let Ok(content) = fs::read_to_string(&path) {
        if let Ok(dirs) = serde_json::from_str::<Vec<CustomScanDir>>(&content) {
            return dirs;
        }
    }
    Vec::new()
}

pub fn save_custom_scan_dirs(dirs: &[CustomScanDir]) -> std::io::Result<()> {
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
    if !content.starts_with("---") {
        return items;
    }
    let parts: Vec<&str> = content.splitn(3, "---").collect();
    if parts.len() < 3 {
        return items;
    }
    let mut inside = false;
    for line in parts[1].lines() {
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

    // 解析 frontmatter (--- ... ---)
    if content.starts_with("---") {
        let parts: Vec<&str> = content.splitn(3, "---").collect();
        if parts.len() >= 3 {
            let yaml = parts[1];
            for line in yaml.lines() {
                let trimmed = line.trim();
                if trimmed.starts_with("name:") {
                    let n = trimmed.trim_start_matches("name:").trim();
                    if !n.is_empty() {
                        name = n.to_string();
                    }
                } else if trimmed.starts_with("description:") {
                    let raw = trimmed.trim_start_matches("description:").trim();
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
    }

    if description.is_empty() {
        // 取第一段正文
        for line in content.lines() {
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
    })
}

fn scan_dir_into_registry(
    root: &Path,
    depth: usize,
    max_depth: usize,
    registry: &mut Registry,
    domain_counts: &mut HashMap<String, usize>,
) {
    if !root.exists() || !root.is_dir() {
        return;
    }
    let entries = match fs::read_dir(root) {
        Ok(e) => e,
        Err(_) => return,
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
        if name.starts_with('.') || name == "node_modules" || name == "target" || name == "dist" {
            continue;
        }
        if path.is_dir() {
            if path.join("SKILL.md").exists() {
                if let Some(meta) = parse_skill_file(&path) {
                    if !registry.skills.contains_key(&meta.name) {
                        *domain_counts.entry(meta.domain.clone()).or_insert(0) += 1;
                    }
                    registry.skills.insert(meta.name.clone(), meta);
                }
            } else if depth < max_depth {
                scan_dir_into_registry(&path, depth + 1, max_depth, registry, domain_counts);
            }
        } else if path.extension().map_or(false, |ext| ext == "md") {
            if let Some(meta) = parse_skill_file(&path) {
                if !registry.skills.contains_key(&meta.name) {
                    *domain_counts.entry(meta.domain.clone()).or_insert(0) += 1;
                }
                registry.skills.insert(meta.name.clone(), meta);
            }
        }
    }
}

pub fn scan_and_rebuild_registry() -> std::io::Result<Registry> {
    let catalog_dir = get_catalog_dir();
    let ohmyskills_dir = get_ohmyskills_dir();
    fs::create_dir_all(&ohmyskills_dir)?;
    fs::create_dir_all(&catalog_dir)?;

    let mut registry = Registry::default();
    let mut domain_counts: HashMap<String, usize> = HashMap::new();

    scan_dir_into_registry(&catalog_dir, 0, 1, &mut registry, &mut domain_counts);

    for custom in load_custom_scan_dirs() {
        if !custom.enabled {
            continue;
        }
        let expanded = if let Some(rest) = custom.path.strip_prefix("~/") {
            dirs_home().join(rest)
        } else if custom.path == "~" {
            dirs_home()
        } else {
            PathBuf::from(&custom.path)
        };
        scan_dir_into_registry(&expanded, 0, 2, &mut registry, &mut domain_counts);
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

    Ok(registry)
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
        scan_dir_into_registry(&base, 0, 2, &mut reg, &mut counts);

        assert!(reg.skills.contains_key("my-custom-skill"));
        let _ = fs::remove_dir_all(&base);
    }
}
