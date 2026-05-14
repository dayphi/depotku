/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Brand palette - biru aqua, simple & friendly
        brand: {
          50: '#eff8ff',
          100: '#dceefe',
          200: '#b1ddfd',
          300: '#6fc2fb',
          400: '#26a3f7',
          500: '#0a84e8',
          600: '#0367c6',
          700: '#0552a0',
          800: '#094684',
          900: '#0d3a6d',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
