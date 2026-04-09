/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          base:    '#080C14',
          surface: '#0D1220',
          raised:  '#131928',
          border:  '#1E2A3D',
        },
        cyan: {
          DEFAULT: '#00D4FF',
          dim:     '#0099BB',
          glow:    'rgba(0,212,255,0.15)',
        },
        amber: {
          DEFAULT: '#F59E0B',
          dim:     '#B45309',
        },
        red: {
          DEFAULT: '#F43F5E',
          dim:     '#9F1239',
        },
        green: {
          DEFAULT: '#10B981',
          dim:     '#065F46',
        },
        text: {
          primary:   '#E8EDF5',
          secondary: '#7A8BA8',
          muted:     '#3D5070',
        },
      },
      fontFamily: {
        sans: ['DM Sans', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        glow:    '0 0 20px rgba(0,212,255,0.2)',
        'glow-sm': '0 0 10px rgba(0,212,255,0.15)',
        panel:   '0 4px 24px rgba(0,0,0,0.4)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4,0,0.6,1) infinite',
        'fade-in':    'fadeIn 0.3s ease-out',
        'slide-up':   'slideUp 0.4s ease-out',
      },
      keyframes: {
        fadeIn:  { from: { opacity: 0 }, to: { opacity: 1 } },
        slideUp: { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [],
}
