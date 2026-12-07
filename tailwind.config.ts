import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['attribute', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        surface: 'var(--surface)',
        deep: 'var(--surface-deep)',
        elev: 'var(--surface-elev)',
        borderc: 'var(--border)',
        borderStrong: 'var(--border-strong)',
        brandTeal: 'var(--teal)',
        brandPrimary: 'var(--primary)',
      },
    },
  },
  plugins: [],
} satisfies Config;
