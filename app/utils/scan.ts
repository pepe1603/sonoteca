export interface ScanResult {
  added: number
  duplicates: number
  skipped: number
}

export function scanSummary(r: ScanResult): string {
  return `${r.added} nuevas, ${r.duplicates} duplicadas, ${r.skipped} omitidas`
}

export function scanErrorMessage(status: number | undefined): string {
  if (status === 403) return 'La ruta está fuera de LIBRARY_ROOTS.'
  if (status === 400) return 'La ruta no existe o no es una carpeta.'
  if (status === 409) return 'Ya hay un escaneo en curso.'
  return 'No se pudo escanear la carpeta.'
}
