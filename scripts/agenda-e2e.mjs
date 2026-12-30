import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {resolve} from 'node:path'
import {chromium,request} from 'playwright'

const web=process.env.WEB_URL
const mail=process.env.MAILPIT_URL
const localhost=/^http:\/\/127\.0\.0\.1:\d+$/
if(!localhost.test(web??'')||!localhost.test(mail??'')||mail.endsWith(':8025'))
  throw Error('Gunakan WEB_URL dan MAILPIT_URL untuk layanan uji yang terisolasi.')

const email='e2e-agenda-'+randomUUID()+'@example.test'
const password=randomUUID()
const fixture=await request.newContext({baseURL:web})
let headers={}
async function call(method,path,data,status=200){
  const response=await fixture.fetch('/api/v1/'+path,{method,data,headers:{origin:web,...headers}})
  assert.equal(response.status(),status,method+' '+path)
  return status===204?undefined:response.json()
}
let a,b
try {
  const pending=await call('POST','auth/register',{email,password,confirmPassword:password,displayName:'Nara Uji'},202)
  let code
  for(let i=0;i<40&&!code;i++){
    const {messages}=await (await fixture.get(mail+'/api/v1/search?query=to:'+email)).json()
    if(messages.length){
      const message=await (await fixture.get(mail+'/api/v1/message/'+messages[0].ID)).json()
      code=/\b\d{6}\b/.exec(message.Text)?.[0]
    }else await new Promise(resolve=>setTimeout(resolve,200))
  }
  assert.ok(code,'OTP fiktif tersedia di Mailpit uji')
  const login=await call('POST','auth/verify',{...pending,email,code})
  headers={authorization:'Bearer '+login.accessToken}
  await call('PUT','me',{displayName:'Nara Uji',bornOn:'1992-01-01',layout:'adult',zone:'Asia/Jakarta',hideName:false})
  a=await call('POST','spaces',{label:'Keluarga Uji Cemara',kind:'core',zone:'Asia/Jakarta',emblem:'sun'},201)
  b=await call('POST','spaces',{label:'Keluarga Uji Kenanga',kind:'extended',zone:'Asia/Jakarta',emblem:'leaf'},201)
  await call('PUT','me/active-space',{spaceId:a.id})
} finally {await fixture.dispose()}

const browser=await chromium.launch()
try {
  const page=await browser.newPage({viewport:{width:360,height:800},locale:'id-ID',timezoneId:'Asia/Jakarta'})
  const problems=[]
  page.on('pageerror',error=>problems.push(error.name))
  const button=name=>page.getByRole('button',{name,exact:true})
  const field=name=>page.getByLabel(name,{exact:true})
  const screenshots=process.env.RK_AGENDA_SCREENSHOTS
  const axe=process.env.RK_AXE_SOURCE
  async function inspect(name,width,theme='light'){
    await page.setViewportSize({width,height:900})
    await page.evaluate(theme=>{
      localStorage.setItem('rk-theme',theme)
      window.dispatchEvent(new Event('rk-theme'))
    },theme)
    await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,theme)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' tanpa gulir horizontal')
    if(axe){
      await page.addScriptTag({path:axe})
      const violations=await page.evaluate(async()=>{
        const {violations}=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})
        return violations.map(item=>({id:item.id,nodes:item.nodes.map(node=>node.target)}))
      })
      assert.deepEqual(violations,[],name)
    }
    if(screenshots)await page.screenshot({path:resolve(screenshots,name+'.jpg'),quality:76,fullPage:true})
  }
  await page.goto(web+'/masuk',{waitUntil:'networkidle'})
  await field('Email').fill(email)
  await field('Kata sandi').fill(password)
  await button('Masuk').click()
  await page.waitForURL('**/keluarga/'+a.id)
  await page.getByRole('link',{name:'Agenda',exact:true}).click()
  await page.getByRole('heading',{name:'Agenda',exact:true}).waitFor()
  await button('Buat agenda').click()
  await field('Judul').fill('Rapat persiapan keluarga')
  await field('Sepanjang hari').check()
  await field('Siapa yang boleh melihat?').selectOption('family')
  await button('Simpan').click()
  await page.getByText('Agenda tersimpan.',{exact:true}).waitFor()
  await page.getByText('Rapat persiapan keluarga',{exact:true}).waitFor()
  await inspect('sprint07-kalender-360',360)
  await button('Buka Rapat persiapan keluarga').click()
  await page.getByRole('dialog').waitFor()
  await button('Sunting agenda').click()
  await field('Judul').fill('Rapat keluarga terbaru')
  await inspect('sprint07-editor-768',768)
  await button('Simpan').click()
  await page.getByText('Rapat keluarga terbaru',{exact:true}).waitFor()
  await button('Buat hari spesial').click()
  await field('Judul').fill('Hari jadi keluarga fiktif')
  await field('Jenis hari spesial').selectOption('anniversary')
  await field('Siapa yang boleh melihat?').selectOption('family')
  await button('Simpan').click()
  await page.getByText('Hari spesial tersimpan.',{exact:true}).waitFor()
  await page.getByText('Hari jadi keluarga fiktif',{exact:true}).waitFor()
  await inspect('sprint07-hari-spesial-1440',1440)
  await button('Buat agenda').click()
  await field('Judul').fill('Draf fiktif khusus Cemara')
  await page.getByText('Draf privat tersimpan selama 30 hari.',{exact:true}).waitFor()
  page.once('dialog',dialog=>dialog.accept())
  const picker=page.getByLabel('Ruang aktif',{exact:true}).filter({visible:true})
  await picker.selectOption(b.id)
  await page.locator('.rk-agenda-head').getByText(b.label,{exact:true}).waitFor()
  await page.getByText('Belum ada agenda pada tanggal ini.').waitFor()
  assert.equal(await page.getByText('Rapat keluarga terbaru',{exact:true}).count(),0)
  assert.equal(await page.getByText('Hari jadi keluarga fiktif',{exact:true}).count(),0)
  assert.equal(await field('Judul').count(),0)
  await button('Pengingat').click()
  await page.getByText('Belum ada pengingat di ruang ini.').waitFor()
  await inspect('sprint07-pengingat-1440-gelap',1440,'dark')
  await picker.selectOption(a.id)
  await page.locator('.rk-agenda-head').getByText(a.label,{exact:true}).waitFor()
  await field('Judul').waitFor()
  assert.equal(await field('Judul').inputValue(),'Draf fiktif khusus Cemara')
  await button('Buang draf').click()
  await button('Buka Rapat keluarga terbaru').click()
  await button('Batalkan agenda').click()
  await button('Ya, hapus').click()
  await page.getByText('Agenda dibatalkan.',{exact:true}).waitFor()
  await page.getByText('Rapat keluarga terbaru',{exact:true}).waitFor({state:'hidden'})
  assert.deepEqual(problems,[])
  console.log('Chromium · login, CRUD, hari spesial, draf dan perpindahan keluarga, pengingat, 360/768/1440'+(axe?' · axe 0/4':''))
}finally{await browser.close()}
