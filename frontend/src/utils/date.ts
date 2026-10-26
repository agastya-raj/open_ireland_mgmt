export function format_date(iso: string): string {
  return new Date(iso).toLocaleDateString()
}

export function format_time(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function format_datetime(iso: string): string {
  return `${format_date(iso)} ${format_time(iso)}`
}

export function get_monday(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  d.setHours(0, 0, 0, 0)
  return d
}

export function format_iso_date(date: Date): string {
  return date.toISOString().split('T')[0]!
}

export function dates_in_range(start: string, end: string): string[] {
  if (!start || !end) return []
  const result: string[] = []
  const current = new Date(start)
  const end_date = new Date(end)
  if (Number.isNaN(current.getTime()) || Number.isNaN(end_date.getTime())) return []
  current.setHours(0, 0, 0, 0)
  end_date.setHours(0, 0, 0, 0)
  while (current <= end_date) {
    result.push(format_iso_date(current))
    current.setDate(current.getDate() + 1)
  }
  return result
}

export function is_past_date(date_str: string): boolean {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const date = new Date(date_str)
  date.setHours(0, 0, 0, 0)
  return date < today
}

export function dedupe_and_sort_dates(dates: string[]): string[] {
  return Array.from(new Set(dates)).sort()
}
