// Dedicated localhost stack only. All identities are unique. No inbox deletion.
import {chromium,firefox,webkit} from 'playwright'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const mail=process.env.MAILPIT_URL
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(mail)||mail.endsWith(':8025'))throw Error('Gunakan Mailpit terisolasi.')
for(const engine of [chromium,firefox,webkit]){
  const browser=await engine.launch()
  try{
    const page=await browser.newPage()
    const errors=[]
    const canary='rkclosure-'+randomUUID()
    page.on('console',m=>{if(m.text().includes(canary))errors.push('log')})
    page.on('request',r=>{if((r.url()+(r.postData()??'')).includes(canary))errors.push('request')})
    page.on('pageerror',()=>errors.push('pageerror'))
    const email='vault-'+randomUUID()+'@example.test',password=randomUUID()
    const {request}=page
    const base=process.env.WEB_URL??'http://127.0.0.1:3000'
    await page.goto(base+'/masuk')
    const post=async(path,data)=>{
      const res=await request.post(base+'/api/v1/'+path,{data,headers:{origin:base}})
      assert.ok(res.ok(),path+' '+res.status())
      return res.json()
    }
    const pending=await post('auth/register',{email,password,confirmPassword:password,displayName:'Uji'})
    let code
    for(let n=0;n<40&&!code;n++){
      const [m]=(await (await request.get(mail+'/api/v1/search?query=to:'+email)).json()).messages
      if(m) code=/\b\d{6}\b/.exec((await (await request.get(mail+'/api/v1/message/'+m.ID)).json()).Text)?.[0]
      else await page.waitForTimeout(200)
    }
    const {accessToken}=await post('auth/verify',{email,...pending,code})
    const ts=createRequire(new URL('../apps/web/package.json',import.meta.url))('typescript')
    const source=readFileSync('apps/web/app/vault-client.ts','utf8')
    const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText
    await page.route('**/fixture-vault/*.js',async route=>{
      const file=new URL(route.request().url()).pathname.split('/').pop()
      if(!/^[\w.-]+\.js$/.test(file))return route.abort()
      const body=file==='client.js'?js.replace('@noble/hashes/argon2.js','./argon2.js'):readFileSync('apps/web/node_modules/@noble/hashes/'+file,'utf8')
      await route.fulfill({contentType:'text/javascript',body})
    })
    const result=await page.evaluate(async({accessToken,password,canary})=>{
      const client=await import('/fixture-vault/client.js')
      const secret=canary+crypto.randomUUID()
      const recovery=client.recoveryKey()
      const diary=canary+' catatan privat'
      const logs=[]
      const call=async(path,data,method='POST')=>{
        const res=await fetch('/api/v1/me/'+path,{method,body:JSON.stringify(data),headers:{authorization:'Bearer '+accessToken,'content-type':'application/json'}})
        const text=await res.text()
        if(!res.headers.get('cache-control')?.includes('no-store')||[recovery,secret,diary].some(s=>text.includes(s)))throw Error('response')
        logs.push(res.status)
        return text?JSON.parse(text):{}
      }
      const challenge=purpose=>call('vault',{purpose})
      await call('reauth',{password})
      await call('vault/create',await client.enroll(await challenge('create'),secret,recovery))
      const {proof,keys}=await client.unlock(await challenge('open'),secret)
      await call('vault/open',proof)
      const entryId=crypto.randomUUID()
      const encrypted=await client.encryptEntry(keys,entryId,1,diary)
      if(await client.decryptEntry(keys,entryId,1,encrypted)!==diary)throw Error('entry')
      const check=await client.sign(await challenge('check'),keys)
      await call('vault/check',check)
      await call('vault/check',check)
      await call('vault',undefined,'DELETE')
      await call('vault/check',await client.sign(await challenge('check'),keys))
      const storage=JSON.stringify([localStorage,sessionStorage,document.cookie,await caches.keys(),await indexedDB.databases()])
      if(storage.includes(canary)||storage.includes(recovery))throw Error('storage')
      return logs
    },{accessToken,password,canary})
    for(const path of (process.env.RK_VAULT_TEST_LOGS??'').split(':').filter(Boolean))
      assert.ok(!readFileSync(path,'utf8').includes(canary),'plaintext pada log')
    assert.deepEqual(result,[200,200,201,200,200,200,200,403,204,200,403])
    assert.deepEqual(errors,[])
    console.log(engine.name(),'Vault HTTP OK')
  }finally{await browser.close()}
}
