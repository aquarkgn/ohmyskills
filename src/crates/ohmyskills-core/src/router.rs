use crate::parser::SkillModel;

/// Canonical list of supported Meta-Router compilation targets.
pub const ROUTER_TARGETS: &[&str] = &[
    "cursor",
    "claude",
    "antigravity",
    "copilot",
    "codex",
    "windsurf",
    "cline",
];

/// Compile a collection of skills into an on-demand Meta-Router system prompt
pub fn compile_router(skills: &[SkillModel], platform: &str) -> String {
    let valid_skills: Vec<&SkillModel> = skills.iter().filter(|s| !s.name.is_empty()).collect();

    match platform.to_lowercase().as_str() {
        "claude" | "claude-code" | "claude_code" => compile_for_claude(&valid_skills),
        "antigravity" | "gemini" | "gemini-cli" => compile_for_antigravity(&valid_skills),
        "copilot" | "github-copilot" | "github_copilot" => compile_for_copilot(&valid_skills),
        "codex" | "openai-codex" | "codex-cli" => compile_for_codex(&valid_skills),
        "windsurf" | "codeium" => compile_for_windsurf(&valid_skills),
        "cline" | "roo-cline" | "roo" => compile_for_cline(&valid_skills),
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
            "### {}\n- Domain: {}\n- Instructions: {}\n- Path: `{}`\n",
            s.name,
            s.domain,
            if s.description.is_empty() { "Apply as needed" } else { &s.description },
            if s.path.is_empty() { &s.name } else { &s.path }
        ));
    }

    out
}

fn format_skill_table_rows(skills: &[&SkillModel]) -> String {
    let mut out = String::new();
    for s in skills {
        let trigger = if !s.triggers.is_empty() {
            s.triggers.join("; ")
        } else if !s.description.is_empty() {
            s.description.clone()
        } else {
            "General task assistance".to_string()
        };
        let target = if s.path.is_empty() {
            format!("{}.md", s.name)
        } else {
            s.path.clone()
        };
        out.push_str(&format!(
            "| `{}` | {} | {} | `{}` |\n",
            s.name,
            s.domain,
            trigger.replace('|', "\\|"),
            target
        ));
    }
    out
}

fn compile_for_codex(skills: &[&SkillModel]) -> String {
    let mut out = String::from(
        r#"# AGENTS.md - Codex On-Demand Skills Router

Load only the rule or skill file relevant to the current task instead of reading every rule eagerly.

## Skills & Rules Index

| Skill | Domain | When to Load | File Path |
| :--- | :--- | :--- | :--- |
"#,
    );
    out.push_str(&format_skill_table_rows(skills));
    out.push_str(
        r#"
## Execution Protocol
1. Match the user request and touched files against the index above.
2. Read the matched file path before editing or running commands.
3. Prefer the most domain-specific rule when multiple entries overlap.
"#,
    );
    out
}

fn compile_for_windsurf(skills: &[&SkillModel]) -> String {
    let mut out = String::from(
        r#"# Windsurf Rules Router (.windsurf/rules)

Activate modular rules lazily to preserve Cascade context budget.

## Rule Directory

| Rule | Domain | Activation Triggers | Source Path |
| :--- | :--- | :--- | :--- |
"#,
    );
    out.push_str(&format_skill_table_rows(skills));
    out.push_str(
        r#"
## Guidance
- Inspect only the matching rule file(s) before making edits.
- Keep rules scoped to their stated globs and task domain.
"#,
    );
    out
}

fn compile_for_cline(skills: &[&SkillModel]) -> String {
    let mut out = String::from(
        r#"# Cline Modular Rules Router (.clinerules)

Read detailed rule files on demand when the task matches their scope.

## Available Rules

"#,
    );
    for s in skills {
        let desc = if s.description.is_empty() {
            "Task-specific rule"
        } else {
            &s.description
        };
        let target = if s.path.is_empty() {
            &s.name
        } else {
            &s.path
        };
        out.push_str(&format!(
            "- **`{}`** ({}) — {} (`{}`)\n",
            s.name, s.domain, desc, target
        ));
    }
    out.push_str("\n## Protocol\nOnly open referenced rule files relevant to the current step.\n");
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

    #[test]
    fn test_compile_router_supports_all_targets_and_aliases() {
        let skills = vec![SkillModel {
            id: "s1".to_string(),
            name: "pg-safety".to_string(),
            description: "PostgreSQL migration safety rules".to_string(),
            platform: "cursor".to_string(),
            domain: "Backend".to_string(),
            globs: "db/**/*.sql".to_string(),
            always_apply: false,
            triggers: vec!["migration".to_string()],
            tags: vec![],
            token_count: 80,
            raw_content: String::new(),
            path: ".cursor/rules/pg-safety.mdc".to_string(),
        }];

        for target in ROUTER_TARGETS {
            let out = compile_router(&skills, target);
            assert!(out.contains("pg-safety"), "missing skill in target {}", target);
            assert!(out.contains(".cursor/rules/pg-safety.mdc"), "missing path in target {}", target);
        }
        assert!(compile_router(&skills, "codex").contains("AGENTS.md - Codex On-Demand Skills Router"));
        assert!(compile_router(&skills, "openai-codex").contains("AGENTS.md - Codex On-Demand Skills Router"));
        assert!(compile_router(&skills, "windsurf").contains(".windsurf/rules"));
        assert!(compile_router(&skills, "cline").contains(".clinerules"));
    }

    #[test]
    fn test_compile_router_escapes_table_pipes_and_handles_empty_skills() {
        let empty_out = compile_router(&[], "cursor");
        assert!(empty_out.contains("Available Skills & Rules Index"));

        let skills = vec![SkillModel {
            id: "s-pipe".to_string(),
            name: "pipe-rule".to_string(),
            description: "Handle a|b cases".to_string(),
            platform: "codex".to_string(),
            domain: "Backend".to_string(),
            globs: "*".to_string(),
            always_apply: false,
            triggers: vec!["foo|bar".to_string()],
            tags: vec![],
            token_count: 50,
            raw_content: String::new(),
            path: ".codex/pipe-rule.md".to_string(),
        }];
        let cursor_out = compile_router(&skills, "cursor");
        assert!(cursor_out.contains("foo\\|bar"), "pipes must be escaped in markdown tables");
        let fallback_out = compile_router(&skills, "unknown-editor");
        assert!(fallback_out.contains("pipe-rule"), "unknown target should safely fall back");
    }
}
