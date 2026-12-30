import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dbOptions } from '../src/database'

test('semua jalur CLI dan runtime menolak target di luar _dev sebelum koneksi', () => {
  process.env.POSTGRES_DB = 'rk_live'
  assert.throws(() => dbOptions('owner'), /_dev/)
  assert.throws(() => dbOptions(), /_dev/)
  process.env.POSTGRES_DB = 'rk_review_dev'
  process.env.NODE_ENV = 'production'
  assert.throws(() => dbOptions('owner'), /_dev/)
  process.env.NODE_ENV = 'test'
  process.env.POSTGRES_USER = 'rk_app_owner'
  process.env.POSTGRES_PASSWORD = 'owner-fixture'
  process.env.RK_APP_USER = 'rk_app_owner'
  process.env.RK_APP_PASSWORD = 'runtime-fixture'
  assert.throws(() => dbOptions(),/terpisah/)
  process.env.RK_APP_USER = 'rk_app_test'
  process.env.RK_APP_PASSWORD = 'owner-fixture'
  assert.throws(() => dbOptions(),/terpisah/)
  process.env.RK_APP_PASSWORD = 'runtime-fixture'
  assert.deepEqual(dbOptions().migrations, [])
  assert.equal(dbOptions().synchronize, false)
  assert.equal(dbOptions('owner').migrations?.length, 18)
})

test('mode mock ditolak ketika proses API dimulai di produksi', async()=>{
  const {spawnSync}=await import('node:child_process')
  const result=spawnSync(process.execPath,['-e',"require('./dist/test-build/src/auth/oauth.service.js').oauthMode()"],{
    env:{...process.env,NODE_ENV:'production',RK_OAUTH_MODE:'mock'},encoding:'utf8'
  })
  assert.equal(result.status,1)
  assert.match(result.stderr,/Penyedia tiruan tidak boleh dipakai di produksi/)
})
