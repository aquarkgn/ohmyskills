/**
 * OhMySkills - Internationalization (i18n) Engine
 * Default Language: English ('en'). Supported: 'en', 'zh'.
 * Tone: Modern, engineering-grade, concise, privacy-first developer workbench.
 */

const I18N_TRANSLATIONS = {
  en: (typeof window !== 'undefined' && window.I18N_LOCALES && window.I18N_LOCALES.en)
    || (typeof globalThis !== 'undefined' && globalThis.I18N_LOCALES && globalThis.I18N_LOCALES.en)
    || (typeof require === 'function' ? require('./i18n/en.js') : {}),
  zh: (typeof window !== 'undefined' && window.I18N_LOCALES && window.I18N_LOCALES.zh)
    || (typeof globalThis !== 'undefined' && globalThis.I18N_LOCALES && globalThis.I18N_LOCALES.zh)
    || (typeof require === 'function' ? require('./i18n/zh.js') : {})
};

const I18n = {
  currentLang: 'en',

  init(defaultLang = 'en') {
    let savedLang = defaultLang;
    try {
      const stored = localStorage.getItem('ohmyskills_lang');
      if (stored && ['en', 'zh'].includes(stored)) {
        savedLang = stored;
      }
    } catch (e) {
      savedLang = defaultLang;
    }
    this.setLanguage(savedLang, false);
  },

  getLang() {
    return this.currentLang;
  },

  setLanguage(lang, persist = true) {
    if (!['en', 'zh'].includes(lang)) {
      lang = 'en';
    }
    this.currentLang = lang;

    if (persist) {
      try {
        localStorage.setItem('ohmyskills_lang', lang);
      } catch (e) {}
    }

    this.updateLanguageToggles();
    this.applyTranslations();

    // Trigger re-render of dynamic items if available
    if (typeof renderDomainFilters === 'function') renderDomainFilters();
    if (typeof renderSkillsGrid === 'function') renderSkillsGrid();
    if (typeof renderPublicRegistries === 'function') renderPublicRegistries();
    if (typeof renderRecentSkillsBar === 'function') renderRecentSkillsBar();
    if (typeof updateEditorTargetDisplay === 'function') updateEditorTargetDisplay();
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('ohmyskills:langchange', { detail: { lang } }));
    }
  },

  updateLanguageToggles() {
    const pill = document.getElementById('langTogglePill');
    if (pill) {
      pill.textContent = this.currentLang === 'zh' ? '中文' : 'EN';
    }

    const btnEn = document.getElementById('lang-toggle-en');
    const btnZh = document.getElementById('lang-toggle-zh');

    if (btnEn && btnZh) {
      const isAcidTheme = document.documentElement.classList.contains('dark');
      const activeCls = isAcidTheme
        ? "px-2 py-1 rounded-md text-[#1a1a1a] bg-[#d1fe17] font-bold transition"
        : "px-2 py-0.5 rounded text-white bg-brand-600 font-bold shadow-sm transition";
      const inactiveCls = isAcidTheme
        ? "px-2 py-1 rounded-md text-[#a2a3a5] hover:text-white transition"
        : "px-2 py-0.5 rounded text-slate-400 hover:text-slate-200 transition";

      if (this.currentLang === 'en') {
        btnEn.className = activeCls;
        btnZh.className = inactiveCls;
      } else {
        btnZh.className = activeCls;
        btnEn.className = inactiveCls;
      }
    }

    document.documentElement.lang = this.currentLang === 'zh' ? 'zh-CN' : 'en';
    const titleKey = (document.body && document.body.getAttribute('data-i18n-page-title')) || 'page.title';
    const pageTitle = this.t(titleKey);
    if (pageTitle && pageTitle !== titleKey) {
      document.title = pageTitle;
    }
  },

  t(key, replacements = {}) {
    const dict = I18N_TRANSLATIONS[this.currentLang] || I18N_TRANSLATIONS.en;
    let text = dict[key] || I18N_TRANSLATIONS.en[key] || key;

    Object.entries(replacements).forEach(([k, v]) => {
      text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), v);
    });

    return text;
  },

  applyTranslations() {
    // 1. Text elements
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key) {
        el.textContent = this.t(key);
      }
    });

    // 2. HTML elements
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
      const key = el.getAttribute('data-i18n-html');
      if (key) {
        el.innerHTML = this.t(key);
      }
    });

    // 3. Placeholders
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) {
        el.setAttribute('placeholder', this.t(key));
      }
    });

    // 4. Title attributes (useful for collapsed sidebar tooltips)
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      if (key) {
        el.setAttribute('title', this.t(key));
      }
    });

    // 5. Aria labels
    document.querySelectorAll('[data-i18n-aria-label]').forEach(el => {
      const key = el.getAttribute('data-i18n-aria-label');
      if (key) {
        el.setAttribute('aria-label', this.t(key));
      }
    });
  }
};
const SkillTranslator = (typeof window !== 'undefined' && window.SkillTranslator)
  || (typeof globalThis !== 'undefined' && globalThis.SkillTranslator)
  || (typeof require === 'function' ? require('./i18n/skills.js') : { translateSkill: (s) => ({ title: s && s.name || '', desc: s && s.description || '', isTranslated: false }) });

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { I18n, I18N_TRANSLATIONS, SkillTranslator };
}
if (typeof window !== 'undefined') {
  window.I18n = I18n;
}
