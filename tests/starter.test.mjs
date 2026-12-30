import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,copyFileSync,rmSync,writeFileSync} from 'node:fs'
import {parseEnv} from 'node:util'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
const read=p=>readFileSync(p,'utf8')
const json=p=>JSON.parse(read(p))
test('Dependensi lokal menunjuk paket workspace yang ada',()=>{
  const packages=['apps/web','apps/api','packages/contracts','packages/ui','packages/config'].map(p=>json(p+'/package.json'))
  const names=new Set(packages.map(p=>p.name))
  assert.equal(names.size,5)
  for(const p of packages){
    for(const [k,v] of Object.entries({...p.dependencies,...p.devDependencies})){
      if(v==='workspace:*')assert.ok(names.has(k),k)
    }
  }
})
test('env:init membuat sandi acak dan tidak menimpa konfigurasi',()=>{
  const dir=mkdtempSync(join(tmpdir(),'rumahkita-'))
  try{
    copyFileSync('.env.example',join(dir,'.env.example'))
    const init=()=>execFileSync(process.execPath,[resolve('scripts/env.mjs')],{cwd:dir})
    init()
    const env=read(join(dir,'.env'))
    assert.match(env,/POSTGRES_PASSWORD=[0-9a-f]{48}/)
    const settings=parseEnv(env)
    assert.match(settings.RK_APP_USER,/^rk_app_[0-9a-f]{16}$/)
    assert.match(settings.RK_APP_PASSWORD,/^[0-9a-f]{48}$/)
    assert.notEqual(settings.POSTGRES_PASSWORD,settings.RK_APP_PASSWORD)
    init()
    assert.equal(read(join(dir,'.env')),env)
  }finally{rmSync(dir,{recursive:true,force:true})}
})
test('env:init menambahkan login aplikasi sekali pada konfigurasi lama',()=>{
  const dir=mkdtempSync(join(tmpdir(),'rumahkita-'))
  try {
    copyFileSync('.env.example',join(dir,'.env.example'))
    const file=join(dir,'.env')
    const previous='POSTGRES_USER=legacy\nPOSTGRES_PASSWORD=local-fixture\nPOSTGRES_DB=legacy_dev'
    writeFileSync(file,previous)
    const init=()=>execFileSync(process.execPath,[resolve('scripts/env.mjs')],{cwd:dir})
    init()
    const updated=read(file)
    assert.ok(updated.startsWith(previous+'\n'))
    assert.match(parseEnv(updated).RK_APP_PASSWORD,/^[0-9a-f]{48}$/)
    init()
    assert.equal(read(file),updated)
  } finally { rmSync(dir,{recursive:true,force:true}) }
})
test('Kontrak tahap 10 lengkap dan operasi demo terpisah',()=>{
  const spec=json('docs/10/openapi.json')
  assert.equal(spec.tags.length,33)
  assert.equal(Object.keys(spec.paths).length,160)
  assert.equal(new Set(Object.values(spec.paths).flatMap(o=>Object.values(o).map(op=>op.operationId))).size,241)
  assert.ok(!spec.paths['/demo/guides'])
  const operations=Object.values(spec.paths).flatMap(path=>Object.values(path))
  assert.equal(operations.filter(op=>!op.security).length,229)
  assert.equal(operations.filter(op=>op['x-sprint']).length,108)
  assert.equal(operations.filter(op=>op.security?.length===0).length,10)
  for (const route of ['/auth/refresh','/auth/logout']) {
    assert.deepEqual(spec.paths[route].post.security,[{refreshSession:[],csrf:[]}])
  }
})
test('Migrasi dibungkus transaksi dan mencakup 48 tabel',()=>{
  const sql=read('database/migrations/001-initial.sql').trim()
  assert.ok(sql.startsWith('BEGIN;')&&sql.endsWith('COMMIT;'))
  assert.equal((sql.match(/CREATE TABLE /g)||[]).length,48)
  assert.ok(sql.includes('CREATE TABLE articles'))
  assert.match(read('apps/api/src/database.ts'),/synchronize:\s*false/)
})
test('Seed berulang tidak menimpa artikel yang ada',()=>{
  const sql=read('database/seeds/dev.sql')
  const keys=sql.match(/b3ab8101-b83e-4abd-931f-b488f700[0-9]{4}/g)
  assert.equal(new Set(keys).size,3)
  assert.ok(sql.includes('ON CONFLICT (id) DO NOTHING'))
})
test('Proxy lokal hanya meneruskan bootstrap, operasi aktif Sprint 02–06 dan penyedia uji',async()=>{
  const config=(await import('../apps/web/next.config.mjs')).default
  const urls=await config.rewrites()
  const active=Object.entries(json('docs/10/openapi.json').paths)
    .filter(([,methods])=>Object.values(methods).some(op=>['02','03','04','05','06','07'].includes(op['x-sprint'])))
    .map(([route])=>'/api/v1'+route.replace(/{(\w+)}/g,':$1'))
  assert.deepEqual(urls.map(r=>r.source).sort(),['/api/v1/health','/api/v1/demo/guides','/api/v1/mock-idp/:path*',...active].sort())
  urls.forEach(r=>assert.ok(r.destination.startsWith('http://127.0.0.1:')))
})
