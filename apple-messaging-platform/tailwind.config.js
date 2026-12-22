/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}'
  ],
  theme: {
    extend: {
      colors: {
        apple: {
          blue: '#0071E3',
          blueHover: '#0077ED',
          bg: '#F5F5F7',
          darkBg: '#000000',
          darkCard: '#1C1C1E',
          text: '#1D1D1F',
          muted: '#86868B'
        }
      },
      borderRadius: {
        '2xl': '16px',
        '3xl': '24px'
      },
      boxShadow: {
        apple: '0 4px 24px rgba(0, 0, 0, 0.04)',
        appleHover: '0 12px 32px rgba(0, 0, 0, 0.08)'
      }
    }
  },
  plugins: []
};
