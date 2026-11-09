use crate::parser::SkillModel;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiagnosticIssue {
    pub level: String, // "error" | "warning" | "info"
    pub code: String,
    pub skill_id: String,
    pub skill_name: String,
    pub message: String,
    pub message_zh: String,
    pub fix: String,
    pub fix_zh: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiagnosticReport {
    pub issues: Vec<DiagnosticIssue>,
    pub total_skills: usize,
    pub total_tokens: usize,
    pub always_apply_tokens: usize,
    pub estimated_savings: usize,
    pub health_score: char, // 'A', 'B', 'C', 'D', 'F'
}

pub fn diagnose_skills(skills: &[SkillModel]) -> DiagnosticReport {
    let mut issues = Vec::new();
    let mut total_tokens = 0;
    let mut always_apply_tokens = 0;
    let mut seen_names: HashMap<String, String> = HashMap::new();

    for s in skills {
        total_tokens += s.token_count;
        if s.always_apply {
            always_apply_tokens += s.token_count;
        }

        // Duplicate name check
        let lower = s.name.to_lowercase();
        if let Some(prev_path) = seen_names.get(&lower) {
            issues.push(DiagnosticIssue {
                level: "error".to_string(),
                code: "DUPLICATE_NAME".to_string(),
                skill_id: s.id.clone(),
                skill_name: s.name.clone(),
                message: format!("Duplicate rule name '{}' detected (also defined in {}).", s.name, prev_path),
                message_zh: format!("检测到重复规则名称 '{}' (在 {} 中已存在)。", s.name, prev_path),
                fix: "Rename one of the rules to keep identifiers unique.".to_string(),
                fix_zh: "重命名其中一条规则以保持唯一标识。".to_string(),
            });
        } else {
            seen_names.insert(lower, s.path.clone());
        }

        // Missing description check
        if s.description.trim().len() < 8 {
            issues.push(DiagnosticIssue {
                level: "error".to_string(),
                code: "MISSING_DESCRIPTION".to_string(),
                skill_id: s.id.clone(),
                skill_name: s.name.clone(),
                message: format!("Rule '{}' is missing a clear description.", s.name),
                message_zh: format!("规则 '{}' 缺少清晰的功能描述。", s.name),
                fix: "Add a concise description explaining when this rule applies.".to_string(),
                fix_zh: "添加简要描述说明该规则何时生效。".to_string(),
            });
        }

        // Bloat warning
        if s.always_apply && s.token_count > 1500 {
            issues.push(DiagnosticIssue {
                level: "warning".to_string(),
                code: "ALWAYS_APPLY_BLOAT".to_string(),
                skill_id: s.id.clone(),
                skill_name: s.name.clone(),
                message: format!("Rule '{}' has alwaysApply: true with {} tokens.", s.name, s.token_count),
                message_zh: format!("规则 '{}' 设为始终生效，消耗 {} Tokens。", s.name, s.token_count),
                fix: "Set alwaysApply: false and rely on dynamic on-demand meta-router.".to_string(),
                fix_zh: "设为按需加载，避免在每次调用中浪费上下文。".to_string(),
            });
        }
    }

    // Health Score calculation
    let error_count = issues.iter().filter(|i| i.level == "error").count();
    let warn_count = issues.iter().filter(|i| i.level == "warning").count();

    let penalty = error_count * 25 + warn_count * 10 + (always_apply_tokens / 500) * 5;
    let score = 100i32.saturating_sub(penalty as i32);

    let health_score = if score >= 90 {
        'A'
    } else if score >= 75 {
        'B'
    } else if score >= 60 {
        'C'
    } else if score >= 40 {
        'D'
    } else {
        'F'
    };

    let estimated_savings = always_apply_tokens.saturating_sub(150);

    DiagnosticReport {
        issues,
        total_skills: skills.len(),
        total_tokens,
        always_apply_tokens,
        estimated_savings,
        health_score,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_diagnose_duplicate_name() {
        let skills = vec![
            SkillModel {
                id: "s1".to_string(),
                name: "rule-a".to_string(),
                description: "Description A for test".to_string(),
                platform: "cursor".to_string(),
                domain: "General".to_string(),
                globs: "*".to_string(),
                always_apply: false,
                triggers: vec![],
                tags: vec![],
                token_count: 50,
                raw_content: String::new(),
                path: "path/a".to_string(),
            },
            SkillModel {
                id: "s2".to_string(),
                name: "rule-a".to_string(),
                description: "Description B for test".to_string(),
                platform: "cursor".to_string(),
                domain: "General".to_string(),
                globs: "*".to_string(),
                always_apply: false,
                triggers: vec![],
                tags: vec![],
                token_count: 50,
                raw_content: String::new(),
                path: "path/b".to_string(),
            },
        ];

        let report = diagnose_skills(&skills);
        assert_eq!(report.issues.len(), 1);
        assert_eq!(report.issues[0].code, "DUPLICATE_NAME");
    }
}
