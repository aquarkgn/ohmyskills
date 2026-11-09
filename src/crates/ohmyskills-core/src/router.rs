use crate::parser::SkillModel;

/// Compile a collection of skills into an on-demand Meta-Router system prompt
pub fn compile_router(skills: &[SkillModel], platform: &str) -> String {
    let valid_skills: Vec<&SkillModel> = skills.iter().filter(|s| !s.name.is_empty()).collect();

    match platform.to_lowercase().as_str() {
        "claude" => compile_for_claude(&valid_skills),
        "antigravity" => compile_for_antigravity(&valid_skills),
        "copilot" => compile_for_copilot(&valid_skills),
        _ => compile_for_cursor(&valid_skills),
    }
}

fn compile_for_cursor(skills: &[&SkillModel]) -> String {
    let mut out = String::from(
        r#"---
description: Dynamic on-demand meta-router for modular project rules
globs: *
alwaysApply: true
---

You are an expert AI software engineer operating in Cursor.
To prevent context window bloat and instruction hallucination, project rules have been modularized.
You MUST NOT load all rules eagerly. Instead, dynamically inspect and read the relevant rule file when user intent or file patterns match.

# Available Skills & Rules Index

| Skill Identifier | Domain | When to Activate (Triggers & Scenarios) | Rule File Path |
| :--- | :--- | :--- | :--- |
"#,
    );

    for s in skills {
        let triggers = if !s.triggers.is_empty() {
            s.triggers.join("; ")
        } else if !s.description.is_empty() {
            s.description.clone()
        } else {
            "General task assistance".to_string()
        };
        let safe_triggers = triggers.replace('|', "\\|");
        let filename = if s.path.is_empty() {
            format!("{}.mdc", s.name)
        } else {
            s.path.clone()
        };

        out.push_str(&format!(
            "| `{}` | {} | {} | `{}` |\n",
            s.name, s.domain, safe_triggers, filename
        ));
    }

    out.push_str(
        r#"
# Execution Protocol
1. **On-Demand Loading**: When the user's task or target files match a skill's triggers, read the rule file and enforce its directives strictly.
2. **Zero Context Dilution**: Do not retain inactive skill instructions across unrelated turns.
3. **Conflict Resolution**: If two skills overlap, domain-specific rules override general guidelines.
"#,
    );

    out
}

fn compile_for_claude(skills: &[&SkillModel]) -> String {
    let mut out = String::from(
        r#"# Project Knowledge & Modular Skills Index (CLAUDE.md)

To optimize context token consumption, skills are loaded conditionally on-demand.

## Skills Registry

"#,
    );

    for s in skills {
        out.push_str(&format!(
            "- **`{}`** ({}) - {}\n  *Path*: `{}`\n",
            s.name,
            s.domain,
            if s.description.is_empty() { "Custom instructions" } else { &s.description },
            if s.path.is_empty() { &s.name } else { &s.path }
        ));
    }

    out.push_str(
        r#"
## On-Demand Protocol
Read the corresponding file only when user requests touch upon the relevant domain.
"#,
    );

    out
}

fn compile_for_antigravity(skills: &[&SkillModel]) -> String {
    let mut out = String::from(
        r#"# AGENTS.md - Global Context & Skills Router

## Skill Directory Index

| Skill | Category | Trigger / Context | Reference |
| :--- | :--- | :--- | :--- |
"#,
    );

    for s in skills {
        let desc = if s.description.is_empty() { "Rule context" } else { &s.description };
        out.push_str(&format!(
            "| `{}` | {} | {} | `{}` |\n",
            s.name, s.domain, desc.replace('|', "\\|"), s.path
        ));
    }

    out
}

fn compile_for_copilot(skills: &[&SkillModel]) -> String {
    let mut out = String::from(
        r#"# GitHub Copilot Custom Instructions Router

## Modular Rule Index

"#,
    );

    for s in skills {
        out.push_str(&format!(
            "### {}\n- Domain: {}\n- Instructions: {}\n",
            s.name, s.domain, if s.description.is_empty() { "Apply as needed" } else { &s.description }
        ));
    }

    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::parser::SkillModel;

    #[test]
    fn test_compile_for_cursor() {
        let skills = vec![SkillModel {
            id: "test-frontend".to_string(),
            name: "test-skill".to_string(),
            description: "Handles frontend UI components".to_string(),
            platform: "cursor".to_string(),
            domain: "Frontend".to_string(),
            globs: "*".to_string(),
            always_apply: false,
            triggers: vec!["react".to_string()],
            tags: vec![],
            token_count: 100,
            raw_content: String::new(),
            path: ".cursor/rules/test-skill.mdc".to_string(),
        }];

        let result = compile_router(&skills, "cursor");
        assert!(result.contains("Available Skills & Rules Index"));
        assert!(result.contains("test-skill"));
        assert!(result.contains(".cursor/rules/test-skill.mdc"));
    }
}
