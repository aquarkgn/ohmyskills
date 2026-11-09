/**
 * OhMySkills - Dynamic Meta-Router Prompt Compiler & Universal Exporter
 * Compiles dozens of static rules into lean on-demand router prompts
 * tailored for Cursor, Claude Code, Antigravity, and Copilot.
 */

const Router = {
  /**
   * Compile skills into a single Meta-Router system prompt based on target editor
   * @param {Array} skills 
   * @param {'cursor'|'claude'|'antigravity'|'copilot'} targetPlatform
   */
  compileRouterPrompt(skills, targetPlatform = 'cursor') {
    if (!skills || skills.length === 0) {
      return '';
    }

    const validSkills = skills.filter(s => s.name && s.description);

    if (targetPlatform === 'claude') {
      return this.compileForClaude(validSkills);
    } else if (targetPlatform === 'antigravity') {
      return this.compileForAntigravity(validSkills);
    } else if (targetPlatform === 'copilot') {
      return this.compileForCopilot(validSkills);
    }
    // Default: Cursor
    return this.compileForCursor(validSkills);
  },

  /**
   * Cursor Rules Format (.cursor/rules/*.mdc + 00-meta-router.mdc)
   */
  compileForCursor(validSkills) {
    let prompt = `---
description: Dynamic on-demand meta-router for modular project rules
globs: *
alwaysApply: true
---

You are an expert AI software engineer operating in Cursor.
To prevent context window bloat and instruction hallucination, dozens of project rules have been modularized.
You MUST NOT load all rules eagerly. Instead, dynamically inspect and read the relevant rule file when user intent or file patterns match.

# Available Skills & Rules Index

| Skill Identifier | Domain | When to Activate (Triggers & Scenarios) | Rule File Path |
| :--- | :--- | :--- | :--- |
`;

    validSkills.forEach(skill => {
      const triggersText = (skill.triggers && skill.triggers.length > 0)
        ? skill.triggers.slice(0, 3).join('; ')
        : (skill.description || 'General task assistance');

      const safeTriggers = triggersText.replace(/\|/g, '\\|');
      const filename = skill.filename ? skill.filename : `${skill.name}.mdc`;
      const rulePath = `.cursor/rules/${filename.endsWith('.mdc') ? filename : filename + '.mdc'}`;

      prompt += `| \`${skill.name}\` | ${skill.domain || 'General'} | ${safeTriggers} | \`${rulePath}\` |\n`;
    });

    prompt += `
# Execution Protocol
1. **On-Demand Loading**: When the user's task or target files match a skill's triggers, read the rule file and enforce its directives strictly.
2. **Zero Context Dilution**: Do not retain inactive skill instructions across unrelated turns.
3. **Conflict Resolution**: If two skills overlap, domain-specific rules override general guidelines.
`;
    return prompt;
  },

  /**
   * Claude Code Format (CLAUDE.md)
   */
  compileForClaude(validSkills) {
    let prompt = `# CLAUDE.md - Project Skills & Operating Guidelines

This repository uses modular on-demand skills to keep Claude Code context lean and focused.

## Available Agent Skills

| Skill | Domain | Activation Triggers | Location |
| :--- | :--- | :--- | :--- |
`;
    validSkills.forEach(skill => {
      const triggersText = (skill.triggers && skill.triggers.length > 0)
        ? skill.triggers.slice(0, 3).join('; ')
        : (skill.description || 'General');
      const safeTriggers = triggersText.replace(/\|/g, '\\|');
      const path = `.claude/skills/${skill.name.toLowerCase().replace(/[^a-z0-9_-]/g, '-')}.md`;
      prompt += `| \`${skill.name}\` | ${skill.domain || 'General'} | ${safeTriggers} | \`${path}\` |\n`;
    });

    prompt += `
## Claude Operating Rules
- Check the skill index when handling specialized tasks (e.g. database migrations, framework upgrades, Docker configs).
- Read the corresponding skill file before implementing complex logic.
- Preserve existing comments and docstrings unless explicitly requested otherwise.
`;
    return prompt;
  },

  /**
   * Google Antigravity & Windsurf Format (AGENTS.md)
   */
  compileForAntigravity(validSkills) {
    let prompt = `# AGENTS.md - Agent Operating Standards & Dynamic Skill Router

## On-Demand Skill Registry

To maintain high agentic accuracy and prevent context window pollution, load the following skills strictly on-demand.

| Skill | Domain | Intent Keywords & Triggers | Target File |
| :--- | :--- | :--- | :--- |
`;
    validSkills.forEach(skill => {
      const triggersText = (skill.triggers && skill.triggers.length > 0)
        ? skill.triggers.slice(0, 3).join('; ')
        : (skill.description || 'General');
      const safeTriggers = triggersText.replace(/\|/g, '\\|');
      const path = `.agent/skills/${skill.name.toLowerCase().replace(/[^a-z0-9_-]/g, '-')}.md`;
      prompt += `| \`${skill.name}\` | ${skill.domain || 'General'} | ${safeTriggers} | \`${path}\` |\n`;
    });

    prompt += `
## Agent Execution Principles
1. **Evidence-Based Action**: Verify actual codebase state before applying transformations.
2. **Minimal Necessary Scope**: Apply only the matching skill required for the active subtask.
3. **Structured Verification**: Verify single-point modifications with focused test commands or scripts.
`;
    return prompt;
  },

  /**
   * GitHub Copilot Format (.github/copilot-instructions.md)
   */
  compileForCopilot(validSkills) {
    let prompt = `# GitHub Copilot Custom Instructions

## Project Skill & Architecture Matrix

| Capability | Domain | Scope & Triggers |
| :--- | :--- | :--- |
`;
    validSkills.forEach(skill => {
      const triggersText = (skill.triggers && skill.triggers.length > 0)
        ? skill.triggers.slice(0, 3).join('; ')
        : (skill.description || 'General');
      const safeTriggers = triggersText.replace(/\|/g, '\\|');
      prompt += `| **${skill.name}** | ${skill.domain || 'General'} | ${safeTriggers} |\n`;
    });

    prompt += `
## Engineering Rules
- Follow current project conventions and language idiomatic practices.
- Ensure strict type safety and structured error handling.
`;
    return prompt;
  },

  /**
   * Generate a standalone single-file portable HTML dashboard containing all skills
   */
  generateStandaloneHtml(skills, doctorResult) {
    const serializedData = JSON.stringify(skills).replace(/<\/script>/gi, '<\\/script>');
    const serializedDoctor = JSON.stringify(doctorResult).replace(/<\/script>/gi, '<\\/script>');

    return `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>OhMySkills - Portable Standalone Catalog</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          colors: {
            brand: { 500: '#6366f1', 600: '#4f46e5' }
          }
        }
      }
    }
  </script>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen p-6 font-sans">
  <div class="max-w-6xl mx-auto space-y-6">
    <header class="flex items-center justify-between border-b border-slate-800 pb-4">
      <div>
        <h1 class="text-xl font-bold flex items-center gap-2">
          <span>OhMySkills Portable Catalog</span>
          <span class="text-xs font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">Offline Ready</span>
        </h1>
        <p class="text-xs text-slate-400 mt-1">Exported on ${new Date().toISOString().split('T')[0]} • ${skills.length} Skills • Health Grade: ${doctorResult.grade} (${doctorResult.score}/100)</p>
      </div>
      <a href="https://github.com/aquarkgn/ohmyskills" target="_blank" class="text-xs text-indigo-400 hover:text-indigo-300">GitHub Repository &rarr;</a>
    </header>

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="cards-container"></div>
  </div>

  <script>
    const skills = ${serializedData};
    const container = document.getElementById('cards-container');

    skills.forEach(s => {
      const card = document.createElement('div');
      card.className = "bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 flex flex-col justify-between";
      card.innerHTML = \`
        <div>
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">\${s.domain || 'General'}</span>
            <span class="text-xs font-mono text-slate-500">~\${s.tokenCount || 0} tokens</span>
          </div>
          <h3 class="font-bold text-white text-sm mb-1">\${s.name}</h3>
          <p class="text-xs text-slate-400 line-clamp-3 leading-relaxed">\${s.description || 'No description provided.'}</p>
        </div>
        <div class="pt-2 border-t border-slate-800/60 flex items-center justify-between text-xs font-mono text-slate-500">
          <span>\${s.platform || 'Markdown'}</span>
          <button onclick="navigator.clipboard.writeText(\\\`\${(s.rawContent || s.content || '').replace(/\\\`/g, '\\\\\\\\\`')}\\\`); alert('Copied skill prompt!');" class="text-indigo-400 hover:underline">Copy Prompt</button>
        </div>
      \`;
      container.appendChild(card);
    });
  </script>
</body>
</html>`;
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Router;
}
