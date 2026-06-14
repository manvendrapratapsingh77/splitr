import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          red:     '#E03131',
          redHot:  '#FF4444',
          redGlow: '#FF222250',
          dark:    '#0A0A0A',
          darker:  '#050505',
          card:    '#111111',
          border:  '#1E1E1E',
          muted:   '#888888',
          light:   '#CCCCCC',
        },
      },
      fontFamily: {
        display: ['Syne', 'sans-serif'],
        body:    ['Inter', 'sans-serif'],
      },
      boxShadow: {
        'red-glow':   '0 0 30px rgba(224, 49, 49, 0.25)',
        'red-glow-sm':'0 0 12px rgba(224, 49, 49, 0.2)',
        'card':       '0 1px 3px rgba(0,0,0,0.8)',
      },
      backgroundImage: {
        'red-gradient': 'linear-gradient(135deg, #E03131 0%, #7B0000 100%)',
        'card-glass':   'linear-gradient(135deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.01) 100%)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in':    'fadeIn 0.4s ease-out',
        'slide-up':   'slideUp 0.4s ease-out',
      },
      keyframes: {
        fadeIn:  { from: { opacity: '0' },                    to: { opacity: '1' } },
        slideUp: { from: { opacity: '0', transform: 'translateY(16px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [],
};

export default config;
