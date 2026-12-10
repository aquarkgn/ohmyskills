/**
 * OhMySkills data site - Tailwind runtime bootstrap.
 *
 * The site ships the vendored Play CDN runtime (web/assets/tailwind.cdn.js)
 * locally. This file only seeds `tailwind.config` before the runtime reads it,
 * so pages keep a stable palette without any remote request.
 */
window.tailwind = window.tailwind || {};
window.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: { 400: '#818cf8', 500: '#6366f1', 600: '#4f46e5', 700: '#4338ca' }
      }
    }
  }
};