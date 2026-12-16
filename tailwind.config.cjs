const daisyui = require('daisyui')

module.exports = {
  content: { relative: true, files: ['./client/**/*.{html,jsx,js}'] },
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist', 'Segoe UI', 'Microsoft YaHei', 'sans-serif'],
        mono: ['IBM Plex Mono', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [daisyui],
  daisyui: {
    logs: false,
    darkTheme: 'workspace-dark',
    themes: [{
      workspace: {
        'color-scheme': 'light',
        primary: '#245b46', 'primary-content': '#ffffff',
        secondary: '#51685d', 'secondary-content': '#ffffff',
        accent: '#b5d4bb', 'accent-content': '#19382b',
        neutral: '#24362e', 'neutral-content': '#f7faf8',
        'base-100': '#ffffff', 'base-200': '#f2f5f1', 'base-300': '#d4ded5', 'base-content': '#1c3027',
        info: '#d8e9ef', 'info-content': '#234255',
        success: '#dceddf', 'success-content': '#204b34',
        warning: '#f9ebcc', 'warning-content': '#624316',
        error: '#fae4dd', 'error-content': '#813723',
        '--rounded-box': '1rem', '--rounded-btn': '0.65rem', '--btn-text-case': 'none',
      },
      'workspace-dark': {
        'color-scheme': 'dark',
        primary: '#96dbb7', 'primary-content': '#102d20',
        secondary: '#acbfb3', 'secondary-content': '#15241c',
        accent: '#7ac5ad', 'accent-content': '#102b22',
        neutral: '#34463c', 'neutral-content': '#e5eee8',
        'base-100': '#1b251f', 'base-200': '#121a16', 'base-300': '#3b4b40', 'base-content': '#e4ede6',
        info: '#263e4a', 'info-content': '#c5e6f4',
        success: '#243d30', 'success-content': '#bee7ca',
        warning: '#493a22', 'warning-content': '#f7dfab',
        error: '#4b2b29', 'error-content': '#ffd0c5',
        '--rounded-box': '1rem', '--rounded-btn': '0.65rem', '--btn-text-case': 'none',
      },
    }],
  },
}
