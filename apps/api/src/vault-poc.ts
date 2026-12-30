/**
 * BUKTI KONSEP Diary Vault (ADR-001, D-40). Data fiktif. Tidak diimpor oleh aplikasi, tidak terhubung ke endpoint,
 * database atau diary. Hanya primitif terpelihara dari node:crypto (Argon2id, AES-256-GCM, CSPRNG). Tidak ada algoritma buatan sendiri.
 * Produksi memerlukan tinjauan pustaka, parameter KDF pada perangkat sasaran dan tinjauan keamanan independen.
 */
import {randomBytes} from 'node:crypto'
import {seal,open,createVault,openWithPassphrase,type VaultRecord} from './vault-crypto'
export * from './vault-crypto'
/** Penyimpanan server: tidak pernah memuat rahasia, KEK atau DEK polos. */
export class VaultStore {
  private readonly records = new Map<string, VaultRecord>()
  has(profileId:string) { return this.records.has(profileId) }
  get(profileId:string) { return this.records.get(profileId) }
  /** Membuat Vault ditolak bila sudah ada. Wali tidak dapat menimpa Vault anak. */
  create(profileId:string, passphrase:string, withRecovery = true) {
    if (this.records.has(profileId)) throw Error('VAULT_EXISTS')
    const made = createVault(profileId, passphrase, withRecovery)
    this.records.set(profileId, made.record)
    return made
  }
  put(profileId:string, record:VaultRecord) { this.records.set(profileId, record) }
  /** Reset tanpa rahasia lama atau kunci pemulihan: DEK baru. Entri lama tidak pernah terbaca lagi oleh siapa pun. */
  destroyAndRecreate(profileId:string, passphrase:string) {
    this.records.delete(profileId)
    return this.create(profileId, passphrase)
  }
}

/** Sesi Vault: server hanya menyimpan DEK yang dibungkus VK. VK dipegang klien di memori halaman, tidak di server. */
export class VaultSessions {
  private readonly open_ = new Map<string, { accountId:string, wrapped:Buffer, expiresAt:number }>()
  constructor(private readonly idleMs = 15 * 60_000, private readonly now = () => Date.now()) {}
  unlock(sessionId:string, accountId:string, dek:Buffer) {
    const vk = randomBytes(32)
    this.open_.set(sessionId, { accountId, wrapped: seal(vk, dek, 'vault-session|' + sessionId), expiresAt: this.now() + this.idleMs })
    return vk
  }
  /** Dipakai per permintaan. Tanpa VK yang benar atau setelah kedaluwarsa atau pencabutan, gagal. */
  use(sessionId:string, vk:Buffer) {
    const entry = this.open_.get(sessionId)
    if (!entry || entry.expiresAt <= this.now()) { this.open_.delete(sessionId); throw Error('VAULT_LOCKED') }
    const dek = open(vk, entry.wrapped, 'vault-session|' + sessionId)
    entry.expiresAt = this.now() + this.idleMs
    return dek
  }
  lock(sessionId:string) { this.open_.delete(sessionId) }
  /** Reset PIN, logout semua perangkat dan pencabutan sesi memanggil ini. */
  revokeAccount(accountId:string) {
    for (const [id, entry] of this.open_) if (entry.accountId === accountId) this.open_.delete(id)
  }
  /** Yang dilihat pekerja latar: tidak ada VK, jadi tidak ada DEK. */
  snapshotForWorker() { return [...this.open_.entries()].map(([id, e]) => ({ id, accountId: e.accountId, wrapped: e.wrapped })) }
}
