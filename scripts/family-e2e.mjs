// Run through pnpm e2e. Requires local mock OAuth only. No fixture emails to remove.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'

const web=process.env.WEB_URL??'http://127.0.0.1:3000'
const button=(page,name)=>page.getByRole('button',{name,exact:true})
const link=(page,name)=>page.getByRole('link',{name,exact:true})
const text=(page,value)=>page.getByText(value,{exact:true}).first().waitFor()
const title=(page,value)=>page.locator('h1').filter({hasText:value}).waitFor()
const yes=async page=>button(page,'Konfirmasi').click()
const run=randomUUID().replaceAll('-','').slice(0,12)

export async function signUp(page,alias,name){
  await page.goto(web+'/masuk')
  await button(page,'Lanjutkan dengan Google').click()
  await page.waitForURL('**/mock-idp/**')
  await page.getByLabel('Nama pengguna uji').fill(alias)
  await button(page,'Setujui').click()
  await page.waitForURL('**/mulai')
  await page.getByLabel('Nama panggilan').fill(name)
  await page.getByLabel('Tanggal lahir').fill('1992-11-04')
  await page.getByRole('button',{name:/Buka ruang pribadi/}).click()
  await page.waitForURL('**/ruang')
  await page.getByRole('link',{name:/Gunakan ruang pribadi/}).waitFor()
}

export async function inspect(page,key,engine) {
  const dir=process.env.RK_SCREENSHOTS
  const axe=process.env.RK_AXE_PATH
  const audit=engine==='chromium' && axe
  const sizes=audit?[360,768,1440,320,720,361]:[360,768,1440]
  if(dir) await mkdir(dir,{recursive:true})
  await page.evaluate(()=>document.fonts.ready)
  if(audit && !await page.evaluate(()=>!!window.axe)) await page.addScriptTag({path:axe})
  for(const size of sizes) for(const theme of ['light','dark']){
    const width=size===361?360:size
    await page.setViewportSize({width,height:size===720?450:900})
    await page.evaluate(({theme,size})=>{
      document.documentElement.dataset.theme=theme
      document.documentElement.style.fontSize=size===361?'200%':''
    },{theme,size})
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)
    if(overflow) throw Error(key+' meluap '+size+' '+theme)
    if(audit){
      const violations=await page.evaluate(async()=> (await window.axe.run(document,{runOnly:{type:'tag',
        values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}})).violations.map(v=>[v.id,v.nodes.slice(0,2).map(n=>n.target)]))
      assert.deepEqual(violations,[],key+' '+size+' '+theme+' '+JSON.stringify(violations))
    }
    if(dir && engine==='chromium' && [360,768,1440].includes(size) && (theme==='light'||width===1440)) {
      // Keep fixed navigation below the content in the full-page record.
      const height=await page.evaluate(()=>Math.max(innerHeight,document.documentElement.scrollHeight))
      await page.setViewportSize({width,height})
      await page.screenshot({path:join(dir,(process.env.RK_SHOT_PREFIX??'sprint04-')+key+'-'+width+'-'+theme+'.jpg'),fullPage:true,scale:'css',type:'jpeg',quality:83,animations:'disabled',
        mask:[page.locator('.rk-invite svg'),page.getByLabel('Kode undangan',{exact:true})],maskColor:'#b5ccba'})
    }
  }
  await page.evaluate(()=>{document.documentElement.style.fontSize='';document.documentElement.dataset.theme='light'})
  await page.setViewportSize({width:1280,height:850})
}

export async function familySuite(browser,engine,step){
  const deviceScaleFactor=engine==='chromium' && process.env.RK_AXE_PATH?2:1
  const owner=await browser.newContext({deviceScaleFactor,locale:'id-ID',timezoneId:'Asia/Jakarta'})
  const applicant=await browser.newContext({deviceScaleFactor,locale:'id-ID',timezoneId:'Asia/Jakarta'})
  const a=await owner.newPage(), b=await applicant.newPage()
  const noise=[]
  for(const page of [a,b]){
    page.setDefaultTimeout(14000)
    page.on('pageerror',e=>noise.push(e.name))
    page.on('console',m=>{
      if(['error','warning'].includes(m.type()) && !/Failed to load resource.*(401|403|404)/.test(m.text()))
        noise.push(m.text().replace(/[0-9a-f]{40,}/gi,'…').slice(0,180))
    })
  }
  const ownerAlias='p'+engine+run
  let path,qr,detail,memberId,code
  const check=(page,k)=>inspect(page,k,engine)
  try{
    await step('S04 • ruang, draf tersimpan, konfirmasi keyboard, keluarga baru',async()=>{
      await signUp(a,ownerAlias,'Dini')
      await check(a,'ruang')
      await a.getByRole('link',{name:/Buat keluarga/}).click()
      await a.getByLabel('Nama keluarga').fill('Rumah Anggrek')
      await a.getByLabel('Daun').check()
      await text(a,'Draf privat tersimpan selama 30 hari.')
      await a.reload()
      await a.getByLabel('Nama keluarga').waitFor()
      assert.equal(await a.getByLabel('Nama keluarga').inputValue(),'Rumah Anggrek')
      await check(a,'baru')
      await button(a,'Buat keluarga').click()
      await a.getByRole('dialog').waitFor()
      assert.ok(await a.evaluate(()=>!!document.activeElement.closest('dialog')))
      await a.keyboard.press('Tab')
      await a.keyboard.press('Shift+Tab')
      await a.keyboard.press('Escape')
      await a.waitForFunction(()=>document.activeElement?.textContent==='Buat keluarga')
      await a.keyboard.press('Enter')
      await yes(a)
      await title(a,'Rumah Anggrek')
      path=new URL(a.url()).pathname
      assert.match(path,/^\/keluarga\/[a-f0-9-]{36}$/)
      await check(a,'keluarga')
    })
    await step('S04 • QR nyata, penolakan kamera, gambar QR, pratinjau dan status',async()=>{
      await link(a,'Kelola undangan').click()
      await button(a,'Buat QR').click()
      await yes(a)
      await button(a,'Cabut QR').waitFor()
      code=await a.locator('.rk-invite code').textContent()
      qr=await a.locator('.rk-invite svg').screenshot({scale:'css'})
      await check(a,'undangan')
      await signUp(b,'q'+engine+run,'Ardi')
      await b.getByRole('link',{name:/Pindai QR keluarga/}).click()
      await button(b,'Buka kamera').waitFor()
      await b.evaluate(()=>Object.defineProperty(navigator,'mediaDevices',{value:undefined,configurable:true}))
      await button(b,'Buka kamera').click()
      await b.getByText(/Kamera tidak tersedia/).waitFor()
      await b.evaluate(()=>Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{throw new DOMException('Permission denied','NotAllowedError')}}}))
      await button(b,'Buka kamera').click()
      await b.getByText(/Izin kamera ditolak/).waitFor()
      await b.getByLabel('Pilih gambar QR').setInputFiles({name:'invitation.png',mimeType:'image/png',buffer:qr})
      await button(b,'Ajukan bergabung').waitFor()
      assert.equal(await b.getByText('Dini',{exact:true}).count(),0)
      await check(b,'gabung')
      await button(b,'Ajukan bergabung').click()
      await yes(b)
      await text(b,'Menunggu persetujuan')
      await check(b,'status')
    })
    await step('S04 • keputusan, peran dan detail anggota',async()=>{
      await a.reload()
      await button(a,'Setujui').click()
      await yes(a)
      await text(a,'Perubahan tersimpan.')
      await b.reload()
      await link(b,'Buka keluarga').click()
      await title(b,'Rumah Anggrek')
      await link(a,'Anggota').click()
      const row=a.locator('li').filter({hasText:'Ardi'})
      await row.getByText('Lihat detail').waitFor()
      await check(a,'anggota')
      await row.getByText('Lihat detail').click()
      await button(a,'Jadikan Admin').waitFor()
      detail=new URL(a.url()).pathname
      memberId=detail.split('/').pop()
      await check(a,'detail')
      await button(a,'Jadikan Admin').click()
      await yes(a)
      await button(a,'Cabut Admin').waitFor()
      await link(a,'Peran').click()
      await button(a,'Alihkan Owner').waitFor()
      await check(a,'peran')
      await b.reload()
      await link(b,'Kelola undangan').waitFor()
      await link(a,'Pengaturan').click()
      await a.getByLabel('Nama keluarga').waitFor()
      await check(a,'pengaturan')
    })
    await step('S04 • respons lama diabaikan saat beralih ke ruang pribadi',async()=>{
      let release,ready
      const delayed=new Promise(resolve=>{release=resolve})
      const arrived=new Promise(resolve=>{ready=resolve})
      await b.route('**/api/v1/spaces/*/members?*',async route=>{
        const response=await route.fetch()
        ready()
        await delayed
        await route.fulfill({response}).catch(()=>{})
      },{times:1})
      await link(b,'Lihat anggota').click()
      await Promise.race([arrived,new Promise((_,reject)=>setTimeout(()=>reject(Error('Tidak ada permintaan daftar')),12000))])
      const select=b.locator('.rk-picker select:visible').first()
      await select.selectOption({label:'Ruang pribadi'})
      await b.locator('.rk-family-nav').waitFor({state:'detached'})
      release()
      await title(b,'Selamat')
      await b.waitForTimeout(300)
      assert.equal(await b.getByText('Dini',{exact:true}).count(),0)
      await b.goto(web+path)
      await title(b,'Rumah Anggrek')
    })
    await step('S04 • akses dicabut saat terbuka dan tautan lama ditolak',async()=>{
      await a.goto(web+detail)
      await button(a,'Keluarkan anggota').click()
      await yes(a)
      await a.waitForURL('**/anggota')
      await title(b,'Selamat')
      await b.goto(web+path+'/anggota/'+memberId)
      await b.waitForURL('**/saya')
      await title(b,'Selamat')
      assert.equal(await b.getByText('Dini',{exact:true}).count(),0)
      await a.goto(web+path+'/undangan')
      await button(a,'Cabut QR').click()
      await yes(a)
      await button(a,'Buat QR').waitFor()
      assert.ok(code?.length===64)
    })
    await step('S04 • arsip dengan verifikasi ulang penyedia dan pemulihan Owner',async()=>{
      await a.goto(web+path+'/pengaturan')
      await button(a,'Arsipkan keluarga').click()
      await yes(a)
      await button(a,'Verifikasi dengan Google').click()
      await a.waitForURL('**/mock-idp/**')
      await a.getByLabel('Nama pengguna uji').fill(ownerAlias)
      await button(a,'Setujui').click()
      await a.waitForURL('**/pengaturan')
      await button(a,'Arsipkan keluarga').click()
      await yes(a)
      await title(a,'Selamat')
      await a.goto(web+'/ruang')
      await button(a,'Pulihkan Rumah Anggrek').click()
      await yes(a)
      await text(a,'Keluarga dipulihkan.')
      await a.getByRole('link',{name:/Rumah Anggrek/}).click()
      await title(a,'Rumah Anggrek')
    })
    await step('S04 • konsol dan hydration',async()=>{
      assert.deepEqual(noise,[])
    })
  } finally {await owner.close();await applicant.close()}
}
