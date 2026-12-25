/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
    theme: {
        extend: {
            "colors": {
                "tertiary-fixed": "#e5e2e1",
                "on-secondary-fixed-variant": "#454747",
                "surface-container": "#ffe9e7",
                "on-error-container": "#93000a",
                "on-tertiary": "#ffffff",
                "surface-variant": "#f9dcd9",
                "on-surface-variant": "#5b403d",
                "surface-tint": "#ba1a20",
                "on-primary-fixed-variant": "#930010",
                "surface-container-highest": "#f9dcd9",
                "inverse-surface": "#3e2c2a",
                "inverse-on-surface": "#ffedeb",
                "primary-fixed": "#ffdad6",
                "on-tertiary-container": "#f6f3f3",
                "on-primary-container": "#fff2f0",
                "tertiary-fixed-dim": "#c8c6c5",
                "on-primary-fixed": "#410003",
                "on-primary": "#ffffff",
                "surface-container-lowest": "#ffffff",
                "secondary-fixed-dim": "#c6c6c7",
                "on-secondary": "#ffffff",
                "primary": "#af101a",
                "surface-container-low": "#fff0ef",
                "secondary": "#5d5f5f",
                "on-tertiary-fixed-variant": "#474746",
                "outline": "#8f6f6c",
                "error": "#ba1a1a",
                "primary-container": "#d32f2f",
                "surface-container-high": "#ffe2de",
                "on-secondary-container": "#5f6161",
                "surface-bright": "#fff8f7",
                "surface": "#fff8f7",
                "on-tertiary-fixed": "#1b1c1c",
                "on-background": "#271816",
                "inverse-primary": "#ffb3ac",
                "tertiary-container": "#706f6f",
                "on-surface": "#271816",
                "on-error": "#ffffff",
                "error-container": "#ffdad6",
                "background": "#fff8f7",
                "tertiary": "#575757",
                "secondary-fixed": "#e2e2e2",
                "primary-fixed-dim": "#ffb3ac",
                "on-secondary-fixed": "#1a1c1c"
            },
            "borderRadius": {
                "DEFAULT": "0.25rem",
                "lg": "0.5rem",
                "xl": "0.75rem",
                "full": "9999px"
            },
            "spacing": {
                "container-gap": "24px",
                "topbar-height": "72px",
                "margin-mobile": "16px",
                "margin-desktop": "32px",
                "sidebar-width": "280px",
                "gutter": "20px",
                "base": "8px"
            },
            "fontFamily": {
                "headline-md": ["Rubik"],
                "body-lg": ["Rubik"],
                "label-md": ["Rubik"],
                "headline-sm": ["Rubik"],
                "headline-lg-mobile": ["Rubik"],
                "body-md": ["Rubik"],
                "label-sm": ["Rubik"],
                "headline-lg": ["Rubik"],
                "display-lg": ["Rubik"]
            },
            fontSize: {
                "headline-md": ["24px", {"lineHeight": "32px", "fontWeight": "600"}],
                "body-lg": ["18px", {"lineHeight": "28px", "fontWeight": "400"}],
                "label-md": ["14px", {"lineHeight": "20px", "fontWeight": "500"}],
                "headline-sm": ["20px", {"lineHeight": "28px", "fontWeight": "500"}],
                "headline-lg-mobile": ["24px", {"lineHeight": "32px", "fontWeight": "600"}],
                "body-md": ["16px", {"lineHeight": "24px", "fontWeight": "400"}],
                "label-sm": ["12px", {"lineHeight": "16px", "fontWeight": "500"}],
                "headline-lg": ["32px", {"lineHeight": "40px", "fontWeight": "600"}],
                "display-lg": ["40px", {"lineHeight": "52px", "fontWeight": "700"}]
            },
            keyframes: {
                'fade-in-up': {
                    '0%': { opacity: '0', transform: 'translateY(10px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' }
                },
                'fade-in': {
                    '0%': { opacity: '0' },
                    '100%': { opacity: '1' }
                },
                'scale-in': {
                    '0%': { opacity: '0', transform: 'scale(0.95)' },
                    '100%': { opacity: '1', transform: 'scale(1)' }
                }
            },
            animation: {
                'fade-in-up': 'fade-in-up 0.3s ease-out forwards',
                'fade-in': 'fade-in 0.2s ease-out forwards',
                'scale-in': 'scale-in 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards'
            }
        }
    },
  plugins: [],
}
