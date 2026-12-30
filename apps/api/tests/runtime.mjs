import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { dbOptions } from '../dist/database.js'
import { openRuntime, verifyRuntime } from '../dist/runtime-role.js'
import { withSpaceTransaction } from '../dist/access.js'
import { DataSource } from 'typeorm'

test('login aplikasi menolak tabel mentah dan konteks transaksi tidak terbawa', async () => {
  const db = await openRuntime({...dbOptions(), extra:{max:1}})
  try {
    const [role] = await db.query('SELECT current_user AS name, pg_backend_pid() AS pid')
    assert.equal(role.name, dbOptions().username)
    await db.query('SELECT id,topic,title,body FROM rk.demo_guides LIMIT 3')
    for (const sql of [
      'SELECT 1 FROM rk.articles LIMIT 0',
      'SELECT 1 FROM rk.identities LIMIT 0',
      'SELECT 1 FROM rk.profiles LIMIT 0',
      'SELECT 1 FROM rk.sessions LIMIT 0',
      'SELECT 1 FROM rk.email_verifications LIMIT 0',
      'SELECT 1 FROM rk.journals LIMIT 0',
      'SELECT 1 FROM rk.drafts LIMIT 0', 'SELECT 1 FROM rk.ownership_transfers LIMIT 0',
      'SELECT 1 FROM rk.members LIMIT 0', 'SELECT 1 FROM rk.invites LIMIT 0',
      'SELECT rk.expire_family(NULL,true)', 'SELECT 1 FROM rk.audit_log LIMIT 0',
      'SELECT 1 FROM rk.reflections LIMIT 0',
      'SELECT rk.read_reflection(NULL)',
      'CREATE TABLE rk.permission_probe (id uuid)'
    ]) {
      await assert.rejects(db.transaction(async manager => {
        await manager.query(sql)
        // Force rollback even if a grant was accidentally added.
        throw Error('Role memiliki akses berlebih.')
      }), {code:'42501'})
    }

    const inspect = `SELECT pg_backend_pid() AS pid,
      nullif(current_setting('rk.space_id', true),'') AS space,
      nullif(current_setting('rk.profile_id', true),'') AS profile`
    for (const rollback of [false,true]) {
      const scope = {spaceId:randomUUID(), profileId:randomUUID(), memberId:randomUUID(),
        kind:'core', role:'member'}
      const operation = withSpaceTransaction(db, scope, async manager => {
        const [state] = await manager.query(inspect)
        assert.deepEqual(state,{pid:role.pid, space:scope.spaceId, profile:scope.profileId})
        if (rollback) throw Error('Rollback uji')
      })
      if (rollback) await assert.rejects(operation,/Rollback uji/)
      else await operation
      assert.deepEqual((await db.query(inspect))[0],{pid:role.pid, space:null, profile:null})
    }
  } finally {
    await db.destroy()
  }
})

test('pemilik migrasi ditolak sebagai runtime', async () => {
  const owner = await new DataSource(dbOptions('owner')).initialize()
  try { await assert.rejects(verifyRuntime(owner), /Hak role/) }
  finally { await owner.destroy() }
})
