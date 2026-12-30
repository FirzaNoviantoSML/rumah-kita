import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DataSource } from 'typeorm'
import { dbOptions } from '../dist/database.js'

// Tes hak database (utang teknis Sprint 04). Hanya membaca katalog dan mencoba panggilan yang harus ditolak.
// Semua percobaan berjalan dalam transaksi yang selalu dibatalkan. Tidak ada data yang dibuat.
const owner = await new DataSource(dbOptions('owner')).initialize()
const app = dbOptions().username
const sig = row => 'rk.' + row.name + '(' + row.args + ')'
const functions = await owner.query(`
  SELECT p.proname AS name, replace(oidvectortypes(p.proargtypes),' ','') AS args, p.prosecdef AS definer,
    pg_get_userbyid(p.proowner) AS owner, p.proconfig AS config,
    has_function_privilege($1,p.oid,'EXECUTE') AS app, has_function_privilege('public',p.oid,'EXECUTE') AS pub
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='rk'`, [app])
const byName = name => functions.filter(f => f.name === name)

async function asApp(sql, args = []) {
  const runner = owner.createQueryRunner()
  await runner.startTransaction()
  try {
    await runner.query('SET LOCAL ROLE "' + app + '"')
    return await runner.query(sql, args)
  } finally {
    await runner.rollbackTransaction()
    await runner.release()
  }
}
const denied = async (sql, args) => {
  await assert.rejects(() => asApp(sql, args), error => error.code === '42501', 'harus ditolak: ' + sql)
}
const allowed = new Set(['private_diary','diary_draft','private_mood','diary_sharing','diary_reflection',
  'vault_gate','session_account','family_action', 'family_list', 'child_action', 'child_list', 'pin_secret', 'pin_failed',
  'pin_start', 'pin_self', 'pin_change', 'conversion_request', 'conversion_verify'])

test('migrasi 007: fungsi trigger Owner memakai hak pemilik, jalur tetap dan tanpa EXECUTE untuk aplikasi', async () => {
  const [fn] = byName('require_family_owner')
  assert.ok(fn, 'fungsi ada')
  assert.equal(fn.definer, true)
  assert.deepEqual(fn.config, ['search_path=pg_catalog, rk, pg_temp'])
  assert.equal(fn.app, false)
  assert.equal(fn.pub, false)
  assert.notEqual(fn.owner, app)
  await denied('SELECT rk.require_family_owner()')
})

test('semua fungsi SECURITY DEFINER di skema rk memakai search_path tetap', () => {
  const definers = functions.filter(f => f.definer)
  assert.ok(definers.length >= 30, 'jumlah fungsi definer: ' + definers.length)
  for (const f of definers) {
    const path = (f.config ?? []).find(x => x.startsWith('search_path='))
    assert.ok(path, sig(f) + ' tanpa search_path')
    // Fungsi lama (migrasi 001) memakai pg_catalog, rk. Tidak ada yang memuat public atau mengosongkan pg_catalog.
    assert.match(path, /^search_path=pg_catalog, rk(, pg_temp)?$/, sig(f))
    // Semua fungsi yang dapat dipanggil aplikasi wajib menaruh pg_temp terakhir.
    if (f.app) assert.equal(path, 'search_path=pg_catalog, rk, pg_temp', sig(f))
  }
})

test('role aplikasi hanya memegang EXECUTE pada fungsi terdaftar dan tidak ada untuk PUBLIC', () => {
  assert.deepEqual(functions.filter(f => f.pub).map(sig), [], 'PUBLIC tidak boleh punya EXECUTE')
  const wrongly = functions.filter(f => f.app && !f.definer).map(sig)
  assert.deepEqual(wrongly, [], 'aplikasi memegang EXECUTE pada fungsi non-definer')
  const exposed = new Set(functions.filter(f => f.app).map(f => f.name))
  for (const name of allowed) assert.ok(exposed.has(name), name + ' harus dapat dipanggil aplikasi')
})

test('fungsi bantu dan fungsi dasar tidak dapat dipanggil langsung oleh aplikasi', async () => {
  for (const name of ['family_action_base', 'record_family', 'family_member', 'end_membership', 'expire_family',
    'is_adult', 'age_category', 'guardian_active', 'child_guarded', 'supervised', 'child_view', 'can_guard', 'finish_conversion', 'single_manager', 'guardian_level', 'conversion_enabled', 'require_adult_manager']) {
    for (const f of byName(name)) assert.equal(f.app, false, sig(f))
  }
  const dummy = '00000000-0000-4000-8000-000000000000'
  await denied('SELECT rk.family_action_base($1,$2,NULL,NULL,$3)', [dummy, 'detail', '{}'])
  await denied('SELECT rk.is_adult($1::date,$2)', ['2000-01-01', 'Asia/Jakarta'])
  await denied('SELECT rk.record_family($1,$1,$2,$3,$1)', [dummy, 'x', 'space'])
  await denied('SELECT rk.supervised($1)', [dummy])
})

test('aplikasi tidak punya hak tabel dan tidak dapat melewati fungsi', async () => {
  for (const sql of ['SELECT * FROM rk.members', 'SELECT * FROM rk.guardians', 'SELECT * FROM rk.identities',
    'SELECT * FROM rk.journals', 'INSERT INTO rk.accounts(profile_id,managed) VALUES(gen_random_uuid(),true)',
    'UPDATE rk.identities SET pin_failures=0', 'DELETE FROM rk.guardians']) await denied(sql)
  const [{ role }] = await asApp('SELECT current_user AS role')
  assert.equal(role, app)
  const [{ flags }] = await asApp(`SELECT rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls AS flags
    FROM pg_roles WHERE rolname=current_user`)
  assert.equal(flags, false)
})

test('fungsi yang boleh dipanggil menolak sesi tak dikenal tanpa membuka data', async () => {
  const dummy = '00000000-0000-4000-8000-000000000000'
  const [{ result }] = await asApp('SELECT rk.family_action($1,$2,NULL,NULL,$3) AS result', [dummy, 'detail', '{}'])
  assert.deepEqual(result, { error: 'session' })
  const [{ result: child }] = await asApp('SELECT rk.child_action($1,$2,NULL,NULL,$3) AS result', [dummy, 'detail', '{}'])
  assert.deepEqual(child, { error: 'session' })
  assert.deepEqual(await asApp('SELECT rk.pin_secret($1) AS digest', ['tidak-ada']), [{ digest: null }])
})

test('catatan lingkungan: pemilik migrasi dan batas pengujian', async () => {
  const [row] = await owner.query('SELECT rolsuper FROM pg_roles WHERE rolname=current_user')
  // Klaster uji memakai pemilik superuser. Pengujian dengan pemilik non-superuser dicatat di BACKLOG.
  console.log('# pemilik migrasi superuser:', row.rolsuper)
  assert.notEqual(dbOptions('owner').username, app)
})

test('akses diary yang belum terlindungi tidak aktif: aplikasi tidak dapat memanggil fungsi baca diary dan hanya operasi bertanda tangan', async () => {
  for (const name of ['read_journal', 'read_reflection', 'can_read_cash']) for (const f of byName(name)) assert.equal(f.app, false, sig(f))
  const dummy = '00000000-0000-4000-8000-000000000000'
  await denied('SELECT * FROM rk.read_journal($1)', [dummy])
  await denied('SELECT rk.read_reflection($1)', [dummy])
  await denied('SELECT * FROM rk.journals')
  await denied('SELECT * FROM rk.reflections')
  const { readFileSync } = await import('node:fs')
  const spec = JSON.parse(readFileSync(new URL('../../../docs/10/openapi.json', import.meta.url), 'utf8'))
  const active = Object.entries(spec.paths).flatMap(([path, ops]) =>
    Object.values(ops).filter(op=>op['x-sprint']&&/^RK-(08|09|14)/.test(op.tags[0])).map(op=>({path,op})))
  assert.equal(active.length,31)
  for(const {path,op} of active.filter(x=>!x.path.startsWith('/me/vault'))) {
    assert.ok(op.parameters?.some(p=>p.in==='header'&&p.name==='X-Vault-Proof'&&p.required),op.operationId)
  }
  assert.equal(active.some(x=>x.path.includes('/shared/moods')),false)
  for(const table of ['diary_drafts','private_moods','diary_recipient_keys','diary_audiences','diary_reader_keys','consents'])
    await denied('SELECT * FROM rk.'+table)
  await denied('SELECT * FROM rk.diary_recipient_candidates($1,$1)',[dummy])
  await denied('SELECT * FROM rk.vaults')
  await denied('SELECT * FROM rk.vault_sessions')
  await denied('SELECT * FROM rk.vault_access')
  await denied('SELECT * FROM rk.vault_challenges')
  await denied('SELECT rk.vault_use($1)',[dummy])
  await denied('SELECT rk.vault_record($1)',[dummy])
})

test.after(() => owner.destroy())
