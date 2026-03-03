/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'editor-bg': '#1e1e1e',
        'sidebar-bg': '#252526',
        'panel-bg': '#1e1e1e',
        'accent': '#0078d4',
        'success': '#4ec9b0',
        'error': '#f14c4c',
        'warning': '#cca700',
      },
    },
  },
  plugins: [],
}
