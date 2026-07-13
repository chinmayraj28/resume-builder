import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-display)', 'Georgia', 'serif'],
        mono: ['var(--font-mono)', 'monospace'],
      },
      colors: {
        ink: '#060608',
        surface: '#0d0d10',
        'surface-2': '#13131a',
        paper: '#faf8f4',
        accent: '#4f76f6',
      },
    },
  },
  plugins: [],
};

export default config;
