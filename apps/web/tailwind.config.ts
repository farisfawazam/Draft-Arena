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
        display: ['var(--font-rajdhani)', 'sans-serif'],
        sans: ['var(--font-inter)', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'monospace'],
      },
      colors: {
        obsidian: '#090C12',
        surface: '#111724',
        elevated: '#161F30',
        borderline: '#1E293B',
        blueTeam: '#2563EB',
        blueGlow: '#38BDF8',
        redTeam: '#DC2626',
        redGlow: '#FB7185',
        goldAccent: '#EAB308',
      },
    },
  },
  plugins: [],
};

export default config;
