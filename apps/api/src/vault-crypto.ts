import { argon2Sync, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

export const kdf = { memory: 19456, passes: 2, parallelism: 1 } as const
const text = (value:string) => Buffer.from(value, 'utf8')

export interface VaultRecord {
  /** Versi kunci data (DEK). Naik hanya saat DEK diganti. */
  keyVersion: number
  /** Versi pembungkus. Naik saat rahasia diganti. */
  wrapVersion: number
  salt: Buffer
  wrappedByPassphrase: Buffer
  wrappedByRecovery?: Buffer
}

export function seal(key:Buffer, plain:Buffer, aad:string) {
  const nonce = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, nonce)
  cipher.setAAD(text(aad))
  const body = Buffer.concat([cipher.update(plain), cipher.final()])
  return Buffer.concat([nonce, cipher.getAuthTag(), body])
}
export function open(key:Buffer, sealed:Buffer, aad:string) {
  const decipher = createDecipheriv('aes-256-gcm', key, sealed.subarray(0, 12))
  decipher.setAAD(text(aad))
  decipher.setAuthTag(sealed.subarray(12, 28))
  return Buffer.concat([decipher.update(sealed.subarray(28)), decipher.final()])
}
const kek = (passphrase:string, salt:Buffer) =>
  argon2Sync('argon2id', { message: text(passphrase), nonce: salt, tagLength: 32, ...kdf })
const wrapAad = (profileId:string, kind:string, keyVersion:number, wrapVersion:number) => ['wrap', kind, profileId, keyVersion, wrapVersion].join('|')
const entryAad = (profileId:string, entryId:string, keyVersion:number) => ['entry', profileId, entryId, keyVersion].join('|')

/** Rahasia Vault harus panjang dan bukan PIN. PIN login 6-12 digit tidak boleh menjadi rahasia Vault. */
export function checkSecret(passphrase:string) {
  if (Array.from(passphrase).length < 12) throw Error('SECRET_TOO_SHORT')
  if (/^\d+$/.test(passphrase)) throw Error('SECRET_LOOKS_LIKE_PIN')
}

export function createVault(profileId:string, passphrase:string, withRecovery = true) {
  checkSecret(passphrase)
  const dek = randomBytes(32)
  const salt = randomBytes(16)
  const record:VaultRecord = { keyVersion: 1, wrapVersion: 1, salt,
    wrappedByPassphrase: seal(kek(passphrase, salt), dek, wrapAad(profileId, 'passphrase', 1, 1)) }
  let recoveryKey:Buffer|undefined
  if (withRecovery) {
    recoveryKey = randomBytes(32)
    record.wrappedByRecovery = seal(recoveryKey, dek, wrapAad(profileId, 'recovery', 1, 1))
  }
  return { record, recoveryKey, dek }
}
export const openWithPassphrase = (profileId:string, record:VaultRecord, passphrase:string) =>
  open(kek(passphrase, record.salt), record.wrappedByPassphrase, wrapAad(profileId, 'passphrase', record.keyVersion, record.wrapVersion))
export function openWithRecovery(profileId:string, record:VaultRecord, recoveryKey:Buffer) {
  if (!record.wrappedByRecovery) throw Error('NO_RECOVERY_KEY')
  return open(recoveryKey, record.wrappedByRecovery, wrapAad(profileId, 'recovery', record.keyVersion, 1))
}
/** Mengganti rahasia dengan mengetahui rahasia lama. DEK sama, jadi entri lama tetap terbaca pemilik. */
export function changeSecret(profileId:string, record:VaultRecord, oldSecret:string, newSecret:string):VaultRecord {
  checkSecret(newSecret)
  const dek = openWithPassphrase(profileId, record, oldSecret)
  return rewrap(profileId, record, dek, newSecret)
}
/** Memulihkan dengan kunci pemulihan lalu menetapkan rahasia baru. */
export function recoverSecret(profileId:string, record:VaultRecord, recoveryKey:Buffer, newSecret:string):VaultRecord {
  checkSecret(newSecret)
  return rewrap(profileId, record, openWithRecovery(profileId, record, recoveryKey), newSecret)
}
export function rewrap(profileId:string, record:VaultRecord, dek:Buffer, newSecret:string):VaultRecord {
  const salt = randomBytes(16)
  const wrapVersion = record.wrapVersion + 1
  return { ...record, salt, wrapVersion,
    wrappedByPassphrase: seal(kek(newSecret, salt), dek, wrapAad(profileId, 'passphrase', record.keyVersion, wrapVersion)) }
}

export function encryptEntry(profileId:string, entryId:string, keyVersion:number, dek:Buffer, content:string) {
  return Buffer.concat([Buffer.from([keyVersion]), seal(dek, text(content), entryAad(profileId, entryId, keyVersion))])
}
export function decryptEntry(profileId:string, entryId:string, dek:Buffer, stored:Buffer) {
  const keyVersion = stored[0]
  return open(dek, stored.subarray(1), entryAad(profileId, entryId, keyVersion)).toString('utf8')
}

