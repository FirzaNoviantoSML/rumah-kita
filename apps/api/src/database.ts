import 'reflect-metadata'
import { parse } from 'dotenv'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DataSource, type MigrationInterface, type QueryRunner } from 'typeorm'
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions'
import { DemoGuideRow } from './article.entity'
import { provisionRuntime } from './runtime-role'

export const root = resolve(__dirname, '../../..')
const file = resolve(root, '.env')
const local = existsSync(file) ? parse(readFileSync(file)) : {}
export const setting = (key: string) => process.env[key] ?? local[key]

export function port(key:string, fallback:number):number {
  const p=Number(setting(key) ?? fallback)
  if (!Number.isInteger(p) || p<1 || p>65535) throw Error('Port tidak valid: '+key)
  return p
}
export function required(key:string):string {
  const value=setting(key)
  if (!value || value.includes('GENERATE_ON_INIT')) throw Error('Periksa .env untuk '+key)
  return value
}
class InitialRumahKita1798070400000 implements MigrationInterface {
  async up(runner:QueryRunner):Promise<void> {
    const sql=readFileSync(resolve(root,'database/migrations/001-initial.sql'),'utf8').trim()
    if (!sql.startsWith('BEGIN;') || !sql.endsWith('COMMIT;')) throw Error('Format migrasi awal berubah')
    // TypeORM membuka satu transaksi. Pertahankan SET LOCAL untuk fungsi dan FK.
    await runner.query(sql.slice(6,-7))
    await runner.query('SET LOCAL search_path TO public,pg_catalog')
  }
  async down():Promise<void> {
    throw Error('Pemulihan data membutuhkan migrasi terpisah. Tidak ada DROP otomatis.')
  }
}

class DemoGuides1798502400000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(readFileSync(resolve(root, 'database/migrations/002-demo-guides.sql'), 'utf8'))
  }
  async down(): Promise<void> {
    throw Error('Gunakan migrasi lanjutan untuk pemulihan.')
  }
}

class EmailOnboarding1798588800000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(readFileSync(resolve(root, 'database/migrations/003-email-onboarding.sql'), 'utf8'))
  }
  async down(): Promise<void> {
    throw Error('Gunakan migrasi lanjutan untuk pemulihan.')
  }
}

class AccountSecurity1798675200000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(readFileSync(resolve(root, 'database/migrations/004-account-security.sql'), 'utf8'))
  }
  async down(): Promise<void> {
    throw Error('Gunakan migrasi lanjutan untuk pemulihan.')
  }
}

class Families1798761600000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(readFileSync(resolve(root, 'database/migrations/005-families.sql'), 'utf8'))
  }
  async down(): Promise<void> {
    throw Error('Gunakan migrasi lanjutan untuk pemulihan.')
  }
}

class RequestPrivacy1798761600001 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(readFileSync(resolve(root, 'database/migrations/006-request-privacy.sql'), 'utf8'))
  }
  async down(): Promise<void> {
    throw Error('Gunakan migrasi lanjutan untuk pemulihan.')
  }
}

class DeferredOwner1798761600002 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(readFileSync(resolve(root, 'database/migrations/007-deferred-owner.sql'), 'utf8'))
  }
  async down(): Promise<void> {
    throw Error('Gunakan migrasi lanjutan untuk pemulihan.')
  }
}

class ChildAccounts1798761600003 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(readFileSync(resolve(root, 'database/migrations/008-child-accounts.sql'), 'utf8'))
  }
  async down(): Promise<void> {
    throw Error('Gunakan migrasi lanjutan untuk pemulihan.')
  }
}

class GuardianApprovalConversion1798761600004 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(readFileSync(resolve(root, 'database/migrations/009-guardian-approval-conversion.sql'), 'utf8'))
  }
  async down(): Promise<void> {
    throw Error('Gunakan migrasi lanjutan untuk pemulihan.')
  }
}

class DeclarativeGuardianAdultManagers1798761600005 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(readFileSync(resolve(root, 'database/migrations/010-declarative-guardian-adult-managers.sql'), 'utf8'))
  }
  async down(): Promise<void> {
    throw Error('Gunakan migrasi lanjutan untuk pemulihan.')
  }
}

class DiaryVault1798848000006 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(readFileSync(resolve(root, 'database/migrations/011-diary-vault.sql'), 'utf8'))
  }
  async down(): Promise<void> {
    throw Error('Gunakan migrasi lanjutan untuk pemulihan.')
  }
}

class VaultGate1798848000007 implements MigrationInterface {
  async up(runner:QueryRunner) {
    await runner.query(readFileSync(resolve(root,'database/migrations/012-vault-gate.sql'),'utf8'))
  }
  async down():Promise<void> { throw Error('Gunakan migrasi lanjutan untuk pemulihan.') }
}

class VaultSignatures1798848000008 implements MigrationInterface {
  async up(runner:QueryRunner) {
    await runner.query(readFileSync(resolve(root,'database/migrations/013-vault-signatures.sql'),'utf8'))
  }
  async down():Promise<void> { throw Error('Gunakan migrasi lanjutan untuk pemulihan.') }
}

class PersonalDiary1798848000009 implements MigrationInterface {
  async up(runner:QueryRunner) {
    await runner.query(readFileSync(resolve(root,'database/migrations/014-personal-diary.sql'),'utf8'))
  }
  async down():Promise<void> { throw Error('Gunakan migrasi lanjutan untuk pemulihan.') }
}

class EncryptedDiaryDrafts1798848000010 implements MigrationInterface {
  async up(runner:QueryRunner) {
    await runner.query(readFileSync(resolve(root,'database/migrations/015-encrypted-diary-drafts.sql'),'utf8'))
  }
  async down():Promise<void> { throw Error('Gunakan migrasi lanjutan untuk pemulihan.') }
}

class PrivateMood1798848000011 implements MigrationInterface {
  async up(runner:QueryRunner) {
    await runner.query(readFileSync(resolve(root,'database/migrations/016-private-mood.sql'),'utf8'))
  }
  async down():Promise<void> { throw Error('Gunakan migrasi lanjutan untuk pemulihan.') }
}

class DiarySharing1798848000012 implements MigrationInterface {
  async up(runner:QueryRunner) {
    await runner.query(readFileSync(resolve(root,'database/migrations/017-diary-sharing.sql'),'utf8'))
  }
  async down():Promise<void> { throw Error('Gunakan migrasi lanjutan untuk pemulihan.') }
}

class LocalDiaryReflection1798848000013 implements MigrationInterface {
  async up(runner:QueryRunner) {
    await runner.query(readFileSync(resolve(root,'database/migrations/018-local-diary-reflection.sql'),'utf8'))
  }
  async down():Promise<void> { throw Error('Gunakan migrasi lanjutan untuk pemulihan.') }
}

class Agenda1798848000014 implements MigrationInterface {
  async up(runner:QueryRunner) {
    await runner.query(readFileSync(resolve(root,'database/migrations/019-agenda.sql'),'utf8'))
  }
  async down():Promise<void> { throw Error('Gunakan migrasi lanjutan untuk pemulihan.') }
}

class AgendaReminders1798848000015 implements MigrationInterface {
  async up(runner:QueryRunner) {
    await runner.query(readFileSync(resolve(root,'database/migrations/020-agenda-reminders.sql'),'utf8'))
  }
  async down():Promise<void> { throw Error('Gunakan migrasi lanjutan untuk pemulihan.') }
}

export function dbOptions(target: 'runtime' | 'owner' = 'runtime'): PostgresConnectionOptions {
  const database = required('POSTGRES_DB')
  if (process.env.NODE_ENV === 'production' || !/^[a-zA-Z0-9_]+_dev$/.test(database)) {
    throw Error('Gunakan database lokal khusus berakhiran _dev.')
  }
  const runtime = target === 'runtime'
  const username = required(runtime ? 'RK_APP_USER' : 'POSTGRES_USER')
  const password = required(runtime ? 'RK_APP_PASSWORD' : 'POSTGRES_PASSWORD')
  if (runtime && (!/^rk_app_[a-z0-9_]{1,54}$/.test(username) ||
    username === setting('POSTGRES_USER') || password === setting('POSTGRES_PASSWORD'))) {
    throw Error('Gunakan kredensial role aplikasi terpisah.')
  }
  return {
    type:'postgres', host:'127.0.0.1', port:port('POSTGRES_PORT',5432),
    username, password, database, schema:'public', synchronize:false,
    entities:[DemoGuideRow], migrations:runtime ? [] : [InitialRumahKita1798070400000, DemoGuides1798502400000, EmailOnboarding1798588800000,
      AccountSecurity1798675200000, Families1798761600000, RequestPrivacy1798761600001, DeferredOwner1798761600002, ChildAccounts1798761600003, GuardianApprovalConversion1798761600004, DeclarativeGuardianAdultManagers1798761600005, DiaryVault1798848000006, VaultGate1798848000007, VaultSignatures1798848000008, PersonalDiary1798848000009, EncryptedDiaryDrafts1798848000010, PrivateMood1798848000011, DiarySharing1798848000012, LocalDiaryReflection1798848000013, Agenda1798848000014, AgendaReminders1798848000015],
    migrationsRun:false, migrationsTableName:'rk_migrations', logging:false,
    installExtensions:false
  }
}

async function run(command:string) {
  if (!['migrate','runtime','seed','test'].includes(command)) throw Error('Perintah database tidak dikenal.')
  const owner = dbOptions('owner')
  const runtime = command === 'runtime' || command === 'test' ? dbOptions() : undefined
  const db = await new DataSource(owner).initialize()
  try {
    if (command === 'migrate') {
      const migrations = await db.runMigrations({transaction:'all'})
      console.log('Migrasi yang diterapkan:', migrations.map(m => m.name))
    } else if (command === 'runtime' && runtime) {
      await provisionRuntime(db, runtime)
      console.log('Role aplikasi terbatas siap.')
    } else if (command === 'seed') {
      await db.query(readFileSync(resolve(root, 'database/seeds/dev.sql'), 'utf8'))
      console.log('Panduan contoh siap.')
    } else if (command === 'test') {
      for (const file of ['postgres.sql','space-access.sql']) {
        await db.query(readFileSync(resolve(root, 'database/tests', file), 'utf8'))
      }
      console.log('Pengujian transaksi PostgreSQL lulus. Data uji dibatalkan.')
    }
  } finally {
    await db.destroy()
  }
}

if (require.main === module) run(process.argv[2]).catch((error: unknown) => {
  // Query errors may contain complete SQL statements and parameters.
  const code = (error as { code?: string }).code
  const reason = error instanceof Error && error.constructor === Error ? error.message : 'Periksa konfigurasi dan izin.'
  console.error('Perintah database gagal.', code ?? reason)
  process.exitCode = 1
})
