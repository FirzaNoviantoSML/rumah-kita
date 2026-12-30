// Regression check for "Coba lagi" returning 500 after the API comes back (Sprint 02 finalization).
// Starts a fake upstream on API_PORT and `next start` on WEB_PORT using the existing build.
// No database, no real API. Run after `pnpm build` with the same API_PORT used for the build.
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'
import { parseEnv } from 'node:util'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'

const env = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {}
const apiPort = Number(process.env.API_PORT ?? env.API_PORT ?? 3001)
const webPort = Number(process.env.PROXY_TEST_WEB_PORT ?? 3100)

let upstream
function startUpstream() {
  return new Promise((resolve, reject) => {
    upstream = createServer((req, res) => {
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ status: 'ok', method: req.method }))
    })
    upstream.once('error', reject)
    upstream.listen(apiPort, '127.0.0.1', resolve)
  })
}
function stopUpstream() {
  return new Promise(resolve => {
    upstream.close(resolve)
    upstream.closeAllConnections()
  })
}

async function call(method, path = '/api/v1/health') {
  try {
    const res = await fetch('http://127.0.0.1:' + webPort + path, { method, signal: AbortSignal.timeout(10000) })
    await res.arrayBuffer()
    return res.status
  } catch { return 0 }
}

async function ready() {
  for (let i = 0; i < 50; i++) {
    if (await call('GET', '/') === 200) return
    await wait(200)
  }
  throw new Error('Web tidak siap. Jalankan pnpm build terlebih dahulu.')
}

const web = spawn(process.execPath, ['cli.mjs', 'start', '--hostname', '127.0.0.1', '-p', String(webPort)], {
  cwd: 'apps/web', stdio: 'ignore', env: { ...process.env, API_PORT: String(apiPort) }
})
try {
  await startUpstream()
  await ready()
  assert.equal(await call('GET'), 200, 'proxy harus meneruskan saat upstream aktif')
  assert.equal(await call('POST', '/api/v1/auth/login'), 200)

  await stopUpstream()
  const down = await call('GET')
  assert.ok(down === 0 || down >= 500, 'saat upstream mati respons harus galat, bukan ' + down)
  const downAgain = await call('GET')
  assert.ok(downAgain === 0 || downAgain >= 500, 'galat juga pada permintaan berikutnya')

  await startUpstream()
  // The very first request after recovery must succeed, for GET and POST (no second click needed).
  assert.equal(await call('GET'), 200, 'permintaan pertama setelah upstream pulih harus berhasil')
  assert.equal(await call('POST', '/api/v1/auth/login'), 200)
  console.log('OK • proxy web pulih pada permintaan pertama setelah upstream hidup kembali')
} finally {
  web.kill()
  if (upstream?.listening) await stopUpstream()
}
