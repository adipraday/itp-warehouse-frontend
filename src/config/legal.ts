// Versi teks Syarat Layanan & Kebijakan Privasi yang disetujui pendaftar; ikut disimpan di data
// pendaftar. Naikkan (pakai tanggal) setiap kali teksnya berubah.
export const TERMS_VERSION = '2026-12'
// Kosong = teksnya belum terbit, form hanya menampilkan namanya tanpa tautan. Wajib diisi sebelum
// pendaftaran dibuka untuk umum (TRIAL_SIGNUP_ENABLED di auth-backend).
export const TERMS_URL = (import.meta.env.VITE_TERMS_URL as string | undefined) ?? ''
export const PRIVACY_URL = (import.meta.env.VITE_PRIVACY_URL as string | undefined) ?? ''
