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
        background: '#faf8f9',
        ink: '#121214',
        accent: '#e8276b',
        accentHover: '#c71957',
        deep: '#a50f45',
        palePink: '#ffeef4',
        card: '#ffffff',
        borderPink: 'rgba(232, 39, 107, 0.25)',
        borderLight: 'rgba(18, 18, 20, 0.08)',
        primary: {
          DEFAULT: '#e8276b',
          hover: '#a50f45',
          pale: '#ffeef4',
        },
      },
      fontFamily: {
        sans: ['"DM Sans"', 'sans-serif'],
        serif: ['"DM Sans"', 'sans-serif'],
        display: ['"DM Sans"', 'sans-serif'],
        mono: ['"DM Sans"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
