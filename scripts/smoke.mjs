import {parseEnv} from 'node:util'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const port = process.env.API_PORT ?? parseEnv(readFileSync('.env','utf8')).API_PORT
const webPort = process.env.WEB_PORT ?? 3000
async function get(port, path){
  const r=await fetch('http://127.0.0.1:'+port+path,{signal:AbortSignal.timeout(30000)})
  assert.equal(r.status,200,path+' HTTP '+r.status)
  return r
}
for (const p of [port,webPort]){
  for (const path of ['/api/v1/me','/api/v1/guides']) {
    const result=await fetch('http://127.0.0.1:'+p+path,{signal:AbortSignal.timeout(10000)})
    assert.equal(result.status,path.endsWith('/me') ? 401 : 404, path)
    await result.body?.cancel()
  }
  const health=await (await get(p,'/api/v1/health')).json()
  assert.equal(health.database,'ready')
  const {items}=await (await get(p,'/api/v1/demo/guides')).json()
  assert.equal(items.length,3,'Jalankan pnpm db:seed di database demo')
  for(const row of items)assert.deepEqual(Object.keys(row).sort(),['body','id','title','topic'])
}
assert.match(await (await get(webPort,'/')).text(),/RumahKita/)
console.log('OK • Web, proxy, API, database, 3 panduan dan batas rute produk')
