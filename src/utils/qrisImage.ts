import jsQR from 'jsqr'

// Membaca isi QR dari foto/screenshot stiker QRIS. Gambar diperkecil dulu (sisi terpanjang maks.
// 1600px) supaya foto HP yang besar tetap cepat dibaca; kalau gagal, dicoba sekali lagi di ukuran asli.
export async function readQrFromImage(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file)
  try {
    for (const maxSide of [1600, Math.max(bitmap.width, bitmap.height)]) {
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
      const width = Math.round(bitmap.width * scale)
      const height = Math.round(bitmap.height * scale)
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!context) return null
      context.drawImage(bitmap, 0, 0, width, height)
      const result = jsQR(context.getImageData(0, 0, width, height).data, width, height)
      if (result?.data) return result.data
    }
    return null
  } finally {
    bitmap.close()
  }
}
