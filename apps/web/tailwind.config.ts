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
        canvas: '#0A0B0E',
        panel: '#12141A',
        well: '#0B0D11',
        raised: '#1A1E27',
        obsidian: '#0A0B0E',
        surface: '#12141A',
        elevated: '#1A1E27',
        ink: '#F4F6FA',
        inkMuted: '#B4BAC6',
        inkSubtle: '#8B92A0',
        borderline: 'rgba(255, 255, 255, 0.09)',
        blueTeam: '#2E7CF6',
        blueGlow: '#7BB2FF',
        redTeam: '#E5484D',
        redGlow: '#FF8A8E',
        brass: '#E5A93C',
        brassBright: '#F2C05E',
        goldAccent: '#E5A93C',
        emerald: '#2ECC71',
        magicCyan: '#22D3EE',
      },
    },
  },
  plugins: [],
};

export default config;
