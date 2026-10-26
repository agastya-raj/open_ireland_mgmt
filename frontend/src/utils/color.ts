export function status_color(status: string): string {
  const map: Record<string, string> = {
    ACTIVE: 'text-green-600',
    IN_MAINTENANCE: 'text-yellow-600',
    RETIRED: 'text-gray-500',
    SPARE: 'text-blue-500',
    PLANNED: 'text-purple-500',
    PENDING: 'text-yellow-600',
    CONFIRMED: 'text-green-600',
    EXPIRED: 'text-gray-500',
    CANCELLED: 'text-red-500',
  }
  return map[status] ?? 'text-gray-600'
}
