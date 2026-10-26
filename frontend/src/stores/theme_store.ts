import { create } from 'zustand'
import { apply_theme } from '../utils/dark_mode'

const STORAGE_KEY = 'scheduler_accent_color'

interface AccentColor {
  hue: number
  saturation: number
  lightness: number
}

const DEFAULT_ACCENT: AccentColor = {
  hue: 199,
  saturation: 89,
  lightness: 48,
}

function load_accent(): AccentColor {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<AccentColor>
      return { ...DEFAULT_ACCENT, ...parsed }
    }
  } catch { /* ignore */ }
  return { ...DEFAULT_ACCENT }
}

function save_accent(accent: AccentColor) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(accent))
  } catch { /* ignore */ }
}

function apply_css_vars(accent: AccentColor) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.style.setProperty('--accent-hue', String(accent.hue))
  root.style.setProperty('--accent-saturation', `${accent.saturation}%`)
  root.style.setProperty('--accent-lightness', `${accent.lightness}%`)
}

// Kept for backward compatibility with components that reference these
interface ColorSettings {
  accent_hue: number
  accent_saturation: number
  accent_lightness: number
  background_hue: number
  background_saturation: number
  background_lightness: number
}

interface ThemeState {
  theme: 'dark'
  colors: ColorSettings
  set_theme: (theme: string) => void
  set_accent_color: (hue: number, saturation: number, lightness: number) => void
  set_background_color: (hue: number, saturation: number, lightness: number) => void
  initialize: () => void
}

export const useThemeStore = create<ThemeState>((set) => ({
  theme: 'dark',
  colors: {
    accent_hue: DEFAULT_ACCENT.hue,
    accent_saturation: DEFAULT_ACCENT.saturation,
    accent_lightness: DEFAULT_ACCENT.lightness,
    background_hue: 210,
    background_saturation: 30,
    background_lightness: 97,
  },

  // No-op — always dark
  set_theme: () => {},

  set_accent_color: (hue, saturation, lightness) => {
    const accent = { hue, saturation, lightness }
    save_accent(accent)
    apply_css_vars(accent)
    set((state) => ({
      colors: {
        ...state.colors,
        accent_hue: hue,
        accent_saturation: saturation,
        accent_lightness: lightness,
      },
    }))
  },

  // No-op
  set_background_color: () => {},

  initialize: () => {
    apply_theme()
    const accent = load_accent()
    apply_css_vars(accent)
    set({
      colors: {
        accent_hue: accent.hue,
        accent_saturation: accent.saturation,
        accent_lightness: accent.lightness,
        background_hue: 210,
        background_saturation: 30,
        background_lightness: 97,
      },
    })
  },
}))
