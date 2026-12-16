import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./app/(talent)/layout.tsx', './app/**/talent/**/*.{ts,tsx}', './components/talent/**/*.{ts,tsx}', './lib/talent/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Rhevix brand palette, read from rhevix.com.
        brand: {
          DEFAULT: '#0060F0',
          dark: '#0049C4',
          soft: '#E8F0FF',
          violet: '#6A20F0',
          cyan: '#00C2FA',
        },
        navy: {
          900: '#00081F',
          800: '#001030',
          700: '#0A1A3C',
          600: '#152A55',
        },
        surface: '#F5F7FB',
        line: '#E3E9F5',
        muted: '#5D6B85',
        // shadcn/ui tokens, mapped to the Rhevix palette.
        border: '#E3E9F5',
        input: '#DCE4F2',
        ring: '#0060F0',
        background: '#FFFFFF',
        foreground: '#001030',
        primary: { DEFAULT: '#0060F0', foreground: '#FFFFFF' },
        secondary: { DEFAULT: '#EEF3FF', foreground: '#001030' },
        destructive: { DEFAULT: '#D92D20', foreground: '#FFFFFF' },
        accent: { DEFAULT: '#EEF3FF', foreground: '#001030' },
        popover: { DEFAULT: '#FFFFFF', foreground: '#001030' },
        card: { DEFAULT: '#FFFFFF', foreground: '#001030' },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(0,16,48,0.04), 0 8px 24px -16px rgba(0,16,48,0.18)',
        lift: '0 18px 40px -24px rgba(0,16,48,0.35)',
      },
      borderRadius: {
        card: '14px',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 260ms ease-out both',
      },
    },
  },
  plugins: [],
}

export default config
