/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        felt: {
          900: '#0a1a0a',
          800: '#0f2510',
          700: '#142e15',
          600: '#1a3a1b',
        },
        gold: {
          400: '#f5c842',
          500: '#e6b800',
          600: '#c9a000',
        },
        chip: {
          red: '#c0392b',
          blue: '#2980b9',
          black: '#1a1a1a',
        }
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        glow: {
          from: { boxShadow: '0 0 5px #f5c842, 0 0 10px #f5c842' },
          to:   { boxShadow: '0 0 15px #f5c842, 0 0 30px #e6b800' },
        }
      },
    },
  },
  plugins: [],
};
