// Dark-only mode — no toggle
export function apply_theme() {
  document.documentElement.classList.add('dark')
}

export function get_panel_background_color(): string {
  return '#1e293b'
}

export function get_header_background_color(): string {
  return '#0f172a'
}

export function get_booked_cell_background_color(): string {
  return '#334155'
}

export function get_booked_cell_border_color(): string {
  return '#475569'
}
