/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts,scss}'],
  theme: {
    extend: {
      colors: {
        ink: '#202A26',
        'ink-soft': '#44524B',
        'text-muted': '#68766F',
        paper: '#F8F8F4',
        'paper-white': '#FFFEFA',
        'line-subtle': 'rgba(32, 42, 38, .11)',
        maryann: {
          DEFAULT: '#526E5F',
          deep: '#344D40',
          wash: '#E8EEE8',
        },
        victor: {
          DEFAULT: '#795B72',
          deep: '#513E4D',
          wash: '#F0E9EF',
        },
      },
      fontFamily: {
        display: ['"DM Serif Display"', 'Georgia', 'serif'],
        sans: ['"DM Sans"', '"Segoe UI"', 'sans-serif'],
      },
      maxWidth: { reading: '68ch' },
      borderRadius: { editorial: '1.25rem' },
      spacing: {
        'section-sm': '4.5rem',
        'section-md': 'clamp(4.5rem, 9vw, 8rem)',
      },
    },
  },
  plugins: [require('daisyui')],
  daisyui: {
    themes: [{
      marvick: {
        'primary':         '#526E5F',
        'primary-content': '#ffffff',
        'secondary':       '#795B72',
        'secondary-content':'#ffffff',
        'accent':          '#344D40',
        'neutral':         '#202A26',
        'base-100':        '#FFFEFA',
        'base-200':        '#F8F8F4',
        'base-300':        '#E8EEE8',
        'base-content':    '#202A26',
        'info':            '#526E5F',
        'success':         '#446F5A',
        'warning':         '#9A7045',
        'error':           '#A24F4B',
      },
    }],
  },
};
