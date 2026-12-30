// Sprint 05 · alur profil anak, wali, akun kelolaan dan login PIN di tiga peramban.
// Hanya identitas penyedia uji lokal dan data fiktif. Verifikasi ulang disiapkan lewat database sesi uji (RK_E2E_PSQL=1).
import { chromium, firefox, webkit } from 'playwright'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { inspect, signUp } from './family-e2e.mjs'

const web=process.env.WEB_URL??'http://127.0.0.1:3000'
const db=process.env.POSTGRES_DB
if(!/_dev$/.test(db??'') || process.env.RK_E2E_PSQL!=='1' || process.env.RK_OAUTH_MODE!=='mock') throw Error('Gunakan basis *_dev milik run, RK_E2E_PSQL=1 dan RK_OAUTH_MODE=mock.')
const sql=text=>execFileSync('psql',['-w','-d',db,'-Atqc',text],{env:{...process.env,PGPASSWORD:process.env.POSTGRES_PASSWORD},stdio:['ignore','pipe','inherit']}).toString().trim()
const button=(p,name)=>p.getByRole('button',{name,exact:true})
const link=(p,name)=>p.getByRole('link',{name,exact:true})
const run=randomUUID().replaceAll('-','').slice(0,10)
const engines={chromium,firefox,webkit}
const only=process.argv[2]
let ok=0
for(const [engine,type] of Object.entries(engines)) {
  if(only && only!==engine) continue
  const browser=await type.launch({channel:engine==='chromium'?process.env.PLAYWRIGHT_CHANNEL:undefined})
  const scale=engine==='chromium' && process.env.RK_AXE_PATH?2:1
  const parent=await browser.newContext({deviceScaleFactor:scale,locale:'id-ID',timezoneId:'Asia/Jakarta'})
  const kid=await browser.newContext({deviceScaleFactor:scale,locale:'id-ID',timezoneId:'Asia/Jakarta'})
  const a=await parent.newPage(), c=await kid.newPage()
  const noise=[]
  for(const page of [a,c]) {
    page.setDefaultTimeout(14000)
    page.on('pageerror',e=>noise.push(e.name))
    page.on('console',m=>{
      // Firefox melaporkan skrip yang sedang dimuat saat halaman sengaja ditinggalkan (goto atau pengalihan sesi berakhir).
      if(['error','warning'].includes(m.type()) && !/Failed to load resource.*(401|403|404|409|422|429)/.test(m.text()) && !/Loading failed for the <script>/.test(m.text())) noise.push(m.text().slice(0,160))
    })
  }
  const dadCtx=await browser.newContext({deviceScaleFactor:scale,locale:'id-ID',timezoneId:'Asia/Jakarta'})
  const d=await dadCtx.newPage()
  d.setDefaultTimeout(14000)
  d.on('pageerror',e=>noise.push(e.name))
  const name='adik'+engine.slice(0,2)+run
  const alias='wali-'+engine+run, aliasDad='ayah-'+engine+run
  const step=async(title,fn)=>{ await fn(); ok++; console.log('OK •',engine,title) }
  const reauthSql=who=>sql("update rk.sessions set reauth_at=clock_timestamp() where account_id in (select a.id from rk.accounts a join rk.identities i on i.account_id=a.id where i.provider='google' and i.subject like '%"+who+"%')")
  const mp=process.env.MAILPIT_URL
  async function otp(to){
    // Hanya pesan untuk alamat unik run ini yang dibaca dan dihapus, per ID.
    for(let i=0;i<30;i++){
      const found=await (await fetch(mp+'/api/v1/search?query='+encodeURIComponent('to:'+to))).json()
      const m=found.messages?.[0]
      if(m){
        const full=await (await fetch(mp+'/api/v1/message/'+m.ID)).json()
        const code=/\b(\d{6})\b/.exec(full.Text)?.[1]
        await fetch(mp+'/api/v1/messages',{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({IDs:[m.ID]})})
        return code
      }
      await new Promise(r=>setTimeout(r,500))
    }
    throw Error('kode tidak diterima')
  }
  let fid
  try {
    await step('profil anak 13–17 dan wali: pengajuan oleh Admin, persetujuan oleh Owner',async()=>{
      await signUp(a,alias,'Laras')
      await signUp(d,aliasDad,'Bayu')
      await a.goto(web+'/keluarga/baru')
      await a.getByLabel('Nama keluarga').fill('Keluarga Melati')
      await button(a,'Buat keluarga').click(); await button(a,'Konfirmasi').click()
      await a.getByRole('heading',{name:'Keluarga Melati'}).waitFor()
      fid=new URL(a.url()).pathname.split('/')[2]
      sql("insert into rk.members(space_id,profile_id,role) select '"+fid+"',a.profile_id,'admin' from rk.accounts a join rk.identities i on i.account_id=a.id where i.subject like '%"+aliasDad+"%'")
      await link(a,'Anak').click()
      await a.getByText('Belum ada profil anak.').waitFor()
      await inspect(a,'anak-kosong',engine)
      await a.getByLabel('Nama panggilan').fill('Adik Uji')
      await a.getByLabel('Tanggal lahir (opsional)').fill(new Date(Date.now()-15*365.25*864e5-20*864e5).toISOString().slice(0,10))
      await button(a,'Buat profil anak').click(); await button(a,'Konfirmasi').click()
      await a.getByText('Profil anak dibuat.').waitFor()
      await link(a,'Kelola Adik Uji').click()
      await a.getByText('Belum ada wali.',{exact:false}).waitFor()
      // Owner bukan wali otomatis: tidak ada tombol aktivasi.
      assert.equal(await a.getByRole('button',{name:'Aktifkan akun kelolaan'}).count(),0)
      // Admin mengajukan dirinya. Dialog verifikasi ulang tampil.
      await d.goto(web+'/keluarga/'+fid+'/anak')
      await link(d,'Kelola Adik Uji').click()
      await d.getByLabel('Ajukan wali').selectOption({label:'Bayu (kamu)'})
      await d.getByLabel(/Saya sudah memeriksa/).check()
      await button(d,'Ajukan wali').click(); await button(d,'Konfirmasi').click()
      await d.getByRole('dialog',{name:'Konfirmasi dulu'}).waitFor()
      await d.keyboard.press('Escape')
      reauthSql(aliasDad)
      await button(d,'Ajukan wali').click(); await button(d,'Konfirmasi').click()
      await d.getByText('Pengajuan wali dikirim.').waitFor()
      await d.getByText('Menunggu persetujuan',{exact:true}).waitFor()
      assert.equal(await d.getByRole('button',{name:/^Setujui wali/}).count(),0,'pengaju tidak dapat menyetujui sendiri')
      assert.equal(await d.getByRole('button',{name:'Aktifkan akun kelolaan'}).count(),0,'pengajuan belum memberi wewenang')
      // Owner menyetujui.
      await a.reload(); await link(a,'Kelola Adik Uji').waitFor().catch(()=>{})
      await a.getByRole('button',{name:/^Setujui wali Bayu/}).waitFor()
      reauthSql(alias)
      await a.getByRole('button',{name:/^Setujui wali Bayu/}).click(); await button(a,'Konfirmasi').click()
      await a.getByText('Wali disetujui.').waitFor()
      await inspect(a,'anak-wali',engine)
    })
    await step('aktivasi oleh wali sah: PIN lemah ditolak, akun kelolaan aktif',async()=>{
      await d.reload()
      await d.getByLabel('Username').fill(name)
      await d.getByLabel('PIN (6–12 angka)',{exact:true}).fill('123456')
      await d.getByLabel('Ulangi PIN',{exact:true}).fill('123456')
      await button(d,'Aktifkan akun kelolaan').click()
      await d.getByText(/terlalu mudah ditebak/).waitFor()
      await d.getByLabel('PIN (6–12 angka)',{exact:true}).fill('482915')
      await d.getByLabel('Ulangi PIN',{exact:true}).fill('482915')
      reauthSql(aliasDad)
      await button(d,'Aktifkan akun kelolaan').click(); await button(d,'Konfirmasi').click()
      await d.getByText('Akun kelolaan aktif.').waitFor()
      await d.getByText('Username: '+name).waitFor()
      await inspect(d,'anak-detail',engine)
      await d.goto(web+'/keluarga/'+fid+'/anak')
      await inspect(d,'anak-daftar',engine)
    })
    await step('login anak, wajib ganti PIN, wali mereset PIN dan sesi anak berakhir',async()=>{
      await c.goto(web+'/masuk/anak')
      await inspect(c,'masuk-anak',engine)
      await c.getByLabel('Username').fill(name)
      await c.getByLabel('PIN',{exact:true}).fill('222333')
      await button(c,'Masuk').click()
      await c.getByText(/belum cocok, atau akun sedang dikunci/).waitFor()
      await c.getByLabel('PIN',{exact:true}).fill('482915')
      await button(c,'Masuk').click()
      await c.waitForURL('**/akun/pin')
      await inspect(c,'pin-anak',engine)
      await c.getByLabel('PIN saat ini',{exact:true}).fill('999111')
      await c.getByLabel('PIN baru (6–12 angka)',{exact:true}).fill('739104')
      await c.getByLabel('Ulangi PIN baru',{exact:true}).fill('739104')
      await button(c,'Simpan PIN').click()
      await c.getByText('PIN saat ini belum cocok.').waitFor()
      await c.getByLabel('PIN saat ini',{exact:true}).fill('482915')
      await button(c,'Simpan PIN').click()
      await c.waitForURL('**/saya')
      await c.goto(web+'/keluarga/'+fid)
      await c.getByRole('heading',{name:'Keluarga Melati'}).waitFor()
      assert.equal(await c.getByRole('link',{name:'Anak',exact:true}).count(),0,'anak tidak melihat tab Anak')
      await d.reload()
      await link(d,'Kelola Adik Uji').click()
      await d.getByText('Username: '+name).waitFor()
      reauthSql(aliasDad)
      await d.getByLabel('PIN (6–12 angka)',{exact:true}).fill('591826')
      await d.getByLabel('Ulangi PIN',{exact:true}).fill('591826')
      await button(d,'Atur ulang PIN').click(); await button(d,'Konfirmasi').click()
      await d.getByText('PIN diatur ulang.').waitFor()
      await c.waitForURL('**/masuk',{timeout:20000})
    })
    await step('akun mandiri ditahan (D-44) dan wali tidak dapat menyetujui sendiri',async()=>{
      await c.goto(web+'/masuk/anak')
      await c.getByLabel('Username').fill(name)
      await c.getByLabel('PIN',{exact:true}).fill('591826')
      const childLogin=c.waitForResponse(r=>r.url().endsWith('/api/v1/auth/child') && r.status()===200)
      await button(c,'Masuk').click()
      const auth=await (await childLogin).json()
      const checkVault=async()=>assert.equal(await c.evaluate(async accessToken=>(await fetch('/api/v1/me/vault',{
        method:'POST',body:JSON.stringify({purpose:'create'}),headers:{'content-type':'application/json',authorization:'Bearer '+accessToken}
      })).status,auth.accessToken),403)
      await c.waitForURL('**/akun/pin')
      await checkVault()
      assert.equal(await c.evaluate(async accessToken=>(await fetch('/api/v1/me/diaries',{
        headers:{authorization:'Bearer '+accessToken}
      })).status,auth.accessToken),403)
      await c.getByLabel('PIN saat ini',{exact:true}).fill('591826')
      await c.getByLabel('PIN baru (6–12 angka)',{exact:true}).fill('739104')
      await c.getByLabel('Ulangi PIN baru',{exact:true}).fill('739104')
      await button(c,'Simpan PIN').click()
      await c.waitForURL('**/saya')
      await checkVault()
      // The active room can be a family. Wait for the final shell, then use its account menu.
      await c.getByRole('heading',{name:/Selamat|Keluarga Melati/}).waitFor()
      await c.getByRole('button',{name:/^Menu akun/}).click()
      await link(c,'Ganti PIN').click()
      await c.getByRole('heading',{name:'Akun mandiri'}).waitFor()
      await c.getByText(/ditahan sampai ada pembuktian identitas/).waitFor()
      assert.equal(await c.getByRole('button',{name:'Kirim kode ke email'}).count(),0,'tidak ada formulir konversi')
      await c.getByText(/Lupa PIN\?/).waitFor()
      await inspect(c,'anak-mandiri',engine)
      // Keluarga dengan Admin: Owner tidak melihat jalur wali deklaratif.
      await a.goto(web+'/keluarga/'+fid+'/anak')
      await link(a,'Kelola Adik Uji').click()
      await a.getByText('Wali',{exact:true}).first().waitFor()
      assert.equal(await a.getByRole('button',{name:'Nyatakan saya sebagai wali deklaratif'}).count(),0)
    })
    await step('keluarga satu pengelola: wali deklaratif dengan pernyataan tanggung jawab',async()=>{
      await a.goto(web+'/keluarga/baru')
      await a.getByLabel('Nama keluarga').fill('Keluarga Tunggal')
      await button(a,'Buat keluarga').click(); await button(a,'Konfirmasi').click()
      await a.getByRole('heading',{name:'Keluarga Tunggal'}).waitFor()
      await link(a,'Anak').click()
      await a.getByLabel('Nama panggilan').fill('Anak Tunggal')
      await a.getByLabel('Tanggal lahir (opsional)').fill(new Date(Date.now()-6*365.25*864e5-20*864e5).toISOString().slice(0,10))
      await button(a,'Buat profil anak').click(); await button(a,'Konfirmasi').click()
      await a.getByText('Profil anak dibuat.').waitFor()
      await link(a,'Kelola Anak Tunggal').click()
      await a.getByRole('heading',{name:'Wali deklaratif'}).waitFor()
      await button(a,'Nyatakan saya sebagai wali deklaratif').click()
      await a.getByText('Centang pernyataan tanggung jawab lebih dulu.').waitFor()
      sql("update rk.sessions set reauth_at=null where account_id in (select a.id from rk.accounts a join rk.identities i on i.account_id=a.id where i.provider='google' and i.subject like '%"+alias+"%')")
      await a.getByLabel(/Saya menyatakan bertanggung jawab/).check()
      await button(a,'Nyatakan saya sebagai wali deklaratif').click(); await button(a,'Konfirmasi').click()
      await a.getByRole('dialog',{name:'Konfirmasi dulu'}).waitFor()
      await a.keyboard.press('Escape')
      reauthSql(alias)
      await button(a,'Nyatakan saya sebagai wali deklaratif').click(); await button(a,'Konfirmasi').click()
      await a.getByText('Wali deklaratif dicatat.').waitFor()
      await a.getByText('Wali deklaratif',{exact:true}).first().waitFor()
      await a.getByRole('button',{name:'Aktifkan akun kelolaan'}).waitFor()
      await inspect(a,'anak-deklaratif',engine)
    })
    assert.deepEqual(noise,[],'konsol bersih: '+JSON.stringify(noise))
  } finally { await browser.close() }
}
console.log('SELESAI',ok,'langkah')
