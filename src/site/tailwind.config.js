/**
 * OhMySkills data site - Tailwind runtime bootstrap (rereel.ai Acid-Tech Dark theme).
 *
 * The site ships the vendored Play CDN runtime (web/assets/tailwind.cdn.js)
 * locally. This file seeds `tailwind.config` before the runtime reads it.
 */
window.tailwind = window.tailwind || {};
window.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', '"Inter"', '"Noto Sans SC"', '"PingFang SC"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['"Inter Display"', '"Inter Variable"', '"Inter"', '"Noto Sans SC"', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', '"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace']
      },
      colors: {
        acid: {
          DEFAULT: '#d1fe17',
          hover: '#dfff56',
          on: '#1a1a1a'
        },
        panel: {
          DEFAULT: '#0c0d0e',
          2: '#131517',
          3: '#1a1c1e',
          4: '#232527'
        },
        ink: {
          DEFAULT: '#f7f7f8',
          2: '#a2a3a5',
          3: '#6e6f71'
        },
        brand: {
          400: '#dfff56',
          500: '#d1fe17',
          600: '#b8e600',
          700: '#9bc200'
        }
      }
    }
  }
};
