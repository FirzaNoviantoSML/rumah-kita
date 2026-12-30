import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import { VaultSessions, VaultStore, changeSecret, checkSecret, createVault, decryptEntry, encryptEntry,
  openWithPassphrase, openWithRecovery, recoverSecret } from '../src/vault-poc'

// Semua data fiktif. Tidak ada koneksi ke database, endpoint atau diary.
const anak = '11111111-1111-4111-8111-111111111111'
const lain = '22222222-2222-4222-8222-222222222222'
const secret = 'rahasia vault kami hanya satu'
const diary = 'Hari ini aku menulis sesuatu yang hanya untukku.'

test('entri dienkripsi terautentikasi dan terikat ke profil, entri dan versi kunci', () => {
  const { record, dek } = createVault(anak, secret)
  const stored = encryptEntry(anak, 'e1', record.keyVersion, dek, diary)
  assert.ok(!stored.includes(Buffer.from(diary)), 'ciphertext tidak memuat teks polos')
  assert.notDeepEqual(stored, encryptEntry(anak, 'e1', record.keyVersion, dek, diary), 'nonce berbeda tiap enkripsi')
  assert.equal(decryptEntry(anak, 'e1', dek, stored), diary)
  assert.throws(() => decryptEntry(anak, 'e2', dek, stored), 'dipindah ke entri lain')
  assert.throws(() => decryptEntry(lain, 'e1', dek, stored), 'dipindah ke profil lain')
  const tampered = Buffer.from(stored); tampered[tampered.length - 1] ^= 1
  assert.throws(() => decryptEntry(anak, 'e1', dek, tampered), 'diubah')
  const versioned = Buffer.from(stored); versioned[0] = 2
  assert.throws(() => decryptEntry(anak, 'e1', dek, versioned), 'versi kunci tidak cocok')
})

test('rahasia Vault harus panjang dan bukan PIN, dan rahasia salah tidak membuka', () => {
  for (const weak of ['123456', '482915', '123456789012', 'pendek']) assert.throws(() => checkSecret(weak), weak)
  const { record } = createVault(anak, secret)
  assert.throws(() => openWithPassphrase(anak, record, 'rahasia vault yang salah'))
  assert.throws(() => openWithPassphrase(anak, record, '591826'), 'PIN login bukan rahasia Vault')
  assert.throws(() => openWithPassphrase(lain, record, secret), 'pembungkus terikat profil')
})

test('wali mereset PIN dan masuk sebagai anak: tidak membuka diary yang sudah terlindungi', () => {
  const store = new VaultStore(), sessions = new VaultSessions()
  const made = store.create(anak, secret)
  const stored = encryptEntry(anak, 'e1', made.record.keyVersion, made.dek, diary)
  const before = JSON.stringify(store.get(anak), (_k, v) => v?.type === 'Buffer' ? Buffer.from(v.data).toString('hex') : v)
  // Pemilik membuka Vault pada sesi login 's-anak' dan memegang VK.
  const vk = sessions.unlock('s-anak', 'akun-anak', openWithPassphrase(anak, store.get(anak)!, secret))
  // Wali mereset PIN: kredensial login berubah dan semua sesi (termasuk Vault) dicabut.
  const guardianPin = '591826'
  sessions.revokeAccount('akun-anak')
  assert.throws(() => sessions.use('s-anak', vk), /VAULT_LOCKED/)
  // Wali masuk sebagai anak. Yang dimilikinya: sesi login baru, token, PIN baru, catatan server dan ciphertext.
  const guardianSession = 's-wali-sebagai-anak'
  const holdings = { token: randomBytes(32).toString('hex'), pin: guardianPin, record: store.get(anak)!, stored, workerView: sessions.snapshotForWorker() }
  assert.throws(() => sessions.use(guardianSession, randomBytes(32)), /VAULT_LOCKED/, 'tidak ada sesi Vault')
  assert.throws(() => openWithPassphrase(anak, holdings.record, holdings.pin), 'PIN tidak membuka')
  assert.throws(() => openWithPassphrase(anak, holdings.record, holdings.token), 'token tidak membuka')
  assert.throws(() => decryptEntry(anak, 'e1', randomBytes(32), holdings.stored), 'kunci tebakan tidak membuka')
  assert.deepEqual(holdings.workerView, [], 'pekerja latar tidak memegang apa pun')
  // Reset PIN tidak mengubah catatan Vault. Pemilik tetap dapat membuka dengan rahasianya.
  const after = JSON.stringify(store.get(anak), (_k, v) => v?.type === 'Buffer' ? Buffer.from(v.data).toString('hex') : v)
  assert.equal(after, before)
  assert.equal(decryptEntry(anak, 'e1', openWithPassphrase(anak, store.get(anak)!, secret), stored), diary)
})

test('wali tidak dapat membuat Vault baru untuk menimpa, dan reset paksa tidak membuka entri lama', () => {
  const store = new VaultStore()
  const made = store.create(anak, secret)
  const stored = encryptEntry(anak, 'e1', made.record.keyVersion, made.dek, diary)
  assert.throws(() => store.create(anak, 'rahasia buatan wali sendiri'), /VAULT_EXISTS/)
  // Reset tanpa rahasia lama dan kunci pemulihan menghasilkan DEK baru. Entri lama hilang bagi siapa pun.
  const fresh = store.destroyAndRecreate(anak, 'rahasia buatan wali sendiri')
  assert.notDeepEqual(fresh.dek, made.dek)
  assert.throws(() => decryptEntry(anak, 'e1', fresh.dek, stored), 'DEK baru tidak membuka entri lama')
  assert.equal(decryptEntry(anak, 'e2', fresh.dek, encryptEntry(anak, 'e2', 1, fresh.dek, 'baru')), 'baru')
})

test('kunci pemulihan dikuasai pengguna dan terpisah dari pemulihan akun login', () => {
  const store = new VaultStore()
  const made = store.create(anak, secret)
  const stored = encryptEntry(anak, 'e1', 1, made.dek, diary)
  assert.ok(made.recoveryKey)
  assert.deepEqual(openWithRecovery(anak, made.record, made.recoveryKey!), made.dek)
  // Pemulihan login (email, kode akun, reset kata sandi) tidak punya jalur ke Vault: tidak ada fungsi dan tidak ada kunci di sana.
  assert.throws(() => openWithRecovery(anak, made.record, randomBytes(32)), 'kunci pemulihan acak tidak membuka')
  const recovered = recoverSecret(anak, made.record, made.recoveryKey!, 'rahasia baru setelah lupa')
  assert.equal(decryptEntry(anak, 'e1', openWithPassphrase(anak, recovered, 'rahasia baru setelah lupa'), stored), diary)
  assert.throws(() => openWithPassphrase(anak, recovered, secret), 'rahasia lama tidak berlaku')
  assert.equal(recovered.wrapVersion, made.record.wrapVersion + 1)
  // Tanpa rahasia dan tanpa kunci pemulihan, tidak ada jalan kembali.
  const noRecovery = createVault(lain, secret, false)
  assert.equal(noRecovery.record.wrappedByRecovery, undefined)
  assert.throws(() => openWithRecovery(lain, noRecovery.record, randomBytes(32)), /NO_RECOVERY_KEY/)
})

test('mengganti rahasia mempertahankan DEK dan menaikkan versi pembungkus', () => {
  const { record, dek } = createVault(anak, secret)
  const next = changeSecret(anak, record, secret, 'rahasia pengganti yang panjang')
  assert.deepEqual(openWithPassphrase(anak, next, 'rahasia pengganti yang panjang'), dek)
  assert.equal(next.keyVersion, record.keyVersion)
  assert.equal(next.wrapVersion, 2)
  assert.throws(() => openWithPassphrase(anak, next, secret))
  assert.throws(() => changeSecret(anak, record, 'salah salah salah salah', 'rahasia pengganti yang panjang'))
})

test('sesi Vault: tanpa VK, kedaluwarsa, penguncian dan pencabutan semua menutup akses', () => {
  let now = 1_000_000
  const sessions = new VaultSessions(60_000, () => now)
  const { dek } = createVault(anak, secret)
  const vk = sessions.unlock('s1', 'a1', dek)
  assert.deepEqual(sessions.use('s1', vk), dek)
  assert.throws(() => sessions.use('s1', randomBytes(32)), 'VK salah (misalnya hanya token)')
  assert.ok(!JSON.stringify(sessions.snapshotForWorker().map(e => e.wrapped.toString('hex'))).includes(dek.toString('hex')), 'server tidak menyimpan DEK polos')
  now += 59_000; assert.deepEqual(sessions.use('s1', vk), dek, 'penggunaan memperpanjang masa menganggur')
  now += 61_000; assert.throws(() => sessions.use('s1', vk), /VAULT_LOCKED/, 'kedaluwarsa menganggur')
  const vk2 = sessions.unlock('s2', 'a1', dek); sessions.lock('s2')
  assert.throws(() => sessions.use('s2', vk2), /VAULT_LOCKED/, 'dikunci pengguna')
  const vk3 = sessions.unlock('s3', 'a1', dek), vk4 = sessions.unlock('s4', 'a2', dek)
  sessions.revokeAccount('a1')
  assert.throws(() => sessions.use('s3', vk3), /VAULT_LOCKED/, 'reset PIN atau pencabutan sesi')
  assert.deepEqual(sessions.use('s4', vk4), dek, 'akun lain tidak terpengaruh')
})

test('catatan Vault tidak memuat rahasia, kunci pemulihan atau DEK polos', () => {
  const { record, recoveryKey, dek } = createVault(anak, secret)
  const dump = Buffer.concat([record.salt, record.wrappedByPassphrase, record.wrappedByRecovery!])
  for (const forbidden of [Buffer.from(secret), recoveryKey!, dek]) assert.ok(!dump.includes(forbidden))
})
