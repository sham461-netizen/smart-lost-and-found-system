/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FAF7F2',
        card: '#FFFFFF',
        sand: '#E8E0D5',
        burgundy: {
          DEFAULT: '#6B1D2F',
          dark: '#4E1421',
          light: '#8A2B40',
          wash: '#F5E8EB',
        },
        wine: '#2D0A12',
        gold: {
          DEFAULT: '#C59B27',
          dark: '#9A7816',
          wash: '#F9F1DC',
        },
        success: '#2E7D4F',
        warning: '#B97D10',
        danger: '#B33A3A',
      },
      fontFamily: {
        arabic: ['"IBM Plex Sans Arabic"', 'sans-serif'],
        jakarta: ['"Plus Jakarta Sans"', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(45, 10, 18, 0.06), 0 6px 18px rgba(45, 10, 18, 0.05)',
        lift: '0 4px 10px rgba(45, 10, 18, 0.08), 0 14px 34px rgba(45, 10, 18, 0.10)',
      },
    },
  },
  plugins: [],
};
