// Dedicated localhost stack only. All identities are unique. No inbox deletion.
import {chromium,firefox,webkit} from 'playwright'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const mail=process.env.MAILPIT_URL
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(mail)||mail.endsWith(':8025'))throw Error('Gunakan Mailpit terisolasi.')
const base=process.env.WEB_URL??'http://127.0.0.1:3000'
const axe=process.env.RK_AXE_SOURCE
const screenshots=process.env.RK_DIARY_SCREENSHOTS
const selected=process.argv[2]??'all'
for(const engine of [chromium,firefox,webkit].filter(browser=>selected==='all'||browser.name()===selected)){
  const browser=await engine.launch()
  try{
    const page=await browser.newPage()
    const reader=await browser.newPage()
    const errors=[]
    const canary='rkdiary-'+randomUUID()
    for(const target of [page,reader]){
      target.on('console',m=>{if(m.text().includes(canary))errors.push('log')})
      target.on('request',r=>{if((r.url()+(r.postData()??'')).includes(canary))errors.push('request')})
      target.on('pageerror',()=>errors.push('pageerror'))
      target.setDefaultTimeout(12000)
    }
    const password=randomUUID()
    async function onboard(target,displayName){
      const email='diary-'+randomUUID()+'@example.test'
      let bearer
      async function call(method,path,data){
        const res=await target.request.fetch(base+'/api/v1/'+path,{method,data,
          headers:{origin:base,...(bearer?{authorization:'Bearer '+bearer}:{})}})
        assert.ok(res.ok(),path+' '+res.status())
        return res.status()===204?undefined:res.json()
      }
      const pending=await call('POST','auth/register',{email,password,confirmPassword:password,displayName})
      let code
      for(let n=0;n<40&&!code;n++){
        const [message]=(await (await target.request.get(mail+'/api/v1/search?query=to:'+email)).json()).messages
        if(message)code=/\b\d{6}\b/.exec((await (await target.request.get(mail+'/api/v1/message/'+message.ID)).json()).Text)?.[0]
        else await target.waitForTimeout(200)
      }
      bearer=(await call('POST','auth/verify',{email,...pending,code})).accessToken
      await call('PUT','me',{displayName,bornOn:'1994-10-20',layout:'adult',zone:'Asia/Jakarta',hideName:false})
      return {call,personal:(await call('GET','me')).activeSpace.id}
    }
    const writerAccount=await onboard(page,'Laras')
    const readerAccount=await onboard(reader,'Dina')
    const family=await writerAccount.call('POST','spaces',{label:'Keluarga uji',kind:'core',zone:'Asia/Jakarta',emblem:'sun'})
    const invite=await writerAccount.call('POST','spaces/'+family.id+'/invites')
    const join=await readerAccount.call('POST','join-requests',{token:invite.token})
    await writerAccount.call('PUT','spaces/'+family.id+'/join-requests/'+join.id+'/decision',{decision:'approved'})
    await writerAccount.call('PUT','me/active-space',{spaceId:writerAccount.personal})
    await readerAccount.call('PUT','me/active-space',{spaceId:readerAccount.personal})
    const button=name=>page.getByRole('button',{name,exact:true})
    const field=name=>page.getByLabel(name,{exact:true})
    const readerButton=name=>reader.getByRole('button',{name,exact:true})
    const readerField=name=>reader.getByLabel(name,{exact:true})
    const capture=async(label,width,theme)=>{
      await page.setViewportSize({width,height:900})
      await page.evaluate(theme=>{
        localStorage.setItem('rk-theme',theme)
        window.dispatchEvent(new Event('rk-theme'))
      },theme)
      await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,theme)
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,label)
      if(axe){
        await page.addScriptTag({path:axe})
        const violations=await page.evaluate(async()=>{
          const {violations}=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})
          return violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))
        })
        assert.deepEqual(violations,[],label+' '+width+' '+theme)
      }
      if(screenshots&&engine===chromium)await page.screenshot({
        path:resolve(screenshots,'sprint06-'+label+'-'+width+'-'+theme+'.jpg'),quality:76,fullPage:true})
    }
    const secret=canary+'-frasa pribadi'
    const diary=canary+'-isi diary'
    const readerSecret=canary+'-frasa penerima'
    await reader.goto(base+'/diary')
    await readerButton('Verifikasi akun').click()
    await readerField('Kata sandi').fill(password)
    await readerButton('Verifikasi').click()
    await reader.getByText(/Akun terverifikasi/).waitFor()
    await readerField('Frasa Vault').fill(readerSecret)
    await readerField('Ulangi frasa').fill(readerSecret)
    await readerButton('Buat Vault').click()
    await reader.getByText(/Vault dibuat/).waitFor()
    await readerField('Frasa Vault').fill(readerSecret)
    await readerButton('Buka Vault').click()
    await readerButton('Diary bersama').click()
    await readerButton('Buat kunci penerima').click()
    const readerFingerprint=readerField('Fingerprint kunci penerima')
    await readerFingerprint.waitFor()
    const knownFingerprint=await readerFingerprint.textContent()
    assert.match(knownFingerprint,/^[a-f0-9]{64}$/)
    await page.goto(base+'/diary')
    await button('Verifikasi akun').click()
    await field('Kata sandi').fill(password)
    await button('Verifikasi').click()
    await page.getByText(/Akun terverifikasi/).waitFor()
    await field('Frasa Vault').fill(secret)
    await field('Ulangi frasa').fill(secret)
    await button('Buat Vault').click()
    await page.getByText(/Vault dibuat/).waitFor()
    async function open(){
      await field('Frasa Vault').fill(secret)
      await button('Buka Vault').click()
      await button('Tulis diary').waitFor()
    }
    for(const [width,theme] of [[360,'light'],[768,'light'],[1440,'dark']])await capture('vault',width,theme)
    await open()
    await page.getByText(/Belum ada entri/).waitFor()
    await capture('kosong',360,'dark')
    await button('Pengaturan refleksi').click()
    await page.getByLabel(/Saya setuju diary/).check()
    await button('Aktifkan refleksi uji').click()
    await button('Cabut persetujuan dan hapus refleksi').waitFor()
    await button('Tutup').click()
    await button('Tulis diary').click()
    await field('Tulisanmu').fill(diary)
    await page.getByText(/Draf privat tersimpan/).waitFor()
    await button('Kunci Vault').click()
    await button('Buka Vault').waitFor()
    assert.equal(await field('Tulisanmu').count(),0)
    await page.reload()
    await open()
    await page.getByText(/Draf privat dipulihkan/).waitFor()
    assert.equal(await field('Tulisanmu').inputValue(),diary)
    await capture('editor',360,'light')
    await button('Simpan entri').click()
    await page.getByText(diary,{exact:true}).waitFor()
    for(const [width,theme] of [[360,'dark'],[768,'light'],[1440,'dark']])await capture('diary',width,theme)
    await button('Refleksi entri').click()
    await page.getByText(/Apa satu hal dari tulisan ini/).waitFor({timeout:20000})
    await capture('refleksi',768,'dark')
    await button('Cabut persetujuan dan hapus refleksi').click()
    await button('Aktifkan refleksi uji').waitFor()
    assert.equal(await page.getByText(/Apa satu hal dari tulisan ini/).count(),0)
    await button('Tutup').click()
    await button('Atur pembaca').click()
    assert.equal(await field('Siapa yang boleh membaca?').inputValue(),'private')
    await capture('pembaca',768,'light')
    await field('Siapa yang boleh membaca?').selectOption('selected')
    await field('Ruang keluarga').selectOption(family.id)
    await page.getByRole('checkbox',{name:'Dina'}).check()
    await field('Fingerprint Dina').fill('0'.repeat(64))
    await button('Simpan pembaca').click()
    await page.getByText(/Fingerprint belum cocok/).waitFor()
    await field('Fingerprint Dina').fill(knownFingerprint)
    await button('Simpan pembaca').click()
    await page.getByText('Pembaca diperbarui.').waitFor()
    await readerField('Ruang keluarga').selectOption(family.id)
    await readerButton('Buka entri bersama 1').click()
    await reader.getByText(diary,{exact:true}).waitFor()
    await field('Siapa yang boleh membaca?').selectOption('private')
    await button('Simpan pembaca').click()
    await page.getByText('Entri sekarang privat.').waitFor()
    await reader.getByText(/Akses mungkin sudah dicabut/).waitFor({timeout:20000})
    assert.equal(await reader.getByText(diary,{exact:true}).count(),0)
    await button('Tutup').click()
    await button('Mood pada tanggal ini').click()
    await field('Bagaimana perasaanmu?').selectOption('4')
    await field('Catatan mood (opsional)').fill(canary+'-mood')
    await button('Simpan mood').click()
    await page.getByText('Mood tersimpan.').waitFor()
    await capture('mood',360,'light')
    await capture('mood',1440,'dark')
    await button('Kembali ke diary').click()
    await button('Mood pada tanggal ini').click()
    await field('Bagaimana perasaanmu?').selectOption('5')
    await button('Simpan mood').click()
    await page.getByRole('button',{name:/, Sangat baik$/}).waitFor()
    await button('Hapus mood').click()
    await button('Konfirmasi hapus mood').click()
    await page.getByText('Mood dihapus.').waitFor()
    await button('Kembali ke diary').click()
    await button('Diary bersama').click()
    await button('Buat kunci penerima').click()
    await page.getByLabel('Fingerprint kunci penerima').waitFor()
    assert.match(await page.getByLabel('Fingerprint kunci penerima').textContent(),/^[a-f0-9]{64}$/)
    await capture('penerima',768,'dark')
    await button('Kembali ke diary').click()
    await page.route('**/api/v1/me/diaries',route=>route.fulfill({status:503,json:{code:'SERVICE_UNAVAILABLE'}}),{times:1})
    await button('Kunci Vault').click()
    await button('Buka Vault').waitFor()
    assert.equal(await page.getByText(diary).count(),0)
    await page.reload()
    await open()
    await page.getByText(/Diary tidak bisa dibuka/).waitFor()
    await capture('galat',360,'light')
    await button('Kunci Vault').click()
    await open()
    await page.getByText(diary,{exact:true}).waitFor()
    await field('Cari di diary').fill('cari yang lain')
    await page.getByText(/Tidak ada tulisan/).waitFor()
    await field('Cari di diary').fill('')
    await button('Sunting').click()
    await field('Tulisanmu').fill(diary+' baru')
    await button('Simpan entri').click()
    await page.getByText(diary+' baru',{exact:true}).waitFor()
    await button('Hapus').click()
    await button('Hapus entri').click()
    await page.getByText(/Belum ada entri/).waitFor()
    const stored=await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage,document.cookie]))
    assert.ok(!stored.includes(canary))
    for(const path of (process.env.RK_VAULT_TEST_LOGS??'').split(':').filter(Boolean))
      assert.ok(!readFileSync(path,'utf8').includes(canary))
    assert.deepEqual(errors,[])
    console.log(engine.name(),'Vault, draf, diary, fingerprint, sharing, pencabutan, mood, refleksi dan lock OK'+(axe?' · axe 0':''))
  }finally{await browser.close()}
}
