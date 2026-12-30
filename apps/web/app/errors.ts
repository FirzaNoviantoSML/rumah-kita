// Error helpers for the web app. Kept free of imports so node:test can load this file directly.

export class ApiError extends Error {
  readonly status: number
  /** Seconds from the Retry-After header of a 429 response, when valid. */
  readonly retryAfter: number | undefined
  /** Stable machine-readable code from the API error body, for example REAUTH_REQUIRED. */
  readonly code: string | undefined
  constructor(status: number, retryAfter?: number, code?: string) {
    super('Permintaan gagal')
    this.status = status
    this.retryAfter = retryAfter
    this.code = code
  }
}

const known: Record<string, string> = {
  OWNER_REQUIRED: 'Alihkan kepemilikan semua keluarga dahulu. Jika keluarga diarsipkan, pulihkan dulu.',
  NOT_FOUND: 'Ruang atau undangan ini sudah tidak tersedia.',
  CONFLICT: 'Data sudah berubah. Muat ulang sebelum mencoba lagi.',
  INVALID_INPUT: 'Periksa isian dan kelayakan anggota yang dipilih.',
  NOT_ALLOWED: 'Kamu tidak memiliki izin untuk tindakan ini.',
  INVALID_TOKEN: 'Tautan pemulihan tidak berlaku. Minta tautan baru.',
  INVALID_PASSWORD: 'Kata sandi tidak cocok.',
  NO_PASSWORD: 'Akun ini tidak memakai kata sandi. Verifikasi lewat penyedia masuk.',
  REAUTH_REQUIRED: 'Masukkan kata sandi lagi untuk melanjutkan.',
  OAUTH_LINK_REQUIRED: 'Email ini sudah punya akun. Masuk dulu dengan kata sandi, lalu hubungkan dari Pengaturan akun.',
  OAUTH_FAILED: 'Masuk dengan penyedia tidak berhasil. Coba lagi.',
  OAUTH_EMAIL_UNVERIFIED: 'Email dari penyedia belum terverifikasi.',
  PROVIDER_NOT_CONFIGURED: 'Penyedia ini belum dikonfigurasi di server.',
  PROVIDER_UNAVAILABLE: 'Penyedia sedang tidak dapat dihubungi. Coba lagi nanti.',
  IDENTITY_IN_USE: 'Akun penyedia ini sudah dipakai akun lain.',
  LAST_LOGIN_METHOD: 'Tidak dapat memutus metode masuk terakhir.'
}

export function parseRetryAfter(value: string | null): number | undefined {
  const text = value?.trim() ?? ''
  if (!/^\d{1,4}$/.test(text)) return undefined
  const seconds = Number(text)
  return seconds >= 1 && seconds <= 3600 ? seconds : undefined
}

export function waitText(seconds: number): string {
  return seconds < 60 ? seconds + ' detik' : Math.ceil(seconds / 60) + ' menit'
}

export function errorText(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.status === 429) {
    return error.retryAfter
      ? 'Terlalu banyak percobaan. Coba lagi dalam ' + waitText(error.retryAfter) + '.'
      : 'Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.'
  }
  if (error instanceof ApiError && error.code && known[error.code]) return known[error.code]
  if (!(error instanceof ApiError) || error.status >= 500)
    return 'Layanan belum terhubung. Periksa koneksimu, lalu coba lagi.'
  if (error.status === 403) return 'Permintaan ditolak. Buka kembali RumahKita dari alamat resminya.'
  return fallback
}
