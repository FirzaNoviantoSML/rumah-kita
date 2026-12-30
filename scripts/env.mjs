import { randomBytes } from 'node:crypto'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

const secret = () => randomBytes(24).toString('hex')
const runtime = {
  RK_APP_USER: 'rk_app_' + randomBytes(8).toString('hex'),
  RK_APP_PASSWORD: secret()
}
const authSecret = randomBytes(32).toString('hex')
const config = readFileSync('.env.example', 'utf8')
  .replace('RK_AUTH_SECRET=GENERATE_ON_INIT', 'RK_AUTH_SECRET=' + authSecret)
  .replace('rk_app_GENERATE_ON_INIT', runtime.RK_APP_USER)
  .replace('POSTGRES_PASSWORD=GENERATE_ON_INIT', 'POSTGRES_PASSWORD=' + secret())
  .replace('RK_APP_PASSWORD=GENERATE_ON_INIT', 'RK_APP_PASSWORD=' + runtime.RK_APP_PASSWORD)

try {
  writeFileSync('.env', config, {flag:'wx', mode:0o600})
  console.log('Konfigurasi lokal dibuat.')
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  const existing = parseEnv(readFileSync('.env', 'utf8'))
  if (!('RK_AUTH_SECRET' in existing)) {
    appendFileSync('.env', '\nRK_AUTH_SECRET=' + authSecret + '\n')
  }
  const keys = Object.keys(runtime).filter(key => key in existing)
  if (keys.length === 0) {
    appendFileSync('.env', '\nRK_APP_USER=' + runtime.RK_APP_USER + '\nRK_APP_PASSWORD=' + runtime.RK_APP_PASSWORD + '\n')
    console.log('Kredensial aplikasi baru ditambahkan. Kredensial lama dipertahankan.')
  } else if (keys.length === 1) {
    throw Error('Lengkapi RK_APP_USER dan RK_APP_PASSWORD tanpa mengganti kredensial lama.')
  } else {
    console.log('Mempertahankan .env yang sudah ada.')
  }
}
