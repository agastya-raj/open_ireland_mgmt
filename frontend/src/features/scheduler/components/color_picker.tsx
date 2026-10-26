import { useState, useCallback, useRef, useEffect } from 'react'
import { useThemeStore } from '../../../stores/theme_store'

const PRESETS = [
  { label: 'Sky', hue: 199 },
  { label: 'Blue', hue: 220 },
  { label: 'Indigo', hue: 250 },
  { label: 'Violet', hue: 270 },
  { label: 'Teal', hue: 175 },
  { label: 'Emerald', hue: 160 },
  { label: 'Amber', hue: 38 },
  { label: 'Rose', hue: 350 },
]

interface Props {
  on_close?: () => void
}

export default function ColorPicker({ on_close }: Props) {
  const colors = useThemeStore((s) => s.colors)
  const set_accent = useThemeStore((s) => s.set_accent_color)

  const current_hue = colors.accent_hue
  const current_sat = colors.accent_saturation
  const current_light = colors.accent_lightness

  const canvas_ref = useRef<HTMLCanvasElement>(null)
  const is_dragging = useRef(false)

  const set_color = useCallback((h: number, s: number, l: number) => {
    set_accent(h, s, l)
  }, [set_accent])

  // Draw color wheel
  useEffect(() => {
    const canvas = canvas_ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const size = canvas.width
    const center = size / 2
    const radius = center - 4

    ctx.clearRect(0, 0, size, size)

    for (let angle = 0; angle < 360; angle++) {
      const start_rad = (angle - 1) * Math.PI / 180
      const end_rad = (angle + 1) * Math.PI / 180
      ctx.beginPath()
      ctx.moveTo(center, center)
      ctx.arc(center, center, radius, start_rad, end_rad)
      ctx.closePath()
      ctx.fillStyle = `hsl(${angle}, ${current_sat}%, ${current_light}%)`
      ctx.fill()
    }

    // Draw selection indicator
    const sel_rad = current_hue * Math.PI / 180
    const sel_x = center + (radius - 10) * Math.cos(sel_rad)
    const sel_y = center + (radius - 10) * Math.sin(sel_rad)
    ctx.beginPath()
    ctx.arc(sel_x, sel_y, 8, 0, 2 * Math.PI)
    ctx.strokeStyle = 'white'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(sel_x, sel_y, 8, 0, 2 * Math.PI)
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'
    ctx.lineWidth = 1
    ctx.stroke()
  }, [current_hue, current_sat, current_light])

  const handle_canvas_interaction = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvas_ref.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left - canvas.width / 2
    const y = e.clientY - rect.top - canvas.height / 2
    const hue = ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360
    set_color(Math.round(hue), current_sat, current_light)
  }, [set_color, current_sat, current_light])

  return (
    <div className="w-64 p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl animate-scale-in">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Accent Color</h3>
        {on_close && (
          <button
            onClick={on_close}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
            aria-label="Close color picker"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Color wheel */}
      <div className="flex justify-center mb-4">
        <canvas
          ref={canvas_ref}
          width={160}
          height={160}
          className="cursor-crosshair rounded-full"
          onMouseDown={(e) => { is_dragging.current = true; handle_canvas_interaction(e) }}
          onMouseMove={(e) => { if (is_dragging.current) handle_canvas_interaction(e) }}
          onMouseUp={() => { is_dragging.current = false }}
          onMouseLeave={() => { is_dragging.current = false }}
        />
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-1.5 mb-4">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => set_color(p.hue, current_sat, current_light)}
            className="w-7 h-7 rounded-full border-2 transition-all hover:scale-110"
            style={{
              backgroundColor: `hsl(${p.hue}, ${current_sat}%, ${current_light}%)`,
              borderColor: Math.abs(p.hue - current_hue) < 10 ? 'var(--text-primary)' : 'transparent',
            }}
            title={p.label}
            aria-label={`${p.label} color preset`}
          />
        ))}
      </div>

      {/* Preview */}
      <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
        <div
          className="w-8 h-8 rounded-lg flex-shrink-0"
          style={{ backgroundColor: `hsl(${current_hue}, ${current_sat}%, ${current_light}%)` }}
        />
        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
          hsl({current_hue}, {current_sat}%, {current_light}%)
        </div>
      </div>
    </div>
  )
}
