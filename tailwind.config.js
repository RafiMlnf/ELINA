/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.php",
    "./admin/**/*.php",
    "./siswa/**/*.php",
    "./auth/**/*.php",
    "./includes/**/*.php",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#1c398e',
          light: '#2e4faf',
          dark: '#142a6b',
          glow: 'rgba(28, 57, 142, 0.3)',
        },
        accent: {
          DEFAULT: '#06b6d4',
          light: '#22d3ee',
          glow: 'rgba(6, 182, 212, 0.25)',
        },
        success: {
          DEFAULT: '#00b84c',
          light: '#2ee67d',
        },
        warning: {
          DEFAULT: '#ffcc00',
          light: '#b38f00',
        },
        danger: {
          DEFAULT: '#e61919',
          light: '#e61919',
        },
        info: {
          DEFAULT: '#3b82f6',
        },
        neutral: {
          bg: '#f8fafc',
          sidebar: '#ffffff',
          card: '#ffffff',
          'card-hover': '#f1f5f9',
          input: '#f8fafc',
          topbar: 'rgba(255, 255, 255, 0.85)',
          border: '#e2e8f0',
          'border-light': '#cbd5e1',
          text: '#334155',
          'text-secondary': '#64748b',
          'text-muted': '#94a3b8',
          'text-heading': '#0f172a',
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '12px',
        sm: '8px',
        lg: '16px',
      },
      boxShadow: {
        sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
        lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
        glow: '0 0 20px rgba(99, 102, 241, 0.2)',
      },
      transitionProperty: {
        'all-custom': 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        'fast': 'all 0.15s ease',
      },
      keyframes: {
        floatA: {
          '0%': { transform: 'translate(0, 0) scale(1)' },
          '50%': { transform: 'translate(20px, -20px) scale(1.1)' },
          '100%': { transform: 'translate(-15px, 15px) scale(0.95)' },
        }
      },
      animation: {
        float: 'floatA 15s ease-in-out infinite alternate',
        'float-reverse': 'floatA 18s ease-in-out infinite alternate-reverse',
        'float-slow': 'floatA 20s ease-in-out infinite alternate',
      }
    },
  },
  plugins: [],
}
