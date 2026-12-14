import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-barlow-condensed)', 'sans-serif'],
        sans: ['var(--font-barlow)', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'monospace'],
      },
      colors: {
        obsidian: '#0D0E10',
        surface: '#14161A',
        elevated: '#1B1E24',
        borderline: 'rgba(255, 255, 255, 0.08)',
        blueTeam: '#2E7CF6',
        blueGlow: '#7BB2FF',
        redTeam: '#E5484D',
        redGlow: '#FF8A8E',
        goldAccent: '#E5A93C',
      },
    },
  },
  plugins: [],
};

export default config;
