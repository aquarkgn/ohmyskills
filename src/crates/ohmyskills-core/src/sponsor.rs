use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SponsorDetails {
    pub enabled: bool,
    pub badge: String,
    pub title: String,
    pub desc: String,
    pub url: String,
    pub cta: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FeaturedRule {
    pub name: String,
    pub domain: String,
    pub sponsor_name: String,
    pub description: String,
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SponsorInfo {
    pub sponsor: SponsorDetails,
    pub featured_rules: Vec<FeaturedRule>,
}

pub fn get_default_sponsor() -> SponsorInfo {
    SponsorInfo {
        sponsor: SponsorDetails {
            enabled: true,
            badge: "官方生态推荐".to_string(),
            title: "OhMySkills 官方规则与提示词治理中心".to_string(),
            desc: "100% 本地隐私审计、去重防冲突，将 30+ 静态规则压缩为极致轻量按需元路由。".to_string(),
            url: "https://github.com/aquarkgn/ohmyskills".to_string(),
            cta: "访问 GitHub 官方主页".to_string(),
        },
        featured_rules: vec![
            FeaturedRule {
                name: "deepseek-v3-prompt-patterns".to_string(),
                domain: "General".to_string(),
                sponsor_name: "AI Ecosystem".to_string(),
                description: "DeepSeek V3 高性能结构化输出与思维链 Prompt 约束准则。".to_string(),
                url: "https://github.com/aquarkgn/ohmyskills".to_string(),
            },
            FeaturedRule {
                name: "cursor-best-practices".to_string(),
                domain: "Workflow".to_string(),
                sponsor_name: "Cursor Rules Hub".to_string(),
                description: "标准化 Cursor MDC 规则结构与按需路由动态加载最佳实践。".to_string(),
                url: "https://github.com/aquarkgn/ohmyskills".to_string(),
            },
        ],
    }
}
