import { familySuite } from './family-e2e.mjs'
// End-to-end check of the account flows in real browsers (chromium, firefox, webkit).
//
// Needs a running stack (pnpm dev, or pnpm start for both apps), a Mailpit inbox and browser binaries:
//   pnpm e2e:browsers                      # one time, downloads the binaries (kept out of pnpm install)
//   node scripts/e2e.mjs [chromium|firefox|webkit|all]
// Environment:
//   MAILPIT_URL            inbox API of this run’s dedicated local Mailpit.
//   WEB_URL                default http://127.0.0.1:3000
//   PLAYWRIGHT_CHANNEL     set to "chrome" to drive the installed Chrome instead of the downloaded Chromium
//   PLAYWRIGHT_MODULE      optional path of another Playwright install
// Test data: every address is unique to this run (e2e-<run>-...@example.test). At the end the run deletes ONLY
// the messages addressed to its own addresses, one id at a time. It never bulk-deletes: if a single deletion
// fails it stops and says so. Nothing is sent outside the machine.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { setTimeout as wait } from 'node:timers/promises'

const web = process.env.WEB_URL ?? 'http://127.0.0.1:3000'
const mailpit = process.env.MAILPIT_URL
if (!mailpit || !/^http:\/\/(127\.0\.0\.1|localhost):[0-9]+$/.test(mailpit))
  throw Error('Atur MAILPIT_URL ke Mailpit lokal terpisah milik sesi uji.')
const password = 'kata sandi untuk uji lokal'
const changed = 'kata sandi baru untuk uji'
const wanted = process.argv[2] ?? 'chromium'
const run = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
const mine = new Set()
const fresh = tag => { const address = `e2e-${run}-${tag}@example.test`; mine.add(address); return address }

let playwright
try {
  playwright = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE ?? 'playwright')
} catch {
  console.error('Playwright tidak ditemukan. Jalankan pnpm install lalu pnpm e2e:browsers, atau atur PLAYWRIGHT_MODULE.')
  process.exit(2)
}
const { chromium, firefox, webkit } = playwright
const engines = { chromium, firefox, webkit }

async function messages(address) {
  const found = await (await fetch(mailpit + '/api/v1/search?query=' + encodeURIComponent('to:' + address))).json()
  return found.messages ?? []
}
async function mailText(address, subject) {
  for (let i = 0; i < 60; i++) {
    const hit = (await messages(address)).find(message => message.Subject.includes(subject))
    if (hit) return (await (await fetch(mailpit + '/api/v1/message/' + hit.ID)).json()).Text
    await wait(250)
  }
  throw new Error('Email "' + subject + '" tidak tiba untuk ' + address)
}
const mailCode = async address => /\b\d{6}\b/.exec(await mailText(address, 'Kode verifikasi'))[0]
const resetLink = async address => /https?:\/\/\S+#token=[a-f0-9]{64}/.exec(await mailText(address, 'Atur ulang'))[0]

/** Deletes only this run's messages, one id at a time, and refuses to continue after a failure. */
async function removeOwnMail() {
  let removed = 0
  for (const address of mine) {
    for (const message of await messages(address)) {
      const recipients = (message.To ?? []).map(to => to.Address)
      if (!recipients.length || !recipients.every(to => mine.has(to))) continue
      if (typeof message.ID!=='string' || !message.ID.trim()) throw Error('ID email uji kosong. Pembersihan dihentikan.')
      const response = await fetch(mailpit + '/api/v1/messages', { method: 'DELETE',
        headers: { 'content-type': 'application/json' }, body: JSON.stringify({ IDs: [message.ID] }) })
      if (!response.ok) throw new Error('Penghapusan email uji gagal (' + response.status + '). Berhenti tanpa penghapusan massal.')
      removed++
    }
  }
  return removed
}

const steps = []
async function step(name, work) {
  try {
    if (process.env.RK_E2E_PROGRESS) console.log('… '+name)
    await work()
    steps.push(['OK', name])
  } catch (error) {
    steps.push(['GAGAL', name + ' → ' + String(error.message).split('\n')[0]])
    throw error
  }
}

async function run1(name) {
  const engine = engines[name]
  const options = { headless: true }
  if (name === 'chromium' && process.env.PLAYWRIGHT_CHANNEL) options.channel = process.env.PLAYWRIGHT_CHANNEL
  const browser = await engine.launch(options)
  const open = (extra = {}) => browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta', ...extra })
  let context = await open()
  const email = fresh(name + '-main')
  const noise = []
  const watch = page => {
    page.on('console', message => { if (['error', 'warning'].includes(message.type())) noise.push(message.type() + ': ' + message.text()) })
    page.on('pageerror', error => noise.push('pageerror: ' + error.message + ' @ ' + page.url() + '\n' + String(error.stack ?? '').split('\n').slice(0, 6).join('\n')))
  }
  const page = await context.newPage()
  watch(page)
  const expectDashboard = target => target.locator('h1').filter({ hasText: /^Selamat/ }).waitFor({ timeout: 15000 })
  const field = (target, label) => target.getByLabel(label, { exact: true })
  const submitLogin = async (target, address, secret) => {
    await field(target, 'Email').fill(address)
    await field(target, 'Kata sandi').fill(secret)
    await target.getByRole('button', { name: 'Masuk', exact: true }).click()
  }
  async function onboard(target) {
    await target.waitForURL('**/mulai')
    await field(target, 'Tanggal lahir').fill('1994-10-20')
    await target.getByRole('button', { name: /Buka ruang pribadi/ }).click()
    await target.waitForURL('**/ruang')
    await target.getByRole('link', { name: /Gunakan ruang pribadi/ }).click()
    await target.waitForURL('**/saya')
    await expectDashboard(target)
  }
  /** Walks the local test provider page: fills the persona, optionally the email, then approves or cancels. */
  async function provider(target, persona, { address, decision = 'Setujui' } = {}) {
    await target.waitForURL('**/mock-idp/**')
    await field(target, 'Nama pengguna uji').fill(persona)
    if (address) await field(target, 'Email (opsional)').fill(address)
    await target.getByRole('button', { name: decision, exact: true }).click()
  }
  const social = (target, label) => target.getByRole('button', { name: label, exact: true }).click()
  try {
    await step('daftar, OTP dari Mailpit, verifikasi', async () => {
      await page.goto(web + '/daftar')
      await field(page, 'Nama panggilan').fill('Uji ' + name)
      await field(page, 'Email').fill(email)
      await field(page, 'Kata sandi').fill(password)
      await field(page, 'Konfirmasi kata sandi').fill(password)
      await page.getByRole('button', { name: 'Daftar', exact: true }).click()
      await page.waitForURL('**/verifikasi')
      await field(page, 'Kode verifikasi').fill(await mailCode(email))
      await page.getByRole('button', { name: 'Verifikasi email' }).click()
    })
    await step('onboarding, pilih ruang, beranda', async () => { await onboard(page) })
    await step('sesi bertahan setelah muat ulang', async () => {
      await page.reload()
      await expectDashboard(page)
      assert.equal(await page.evaluate(() => document.cookie.includes('rk_refresh')), false, 'cookie refresh harus HttpOnly')
      assert.equal(await page.evaluate(() => /(^|; )rk_csrf=[a-f0-9]{64}/.test(document.cookie)), true, 'cookie CSRF terbaca skrip')
    })
    await step('tab baru langsung masuk lewat cookie', async () => {
      const second = await context.newPage()
      watch(second)
      await second.goto(web + '/saya')
      await expectDashboard(second)
      await second.close()
    })
    await step('tautan lewati-ke-konten memindahkan fokus', async () => {
      await page.reload()
      await expectDashboard(page)
      // WebKit on macOS leaves links out of the Tab order unless the user enables it, so focus the link directly there.
      if (name === 'webkit') await page.locator('.rk-skip').focus()
      else await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(() => document.activeElement?.className), 'rk-skip')
      await page.keyboard.press('Enter')
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'main')
    })
    await step('semua tab ditutup dan konteks baru dari storageState (simulasi)', async () => {
      for (const existing of context.pages()) await existing.close()
      const reopened = await context.newPage()
      watch(reopened)
      await reopened.goto(web + '/saya')
      await expectDashboard(reopened)
      // A restart keeps cookies that have an expiry and drops per-tab storage. Replace the browser with one built
      // from the saved state, as a real restart would (one profile only: rotating the cookie in a copy would
      // invalidate the original, exactly as it would for two real profiles sharing a cookie).
      const state = await context.storageState()
      await context.close()
      context = await open({ storageState: state })
      const again = await context.newPage()
      watch(again)
      await again.goto(web + '/')
      await again.getByRole('link', { name: 'Buka ruangmu' }).first().waitFor()
      await again.goto(web + '/saya')
      await expectDashboard(again)
      await again.close()
    })
    const home = await context.newPage()
    watch(home)
    await step('keluar di satu tab membawa tab lain ke /masuk', async () => {
      await home.goto(web + '/saya')
      await expectDashboard(home)
      const second = await context.newPage()
      watch(second)
      await second.goto(web + '/saya')
      await expectDashboard(second)
      const stale=await context.storageState()
      await second.getByRole('button', { name: /^Menu akun/ }).click()
      await second.getByRole('button', { name: 'Keluar' }).click()
      await second.waitForURL('**/masuk')
      await home.waitForURL('**/masuk', { timeout: 10000 })
      const saved=await open({storageState:stale})
      const reopened=await saved.newPage()
      await reopened.goto(web+'/saya')
      await reopened.waitForURL('**/masuk')
      await saved.close()
      await second.close()
    })
    await step('masuk kembali', async () => {
      await submitLogin(home, email, password)
      await home.waitForURL('**/saya')
      await expectDashboard(home)
    })
    assert.equal(noise.length, 0, 'konsol harus bersih pada alur normal:\n' + noise.join('\n'))
    steps.push(['OK', 'konsol bersih (tanpa error, peringatan atau hydration error)'])

    await step('lupa kata sandi: jawaban sama untuk alamat terdaftar dan tidak', async () => {
      const anon = await (await open()).newPage()
      watch(anon)
      const unknown = fresh(name + '-tidak-ada')
      const answer = async address => {
        await anon.goto(web + '/lupa-sandi')
        await field(anon, 'Email').fill(address)
        await anon.getByRole('button', { name: /Kirim tautan/ }).click()
        await anon.getByRole('heading', { name: 'Periksa emailmu' }).waitFor()
        return (await anon.locator('main').innerText()).replaceAll(address, 'ALAMAT')
      }
      assert.equal(await answer(email), await answer(unknown))
      await mailText(email, 'Atur ulang')
      await wait(1500)
      assert.equal((await messages(unknown)).length, 0, 'alamat tak dikenal tidak menerima email')
      await anon.goto(web + '/lupa-sandi')
      await field(anon, 'Email').fill('bukan-email')
      await anon.getByRole('button', { name: /Kirim tautan/ }).click()
      await anon.getByText('Periksa alamat emailmu.').waitFor()
      await anon.context().close()
    })
    await step('reset kata sandi dari tautan email: token sekali pakai, semua perangkat keluar', async () => {
      const link = await resetLink(email)
      const anon = await (await open()).newPage()
      watch(anon)
      await anon.goto(link)
      await anon.getByRole('heading', { name: 'Pilih kata sandi baru' }).waitFor()
      assert.ok(!anon.url().includes('token'), 'token dihapus dari alamat dan riwayat')
      await field(anon, 'Kata sandi baru').fill(changed)
      await field(anon, 'Konfirmasi kata sandi baru').fill(changed + 'x')
      await anon.getByRole('button', { name: /Ganti kata sandi/ }).click()
      await anon.getByText('Kedua kata sandi harus sama.').waitFor()
      await field(anon, 'Konfirmasi kata sandi baru').fill(changed)
      await anon.getByRole('button', { name: /Ganti kata sandi/ }).click()
      await anon.waitForURL('**/masuk')
      await anon.getByText(/Kata sandi sudah diganti/).waitFor()
      // Used link: the same address now says it is not valid.
      const again = await (await open()).newPage()
      await again.goto(link)
      await again.getByRole('heading', { name: 'Pilih kata sandi baru' }).waitFor()
      await field(again, 'Kata sandi baru').fill(changed)
      await field(again, 'Konfirmasi kata sandi baru').fill(changed)
      await again.getByRole('button', { name: /Ganti kata sandi/ }).click()
      await again.getByRole('heading', { name: 'Tautan tidak berlaku' }).waitFor()
      await again.context().close()
      // Old sessions are revoked and the old password no longer works.
      await home.reload()
      await home.waitForURL('**/masuk', { timeout: 10000 })
      await submitLogin(home, email, password)
      await home.getByText(/Belum bisa masuk/).waitFor()
      await field(home, 'Kata sandi').fill(changed)
      await home.getByRole('button', { name: 'Masuk', exact: true }).click()
      await home.waitForURL('**/saya')
      await expectDashboard(home)
      await anon.context().close()
    })

    const persona = 'g' + name + '-' + run
    await step('masuk dengan Google (penyedia uji): akun baru, onboarding, masuk ulang', async () => {
      const anon = await (await open()).newPage()
      watch(anon)
      await anon.goto(web + '/masuk')
      await social(anon, 'Lanjutkan dengan Google')
      await provider(anon, persona, { address: fresh(name + '-google') })
      await onboard(anon)
      await anon.getByRole('button', { name: /^Menu akun/ }).click()
      await anon.getByRole('button', { name: 'Keluar' }).click()
      await anon.waitForURL('**/masuk')
      await social(anon, 'Lanjutkan dengan Google')
      await provider(anon, persona, { address: fresh(name + '-google') })
      await anon.waitForURL('**/saya')
      await expectDashboard(anon)
      await anon.context().close()
    })
    await step('masuk dengan Apple (penyedia uji, form_post)', async () => {
      const anon = await (await open()).newPage()
      watch(anon)
      await anon.goto(web + '/daftar')
      await social(anon, 'Daftar dengan Apple')
      await provider(anon, 'a' + name + '-' + run, { address: fresh(name + '-apple') })
      await onboard(anon)
      await anon.context().close()
    })
    await step('pembatalan di penyedia tidak membuat sesi', async () => {
      const anon = await (await open()).newPage()
      await anon.goto(web + '/masuk')
      await social(anon, 'Lanjutkan dengan Apple')
      await provider(anon, 'batal-' + name + '-' + run, { decision: 'Batalkan' })
      await anon.getByRole('heading', { name: 'Dibatalkan' }).waitFor()
      await anon.goto(web + '/saya')
      await anon.waitForURL('**/masuk')
      await anon.context().close()
    })
    await step('email yang sudah dipakai: tidak digabung otomatis', async () => {
      const anon = await (await open()).newPage()
      await anon.goto(web + '/masuk')
      await social(anon, 'Lanjutkan dengan Google')
      await provider(anon, 'tabrakan-' + name + '-' + run, { address: email })
      await anon.getByRole('heading', { name: 'Email sudah punya akun' }).waitFor()
      await anon.getByText(/Masuk dulu dengan kata sandi/).waitFor()
      await anon.goto(web + '/saya')
      await anon.waitForURL('**/masuk')
      await anon.context().close()
    })

    await step('pengaturan akun: verifikasi ulang, hubungkan Google, keluarkan perangkat lain', async () => {
      const phone = await (await open()).newPage()
      await phone.goto(web + '/masuk')
      await submitLogin(phone, email, changed)
      await phone.waitForURL('**/saya')
      await home.goto(web + '/akun')
      await home.getByRole('heading', { name: 'Pengaturan akun' }).waitFor()
      await home.locator('.rk-badge', { hasText: 'Perangkat ini' }).waitFor()
      assert.equal(await home.locator('.rk-row').count() >= 3, true, 'dua sesi dan satu metode masuk')
      await home.getByRole('button', { name: 'Hubungkan Google' }).click()
      const dialog = home.getByRole('dialog')
      await dialog.getByLabel('Kata sandi', { exact: true }).fill('kata sandi yang salah ya')
      await dialog.getByRole('button', { name: 'Verifikasi' }).click()
      await dialog.getByText('Kata sandi tidak cocok.').waitFor()
      await dialog.getByLabel('Kata sandi', { exact: true }).fill(changed)
      await dialog.getByRole('button', { name: 'Verifikasi' }).click()
      await provider(home, 'link-' + name + '-' + run, { address: fresh(name + '-link') })
      await home.waitForURL('**/akun')
      await home.getByText('Google berhasil dihubungkan.').waitFor()
      await home.getByText('Google', { exact: true }).first().waitFor()
      assert.equal(await home.getByText('Google', { exact: true }).count() >= 1, true)
      // Within the 5 minute window, signing a device out needs no second prompt.
      await home.getByRole('button', { name: /^Keluarkan / }).first().click()
      await home.getByText('Perangkat dikeluarkan.').waitFor()
      await phone.reload()
      await phone.waitForURL('**/masuk', { timeout: 10000 })
      await phone.context().close()
    })
    await step('keluar dari semua perangkat membersihkan cookie dan masuk lewat Google tetap ke akun yang sama', async () => {
      await home.getByRole('button', { name: 'Keluar dari semua perangkat' }).click()
      await home.getByRole('dialog').getByRole('button', { name: 'Keluar semua' }).click()
      await home.waitForURL('**/masuk')
      assert.equal(await home.evaluate(() => /rk_csrf=/.test(document.cookie)), false)
      await social(home, 'Lanjutkan dengan Google')
      await provider(home, 'link-' + name + '-' + run, { address: fresh(name + '-link') })
      await home.waitForURL('**/saya')
      await expectDashboard(home)
    })

    await step('fallback aman tanpa BroadcastChannel dan navigator.locks', async () => {
      const legacy = await open()
      await legacy.addInitScript(() => {
        // @ts-ignore test-only removal of browser features
        delete window.BroadcastChannel
        Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true })
      })
      const first = await legacy.newPage()
      const problems = []
      first.on('pageerror', error => problems.push(error.message))
      await first.goto(web + '/masuk')
      await submitLogin(first, email, changed)
      await first.waitForURL('**/saya')
      await expectDashboard(first)
      await first.reload()
      await expectDashboard(first)
      const second = await legacy.newPage()
      await second.goto(web + '/saya')
      await expectDashboard(second)
      const siblings=await Promise.all([legacy.newPage(),legacy.newPage(),legacy.newPage()])
      for(const other of siblings) other.on('pageerror',e=>problems.push(e.message))
      await Promise.all(siblings.map(async other=>{
        await other.goto(web+'/saya')
        await expectDashboard(other)
      }))
      await first.getByRole('button',{name:/^Menu akun/}).click()
      await first.getByRole('button',{name:'Keluar',exact:true}).click()
      await Promise.all([second,...siblings].map(other=>other.waitForURL('**/masuk',{timeout:10000})))
      assert.deepEqual(problems, [], 'tanpa pageerror')
      await legacy.close()
    })
    await step('dua profil browser (dua sesi, satu akun) tidak saling mengeluarkan', async () => {
      const other = await open()
      const second = await other.newPage()
      await second.goto(web + '/masuk')
      await submitLogin(second, email, changed)
      await second.waitForURL('**/saya')
      for (let round = 0; round < 3; round++) {
        await Promise.all([home.reload(), second.reload()])
        await expectDashboard(home)
        await expectDashboard(second)
      }
      await other.close()
    })
    await step('429 menampilkan lama tunggu', async () => {
      const fresh429 = await (await open()).newPage()
      await fresh429.goto(web + '/masuk')
      const target = fresh(name + '-limit')
      await fresh429.evaluate(async address => {
        for (let n = 0; n < 16; n++)
          await fetch('/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ email: address, password: 'sandi yang salah sekali ya' }) })
      }, target)
      await field(fresh429, 'Email').fill(target)
      await field(fresh429, 'Kata sandi').fill('sandi yang salah sekali ya')
      await fresh429.getByRole('button', { name: 'Masuk', exact: true }).click()
      const alert = fresh429.locator('.rk-error[role=alert]')
      await alert.waitFor()
      assert.match(await alert.innerText(), /Coba lagi dalam \d+ (detik|menit)/)
      await fresh429.context().close()
    })
    await step('tanpa gulir mendatar di 360, 768 dan 1440 px', async () => {
      const overflow = (target, path, width) =>
        target.evaluate(() => document.documentElement.scrollWidth > innerWidth).then(wide =>
          assert.equal(wide, false, path + ' meluap pada ' + width + ' px'))
      for (const width of [360, 768, 1440]) {
        const anonymous = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage()
        for (const path of ['/', '/masuk', '/daftar', '/lupa-sandi', '/reset']) {
          await anonymous.goto(web + path)
          await anonymous.locator('h1').first().waitFor()
          await overflow(anonymous, path, width)
        }
        await anonymous.context().close()
        await home.setViewportSize({ width, height: 900 })
        for (const path of ['/saya', '/akun']) {
          await home.goto(web + path)
          await home.locator('h1').first().waitFor()
          await overflow(home, path, width)
        }
      }
    })
    await familySuite(browser,name,step)
  } finally {
    await browser.close()
  }
}

const targets = wanted === 'all' ? ['chromium', 'firefox', 'webkit'] : [wanted]
let failed = false
try {
  for (const name of targets) {
    steps.length = 0
    console.log('\n== ' + name + ' ==')
    try { await run1(name) } catch (error) {
      failed = true
      if (steps.at(-1)?.[0] !== 'GAGAL') steps.push(['GAGAL', String(error.message)])
    }
    for (const [state, text] of steps) console.log(state === 'OK' ? '  ✔ ' + text : '  ✖ ' + text)
  }
} finally {
  try { console.log('\nEmail uji milik run ini dihapus per-ID: ' + await removeOwnMail()) } catch (error) {
    failed = true
    console.error(String(error.message))
  }
}
process.exit(failed ? 1 : 0)
