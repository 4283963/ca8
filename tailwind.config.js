/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        'xuan-paper': '#F5F0E8',
        'ink': '#2C2C2C',
        'cinnabar': '#C23B22',
        'silk-yellow': '#D4B896',
        'stone-blue': '#3B7EA1',
        'bronze': '#8B6914',
      },
      fontFamily: {
        serif: ['Noto Serif SC', 'serif'],
        wenkai: ['LXGW WenKai', 'serif'],
      },
    },
  },
  plugins: [],
};
