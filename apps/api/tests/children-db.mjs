import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { DataSource } from 'typeorm'
import { dbOptions } from '../dist/database.js'

// Pengujian database Sprint 05 (profil anak, wali, akun kelolaan). Semua data fiktif dan selalu dibatalkan.
// Pemanggilan fungsi memakai role aplikasi yang sebenarnya, fixture dibuat sebagai pemilik migrasi.
const owner = await new DataSource(dbOptions('owner')).initialize()
const app = dbOptions().username
const runner = owner.createQueryRunner()
const digest = tag => 'scrypt$131072$8$1$' + tag.repeat(32).slice(0, 32) + '$' + tag.repeat(128).slice(0, 128)
const tag = randomUUID().slice(0, 8)
const NAME1 = 'adik.' + tag, NAME2 = 'baru.' + tag, NAME3 = 'roll.' + tag
const DN = 'Adik Uji ' + tag
const A = digest('a'), B = digest('b'), C = digest('c')
const years = (n, extraDays = 0) => owner.query(`SELECT to_char(((clock_timestamp() AT TIME ZONE 'Asia/Jakarta')::date - make_interval(years=>$1))::date + $2::int,'YYYY-MM-DD') AS d`,
  [n, extraDays]).then(r => r[0].d)

let savepoint = 0
const q = (sql, args) => runner.query(sql, args)
async function act(sid, fn, expect) {
  // Setiap panggilan berjalan sebagai role aplikasi dan berada di savepoint sendiri.
  const name = 'sp' + ++savepoint
  await q('SAVEPOINT ' + name)
  await q('SET LOCAL ROLE "' + app + '"')
  try { return await fn() } finally { await q('RESET ROLE').catch(() => {}); await q('RELEASE SAVEPOINT ' + name).catch(() => {}) }
}
const call = (fn, sid, op, fid, target, data = {}) => act(sid, async () =>
  (await q('SELECT rk.' + fn + '($1,$2,$3,$4,$5) AS r', [sid, op, fid ?? null, target ?? null, JSON.stringify(data)]))[0].r)
const family = (sid, op, fid, target, data) => call('family_action', sid, op, fid, target, data)
const child = (sid, op, fid, target, data) => call('child_action', sid, op, fid, target, data)
const list = (sid, fid) => act(sid, async () => (await q('SELECT item FROM rk.child_list($1,$2)', [sid, fid])).map(r => r.item))
const state = sid => act(sid, async () => q('SELECT * FROM rk.auth_state($1,NULL,NULL)', [sid]))
const pinSecret = name => act(null, async () => (await q('SELECT rk.pin_secret($1) AS d', [name]))[0].d)
const pinFail = name => act(null, () => q('SELECT rk.pin_failed($1)', [name]))
const pinStart = (name, d) => act(null, () => q('SELECT * FROM rk.pin_start($1,$2,$3,$4)', [name, d, randomUUID(), randomUUID()]))
const reauth = sid => q('UPDATE rk.sessions SET reauth_at=clock_timestamp() WHERE id=$1', [sid])

async function user(name, { born = '1985-05-05', managed = false } = {}) {
  const [profile] = await q(`INSERT INTO rk.profiles(display_name,born_on,layout,onboarding_completed_at)
    VALUES($1,$2,'adult',now()) RETURNING id`, [name, born])
  const [account] = await q('INSERT INTO rk.accounts(profile_id,managed) VALUES($1,$2) RETURNING id', [profile.id, managed])
  await q(`INSERT INTO rk.identities(account_id,provider,subject,secret_hash,verified_at)
    VALUES($1,'email',$2,'x',now())`, [account.id, 'rk05-' + randomUUID() + '@example.test'])
  const [space] = await q(`INSERT INTO rk.spaces(personal_owner,kind,label) VALUES($1,'personal','Ruang pribadi') RETURNING id`, [profile.id])
  await q(`INSERT INTO rk.members(space_id,profile_id,role) VALUES($1,$2,'owner')`, [space.id, profile.id])
  const [session] = await q(`INSERT INTO rk.sessions(account_id,token_hash,csrf_hash,expires_at,via)
    VALUES($1,$2,$3,now()+interval '1 day','email') RETURNING id`, [account.id, randomUUID(), randomUUID()])
  return { pid: profile.id, aid: account.id, sid: session.id, name }
}
async function join(fid, who, role = 'member') {
  const [m] = await q('INSERT INTO rk.members(space_id,profile_id,role) VALUES($1,$2,$3) RETURNING id', [fid, who.pid, role])
  return m.id
}
async function makeFamily(boss, kind = 'core') {
  const result = await family(boss.sid, 'create', null, null, { kind, label: 'Keluarga Uji', zone: 'Asia/Jakarta' })
  assert.ok(result.id, JSON.stringify(result))
  return result.id
}
// Wali sah: yang bersangkutan mengajukan, pihak lain menyetujui (D-34).
async function vouch(childId, who) {
  const other = who === ibu ? ayah : ibu
  const gid = who === ibu ? mIbu : mAyah
  await reauth(who.sid); await reauth(other.sid)
  const request = await child(who.sid, 'guard', fid, childId, { guardianId: gid, confirmed: true, setsAge: false })
  assert.deepEqual(request, {}, 'pengajuan: ' + JSON.stringify(request))
  return child(other.sid, 'approveGuard', fid, childId, { guardianId: gid, confirmed: true, setsAge: false })
}
const readers = async (journalId, who) => {
  await q(`SELECT set_config('rk.profile_id',$1,true), set_config('rk.space_id','',true)`, [who])
  return (await q('SELECT * FROM rk.read_journal($1)', [journalId])).length
}

await q('BEGIN')
test.after(async () => { await q('ROLLBACK').catch(() => {}); await runner.release(); await owner.destroy() })

// Satu keluarga inti dengan Owner (ibu), Admin (ayah), Member (kakek) dan satu keluarga lain.
const ibu = await user('Ibu Uji'), ayah = await user('Ayah Uji'), kakek = await user('Kakek Uji', { born: '1955-01-01' })
const asing = await user('Wali Asing')
const fid = await makeFamily(ibu)
const mIbu = (await q('SELECT id FROM rk.members WHERE space_id=$1 AND profile_id=$2', [fid, ibu.pid]))[0].id
const mAyah = await join(fid, ayah, 'admin'), mKakek = await join(fid, kakek)
const ext = await makeFamily(ibu, 'extended')
await join(ext, ayah, 'admin')
const lain = await makeFamily(asing)
await Promise.all([ibu, ayah, kakek, asing].map(u => reauth(u.sid)))

const adik = await child(ibu.sid, 'create', fid, null, { displayName: '  ' + DN + ' ', bornOn: await years(9) })
const tanpaTanggal = await child(ibu.sid, 'create', fid, null, { displayName: 'Tanpa Tanggal' })

test('profil tanpa login: dibuat Owner atau Admin dengan tanggal lahir opsional', async () => {
  assert.equal(adik.displayName, DN)
  assert.equal(adik.accountState, 'profileOnly')
  assert.equal(adik.ageCategory, 'child')
  assert.equal(adik.supervised, false)
  assert.equal(adik.bornOn, undefined, 'Owner bukan wali tidak melihat tanggal lahir')
  assert.equal(adik.username, undefined)
  assert.deepEqual(adik.permissions, ['view', 'editName', 'guardians'])
  assert.equal(tanpaTanggal.ageCategory, 'unknown')
  const [row] = await q(`SELECT (SELECT count(*) FROM rk.accounts a WHERE a.profile_id=m.profile_id)::int AS accounts,
    (SELECT count(*) FROM rk.sessions s JOIN rk.accounts a ON a.id=s.account_id WHERE a.profile_id=m.profile_id)::int AS sessions
    FROM rk.members m WHERE m.id=$1`, [adik.id])
  assert.deepEqual(row, { accounts: 0, sessions: 0 })
  const byAdmin = await child(ayah.sid, 'create', fid, null, { displayName: 'Adik Ayah', bornOn: await years(3) })
  assert.equal(byAdmin.accountState, 'profileOnly')
  assert.deepEqual(await child(kakek.sid, 'create', fid, null, { displayName: 'X' }), { error: 'denied' })
  assert.deepEqual(await child(ibu.sid, 'create', fid, null, { displayName: ' ' }), { error: 'input' })
  assert.deepEqual(await child(ibu.sid, 'create', fid, null, { displayName: 'Dewasa', bornOn: await years(18) }), { error: 'input' })
  assert.deepEqual(await child(ibu.sid, 'create', fid, null, { displayName: 'Besok', bornOn: await years(0, 1) }), { error: 'input' })
  assert.deepEqual(await child(ibu.sid, 'create', fid, null, { displayName: 'Lahir', bornOn: 'bukan-tanggal' }), { error: 'input' })
  assert.deepEqual(await child(ibu.sid, 'create', ext + '', null, { displayName: 'Keluarga besar', layout: 'dewasa' }), { error: 'input' })
})

test('hubungan keluarga dan peran tidak memberi status wali', async () => {
  // Owner dan Admin yang bukan wali tidak dapat mengelola akun anak. Anggota biasa tidak tahu anak itu ada.
  const born = await years(9)
  for (const who of [ibu, ayah]) {
    for (const [op, data] of [['activate', { username: NAME1, digest: A }], ['resetPin', { digest: B }], ['disable', {}],
      ['update', { bornOn: born }]]) {
      assert.deepEqual(await child(who.sid, op, fid, adik.id, data), { error: 'denied' }, who.name + ' ' + op)
    }
  }
  assert.deepEqual(await child(kakek.sid, 'detail', fid, adik.id), { error: 'missing' })
  assert.deepEqual(await list(kakek.sid, fid), [], 'anggota biasa tidak melihat daftar anak')
  assert.deepEqual(await child(asing.sid, 'detail', fid, adik.id), { error: 'missing' }, 'bukan anggota keluarga')
  assert.deepEqual(await child(asing.sid, 'detail', lain, adik.id), { error: 'missing' }, 'anggota lain, ID dari keluarga lain')
  assert.equal((await list(ibu.sid, fid)).length, 3)
  assert.deepEqual(await list(asing.sid, fid), [{ error: 'missing' }])
})

test('wali: pengajuan dan persetujuan dua pihak (D-34), verifikasi ulang dan calon yang sah', async () => {
  const ask = (who, id, data) => child(who.sid, 'guard', fid, id, data)
  const approve = (who, id, data) => child(who.sid, 'approveGuard', fid, id, data)
  const ok = { confirmed: true, setsAge: false }
  assert.deepEqual(await ask(kakek, adik.id, { guardianId: mKakek, ...ok }), { error: 'missing' }, 'anggota biasa tidak tahu')
  await q('UPDATE rk.sessions SET reauth_at=NULL WHERE id=$1', [ibu.sid])
  assert.deepEqual(await ask(ibu, adik.id, { guardianId: mIbu, ...ok }), { error: 'reauth' })
  assert.deepEqual(await approve(ibu, adik.id, { guardianId: mAyah, ...ok }), { error: 'reauth' })
  await reauth(ibu.sid)
  assert.deepEqual(await ask(ibu, adik.id, { guardianId: mIbu, setsAge: false }), { error: 'input' }, 'tanpa pengakuan')
  assert.deepEqual(await ask(ibu, adik.id, { guardianId: mIbu, confirmed: true, setsAge: true }), { error: 'input' }, 'setsAge belum diputuskan (D-12)')
  assert.deepEqual(await ask(ibu, adik.id, { guardianId: tanpaTanggal.id, ...ok }), { error: 'missing' }, 'anak tidak dapat menjadi wali')
  assert.deepEqual(await ask(ibu, adik.id, { guardianId: randomUUID(), ...ok }), { error: 'missing' })
  const tanpaLahir = await user('Calon Tanpa Lahir', { born: null })
  const mTanpa = await join(fid, tanpaLahir)
  assert.deepEqual(await ask(ibu, adik.id, { guardianId: mTanpa, ...ok }), { error: 'input' }, 'calon tanpa tanggal lahir dewasa')
  // Owner dan Admin boleh mengajukan dirinya. Persetujuan harus dari pihak lain.
  assert.deepEqual(await ask(ayah, adik.id, { guardianId: mAyah, ...ok }), {})
  assert.deepEqual(await ask(ayah, adik.id, { guardianId: mAyah, ...ok }), {}, 'idempoten')
  let view = await child(ibu.sid, 'detail', fid, adik.id)
  assert.equal(view.supervised, false, 'pengajuan belum memberi wewenang')
  assert.deepEqual(view.guardians.map(g => [g.id, g.status, g.canApprove]), [[mAyah, 'pending', true]])
  assert.equal((await child(ayah.sid, 'detail', fid, adik.id)).guardians[0].canApprove, false)
  assert.deepEqual(await approve(ayah, adik.id, { guardianId: mAyah, ...ok }), { error: 'denied' }, 'Admin menyetujui dirinya')
  assert.deepEqual(await child(ayah.sid, 'activate', fid, adik.id, { username: NAME1, digest: A }), { error: 'denied' }, 'pending bukan wali')
  assert.deepEqual(await approve(kakek, adik.id, { guardianId: mAyah, ...ok }), { error: 'missing' })
  assert.deepEqual(await approve(ibu, adik.id, { guardianId: mAyah, confirmed: false }), { error: 'input' })
  assert.deepEqual(await approve(ibu, adik.id, { guardianId: mAyah, ...ok }), {})
  assert.deepEqual(await approve(ibu, adik.id, { guardianId: mAyah, ...ok }), {}, 'idempoten')
  view = await child(ayah.sid, 'detail', fid, adik.id)
  assert.equal(view.guardians.length, 1)
  assert.equal(view.guardians[0].status, 'verified')
  assert.equal(view.supervised, true)
  assert.equal(view.bornOn, await years(9), 'wali sah melihat tanggal lahir')
  assert.deepEqual(view.permissions, ['view', 'editName', 'guardians', 'editBirthDate', 'account'])
  assert.equal((await child(ibu.sid, 'detail', fid, adik.id)).bornOn, undefined, 'Owner non-wali tetap tidak melihat tanggal lahir')
  // Owner mengajukan dirinya, tidak dapat menyetujui sendiri. Admin menyetujui.
  const solo = await child(ibu.sid, 'create', fid, null, { displayName: 'Anak Solo ' + tag, bornOn: await years(4) })
  assert.deepEqual(await ask(ibu, solo.id, { guardianId: mIbu, ...ok }), {})
  assert.deepEqual(await approve(ibu, solo.id, { guardianId: mIbu, ...ok }), { error: 'denied' }, 'Owner menyetujui dirinya')
  assert.deepEqual(await approve(ayah, solo.id, { guardianId: mIbu, ...ok }), {})
  // Pengaju tidak menyetujui pengajuannya sendiri dan calon tidak menyetujui dirinya: tidak ada pihak ketiga, tetap menunggu.
  const stuck = await child(ibu.sid, 'create', fid, null, { displayName: 'Anak Menunggu ' + tag, bornOn: await years(4) })
  assert.deepEqual(await ask(ibu, stuck.id, { guardianId: mAyah, ...ok }), {})
  assert.deepEqual(await approve(ibu, stuck.id, { guardianId: mAyah, ...ok }), { error: 'denied' }, 'pengaju')
  assert.deepEqual(await approve(ayah, stuck.id, { guardianId: mAyah, ...ok }), { error: 'denied' }, 'calon')
  assert.equal((await child(ibu.sid, 'detail', fid, stuck.id)).supervised, false)
  // Constraint database menolak persetujuan oleh pengaju atau calon walau fungsi dilewati.
  await q('SAVEPOINT dua')
  await assert.rejects(() => q('UPDATE rk.guardians SET verified_at=now(),verified_by=requested_by WHERE child_id=$1', [stuck.id]), { code: '23514' })
  await q('ROLLBACK TO SAVEPOINT dua')
  await q('SAVEPOINT dua')
  await assert.rejects(() => q('UPDATE rk.guardians SET verified_at=now(),verified_by=guardian_id WHERE child_id=$1', [stuck.id]), { code: '23514' })
  await q('ROLLBACK TO SAVEPOINT dua')
  assert.equal((await q('SELECT count(*)::int n FROM rk.guardians WHERE child_id=$1 AND ended_at IS NULL', [adik.id]))[0].n, 1, 'tidak ada baris wali ganda')
  // Pengajuan dapat dibatalkan pengelola.
  assert.deepEqual(await child(ibu.sid, 'unguard', fid, stuck.id, { guardianId: mAyah }), {})
  assert.deepEqual(await child(ibu.sid, 'unguard', fid, stuck.id, { guardianId: mAyah }), { error: 'missing' })
})

test('aktivasi akun kelolaan: hanya wali sah, keluarga inti, PIN hash, tanpa duplikasi', async () => {
  const data = { username: NAME1.toUpperCase(), digest: A }
  assert.deepEqual(await child(ibu.sid, 'activate', fid, adik.id, data), { error: 'denied' }, 'Owner bukan wali')
  await q('UPDATE rk.sessions SET reauth_at=NULL WHERE id=$1', [ayah.sid])
  assert.deepEqual(await child(ayah.sid, 'activate', fid, adik.id, data), { error: 'reauth' })
  await reauth(ayah.sid)
  assert.deepEqual(await child(ayah.sid, 'activate', fid, adik.id, { ...data, digest: 'plaintext-pin' }), { error: 'input' }, 'bukan hash')
  assert.deepEqual(await child(ayah.sid, 'activate', fid, adik.id, { ...data, username: 'a b' }), { error: 'input' })
  // Tanggal lahir tidak diketahui: wali boleh ditunjuk, tetapi akun kelolaan tidak dapat diaktifkan sebelum tanggal diisi.
  assert.deepEqual(await vouch(tanpaTanggal.id, ayah), {})
  assert.deepEqual(await child(ayah.sid, 'activate', fid, tanpaTanggal.id, { username: 'tanpa.tanggal', digest: A }), { error: 'input' })
  assert.equal((await child(ayah.sid, 'update', fid, tanpaTanggal.id, { bornOn: await years(5) })).ageCategory, 'child')
  const view = await child(ayah.sid, 'activate', fid, adik.id, data)
  assert.equal(view.accountState, 'managed')
  assert.equal(view.username, NAME1)
  assert.equal(view.pinChangeRequired, true)
  const [row] = await q(`SELECT a.managed, i.provider, i.subject, i.secret_hash, i.verified_at IS NOT NULL AS verified,
    (SELECT count(*) FROM rk.spaces s WHERE s.personal_owner=a.profile_id)::int AS personal,
    (SELECT onboarding_completed_at IS NOT NULL FROM rk.profiles WHERE id=a.profile_id) AS onboarded
    FROM rk.accounts a JOIN rk.identities i ON i.account_id=a.id
    JOIN rk.members m ON m.profile_id=a.profile_id WHERE m.id=$1`, [adik.id])
  assert.deepEqual(row, { managed: true, provider: 'username', subject: NAME1, secret_hash: A, verified: true, personal: 1, onboarded: true })
  assert.deepEqual(await child(ayah.sid, 'activate', fid, adik.id, { username: 'lain.nama', digest: B }), { error: 'conflict' }, 'aktivasi kedua')
  const [{ profiles }] = await q('SELECT count(*)::int profiles FROM rk.profiles WHERE display_name=$1', [DN])
  assert.equal(profiles, 1, 'tidak ada profil ganda')
  // Keluarga besar tidak boleh mengaktifkan akun kelolaan.
  const extChild = await child(ibu.sid, 'create', ext, null, { displayName: 'Anak Besar', bornOn: await years(7) })
  assert.deepEqual(await child(ibu.sid, 'activate', ext, extChild.id, { username: 'anak.besar', digest: A }), { error: 'denied' })
})

test('username unik dan penolakan tidak mengubah data lain', async () => {
  const other = await child(ibu.sid, 'create', fid, null, { displayName: 'Kakak Uji', bornOn: await years(12) })
  await vouch(other.id, ayah)
  assert.deepEqual(await child(ayah.sid, 'activate', fid, other.id, { username: NAME1.toUpperCase(), digest: B }), { error: 'taken' })
  const [{ n }] = await q(`SELECT count(*)::int n FROM rk.accounts a JOIN rk.members m ON m.profile_id=a.profile_id WHERE m.id=$1`, [other.id])
  assert.equal(n, 0, 'username bentrok tidak meninggalkan akun setengah jadi')
})

test('login PIN: benar, salah, kunci setelah lima kegagalan dan pemulihan setelah kunci berakhir', async () => {
  assert.equal(await pinSecret(NAME1), A)
  assert.equal(await pinSecret('tidak.ada'), null)
  assert.equal((await pinStart(NAME1, B)).length, 0, 'hash salah')
  const [first] = await pinStart(NAME1, A)
  assert.ok(first.sessionId)
  assert.equal((await state(first.sessionId)).length, 1)
  const me = await act(null, async () => (await q('SELECT rk.auth_me($1) AS me', [first.sessionId]))[0].me)
  assert.equal(me.accountKind, 'managed'); assert.equal(me.pinChangeRequired, true)
  for (let i = 0; i < 4; i++) await pinFail(NAME1)
  assert.equal(await pinSecret(NAME1), A, 'empat kegagalan belum mengunci')
  await pinFail(NAME1)
  assert.equal(await pinSecret(NAME1), null, 'lima kegagalan mengunci')
  assert.equal((await pinStart(NAME1, A)).length, 0, 'PIN benar saat terkunci tetap ditolak')
  await q(`UPDATE rk.identities SET pin_locked_until=clock_timestamp()-interval '1 second' WHERE subject='${NAME1}'`)
  assert.equal(await pinSecret(NAME1), A)
  assert.equal((await pinStart(NAME1, A)).length, 1)
  const [{ f }] = await q(`SELECT pin_failures f FROM rk.identities WHERE subject='${NAME1}'`)
  assert.equal(f, 0, 'berhasil mengatur ulang hitungan')
  // Tanpa wali atau PIN lama, sesi berjenis email untuk akun kelolaan tidak sah.
  const [{ aid }] = await q(`SELECT a.id aid FROM rk.accounts a JOIN rk.members m ON m.profile_id=a.profile_id WHERE m.id=$1`, [adik.id])
  const [{ id: strange }] = await q(`INSERT INTO rk.sessions(account_id,token_hash,csrf_hash,expires_at,via) VALUES($1,$2,$3,now()+interval '1 day','email') RETURNING id`,
    [aid, randomUUID(), randomUUID()])
  assert.equal((await state(strange)).length, 0)
})

test('akun kelolaan tidak dapat membuat, bergabung, mengelola atau keluar dari keluarga', async () => {
  const [session] = await pinStart(NAME1, A)
  const sid = session.sessionId
  assert.equal((await family(sid, 'detail', fid)).id, fid, 'dapat melihat keluarganya')
  for (const op of ['create', 'join', 'close', 'leave', 'edit', 'issue', 'role', 'transfer', 'archive', 'decide', 'remove'])
    assert.deepEqual(await family(sid, op, fid, mAyah, { kind: 'core', label: 'X', zone: 'Asia/Jakarta', hash: 'x', role: 'admin' }), { error: 'denied' }, op)
  for (const op of ['create', 'detail', 'update', 'guard', 'activate', 'resetPin'])
    assert.deepEqual(await child(sid, op, fid, adik.id, { displayName: 'X', guardianId: mAyah }), { error: 'denied' }, op)
  assert.deepEqual(await act(sid, async () => (await q('SELECT item FROM rk.child_list($1,$2)', [sid, fid])).map(r => r.item)), [{ error: 'missing' }])
  assert.deepEqual(await family(ibu.sid, 'role', fid, adik.id, { role: 'admin' }), { error: 'input' }, 'profil anak tidak menjadi Admin')
  await assert.rejects(() => q(`SAVEPOINT x`).then(() => q('UPDATE rk.members SET role=$2 WHERE id=$1', [adik.id, 'admin'])), { code: '23514' })
  await q('ROLLBACK TO SAVEPOINT x')
})

test('reset PIN: hanya wali sah, sesi anak berakhir, kunci dibuka dan wali tidak mendapat sesi', async () => {
  const [session] = await pinStart(NAME1, A)
  assert.deepEqual(await child(ibu.sid, 'resetPin', fid, adik.id, { digest: B }), { error: 'denied' })
  assert.deepEqual(await child(asing.sid, 'resetPin', fid, adik.id, { digest: B }), { error: 'missing' })
  assert.deepEqual(await child(asing.sid, 'resetPin', lain, adik.id, { digest: B }), { error: 'missing' }, 'wali keluarga lain')
  await q('UPDATE rk.sessions SET reauth_at=NULL WHERE id=$1', [ayah.sid])
  assert.deepEqual(await child(ayah.sid, 'resetPin', fid, adik.id, { digest: B }), { error: 'reauth' })
  await reauth(ayah.sid)
  await q(`UPDATE rk.identities SET pin_locked_until=clock_timestamp()+interval '10 minutes',pin_failures=3 WHERE subject='${NAME1}'`)
  const before = (await q('SELECT count(*)::int n FROM rk.sessions WHERE account_id=(SELECT id FROM rk.accounts WHERE profile_id=(SELECT profile_id FROM rk.members WHERE id=$1)) AND revoked_at IS NULL', [adik.id]))[0].n
  assert.ok(before >= 1)
  const view = await child(ayah.sid, 'resetPin', fid, adik.id, { digest: B })
  assert.equal(view.pinChangeRequired, true)
  assert.equal((await state(session.sessionId)).length, 0, 'sesi lama anak berakhir')
  assert.equal(await pinSecret(NAME1), B)
  assert.equal((await pinStart(NAME1, A)).length, 0, 'PIN lama tidak berlaku')
  assert.equal((await pinStart(NAME1, B)).length, 1)
  const [{ n }] = await q('SELECT count(*)::int n FROM rk.sessions s JOIN rk.accounts a ON a.id=s.account_id WHERE a.profile_id=$1 AND s.revoked_at IS NULL', [ayah.pid])
  assert.equal(n, 1, 'wali tetap hanya memiliki sesinya sendiri')
  const [{ c }] = await q(`SELECT count(*)::int c FROM rk.audit_log WHERE space_id=$1 AND action='account.pin_reset'`, [fid])
  assert.equal(c, 1)
  const [audit] = await q(`SELECT action,object_type FROM rk.audit_log WHERE space_id=$1 AND action='account.pin_reset'`, [fid])
  assert.deepEqual(audit, { action: 'account.pin_reset', object_type: 'member' })
})

test('ganti PIN sendiri memerlukan hash lama yang sama dan mencabut sesi lain', async () => {
  const [one] = await pinStart(NAME1, B), [two] = await pinStart(NAME1, B)
  const me = await act(one.sessionId, async () => (await q('SELECT * FROM rk.pin_self($1)', [one.sessionId]))[0])
  assert.deepEqual(me, { digest: B, uname: NAME1, locked: false })
  const change = (old, next) => act(one.sessionId, async () => (await q('SELECT rk.pin_change($1,$2,$3) AS r', [one.sessionId, old, next]))[0].r)
  assert.equal(await change(A, C), 'stale')
  assert.equal(await change(B, 'plaintext'), 'input')
  assert.equal(await change(B, C), 'ok')
  assert.equal(await pinSecret(NAME1), C)
  assert.equal((await state(two.sessionId)).length, 0)
  assert.equal((await state(one.sessionId)).length, 1)
  const [{ required }] = await q(`SELECT pin_change_required required FROM rk.identities WHERE subject='${NAME1}'`)
  assert.equal(required, false)
})

test('privasi: wali, Owner dan Admin tidak membaca diary privat anak', async () => {
  const [{ pid }] = await q('SELECT profile_id pid FROM rk.members WHERE id=$1', [adik.id])
  const [{ id: journal }] = await q(`INSERT INTO rk.journals(author_id,kind,local_day,body_cipher) VALUES($1,'diary',current_date,'\\x66696b7469'::bytea) RETURNING id`, [pid])
  assert.equal(await readers(journal, pid), 0, '012 memblokir akses kelolaan')
  for (const who of [ayah, ibu, kakek, asing]) assert.equal(await readers(journal, who.pid), 0, who.name)
  // Reset PIN, perubahan peran dan penunjukan wali tidak mengubah hal itu.
  await child(ayah.sid, 'resetPin', fid, adik.id, { digest: A })
  for (const who of [ayah, ibu]) assert.equal(await readers(journal, who.pid), 0, who.name + ' setelah reset')
  // Respons pengelolaan tidak memuat satu pun kolom jurnal, kesehatan atau dokumen.
  const view = JSON.stringify(await child(ayah.sid, 'detail', fid, adik.id))
  assert.doesNotMatch(view, /journal|diary|health|document|drive|body_cipher/i)
  await q(`SELECT set_config('rk.profile_id','',true)`)
})

test('usia dihitung dari tanggal lahir: sehari sebelum dan tepat pada ulang tahun ke-18', async () => {
  const isAdult = async born => (await q(`SELECT rk.is_adult($1::date,'Asia/Jakarta') AS v`, [born]))[0].v
  assert.equal(await isAdult(await years(18, 1)), false, 'sehari sebelum')
  assert.equal(await isAdult(await years(18, 0)), true, 'tepat pada hari ulang tahun')
  assert.equal(await isAdult(await years(18, -1)), true)
  assert.equal(await isAdult(null), false, 'tanggal lahir tidak diketahui')
  assert.deepEqual((await q(`SELECT rk.age_category(NULL,'UTC') a, rk.age_category(current_date,'UTC') b`))[0], { a: 'unknown', b: 'child' })
  // Zona waktu menentukan tanggal setempat.
  const [{ ahead, behind }] = await q(`SELECT (clock_timestamp() AT TIME ZONE 'Pacific/Kiritimati')::date AS ahead,
    (clock_timestamp() AT TIME ZONE 'Pacific/Pago_Pago')::date AS behind`)
  assert.ok(ahead >= behind)
})

test('anak berusia 18: wali kehilangan wewenang pengelolaan dan login tetap berlaku tanpa wali', async () => {
  const [{ pid }] = await q('SELECT profile_id pid FROM rk.members WHERE id=$1', [adik.id])
  await q('UPDATE rk.profiles SET born_on=$2 WHERE id=$1', [pid, await years(18)])
  const view = await child(ayah.sid, 'detail', fid, adik.id)
  assert.equal(view.ageCategory, 'adult')
  assert.deepEqual(view.permissions, ['view', 'guardians'], 'wali hanya melihat setelah 18 tahun, pengelola masih dapat mengakhiri hubungan')
  for (const [op, data] of [['resetPin', { digest: B }], ['disable', {}], ['update', { displayName: 'Baru' }]])
    assert.deepEqual(await child(ayah.sid, op, fid, adik.id, data), { error: 'denied' }, op)
  assert.deepEqual(await child(ibu.sid, 'update', fid, adik.id, { displayName: 'Baru' }), { error: 'denied' })
  await q(`UPDATE rk.guardians SET ended_at=now() WHERE child_id=$1`, [adik.id])
  assert.equal((await pinStart(NAME1, A)).length, 1, 'orang dewasa tetap dapat masuk tanpa wali')
  await q('UPDATE rk.profiles SET born_on=$2 WHERE id=$1', [pid, await years(9)])
  assert.equal((await pinStart(NAME1, A)).length, 0, 'kembali ke usia anak tanpa wali: ditolak')
  await vouch(adik.id, ayah)
  assert.equal((await pinStart(NAME1, A)).length, 1)
})

test('mencabut status wali mengakhiri sesi anak dan Admin tidak dapat mencabut wali Owner', async () => {
  const mIbu = (await q('SELECT id FROM rk.members WHERE space_id=$1 AND profile_id=$2', [fid, ibu.pid]))[0].id
  const [session] = await pinStart(NAME1, A)
  assert.deepEqual(await vouch(adik.id, ibu), {}, 'Owner mengajukan dirinya, Admin menyetujui')
  assert.deepEqual(await child(ayah.sid, 'unguard', fid, adik.id, { guardianId: mIbu }), { error: 'denied' }, 'Admin mencabut wali Owner')
  assert.deepEqual(await child(kakek.sid, 'unguard', fid, adik.id, { guardianId: mAyah }), { error: 'missing' })
  assert.deepEqual(await child(ibu.sid, 'unguard', fid, adik.id, { guardianId: mAyah }), {})
  assert.equal((await state(session.sessionId)).length, 1, 'masih ada wali lain')
  assert.deepEqual(await child(ibu.sid, 'unguard', fid, adik.id, { guardianId: mIbu }), {})
  assert.equal((await state(session.sessionId)).length, 0, 'tanpa wali sah, sesi anak berakhir')
  assert.equal(await pinSecret(NAME1), null)
  assert.deepEqual(await child(ibu.sid, 'unguard', fid, adik.id, { guardianId: mIbu }), { error: 'missing' })
  await vouch(adik.id, ayah)
})

test('menonaktifkan lalu mengaktifkan kembali mempertahankan profil, ruang pribadi, keanggotaan dan jurnal', async () => {
  const [{ pid }] = await q('SELECT profile_id pid FROM rk.members WHERE id=$1', [adik.id])
  const personal = (await q('SELECT id FROM rk.spaces WHERE personal_owner=$1', [pid]))[0].id
  const [{ id: journal }] = await q(`INSERT INTO rk.journals(author_id,kind,local_day,body_cipher) VALUES($1,'diary',current_date,'\\x6b6563696c'::bytea) RETURNING id`, [pid])
  const [session] = await pinStart(NAME1, A)
  assert.deepEqual(await child(ibu.sid, 'disable', fid, adik.id), { error: 'denied' }, 'Owner bukan wali')
  const off = await child(ayah.sid, 'disable', fid, adik.id)
  assert.equal(off.accountState, 'profileOnly')
  assert.equal((await state(session.sessionId)).length, 0)
  assert.equal(await pinSecret(NAME1), null)
  assert.equal((await pinStart(NAME1, A)).length, 0)
  assert.deepEqual(await child(ayah.sid, 'resetPin', fid, adik.id, { digest: B }), { error: 'missing' }, 'tidak ada akun aktif')
  const on = await child(ayah.sid, 'activate', fid, adik.id, { username: NAME2, digest: B })
  assert.equal(on.accountState, 'managed'); assert.equal(on.username, NAME2)
  assert.equal((await q('SELECT count(*)::int n FROM rk.accounts WHERE profile_id=$1', [pid]))[0].n, 1, 'tetap satu akun')
  assert.equal((await q('SELECT count(*)::int n FROM rk.spaces WHERE personal_owner=$1', [pid]))[0].n, 1)
  assert.equal((await q('SELECT id FROM rk.spaces WHERE personal_owner=$1', [pid]))[0].id, personal)
  assert.equal((await q('SELECT count(*)::int n FROM rk.members WHERE profile_id=$1 AND left_at IS NULL', [pid]))[0].n, 2)
  assert.equal(await readers(journal, pid), 0, 'akses lama ditutup')
  assert.equal(await readers(journal, ayah.pid), 0)
  assert.equal(await pinSecret(NAME1), null, 'username lama tidak berlaku')
  assert.equal(await pinSecret(NAME2), B)
  await q(`SELECT set_config('rk.profile_id','',true)`)
})

test('rollback: kegagalan di tengah aktivasi tidak meninggalkan akun, identitas atau ruang pribadi', async () => {
  const fresh = await child(ibu.sid, 'create', fid, null, { displayName: 'Adik Rollback', bornOn: await years(6) })
  assert.deepEqual(await vouch(fresh.id, ayah), {})
  await q(`CREATE FUNCTION public.rk05_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
    IF NEW.role='owner' AND NEW.profile_id=(SELECT profile_id FROM rk.members WHERE id='${fresh.id}') THEN
      RAISE EXCEPTION 'gagal sengaja' USING ERRCODE='P0001'; END IF; RETURN NEW; END $$`)
  await q('CREATE TRIGGER rk05_fail BEFORE INSERT ON rk.members FOR EACH ROW EXECUTE FUNCTION public.rk05_fail()')
  await q('SAVEPOINT atomik')
  await assert.rejects(() => act(ayah.sid, () => q('SELECT rk.child_action($1,$2,$3,$4,$5)', [ayah.sid, 'activate', fid, fresh.id, JSON.stringify({ username: NAME3, digest: A })])), /gagal sengaja/)
  await q('ROLLBACK TO SAVEPOINT atomik')
  await q('RESET ROLE')
  const [row] = await q(`SELECT (SELECT count(*) FROM rk.accounts a JOIN rk.members m ON m.profile_id=a.profile_id WHERE m.id=$1)::int AS accounts,
    (SELECT count(*) FROM rk.identities WHERE subject='${NAME3}')::int AS identities,
    (SELECT count(*) FROM rk.spaces s JOIN rk.members m ON m.profile_id=s.personal_owner WHERE m.id=$1)::int AS personal,
    (SELECT onboarding_completed_at IS NULL FROM rk.profiles p JOIN rk.members m ON m.profile_id=p.id WHERE m.id=$1) AS untouched`, [fresh.id])
  assert.deepEqual(row, { accounts: 0, identities: 0, personal: 0, untouched: true })
  await q('DROP TRIGGER rk05_fail ON rk.members')
  const ok = await child(ayah.sid, 'activate', fid, fresh.id, { username: NAME3, digest: A })
  assert.equal(ok.accountState, 'managed', 'setelah penyebab dihapus, aktivasi berhasil')
})

// ---------- Finalisasi Sprint 05: konversi akun kelolaan ke mandiri, usia, keterbatasan reset PIN ----------
const conv = (sid, mail, pinHash = A) => act(sid, async () => (await q('SELECT rk.conversion_request($1,$2,$3,$4,$5,$6) AS r',
  [sid, mail, C, 'chal-' + mail, 'code-' + mail, pinHash]))[0].r)
const verifyMail = (sid, mail, code = 'code-' + mail) => act(sid, async () => (await q('SELECT rk.conversion_verify($1,$2,$3,$4) AS r',
  [sid, mail, 'chal-' + mail, code]))[0].r)
const mailOf = label => label + '.' + tag + '@example.test'
async function managedKid(label, born, who = ayah) {
  const c = await child(ibu.sid, 'create', fid, null, { displayName: label + ' ' + tag, bornOn: born })
  assert.deepEqual(await vouch(c.id, who), {})
  await reauth(who.sid)
  const uname = label.toLowerCase() + '.' + tag
  const view = await child(who.sid, 'activate', fid, c.id, { username: uname, digest: A })
  assert.equal(view.accountState, 'managed', JSON.stringify(view))
  const [s] = await pinStart(uname, A)
  const pid = (await q('SELECT profile_id p FROM rk.members WHERE id=$1', [c.id]))[0].p
  return { c, uname, sid: s.sessionId, pid }
}
const facts = async kid => (await q(`SELECT a.managed,
  (SELECT count(*)::int FROM rk.identities i WHERE i.account_id=a.id AND i.provider='username') AS pins,
  (SELECT string_agg(i.subject,',') FROM rk.identities i WHERE i.account_id=a.id AND i.provider='email') AS emails,
  (SELECT count(*)::int FROM rk.profiles WHERE id=a.profile_id) AS profiles,
  (SELECT count(*)::int FROM rk.spaces WHERE personal_owner=a.profile_id) AS personal,
  (SELECT count(*)::int FROM rk.members WHERE profile_id=a.profile_id AND left_at IS NULL) AS memberships
  FROM rk.accounts a WHERE a.profile_id=$1`, [kid.pid]))[0]

const openGate = () => q(`CREATE OR REPLACE FUNCTION rk.conversion_enabled() RETURNS boolean LANGUAGE plpgsql
  SET search_path=pg_catalog,rk,pg_temp AS $$ BEGIN RETURN true; END $$`)

test('konversi diblokir (D-44): wali yang mereset PIN tidak dapat mengambil alih akun anak lewat konversi', async () => {
  const kid = await managedKid('Blokir', await years(15))
  // Wali mengatur ulang PIN dengan PIN pilihannya, masuk sebagai anak, lalu mencoba mengonversi ke email miliknya.
  await reauth(ayah.sid)
  assert.equal((await child(ayah.sid, 'resetPin', fid, kid.c.id, { digest: B })).pinChangeRequired, true)
  const [taken] = await pinStart(kid.uname, B)
  assert.equal((await state(taken.sessionId))[0].profileId, kid.pid, 'sesi tersebut adalah sesi anak')
  assert.equal(await conv(taken.sessionId, mailOf('wali'), B), 'blocked')
  assert.equal(await verifyMail(taken.sessionId, mailOf('wali')), 'blocked')
  assert.deepEqual(await child(ayah.sid, 'decideConversion', fid, kid.c.id, { decision: 'approve' }), { error: 'blocked' })
  // Anak dewasa pun tidak dapat mengonversi selama gerbang tertutup.
  await q('UPDATE rk.profiles SET born_on=$2 WHERE id=$1', [kid.pid, await years(18)])
  assert.equal(await conv(taken.sessionId, mailOf('wali2'), B), 'blocked')
  assert.deepEqual(await facts(kid), { managed: true, pins: 1, emails: null, profiles: 1, personal: 1, memberships: 2 })
  assert.equal((await child(ibu.sid, 'detail', fid, kid.c.id)).conversion, 'none')
})

test('konversi 13-17 tahun: email dibuktikan, wali sah menyetujui, PIN dan sesi dicabut, riwayat tetap', async () => {
  await openGate() // hanya dalam transaksi uji yang dibatalkan
  const kid = await managedKid('Remaja', await years(15))
  const mail = mailOf('remaja')
  const before = await facts(kid)
  assert.equal(before.managed, true); assert.equal(before.memberships, 2)
  assert.equal(await conv(kid.sid, mail, B), 'pin', 'PIN salah')
  assert.equal(await conv(ayah.sid, mail, A), 'denied', 'akun mandiri tidak dapat meminta')
  assert.equal(await conv(kid.sid, 'bukan-email', A), 'denied')
  assert.equal(await conv(kid.sid, mail), 'send')
  assert.equal((await facts(kid)).emails, 'pending:' + mail, 'alamat tertunda tidak memakai subjek email asli')
  assert.equal(await verifyMail(kid.sid, mail, 'salah'), 'invalid')
  assert.equal(await verifyMail(kid.sid, mailOf('lain')), 'invalid')
  assert.equal(await verifyMail(kid.sid, mail), 'awaiting', 'usia 13-17 menunggu wali, tidak selesai sendiri')
  assert.equal((await state(kid.sid)).length, 1, 'masih akun kelolaan')
  assert.equal((await facts(kid)).managed, true)
  const view = await child(ayah.sid, 'detail', fid, kid.c.id)
  assert.equal(view.conversion, 'awaitingGuardian'); assert.ok(view.permissions.includes('conversion'))
  const me = await act(kid.sid, async () => (await q('SELECT rk.auth_me($1) AS me', [kid.sid]))[0].me)
  assert.equal(me.conversionStatus, 'awaitingGuardian'); assert.equal(me.ageCategory, 'teen')
  // Hanya wali sah. Owner bukan wali dan anggota biasa tidak.
  for (const [who, expected] of [[ibu, { error: 'denied' }], [kakek, { error: 'missing' }], [asing, { error: 'missing' }]])
    assert.deepEqual(await child(who.sid, 'decideConversion', fid, kid.c.id, { decision: 'approve' }), expected)
  await q('UPDATE rk.sessions SET reauth_at=NULL WHERE id=$1', [ayah.sid])
  assert.deepEqual(await child(ayah.sid, 'decideConversion', fid, kid.c.id, { decision: 'approve' }), { error: 'reauth' })
  await reauth(ayah.sid)
  assert.deepEqual(await child(ayah.sid, 'decideConversion', fid, kid.c.id, { decision: 'tunggu' }), { error: 'input' })
  const done = await child(ayah.sid, 'decideConversion', fid, kid.c.id, { decision: 'approve' })
  assert.equal(done.accountState, 'independent')
  assert.deepEqual(done.permissions, ['view', 'guardians'], 'wali tidak lagi mengelola akun')
  const after = await facts(kid)
  assert.deepEqual(after, { managed: false, pins: 0, emails: mail, profiles: 1, personal: 1, memberships: 2 })
  assert.equal((await state(kid.sid)).length, 0, 'sesi lama berakhir')
  assert.equal(await pinSecret(kid.uname), null, 'PIN lama tidak berlaku')
  assert.equal((await pinStart(kid.uname, A)).length, 0)
  assert.equal((await q('SELECT count(*)::int n FROM rk.guardians WHERE child_id=$1 AND ended_at IS NULL', [kid.c.id]))[0].n, 1, 'hubungan wali tetap tercatat')
  // Wali tidak dapat mengatur ulang kredensial akun mandiri atau mengubah profilnya.
  assert.deepEqual(await child(ayah.sid, 'resetPin', fid, kid.c.id, { digest: B }), { error: 'missing' })
  assert.deepEqual(await child(ayah.sid, 'disable', fid, kid.c.id), { error: 'missing' })
  assert.deepEqual(await child(ayah.sid, 'activate', fid, kid.c.id, { username: 'x.' + tag, digest: B }), { error: 'conflict' })
  assert.deepEqual(await child(ayah.sid, 'update', fid, kid.c.id, { displayName: 'Dirubah' }), { error: 'denied' })
  assert.deepEqual(await child(ibu.sid, 'update', fid, kid.c.id, { displayName: 'Dirubah' }), { error: 'denied' })
  // Masuk dengan email dan kata sandi yang dipilih anak berhasil dan memakai profil yang sama.
  const login = await act(null, () => q('SELECT * FROM rk.auth_start($1,$2,NULL,NULL,$3,$4)', [mail, C, randomUUID(), randomUUID()]))
  assert.equal(login[0].profileId, kid.pid)
  assert.equal((await q(`SELECT count(*)::int n FROM rk.audit_log WHERE space_id=$1 AND action='account.convert'`, [fid]))[0].n >= 1, true)
})

test('konversi 18 tahun ke atas selesai tanpa persetujuan wali dan wali kehilangan wewenang', async () => {
  await openGate() // hanya dalam transaksi uji yang dibatalkan
  const kid = await managedKid('Dewasa', await years(18, 1))
  await q('UPDATE rk.profiles SET born_on=$2 WHERE id=$1', [kid.pid, await years(18)])
  const mail = mailOf('dewasa')
  assert.equal(await conv(kid.sid, mail), 'send')
  assert.equal(await verifyMail(kid.sid, mail), 'completed')
  assert.deepEqual(await facts(kid), { managed: false, pins: 0, emails: mail, profiles: 1, personal: 1, memberships: 2 })
  assert.equal((await state(kid.sid)).length, 0)
  assert.deepEqual(await child(ayah.sid, 'resetPin', fid, kid.c.id, { digest: B }), { error: 'denied' })
})

test('batas usia konversi: 12/13, tanggal lahir tidak diketahui, tanpa konversi otomatis', async () => {
  await openGate() // hanya dalam transaksi uji yang dibatalkan
  const kid12 = await managedKid('Dua', await years(13, 1))
  assert.equal(await conv(kid12.sid, mailOf('dua')), 'age', '12 tahun tidak dapat')
  await q('UPDATE rk.profiles SET born_on=$2 WHERE id=$1', [kid12.pid, await years(13)])
  assert.equal(await conv(kid12.sid, mailOf('dua')), 'send', 'tepat 13 tahun dapat diajukan')
  assert.equal(await verifyMail(kid12.sid, mailOf('dua')), 'awaiting')
  assert.equal((await facts(kid12)).managed, true, 'ulang tahun saja tidak mengonversi')
  await q('UPDATE rk.profiles SET born_on=NULL WHERE id=$1', [kid12.pid])
  assert.equal(await conv(kid12.sid, mailOf('tanpa')), 'age', 'tanggal lahir tidak diketahui')
  assert.equal(await verifyMail(kid12.sid, mailOf('dua')), 'invalid')
  assert.deepEqual(await child(ayah.sid, 'decideConversion', fid, kid12.c.id, { decision: 'approve' }), { error: 'input' }, 'tanpa tanggal lahir wali tidak dapat menyetujui')
  assert.equal((await facts(kid12)).managed, true)
})

test('email yang sudah terdaftar tidak digabung, permintaan baru menggantikan yang lama dan pendaftar asing tidak menyentuh profil anak', async () => {
  await openGate() // hanya dalam transaksi uji yang dibatalkan
  const kid = await managedKid('Email', await years(16))
  const used = (await q(`SELECT subject FROM rk.identities WHERE provider='email' AND subject LIKE 'rk05-%' LIMIT 1`))[0].subject
  assert.equal(await conv(kid.sid, used), 'taken')
  assert.equal((await facts(kid)).emails, null, 'tidak ada identitas tertunda')
  assert.equal(await conv(kid.sid, mailOf('satu')), 'send')
  assert.equal(await conv(kid.sid, mailOf('dua2')), 'send')
  assert.equal((await facts(kid)).emails, 'pending:' + mailOf('dua2'), 'hanya satu permintaan menunggu')
  assert.equal(await verifyMail(kid.sid, mailOf('satu')), 'invalid')
  // Orang lain mendaftar dengan alamat yang sedang menunggu: tidak mengubah nama profil atau kata sandi anak.
  const name = (await q('SELECT display_name n FROM rk.profiles WHERE id=$1', [kid.pid]))[0].n
  const sent = await act(null, () => q('SELECT rk.auth_request($1,$2,$3,$4,$5) AS ok', [mailOf('dua2'), 'Penyusup', C, 'x', 'y']))
  assert.equal(sent[0].ok, true)
  assert.equal((await q('SELECT display_name n FROM rk.profiles WHERE id=$1', [kid.pid]))[0].n, name)
  assert.equal((await facts(kid)).emails, 'pending:' + mailOf('dua2'))
  assert.equal((await q(`SELECT secret_hash FROM rk.identities WHERE subject=$1`, ['pending:' + mailOf('dua2')]))[0].secret_hash, C)
})

test('konversi atomik: kegagalan di tengah tidak mengubah apa pun, penolakan wali menghapus permintaan', async () => {
  await openGate() // hanya dalam transaksi uji yang dibatalkan
  const kid = await managedKid('Atomik', await years(14))
  const mail = mailOf('atomik')
  assert.equal(await conv(kid.sid, mail), 'send')
  assert.deepEqual(await child(ayah.sid, 'decideConversion', fid, kid.c.id, { decision: 'approve' }), { error: 'missing' }, 'email belum terverifikasi')
  assert.equal(await verifyMail(kid.sid, mail), 'awaiting')
  await q(`CREATE FUNCTION public.rk05_fail_pin() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
    IF OLD.provider='username' AND OLD.account_id=(SELECT id FROM rk.accounts WHERE profile_id='${kid.pid}') THEN
      RAISE EXCEPTION 'gagal sengaja' USING ERRCODE='P0001'; END IF; RETURN OLD; END $$`)
  await q('CREATE TRIGGER rk05_fail_pin BEFORE DELETE ON rk.identities FOR EACH ROW EXECUTE FUNCTION public.rk05_fail_pin()')
  await reauth(ayah.sid)
  await q('SAVEPOINT konversi')
  await assert.rejects(() => act(ayah.sid, () => q('SELECT rk.child_action($1,$2,$3,$4,$5)', [ayah.sid, 'decideConversion', fid, kid.c.id, '{"decision":"approve"}'])), /gagal sengaja/)
  await q('ROLLBACK TO SAVEPOINT konversi')
  await q('RESET ROLE')
  const kept = await facts(kid)
  assert.deepEqual(kept, { managed: true, pins: 1, emails: 'pending:' + mail, profiles: 1, personal: 1, memberships: 2 })
  assert.equal((await state(kid.sid)).length, 1, 'sesi anak tidak dicabut oleh konversi yang gagal')
  await q('DROP TRIGGER rk05_fail_pin ON rk.identities')
  // Penolakan wali menghapus permintaan dan akun tetap kelolaan. Anak dapat mengajukan lagi.
  const rejected = await child(ayah.sid, 'decideConversion', fid, kid.c.id, { decision: 'reject' })
  assert.equal(rejected.accountState, 'managed'); assert.equal(rejected.conversion, 'none')
  assert.equal((await facts(kid)).emails, null)
  assert.equal(await conv(kid.sid, mail), 'send')
})

test('batas kategori usia D-37: 12/13, 17/18 dan 59/60 tahun', async () => {
  const cat = async born => (await q(`SELECT rk.age_category($1::date,'Asia/Jakarta') c`, [born]))[0].c
  for (const [n, before, after] of [[13, 'child', 'teen'], [18, 'teen', 'adult'], [60, 'adult', 'elderly']]) {
    assert.equal(await cat(await years(n, 1)), before, 'sehari sebelum ' + n)
    assert.equal(await cat(await years(n)), after, 'tepat ' + n)
  }
  assert.equal(await cat(null), 'unknown')
  assert.equal(await cat(await years(0)), 'child')
})

test('tampilan hanya preferensi: tidak mengubah izin dan tanggal lahir kosong memakai tampilan umum', async () => {
  const kid = await child(ibu.sid, 'create', fid, null, { displayName: 'Tampilan ' + tag })
  assert.equal(kid.layout, 'adult', 'tanggal lahir tidak diketahui: tampilan umum')
  assert.equal(kid.ageCategory, 'unknown')
  const young = await child(ibu.sid, 'create', fid, null, { displayName: 'Muda ' + tag, bornOn: await years(5) })
  assert.equal(young.layout, 'child')
  for (const layout of ['senior', 'teen', 'child', 'adult']) {
    const next = await child(ibu.sid, 'update', fid, young.id, { layout })
    assert.equal(next.layout, layout)
    assert.deepEqual(next.permissions, young.permissions, 'izin sama pada tampilan ' + layout)
    assert.equal(next.ageCategory, young.ageCategory)
  }
  assert.deepEqual(await child(ibu.sid, 'update', fid, young.id, { layout: 'lansia' }), { error: 'input' })
})

test('percobaan tebak PIN: setelah terkunci tidak ada jawaban yang dapat dibedakan', async () => {
  const kid = await managedKid('Tebak', await years(9))
  let started = 0
  for (let i = 0; i < 60; i++) {
    await pinFail(kid.uname)
    // Setelah lima kegagalan, PIN yang benar pun ditolak. Tidak ada orakel antara salah dan benar.
    if (i >= 4) started += (await pinStart(kid.uname, A)).length
  }
  assert.equal(started, 0)
  assert.equal(await pinSecret(kid.uname), null)
})

test('KETERBATASAN DIKETAHUI (D-35, D-40): wali yang menentukan PIN baru dapat masuk sebagai anak', async () => {
  // Bukti, bukan klaim lulus. Reset PIN membuat wali mengetahui kredensial anak. Sesi yang dihasilkan adalah sesi profil
  // anak. Migrasi 012 menolak akses Vault akun kelolaan dan menutup jalur baca lama.
  const kid = await managedKid('Reset', await years(10))
  const [{ id: journal }] = await q(`INSERT INTO rk.journals(author_id,kind,local_day,body_cipher) VALUES($1,'diary',current_date,'\\x72616861736961'::bytea) RETURNING id`, [kid.pid])
  await reauth(ayah.sid)
  assert.equal((await child(ayah.sid, 'resetPin', fid, kid.c.id, { digest: B })).pinChangeRequired, true)
  const [guardianAsChild] = await pinStart(kid.uname, B)
  assert.equal((await state(guardianAsChild.sessionId))[0].profileId, kid.pid, 'sesi tersebut adalah sesi anak')
  await q(`SELECT set_config('rk.profile_id',$1,true),set_config('rk.space_id','',true)`, [kid.pid])
  assert.equal((await q('SELECT count(*)::int n FROM rk.read_journal($1)', [journal]))[0].n, 0,
    'PIN hasil reset tidak memberi akses diary')
  await q(`SELECT set_config('rk.profile_id','',true)`)
  // Yang tetap benar: peran wali, Owner dan Admin sendiri tidak membuka diary.
  for (const who of [ayah, ibu]) assert.equal(await readers(journal, who.pid), 0)
})

test('wali keluar atau dikeluarkan, anak dikeluarkan, atau wali menutup akun: akses anak berhenti', async () => {
  const [session] = await pinStart(NAME2, B)
  const mine = await q('SELECT 1')
  assert.ok(mine)
  // Wali kedua agar kita dapat menguji keluarnya wali satu per satu.
  assert.deepEqual(await vouch(adik.id, ibu), {})
  assert.deepEqual(await family(ibu.sid, 'remove', fid, mAyah), {}, 'Owner mengeluarkan Admin')
  assert.equal((await state(session.sessionId)).length, 1, 'Ibu masih wali sah')
  const [{ n }] = await q('SELECT count(*)::int n FROM rk.guardians WHERE guardian_id=$1 AND ended_at IS NULL', [mAyah])
  assert.equal(n, 0, 'status wali berakhir bersama keanggotaan')
  const mIbu = (await q('SELECT id FROM rk.members WHERE space_id=$1 AND profile_id=$2', [fid, ibu.pid]))[0].id
  // Anggota baru kembali dengan ID baru tanpa wali lama.
  const rejoin = await join(fid, ayah, 'member')
  assert.notEqual(rejoin, mAyah)
  assert.equal((await child(ayah.sid, 'detail', fid, adik.id)).error, 'missing', 'bergabung kembali tanpa wewenang lama')
  assert.deepEqual(await family(ibu.sid, 'remove', fid, adik.id), {}, 'anak dikeluarkan')
  assert.equal((await state(session.sessionId)).length, 0, 'anak yang tidak lagi anggota keluarga inti tidak berwali')
  assert.equal(await pinSecret(NAME2), null)
  assert.ok(mIbu)
})


test('wali deklaratif (D-39): hanya Owner satu-satunya pengelola, tanpa peningkatan otomatis dan tanpa wewenang tambahan', async () => {
  const solo = await user('Orang Tua Tunggal'), sid = solo.sid
  const f2 = await makeFamily(solo)
  const mSolo = (await q('SELECT id FROM rk.members WHERE space_id=$1 AND profile_id=$2', [f2, solo.pid]))[0].id
  await reauth(sid)
  const kid = await child(sid, 'create', f2, null, { displayName: 'Anak Tunggal ' + tag, bornOn: await years(6) })
  assert.equal(kid.canDeclare, true)
  const decl = (data = {}) => child(sid, 'declare', f2, kid.id, { guardianId: mSolo, confirmed: true, responsibility: true, setsAge: false, ...data })
  assert.deepEqual(await decl({ responsibility: undefined }), { error: 'input' }, 'tanpa pernyataan tanggung jawab')
  assert.deepEqual(await decl({ confirmed: false }), { error: 'input' })
  const other = await user('Kerabat Tunggal'), mOther = await join(f2, other)
  assert.deepEqual(await decl({ guardianId: mOther }), { error: 'denied' }, 'hanya untuk dirinya')
  await q('UPDATE rk.sessions SET reauth_at=NULL WHERE id=$1', [sid])
  assert.deepEqual(await decl(), { error: 'reauth' })
  await reauth(sid)
  assert.deepEqual(await decl(), {})
  const view = await child(sid, 'detail', f2, kid.id)
  assert.deepEqual(view.guardians.map(g => [g.status, g.canApprove]), [['declarative', false]])
  assert.equal(view.supervised, true); assert.equal(view.canDeclare, false)
  assert.deepEqual(view.permissions, ['view', 'editName', 'guardians', 'editBirthDate', 'account'])
  assert.deepEqual(await decl(), { error: 'conflict' }, 'sudah ada status wali')
  // Tidak naik otomatis: persetujuan dua pihak tidak berlaku untuk baris deklaratif dan pengajuan baru bertabrakan.
  assert.deepEqual(await child(sid, 'approveGuard', f2, kid.id, { guardianId: mSolo, confirmed: true, setsAge: false }), { error: 'conflict' })
  assert.deepEqual(await child(sid, 'guard', f2, kid.id, { guardianId: mSolo, confirmed: true, setsAge: false }), { error: 'conflict' })
  // Wewenang yang diberikan: aktivasi dan reset PIN. Yang tidak: menyetujui konversi.
  const uname = 'tunggal.' + tag
  assert.equal((await child(sid, 'activate', f2, kid.id, { username: uname, digest: A })).accountState, 'managed')
  assert.equal((await child(sid, 'resetPin', f2, kid.id, { digest: B })).pinChangeRequired, true)
  await openGate()
  await q('UPDATE rk.profiles SET born_on=$2 WHERE id=(SELECT profile_id FROM rk.members WHERE id=$1)', [kid.id, await years(15)])
  assert.deepEqual(await child(sid, 'decideConversion', f2, kid.id, { decision: 'approve' }), { error: 'denied' }, 'wali deklaratif tidak memutuskan konversi')
  const [s] = await pinStart(uname, B)
  assert.equal(await conv(s.sessionId, mailOf('tunggal'), B), 'send')
  assert.equal(await verifyMail(s.sessionId, mailOf('tunggal')), 'awaiting')
  assert.deepEqual(await child(sid, 'decideConversion', f2, kid.id, { decision: 'approve' }), { error: 'denied' }, 'wali deklaratif tidak menyetujui konversi')
  assert.equal((await facts({ pid: (await q('SELECT profile_id p FROM rk.members WHERE id=$1', [kid.id]))[0].p })).managed, true)
  // Pengelola tambahan datang kemudian: status tetap deklaratif dan Admin tidak dapat membuatnya terverifikasi.
  const adm = await user('Admin Baru'), mAdm = await join(f2, adm, 'admin')
  await reauth(adm.sid)
  const later = await child(sid, 'detail', f2, kid.id)
  assert.equal(later.guardians[0].status, 'declarative')
  assert.deepEqual(await child(adm.sid, 'approveGuard', f2, kid.id, { guardianId: mSolo, confirmed: true, setsAge: false }), { error: 'conflict' })
  assert.deepEqual(await child(adm.sid, 'declare', f2, kid.id, { guardianId: mAdm, confirmed: true, responsibility: true, setsAge: false }), { error: 'denied' })
  // Admin tidak mengakhiri wali yang Owner. Owner dapat mengakhiri dan sesi anak berakhir.
  assert.deepEqual(await child(adm.sid, 'unguard', f2, kid.id, { guardianId: mSolo }), { error: 'denied' })
  assert.deepEqual(await child(sid, 'unguard', f2, kid.id, { guardianId: mSolo }), {})
  assert.equal((await state(s.sessionId)).length, 0)
})

test('keluarga yang pernah punya pengelola lain tidak memenuhi syarat deklaratif: tidak dapat dilewati dengan mengeluarkan atau menurunkan', async () => {
  const attempt = async (who, f, c, m) => child(who.sid, 'declare', f, c, { guardianId: m, confirmed: true, responsibility: true, setsAge: false })
  const prepare = async label => {
    const o = await user(label); const f = await makeFamily(o); await reauth(o.sid)
    const m = (await q('SELECT id FROM rk.members WHERE space_id=$1 AND profile_id=$2', [f, o.pid]))[0].id
    const k = await child(o.sid, 'create', f, null, { displayName: label + ' ' + tag, bornOn: await years(5) })
    return { o, f, m, k }
  }
  // Admin masih ada.
  const a = await prepare('Dengan Admin'); const adm = await user('Admin A'); const mA = await join(a.f, adm, 'admin')
  assert.equal((await child(a.o.sid, 'detail', a.f, a.k.id)).canDeclare, false)
  assert.deepEqual(await attempt(a.o, a.f, a.k.id, a.m), { error: 'denied' })
  // Admin dikeluarkan untuk melewati verifikasi: peran tetap tercatat, jalur tetap tertutup.
  assert.deepEqual(await family(a.o.sid, 'remove', a.f, mA), {})
  assert.deepEqual(await attempt(a.o, a.f, a.k.id, a.m), { error: 'denied' }, 'setelah pengelola dikeluarkan')
  assert.equal((await child(a.o.sid, 'detail', a.f, a.k.id)).canDeclare, false)
  // Admin diturunkan: jejak ganti peran menutup jalur.
  const b = await prepare('Admin Turun'); const adm2 = await user('Admin B'); const mB = await join(b.f, adm2, 'admin')
  assert.deepEqual(await family(b.o.sid, 'role', b.f, mB, { role: 'member' }), { id: mB, displayName: adm2.name, role: 'member', eligible: true })
  assert.deepEqual(await attempt(b.o, b.f, b.k.id, b.m), { error: 'denied' }, 'setelah peran diturunkan')
  // Keluarga besar tidak memakai jalur ini.
  const ext = await user('Besar'); const fe = await makeFamily(ext, 'extended'); await reauth(ext.sid)
  const me = (await q('SELECT id FROM rk.members WHERE space_id=$1 AND profile_id=$2', [fe, ext.pid]))[0].id
  const ke = await child(ext.sid, 'create', fe, null, { displayName: 'Besar ' + tag, bornOn: await years(5) })
  assert.deepEqual(await attempt(ext, fe, ke.id, me), { error: 'denied' })
  // Anak yang sudah punya pengajuan menolak deklarasi (konflik).
  const c = await prepare('Ada Pengajuan'); const cm = await join(c.f, await user('Kerabat C'))
  assert.deepEqual(await child(c.o.sid, 'guard', c.f, c.k.id, { guardianId: cm, confirmed: true, setsAge: false }), {})
  assert.deepEqual(await attempt(c.o, c.f, c.k.id, c.m), { error: 'conflict' })
})

test('di bawah 18 tahun atau tanggal lahir tidak diketahui: tidak membuat keluarga, tidak menjadi Owner atau Admin (D-43)', async () => {
  const teen = await user('Remaja Mandiri', { born: await years(15) }), unknown = await user('Tanpa Lahir', { born: null })
  for (const who of [teen, unknown])
    assert.deepEqual(await family(who.sid, 'create', null, null, { kind: 'core', label: 'X', zone: 'Asia/Jakarta' }), { error: 'denied' }, who.name)
  const owner18 = await user('Dewasa Tepat', { born: await years(18) })
  assert.equal((await family(owner18.sid, 'create', null, null, { kind: 'core', label: 'Tepat 18', zone: 'Asia/Jakarta' })).kind, 'core')
  const young = await user('Hampir 18', { born: await years(18, 1) })
  assert.deepEqual(await family(young.sid, 'create', null, null, { kind: 'core', label: 'X', zone: 'Asia/Jakarta' }), { error: 'denied' }, 'sehari sebelum 18')
  // Bergabung tetap boleh. Peran Admin atau Owner ditolak di fungsi dan di tabel.
  const mTeen = await join(fid, teen)
  assert.deepEqual(await family(ibu.sid, 'role', fid, mTeen, { role: 'admin' }), { error: 'input' })
  await q('SAVEPOINT m')
  await assert.rejects(() => q('UPDATE rk.members SET role=$2 WHERE id=$1', [mTeen, 'admin']), { code: '23514' })
  await q('ROLLBACK TO SAVEPOINT m')
  await q('SAVEPOINT m')
  await assert.rejects(() => q(`INSERT INTO rk.members(space_id,profile_id,role) VALUES($1,$2,'owner')`, [fid, unknown.pid]), { code: '23514' })
  await q('ROLLBACK TO SAVEPOINT m')
  assert.equal((await family(teen.sid, 'detail', fid)).membership.role, 'member')
  // Data lama: Admin yang kini belum dewasa tidak memakai tindakan pengelola, tetapi dapat melihat dan keluar.
  const legacy = await user('Admin Lama'), mLegacy = await join(fid, legacy, 'admin')
  await q('UPDATE rk.profiles SET born_on=$2 WHERE id=$1', [legacy.pid, await years(15)])
  assert.deepEqual(await family(legacy.sid, 'issue', fid, randomUUID(), { hash: 'x' }), { error: 'denied' })
  assert.deepEqual(await family(legacy.sid, 'remove', fid, mKakek), { error: 'denied' })
  assert.deepEqual(await child(legacy.sid, 'create', fid, null, { displayName: 'X' }), { error: 'denied' })
  assert.equal((await family(legacy.sid, 'detail', fid)).id, fid)
  assert.deepEqual(await list(legacy.sid, fid), [{ error: 'missing' }])
  assert.deepEqual(await family(legacy.sid, 'leave', fid), {})
  assert.ok(mLegacy)
})
