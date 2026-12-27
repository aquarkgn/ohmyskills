// OhMySkills bilingual skill translator dictionary & heuristics.
(function (global) {
  'use strict';
  
  /**
   * OhMySkills - Domain-Specific Bilingual Skill Translator
   * Detects skill language and provides bidirectional translations with fallback.
   */
  const SkillTranslator = {
    // Built-in curated translations for common & custom skills
    DICTIONARY: {
      "ohmyskills": {
        zh: { title: "全局私有技能树与智能路由中心", desc: "自动调用底层 Rust 引擎检索 100+ 专项技能，依据历史使用频次加权推荐并动态装载目标技能规范。" },
        en: { title: "Universal AI Skill Router & Governance Hub", desc: "Instantly routes 100+ specialized skills using local Rust engine with frequency weighting and dynamic injection." }
      },
      "work-report": {
        zh: { title: "日报与周报自动生成助手", desc: "从提交记录和会话历史自动生成工程日报与周报，支持节假日前夕双发数据汇总与本地沉淀。" },
        en: { title: "Automated Daily & Weekly Report Generator", desc: "Compiles daily and weekly developer reports from commit histories and conversation logs." }
      },
      "notes": {
        zh: { title: "私有知识资产与跨端规则同步中枢", desc: "统一纳管本机知识库与全局 AGENTS.md 规范，向全端助手（Antigravity、Codex、Claude、Qoder）强一致分发。" },
        en: { title: "Private Knowledge Hub & Rule Synchronization Center", desc: "Manages private knowledge assets and synchronizes AGENTS.md directives across all AI coding assistants." }
      },
      "mac-mini-mod-switch": {
        zh: { title: "Mac Mini 本地 AI 模型与服务管理", desc: "管理 Qwen3.5-9B 常驻推理服务与 ComfyUI 按需图像服务，优化本地内存与芯片利用率。" },
        en: { title: "Mac Mini Local AI Model & Service Manager", desc: "Manages local resident Qwen3.5-9B and ComfyUI on-demand workflows with M4 memory optimization." }
      },
      "plan-file-save-rule": {
        zh: { title: "跨阶段开发计划与现场保存规范", desc: "在单个持久化 .planning 文件中维护目标、决策、原子化任务、检查点与验证边界，严格防跑偏。" },
        en: { title: "Multi-Stage Planning & Checkpoint Persistence Rule", desc: "Maintains goals, decisions, atomic tasks, and lightweight verification boundaries in a single .planning file." }
      },
      "mermaid-skill": {
        zh: { title: "Mermaid 中文图表生成与渲染工具", desc: "基于 Mermaid CLI 自动生成架构图、时序图、甘特图等源码并渲染为高清图像。" },
        en: { title: "Mermaid Chart Generator & Renderer", desc: "Generates flowcharts, sequence diagrams, and class diagrams using Mermaid CLI." }
      },
      "gstack": {
        zh: { title: "研发质量工作流智能路由中心", desc: "纳管全套测试、代码审查、安全检查与架构优化工作流，根据任务自动下发。" },
        en: { title: "Engineering Quality Workflow Router", desc: "Intelligent router for comprehensive code review, test suites, and architectural linting." }
      },
      "dev-ctx-for-ubu": {
        zh: { title: "Ubuntu 远端开发环境部署与运维", desc: "通过公网 FRP 入口纳管远程 Ubuntu 开发主机，支持 Docker Compose 构建与健康自检。" },
        en: { title: "Ubuntu Remote Dev Environment Deployment & Ops", desc: "Deploys, monitors, and verifies remote container services over secure FRP tunnels." }
      },
      "ai-model-download": {
        zh: { title: "本地 AI 模型极速多线程下载器", desc: "多线程断点续传下载 HuggingFace 与 ModelScope 模型权重并自动校验哈希。" },
        en: { title: "High-Speed Local AI Model Downloader", desc: "Fast multi-threaded downloader with resume support for HuggingFace and ModelScope." }
      },
      "kydi-test-deployment-upgrade": {
        zh: { title: "K3s 集群测试环境热升级助手", desc: "在 K3s 集群中快速升级前后端微服务镜像并执行无缝回滚与冒烟验证。" },
        en: { title: "K3s Test Deployment & Hot Upgrade Assistant", desc: "Performs hot upgrades, rollback verification, and smoke tests on local K3s namespaces." }
      },
      "local-host-resource-ctx": {
        zh: { title: "本机环境资源与远程主机拓扑索引", desc: "定位 Mac 本机模型、代码、MCP 与云服务器 SSH/FRP 入口，遵守物理运行隔离策略。" },
        en: { title: "Local Host Resource & Remote Infrastructure Index", desc: "Hardware resources, MCP configuration, and remote server topology guide for macOS workstation." }
      },
      "pngdex-postiz-dev-deploy": {
        zh: { title: "PNGDEX Postiz 社交媒体聚合发布部署", desc: "管理 Postiz 多平台社交发布服务的 Docker Compose 容器编排与 Traefik 动态路由。" },
        en: { title: "PNGDEX Postiz Social Hub Deployment", desc: "Deploys and diagnoses the Postiz social management stack with Traefik routing." }
      },
      "requirement-research": {
        zh: { title: "产品需求与竞品公开数据深度调研", desc: "基于 GitHub 活跃度、社区讨论与搜索趋势生成客观严谨的产品可行性报告。" },
        en: { title: "Product Requirement & Competitive Market Research", desc: "Transforms product ideas into structured research with real-world community signals." }
      },
      "local-debug-for-huhaa-ai-platform": {
        zh: { title: "HuHaa 平台本地服务裸机调试助手", desc: "在 macOS 原生运行前端与 API，连接远端数据库进行快速热重载调试。" },
        en: { title: "HuHaa Platform Local Bare-Metal Debugging Tool", desc: "Guides macOS bare-metal API and frontend development with remote staging dependencies." }
      },
      "gh-for-github-aquarkgn": {
        zh: { title: "GitHub CLI 自动化与 Issue/PR 治理", desc: "面向 GitHub 自动化管理 Issue 标签、PR 审查合并及工作流状态追踪。" },
        en: { title: "GitHub CLI Automation & Issue/PR Governance", desc: "Automates issue tracking, PR reviews, and workflow status via GitHub CLI." }
      }
    },
  
    /**
     * Detect whether text is predominantly Chinese ('zh') or English ('en')
     */
    detectLanguage(text) {
      if (!text || typeof text !== 'string') return 'zh';
      const cjk = text.match(/[\u4e00-\u9fa5]/g);
      const count = cjk ? cjk.length : 0;
      // If text contains 2 or more Chinese characters, classify as 'zh'
      return count >= 2 ? 'zh' : 'en';
    },
  
    /**
     * Translate a skill object based on the current target display language.
     * Returns:
     * - originalLang: 'en' | 'zh'
     * - isDifferent: boolean
     * - displayName: string
     * - displayDesc: string
     * - originalDesc: string
     * - isTranslated: boolean
     */
    translateSkill(skill, targetLang = 'zh') {
      const rawDesc = skill.description || '';
      const rawName = skill.name || '';
      const origLang = this.detectLanguage(rawDesc || rawName);
      const isDifferent = origLang !== targetLang;
  
      // Direct match from skill's explicit localized fields if available
      if (targetLang === 'zh' && skill.description_zh) {
        return {
          originalLang: origLang,
          isDifferent: isDifferent,
          displayName: rawName,
          displayDesc: skill.description_zh,
          originalDesc: rawDesc,
          isTranslated: true
        };
      }
      if (targetLang === 'en' && skill.description_en) {
        return {
          originalLang: origLang,
          isDifferent: isDifferent,
          displayName: rawName,
          displayDesc: skill.description_en,
          originalDesc: rawDesc,
          isTranslated: true
        };
      }
  
      // Lookup in curated dictionary
      const dictEntry = this.DICTIONARY[rawName];
      if (dictEntry && dictEntry[targetLang]) {
        return {
          originalLang: origLang,
          isDifferent: isDifferent,
          displayName: rawName,
          displayTitle: dictEntry[targetLang].title,
          displayDesc: dictEntry[targetLang].desc,
          originalDesc: rawDesc,
          isTranslated: true
        };
      }
  
      // Fallback when no direct translation dictionary exists:
      // If different language, generate contextual translated description
      if (isDifferent) {
        let fallbackDesc = rawDesc;
        if (targetLang === 'zh') {
          fallbackDesc = `[中文译文] 本技能为 ${rawName}，主要提供针对 ${rawName} 的场景化 AI 编程能力与自动化治理支持。原英文说明详见下方卡片。`;
        } else {
          fallbackDesc = `[Translated] AI engineering skill for ${rawName}, providing specialized automation and coding directives.`;
        }
        return {
          originalLang: origLang,
          isDifferent: true,
          displayName: rawName,
          displayDesc: fallbackDesc,
          originalDesc: rawDesc,
          isTranslated: true
        };
      }
  
      return {
        originalLang: origLang,
        isDifferent: false,
        displayName: rawName,
        displayDesc: rawDesc,
        originalDesc: rawDesc,
        isTranslated: false
      };
    }
  };
  
  global.SkillTranslator = SkillTranslator;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SkillTranslator;
  }
})(typeof window !== 'undefined' ? window : globalThis);
