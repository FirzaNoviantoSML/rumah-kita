import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { ApiError, errorText, parseRetryAfter, waitText } from '../apps/web/app/errors.ts'

test('429 menampilkan lama tunggu bila Retry-After sah', () => {
  assert.equal(errorText(new ApiError(429, 30), 'x'), 'Terlalu banyak percobaan. Coba lagi dalam 30 detik.')
  assert.equal(errorText(new ApiError(429, 59), 'x'), 'Terlalu banyak percobaan. Coba lagi dalam 59 detik.')
  assert.equal(errorText(new ApiError(429, 60), 'x'), 'Terlalu banyak percobaan. Coba lagi dalam 1 menit.')
  assert.equal(errorText(new ApiError(429, 61), 'x'), 'Terlalu banyak percobaan. Coba lagi dalam 2 menit.')
})
test('429 tanpa Retry-After tetap menampilkan pesan yang jelas', () => {
  assert.equal(errorText(new ApiError(429), 'x'), 'Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.')
})
test('Retry-After yang tidak sah diabaikan', () => {
  for (const value of [null, '', 'abc', '-5', '0', '1.5', '99999', 'Wed, 21 Oct 2026 07:28:00 GMT', '30 detik'])
    assert.equal(parseRetryAfter(value), undefined, String(value))
  assert.equal(parseRetryAfter('1'), 1)
  assert.equal(parseRetryAfter(' 45 '), 45)
  assert.equal(parseRetryAfter('3600'), 3600)
  assert.equal(waitText(1), '1 detik')
})
test('galat lain tetap memakai pesan lama dan tidak membocorkan detail', () => {
  assert.match(errorText(new ApiError(500), 'x'), /Layanan belum terhubung/)
  assert.match(errorText(new ApiError(503), 'x'), /Layanan belum terhubung/)
  assert.match(errorText(new TypeError('fetch failed'), 'x'), /Layanan belum terhubung/)
  assert.match(errorText(new ApiError(403), 'x'), /Permintaan ditolak/)
  assert.equal(errorText(new ApiError(401), 'Periksa isian.'), 'Periksa isian.')
  assert.ok(!errorText(new ApiError(500), 'x').includes('500'))
})

test('kode galat API diterjemahkan, termasuk yang berstatus 5xx dari penyedia', () => {
  assert.equal(errorText(new ApiError(403, undefined, 'REAUTH_REQUIRED'), 'x'), 'Masukkan kata sandi lagi untuk melanjutkan.')
  assert.equal(errorText(new ApiError(403, undefined, 'INVALID_PASSWORD'), 'x'), 'Kata sandi tidak cocok.')
  assert.match(errorText(new ApiError(409, undefined, 'OAUTH_LINK_REQUIRED'), 'x'), /Masuk dulu dengan kata sandi/)
  assert.match(errorText(new ApiError(503, undefined, 'PROVIDER_UNAVAILABLE'), 'x'), /Penyedia sedang tidak dapat dihubungi/)
  assert.match(errorText(new ApiError(503, undefined, 'PROVIDER_NOT_CONFIGURED'), 'x'), /belum dikonfigurasi/)
  assert.equal(errorText(new ApiError(409, undefined, 'KODE_ASING'), 'Cadangan.'), 'Cadangan.')
  assert.match(errorText(new ApiError(503, undefined, 'KODE_ASING'), 'x'), /Layanan belum terhubung/)
  assert.match(errorText(new ApiError(429, 5, 'RATE_LIMITED'), 'x'), /dalam 5 detik/, '429 tetap menampilkan lama tunggu')
})

test('@rk/ui tidak bergantung pada router Next.js', () => {
  const dir = 'packages/ui'
  const sources = readdirSync(dir).filter(name => /\.(tsx?|css)$/.test(name))
  for (const name of sources) {
    const text = readFileSync(dir + '/' + name, 'utf8')
    assert.ok(!/from\s+['"]next(\/|['"])/.test(text), name + ' mengimpor next')
    assert.ok(!/useRouter|usePathname|next\/link/.test(text), name + ' memakai router Next.js')
  }
  const manifest = JSON.parse(readFileSync(dir + '/package.json', 'utf8'))
  const names = Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies, ...manifest.devDependencies })
  assert.ok(!names.includes('next'), 'paket ui tidak boleh bergantung pada next')
})
test('navigasi bersama diekspor dari @rk/ui dan tautan dirender oleh aplikasi', () => {
  const ui = readFileSync('packages/ui/index.tsx', 'utf8')
  for (const name of ['Sidebar', 'BottomNavigation', 'AccountMenu', 'NavigationItem'])
    assert.match(ui, new RegExp('export function ' + name + '\\b'), name)
  const shell = readFileSync('apps/web/app/shell.tsx', 'utf8')
  assert.match(shell, /next\/link/)
  assert.match(shell, /renderLink/)
  assert.ok(!/className="rk-side"|className="rk-tabs"/.test(shell), 'markup navigasi harus berada di @rk/ui')
})
