// Tanggal di form back-office langganan dipilih sebagai tanggal kalender WIB, sedangkan backend
// menyimpan DATETIME dalam UTC (string tanpa zona, lihat utils/date.ts formatTimestamp).

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000

/** '2026-12-01 16:59:59.000' (UTC) → '2026-12-01' (tanggal WIB) untuk <input type="date">. */
export function dbTimestampToWibDate(ts: string | null | undefined): string {
  if (!ts) return ''
  const [datePart, timePart = '00:00:00'] = ts.split(' ')
  const parsed = new Date(`${datePart}T${timePart.slice(0, 8)}Z`)
  if (Number.isNaN(parsed.getTime())) return ''
  return new Date(parsed.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10)
}

/** Tanggal WIB dari <input type="date"> → ISO UTC untuk backend; endOfDay = 23:59:59 WIB. */
export function wibDateToIso(date: string, endOfDay = false): string {
  return new Date(`${date}T${endOfDay ? '23:59:59' : '00:00:00'}+07:00`).toISOString()
}
