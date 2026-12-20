export function greeting(now = new Date()): string {
  const h = now.getHours()
  return h >= 6 && h < 13 ? 'Buenos días' : h >= 13 && h < 20 ? 'Buenas tardes' : 'Buenas noches'
}
