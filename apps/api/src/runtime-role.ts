import { DataSource } from 'typeorm'
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions'

const functions = [
  'rk.agenda_action(uuid,text,uuid,uuid,jsonb)',
  'rk.agenda_tick(uuid,uuid)',
  'rk.diary_draft(uuid,jsonb,text,uuid,uuid,uuid,text)',
  'rk.private_mood(uuid,jsonb,text,uuid,integer,text)',
  'rk.diary_sharing(uuid,jsonb,text,uuid,uuid,jsonb)',
  'rk.diary_reflection(uuid,jsonb,text,uuid,jsonb)',
  'rk.private_diary(uuid,jsonb,text,uuid,integer,text)',
  'rk.session_account(uuid)', 'rk.vault_gate(uuid,text,jsonb)',
  'rk.family_action(uuid,text,uuid,uuid,jsonb)', 'rk.family_list(uuid,text,uuid)',
  'rk.auth_request(text,text,text,text,text)', 'rk.auth_password(text)',
  'rk.auth_start(text,text,text,text,text,text)', 'rk.auth_state(uuid,text,text)',
  'rk.auth_rotate(uuid,text,text)', 'rk.auth_me(uuid)', 'rk.auth_spaces(uuid)',
  'rk.auth_choose(uuid,uuid)', 'rk.auth_onboard(uuid,text,date,text,text,boolean)',
  'rk.reset_request(text,text)', 'rk.reset_consume(text,text)', 'rk.session_meta(uuid,text,text)',
  'rk.reauth_until(uuid)', 'rk.reauth_secret(uuid)', 'rk.reauth_mark(uuid)', 'rk.sessions_list(uuid)',
  'rk.sessions_revoke(uuid,uuid)', 'rk.sessions_revoke_many(uuid,boolean)', 'rk.identities_list(uuid)',
  'rk.identity_unlink(uuid,uuid)', 'rk.oauth_begin(text,text,text,text,uuid)',
  'rk.oauth_claim(text,text,text,text,uuid)', 'rk.oauth_login(text,text,text,text,text,text,text)',
  'rk.oauth_link(uuid,text,text,text)', 'rk.oauth_reauth(uuid,text,text)',
  'rk.child_action(uuid,text,uuid,uuid,jsonb)', 'rk.child_list(uuid,uuid)', 'rk.pin_secret(text)',
  'rk.pin_failed(text)', 'rk.pin_start(text,text,text,text)', 'rk.pin_self(uuid)', 'rk.pin_change(uuid,text,text)',
  'rk.conversion_request(uuid,text,text,text,text,text)', 'rk.conversion_verify(uuid,text,text,text)'
]

export async function verifyRuntime(db: DataSource, provisioning = false): Promise<void> {
  const rows: { allowed: boolean }[] = await db.query(`
    SELECT NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
      AND NOT EXISTS (SELECT FROM pg_auth_members WHERE member = r.oid)
      AND NOT has_database_privilege(current_database(), 'CREATE')
      AND NOT has_schema_privilege('public', 'CREATE')
      AND NOT has_schema_privilege('rk', 'CREATE')
      AND ($2 OR (has_schema_privilege('rk', 'USAGE')
        AND has_table_privilege('rk.demo_guides', 'SELECT')
        AND NOT EXISTS(SELECT FROM unnest($1::text[]) f
          WHERE NOT has_function_privilege(f,'EXECUTE'))))
      AND NOT EXISTS (
        SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname = 'rk' AND c.relkind IN ('r','v','m','p')
        AND (has_table_privilege(c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
          OR (c.relname <> 'demo_guides' AND has_any_column_privilege(c.oid, 'SELECT,INSERT,UPDATE,REFERENCES')))
      )
      AND NOT EXISTS (
        SELECT FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
        WHERE n.nspname='rk' AND has_function_privilege(p.oid,'EXECUTE')
          AND ('rk.' || p.proname || '(' || replace(oidvectortypes(p.proargtypes),' ','') || ')') <> ALL($1::text[])
      ) AS allowed
    FROM pg_roles r WHERE rolname=current_user
  `, [functions, provisioning])
  if (rows[0]?.allowed !== true) throw Error('Hak role aplikasi tidak sesuai dengan batas aplikasi.')
}

export async function openRuntime(options: PostgresConnectionOptions): Promise<DataSource> {
  const db = await new DataSource(options).initialize()
  try {
    await verifyRuntime(db)
    return db
  } catch (error) {
    await db.destroy()
    throw error
  }
}

export async function provisionRuntime(owner: DataSource, options: PostgresConnectionOptions) {
  const name = options.username
  if (owner.options.type !== 'postgres' || !name || !/^rk_app_[a-z0-9_]{1,54}$/.test(name) || name === owner.options.username) {
    throw Error('Nama role aplikasi tidak valid.')
  }
  await owner.transaction(async manager => {
    const existing: unknown[] = await manager.query('SELECT 1 FROM pg_roles WHERE rolname=$1', [name])
    if (existing.length) {
      // Authenticate before extending a previously provisioned login. Never reset its password.
      const current = await new DataSource(options).initialize()
      try { await verifyRuntime(current, true) } finally { await current.destroy() }
    } else {
      // Identifiers and password are quoted by PostgreSQL. Never print the statement.
      const [row]: { statement:string }[] = await manager.query(
      "SELECT format('CREATE ROLE %I LOGIN NOINHERIT PASSWORD %L', $1::text, $2::text) AS statement",
      [name, options.password]
    )
      await manager.query(row.statement)
    }
    await manager.query('GRANT EXECUTE ON FUNCTION ' + functions.join(', ') + ' TO "' + name + '"')
    await manager.query('GRANT USAGE ON SCHEMA rk TO "' + name + '"')
    await manager.query('GRANT SELECT ON rk.demo_guides TO "' + name + '"')
  })
  const runtime = await openRuntime(options)
  await runtime.destroy()
}
