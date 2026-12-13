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
            enabled: false,
            badge: "官方生态推荐".to_string(),
            title: String::new(),
            desc: String::new(),
            url: String::new(),
            cta: String::new(),
        },
        featured_rules: Vec::new(),
    }
}
