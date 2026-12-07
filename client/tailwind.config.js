/** @type {import('tailwindcss').Config} */

// Los colores semánticos se resuelven con variables CSS (ver src/index.css),
// de modo que cada token responde al tema claro u oscuro sin duplicar clases.
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef6ff',
          100: '#d9eaff',
          500: '#1a56db',
          600: '#1e40af',
          700: '#1e3a8a',
        },
        // Superficies
        surface: token('surface'),
        'surface-raised': token('surface-raised'),
        'surface-muted': token('surface-muted'),
        'surface-sunken': token('surface-sunken'),
        'surface-hover': token('surface-hover'),
        'surface-elevated': token('surface-elevated'),
        'surface-chip': token('surface-chip'),
        // Texto neutro
        ink: token('ink'),
        'ink-soft': token('ink-soft'),
        'ink-muted': token('ink-muted'),
        'ink-faint': token('ink-faint'),
        'ink-ghost': token('ink-ghost'),
        'ink-strong': token('ink-strong'),
        'ink-subtle': token('ink-subtle'),
        'ink-brown': token('ink-brown'),
        // Líneas y bordes
        line: token('line'),
        'line-soft': token('line-soft'),
        'line-strong': token('line-strong'),
        'line-emphasis': token('line-emphasis'),
        // Marca
        'brand-border': token('brand-border'),
        'brand-text': token('brand-text'),
        'brand-ring': token('brand-ring'),
        'brand-deep-text': token('brand-deep-text'),
        'brand-deeper-text': token('brand-deeper-text'),
        'brand-mid-text': token('brand-mid-text'),
        'brand-soft-text': token('brand-soft-text'),
        'brand-soft-text2': token('brand-soft-text2'),
        // Éxito
        'success-tint': token('success-tint'),
        'success-tint-strong': token('success-tint-strong'),
        'success-border': token('success-border'),
        'success-text': token('success-text'),
        'success-muted-text': token('success-muted-text'),
        // Peligro
        'danger-tint': token('danger-tint'),
        'danger-tint-strong': token('danger-tint-strong'),
        'danger-border': token('danger-border'),
        'danger-solid-border': token('danger-solid-border'),
        'danger-text': token('danger-text'),
        'danger-bright-text': token('danger-bright-text'),
        'danger-deep-text': token('danger-deep-text'),
        'danger-muted-text': token('danger-muted-text'),
        // Advertencia
        'warning-tint': token('warning-tint'),
        'warning-tint-strong': token('warning-tint-strong'),
        'warning-border': token('warning-border'),
        'warning-text': token('warning-text'),
        'warning-deep-text': token('warning-deep-text'),
        'warning-accent-text': token('warning-accent-text'),
        'warning-accent2-text': token('warning-accent2-text'),
        'warning-muted-text': token('warning-muted-text'),
        'warning-muted2-text': token('warning-muted2-text'),
        // Información
        'info-tint': token('info-tint'),
        'info-border': token('info-border'),
        'info-text': token('info-text'),
      }
    },
  },
  plugins: [],
}
