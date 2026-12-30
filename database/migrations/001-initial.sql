BEGIN;
CREATE SCHEMA rk;
REVOKE ALL ON SCHEMA rk FROM PUBLIC;
SET LOCAL search_path=rk,pg_catalog;
CREATE TABLE profiles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  display_name text NOT NULL,
  born_on date,
  layout text DEFAULT 'adult' NOT NULL,
  zone text DEFAULT 'Asia/Jakarta' NOT NULL,
  status text DEFAULT 'active' CHECK (status IN ('active','memorial','closed')) NOT NULL,
  PRIMARY KEY (id)
);
CREATE TABLE accounts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  profile_id uuid NOT NULL,
  managed boolean DEFAULT false NOT NULL,
  disabled_at timestamptz,
  PRIMARY KEY (id),
  FOREIGN KEY (profile_id) REFERENCES profiles (id),
  UNIQUE (profile_id)
);
CREATE TABLE identities (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  account_id uuid NOT NULL,
  provider text CHECK (provider IN ('email','google','apple','username')) NOT NULL,
  subject text NOT NULL,
  secret_hash text,
  verified_at timestamptz,
  PRIMARY KEY (id),
  FOREIGN KEY (account_id) REFERENCES accounts (id),
  UNIQUE (provider,subject),
  CHECK (provider NOT IN ('email','username') OR secret_hash IS NOT NULL)
);
CREATE TABLE sessions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  account_id uuid NOT NULL,
  token_hash text UNIQUE NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  last_space_id uuid,
  PRIMARY KEY (id),
  FOREIGN KEY (account_id) REFERENCES accounts (id)
);
CREATE TABLE spaces (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  personal_owner uuid,
  kind text CHECK (kind IN ('personal','core','extended')) NOT NULL,
  label text NOT NULL,
  zone text DEFAULT 'Asia/Jakarta' NOT NULL,
  archived_at timestamptz,
  PRIMARY KEY (id),
  FOREIGN KEY (personal_owner) REFERENCES profiles (id),
  UNIQUE (id,kind),
  UNIQUE (personal_owner),
  CHECK ((kind='personal')=(personal_owner IS NOT NULL))
);
CREATE TABLE members (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  profile_id uuid NOT NULL,
  role text DEFAULT 'member' CHECK (role IN ('owner','admin','member')) NOT NULL,
  kin_label text,
  left_at timestamptz,
  child boolean DEFAULT false NOT NULL,
  cashier boolean DEFAULT false NOT NULL,
  cash_age smallint CHECK (cash_age BETWEEN 0 AND 120),
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (profile_id) REFERENCES profiles (id),
  UNIQUE (space_id,id,profile_id),
  CHECK (NOT child OR NOT cashier)
);
CREATE TABLE guardians (
  space_id uuid NOT NULL,
  space_kind text NOT NULL CHECK (space_kind IN ('core','extended')),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  guardian_id uuid NOT NULL,
  child_id uuid NOT NULL,
  verified_at timestamptz,
  ended_at timestamptz,
  sets_age boolean DEFAULT false NOT NULL,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,guardian_id) REFERENCES members (space_id,id),
  FOREIGN KEY (space_id,child_id) REFERENCES members (space_id,id),
  CHECK (guardian_id<>child_id)
);
CREATE TABLE invites (
  space_id uuid NOT NULL,
  space_kind text NOT NULL CHECK (space_kind IN ('core','extended')),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  issuer_id uuid NOT NULL,
  token_hash text UNIQUE NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,issuer_id) REFERENCES members (space_id,id),
  CHECK (expires_at>created_at)
);
CREATE TABLE join_requests (
  space_id uuid NOT NULL,
  space_kind text NOT NULL CHECK (space_kind IN ('core','extended')),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  invite_id uuid NOT NULL,
  applicant_id uuid NOT NULL,
  reviewer_id uuid,
  status text DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled')) NOT NULL,
  decided_at timestamptz,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,invite_id) REFERENCES invites (space_id,id),
  FOREIGN KEY (applicant_id) REFERENCES profiles (id),
  FOREIGN KEY (space_id,reviewer_id) REFERENCES members (space_id,id),
  UNIQUE (space_id,invite_id,applicant_id)
);
CREATE TABLE kinships (
  space_id uuid NOT NULL,
  space_kind text NOT NULL CHECK (space_kind IN ('core','extended')),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  source_id uuid NOT NULL,
  target_id uuid NOT NULL,
  kind text CHECK (kind IN ('parent','partner')) NOT NULL,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,source_id) REFERENCES members (space_id,id),
  FOREIGN KEY (space_id,target_id) REFERENCES members (space_id,id),
  CHECK (source_id<>target_id),
  UNIQUE (space_id,source_id,target_id,kind)
);
CREATE TABLE journals (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  author_id uuid NOT NULL,
  kind text CHECK (kind IN ('diary','mood')) NOT NULL,
  local_day date NOT NULL,
  body_cipher bytea,
  mood smallint CHECK (mood BETWEEN 1 AND 5),
  revision integer DEFAULT 1 CHECK (revision>0) NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  FOREIGN KEY (author_id) REFERENCES profiles (id),
  CHECK ((kind='mood' AND mood IS NOT NULL) OR (kind='diary' AND body_cipher IS NOT NULL)),
  UNIQUE (id,author_id)
);
CREATE TABLE journal_grants (
  space_id uuid NOT NULL,
  space_kind text NOT NULL CHECK (space_kind IN ('core','extended')),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  journal_id uuid NOT NULL,
  sender_id uuid NOT NULL,
  reader_id uuid NOT NULL,
  audience text CHECK (audience IN ('selected','family')) NOT NULL,
  revoked_at timestamptz,
  author_profile uuid NOT NULL,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (journal_id) REFERENCES journals (id),
  FOREIGN KEY (space_id,sender_id) REFERENCES members (space_id,id),
  FOREIGN KEY (space_id,reader_id) REFERENCES members (space_id,id),
  FOREIGN KEY (journal_id,author_profile) REFERENCES journals (id,author_id),
  FOREIGN KEY (space_id,sender_id,author_profile) REFERENCES members (space_id,id,profile_id),
  CHECK (sender_id<>reader_id)
);
CREATE TABLE consents (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  subject_id uuid NOT NULL,
  approver_id uuid NOT NULL,
  purpose text NOT NULL,
  policy_version text NOT NULL,
  revoked_at timestamptz,
  PRIMARY KEY (id),
  FOREIGN KEY (subject_id) REFERENCES profiles (id),
  FOREIGN KEY (approver_id) REFERENCES profiles (id)
);
CREATE TABLE reflections (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  journal_id uuid NOT NULL,
  revision integer NOT NULL,
  result_cipher bytea,
  status text DEFAULT 'pending' CHECK (status IN ('pending','ready','failed','discarded')) NOT NULL,
  PRIMARY KEY (id),
  FOREIGN KEY (journal_id) REFERENCES journals (id),
  UNIQUE (journal_id,revision)
);
CREATE TABLE articles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  topic text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  published_at timestamptz,
  PRIMARY KEY (id)
);
CREATE TABLE notifications (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  recipient_id uuid NOT NULL,
  kind text NOT NULL,
  source_id uuid,
  due_at timestamptz NOT NULL,
  read_at timestamptz,
  dedup_key text NOT NULL,
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,recipient_id) REFERENCES members (space_id,id),
  UNIQUE (space_id,recipient_id,dedup_key)
);
CREATE TABLE preferences (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  profile_id uuid NOT NULL,
  category text NOT NULL,
  enabled boolean DEFAULT true NOT NULL,
  PRIMARY KEY (id),
  FOREIGN KEY (profile_id) REFERENCES profiles (id),
  UNIQUE (profile_id,category)
);
CREATE TABLE events (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  creator_id uuid NOT NULL,
  kind text CHECK (kind IN ('event','special','trip')) NOT NULL,
  title text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  zone text NOT NULL,
  rrule text,
  remind_minutes integer CHECK (remind_minutes>=0),
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id),
  CHECK (ends_at IS NULL OR ends_at>=starts_at)
);
CREATE TABLE attendees (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  event_id uuid NOT NULL,
  member_id uuid NOT NULL,
  status text DEFAULT 'invited' CHECK (status IN ('invited','yes','no','maybe')) NOT NULL,
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,event_id) REFERENCES events (space_id,id),
  FOREIGN KEY (space_id,member_id) REFERENCES members (space_id,id),
  UNIQUE (space_id,event_id,member_id)
);
CREATE TABLE trips (
  space_id uuid NOT NULL,
  space_kind text NOT NULL CHECK (space_kind IN ('core','extended')),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  event_id uuid NOT NULL,
  destination text NOT NULL,
  estimate_idr bigint DEFAULT 0 CHECK (estimate_idr>=0) NOT NULL,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,event_id) REFERENCES events (space_id,id),
  UNIQUE (space_id,event_id)
);
CREATE TABLE trip_items (
  space_id uuid NOT NULL,
  space_kind text NOT NULL CHECK (space_kind IN ('core','extended')),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  trip_id uuid NOT NULL,
  label text NOT NULL,
  planned_at timestamptz,
  done boolean DEFAULT false NOT NULL,
  cost_idr bigint CHECK (cost_idr>=0),
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,trip_id) REFERENCES trips (space_id,id)
);
CREATE TABLE tasks (
  space_id uuid NOT NULL,
  space_kind text NOT NULL CHECK (space_kind IN ('core','extended')),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  creator_id uuid NOT NULL,
  assignee_id uuid NOT NULL,
  title text NOT NULL,
  rrule text,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id),
  FOREIGN KEY (space_id,assignee_id) REFERENCES members (space_id,id)
);
CREATE TABLE task_runs (
  space_id uuid NOT NULL,
  space_kind text NOT NULL CHECK (space_kind IN ('core','extended')),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  task_id uuid NOT NULL,
  due_at timestamptz NOT NULL,
  completed_at timestamptz,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,task_id) REFERENCES tasks (space_id,id),
  UNIQUE (space_id,task_id,due_at)
);
CREATE TABLE shopping (
  space_id uuid NOT NULL,
  space_kind text NOT NULL CHECK (space_kind IN ('core','extended')),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  creator_id uuid NOT NULL,
  buyer_id uuid,
  label text NOT NULL,
  quantity text NOT NULL,
  bought_at timestamptz,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id),
  FOREIGN KEY (space_id,buyer_id) REFERENCES members (space_id,id)
);
CREATE TABLE polls (
  space_id uuid NOT NULL,
  space_kind text NOT NULL CHECK (space_kind IN ('core','extended')),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  creator_id uuid NOT NULL,
  question text NOT NULL,
  closes_at timestamptz NOT NULL,
  cancelled_at timestamptz,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id),
  CHECK (closes_at>created_at)
);
CREATE TABLE options (
  space_id uuid NOT NULL,
  space_kind text NOT NULL CHECK (space_kind IN ('core','extended')),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  poll_id uuid NOT NULL,
  label text NOT NULL,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,poll_id) REFERENCES polls (space_id,id),
  UNIQUE (space_id,poll_id,id),
  UNIQUE (space_id,poll_id,label)
);
CREATE TABLE ballots (
  space_id uuid NOT NULL,
  space_kind text NOT NULL CHECK (space_kind IN ('core','extended')),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  poll_id uuid NOT NULL,
  voter_id uuid NOT NULL,
  option_id uuid,
  voted_at timestamptz,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,poll_id) REFERENCES polls (space_id,id),
  FOREIGN KEY (space_id,voter_id) REFERENCES members (space_id,id),
  UNIQUE (space_id,poll_id,voter_id),
  FOREIGN KEY (space_id,poll_id,option_id) REFERENCES options (space_id,poll_id,id)
);
CREATE TABLE drive_links (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  owner_id uuid NOT NULL,
  vault_ref text NOT NULL,
  revoked_at timestamptz,
  PRIMARY KEY (id),
  FOREIGN KEY (owner_id) REFERENCES profiles (id)
);
CREATE TABLE storage (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  connection_id uuid NOT NULL,
  manager_id uuid NOT NULL,
  folder_ref text NOT NULL,
  disconnected_at timestamptz,
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (connection_id) REFERENCES drive_links (id),
  FOREIGN KEY (space_id,manager_id) REFERENCES members (space_id,id)
);
CREATE TABLE assets (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  storage_id uuid NOT NULL,
  uploader_id uuid NOT NULL,
  provider_key text NOT NULL,
  mime_type text NOT NULL,
  bytes bigint CHECK (bytes>=0) NOT NULL,
  status text DEFAULT 'pending' CHECK (status IN ('pending','ready','failed','missing','revoking')) NOT NULL,
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,storage_id) REFERENCES storage (space_id,id),
  FOREIGN KEY (space_id,uploader_id) REFERENCES members (space_id,id),
  UNIQUE (space_id,storage_id,provider_key)
);
CREATE TABLE journal_media (
  space_id uuid NOT NULL,
  space_kind text NOT NULL DEFAULT 'personal' CHECK (space_kind='personal'),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  journal_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  author_profile uuid NOT NULL,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (journal_id) REFERENCES journals (id),
  FOREIGN KEY (space_id,asset_id) REFERENCES assets (space_id,id),
  FOREIGN KEY (journal_id,author_profile) REFERENCES journals (id,author_id),
  UNIQUE (space_id,asset_id)
);
CREATE TABLE resources (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  creator_id uuid NOT NULL,
  kind text CHECK (kind IN ('album','capsule','recipe','medical','document','emergency')) NOT NULL,
  title_cipher bytea NOT NULL,
  unlock_at timestamptz,
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id),
  CHECK ((kind='capsule')=(unlock_at IS NOT NULL))
);
CREATE TABLE recipients (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  resource_id uuid NOT NULL,
  member_id uuid NOT NULL,
  revoked_at timestamptz,
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,resource_id) REFERENCES resources (space_id,id),
  FOREIGN KEY (space_id,member_id) REFERENCES members (space_id,id),
  UNIQUE (space_id,resource_id,member_id)
);
CREATE TABLE resource_files (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  resource_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  caption_cipher bytea,
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,resource_id) REFERENCES resources (space_id,id),
  FOREIGN KEY (space_id,asset_id) REFERENCES assets (space_id,id),
  UNIQUE (space_id,asset_id)
);
CREATE TABLE albums (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  resource_id uuid NOT NULL,
  event_id uuid,
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,resource_id) REFERENCES resources (space_id,id),
  FOREIGN KEY (space_id,event_id) REFERENCES events (space_id,id),
  UNIQUE (space_id,resource_id)
);
CREATE TABLE capsules (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  resource_id uuid NOT NULL,
  message_cipher bytea NOT NULL,
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,resource_id) REFERENCES resources (space_id,id),
  UNIQUE (space_id,resource_id)
);
CREATE TABLE recipes (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  resource_id uuid NOT NULL,
  servings integer CHECK (servings>0) NOT NULL,
  ingredients jsonb NOT NULL,
  steps jsonb NOT NULL,
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,resource_id) REFERENCES resources (space_id,id),
  UNIQUE (space_id,resource_id)
);
CREATE TABLE sensitive_records (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  resource_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  payload_cipher bytea NOT NULL,
  expires_on date,
  reminder_at timestamptz,
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,resource_id) REFERENCES resources (space_id,id),
  FOREIGN KEY (space_id,subject_id) REFERENCES members (space_id,id),
  UNIQUE (space_id,resource_id)
);
CREATE TABLE recaps (
  space_id uuid NOT NULL,
  space_kind text NOT NULL CHECK (space_kind IN ('core','extended')),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  recipient_id uuid NOT NULL,
  period_start date NOT NULL,
  period_end date NOT NULL,
  generated_at timestamptz,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,recipient_id) REFERENCES members (space_id,id),
  CHECK (period_end>period_start),
  UNIQUE (space_id,recipient_id,period_start,period_end)
);
CREATE TABLE suggestions (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  event_id uuid NOT NULL,
  recipient_id uuid NOT NULL,
  template_key text NOT NULL,
  dismissed_at timestamptz,
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,event_id) REFERENCES events (space_id,id),
  FOREIGN KEY (space_id,recipient_id) REFERENCES members (space_id,id),
  FOREIGN KEY (space_id,event_id,recipient_id) REFERENCES attendees (space_id,event_id,member_id)
);
CREATE TABLE wallets (
  space_id uuid NOT NULL,
  space_kind text NOT NULL DEFAULT 'core' CHECK (space_kind='core'),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  child_id uuid,
  kind text CHECK (kind IN ('cash','allowance','saving','external')) NOT NULL,
  label text NOT NULL,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,child_id) REFERENCES members (space_id,id),
  CHECK ((kind='allowance')=(child_id IS NOT NULL))
);
CREATE TABLE categories (
  space_id uuid NOT NULL,
  space_kind text NOT NULL DEFAULT 'core' CHECK (space_kind='core'),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  label text NOT NULL,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  UNIQUE (space_id,label)
);
CREATE TABLE budgets (
  space_id uuid NOT NULL,
  space_kind text NOT NULL DEFAULT 'core' CHECK (space_kind='core'),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  category_id uuid NOT NULL,
  month_start date NOT NULL,
  limit_idr bigint CHECK (limit_idr>=0) NOT NULL,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,category_id) REFERENCES categories (space_id,id),
  UNIQUE (space_id,month_start,category_id)
);
CREATE TABLE bills (
  space_id uuid NOT NULL,
  space_kind text NOT NULL DEFAULT 'core' CHECK (space_kind='core'),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  creator_id uuid NOT NULL,
  category_id uuid NOT NULL,
  title text NOT NULL,
  amount_idr bigint CHECK (amount_idr>0) NOT NULL,
  due_at timestamptz NOT NULL,
  rrule text,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id),
  FOREIGN KEY (space_id,category_id) REFERENCES categories (space_id,id)
);
CREATE TABLE goals (
  space_id uuid NOT NULL,
  space_kind text NOT NULL DEFAULT 'core' CHECK (space_kind='core'),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  wallet_id uuid NOT NULL,
  creator_id uuid NOT NULL,
  target_idr bigint CHECK (target_idr>0) NOT NULL,
  deadline date,
  archived_at timestamptz,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,wallet_id) REFERENCES wallets (space_id,id),
  FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id),
  UNIQUE (space_id,wallet_id)
);
CREATE TABLE receipts (
  space_id uuid NOT NULL,
  space_kind text NOT NULL DEFAULT 'core' CHECK (space_kind='core'),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  asset_id uuid NOT NULL,
  creator_id uuid NOT NULL,
  preview_cipher bytea,
  status text DEFAULT 'draft' CHECK (status IN ('draft','confirmed','cancelled','failed')) NOT NULL,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,asset_id) REFERENCES assets (space_id,id),
  FOREIGN KEY (space_id,creator_id) REFERENCES members (space_id,id),
  UNIQUE (space_id,asset_id)
);
CREATE TABLE transfers (
  space_id uuid NOT NULL,
  space_kind text NOT NULL DEFAULT 'core' CHECK (space_kind='core'),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  from_id uuid NOT NULL,
  to_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  category_id uuid,
  receipt_id uuid,
  bill_id uuid,
  amount_idr bigint CHECK (amount_idr>0) NOT NULL,
  posted_at timestamptz DEFAULT now() NOT NULL,
  request_key uuid NOT NULL,
  reverses_id uuid,
  note_cipher bytea,
  FOREIGN KEY (space_id,space_kind) REFERENCES spaces (id,kind),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,from_id) REFERENCES wallets (space_id,id),
  FOREIGN KEY (space_id,to_id) REFERENCES wallets (space_id,id),
  FOREIGN KEY (space_id,actor_id) REFERENCES members (space_id,id),
  FOREIGN KEY (space_id,category_id) REFERENCES categories (space_id,id),
  FOREIGN KEY (space_id,receipt_id) REFERENCES receipts (space_id,id),
  FOREIGN KEY (space_id,bill_id) REFERENCES bills (space_id,id),
  CHECK (from_id<>to_id),
  UNIQUE (space_id,request_key),
  UNIQUE (space_id,receipt_id),
  UNIQUE (space_id,reverses_id),
  FOREIGN KEY (space_id,reverses_id) REFERENCES transfers (space_id,id)
);
CREATE TABLE audit_log (
  space_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid,
  action text NOT NULL,
  object_type text NOT NULL,
  object_id uuid NOT NULL,
  outcome text NOT NULL,
  FOREIGN KEY (space_id) REFERENCES spaces (id),
  PRIMARY KEY (space_id,id),
  FOREIGN KEY (space_id,actor_id) REFERENCES members (space_id,id)
);
ALTER TABLE sessions ADD FOREIGN KEY (last_space_id) REFERENCES spaces (id);
CREATE INDEX ix_identities_1 ON identities (account_id);
CREATE INDEX ix_sessions_2 ON sessions (account_id);
CREATE INDEX ix_sessions_3 ON sessions (last_space_id);
CREATE INDEX ix_members_4 ON members (profile_id);
CREATE UNIQUE INDEX ix_members_5 ON members (space_id,profile_id) WHERE left_at IS NULL;
CREATE UNIQUE INDEX ix_members_6 ON members (space_id) WHERE role='owner' AND left_at IS NULL;
CREATE INDEX ix_guardians_7 ON guardians (space_id,guardian_id);
CREATE INDEX ix_guardians_8 ON guardians (space_id,child_id);
CREATE UNIQUE INDEX ix_guardians_9 ON guardians (space_id,guardian_id,child_id) WHERE ended_at IS NULL;
CREATE INDEX ix_invites_10 ON invites (space_id,issuer_id);
CREATE INDEX ix_join_requests_11 ON join_requests (applicant_id);
CREATE INDEX ix_join_requests_12 ON join_requests (space_id,reviewer_id);
CREATE UNIQUE INDEX ix_join_requests_13 ON join_requests (space_id,applicant_id) WHERE status='pending';
CREATE INDEX ix_kinships_14 ON kinships (space_id,target_id);
CREATE INDEX ix_journals_15 ON journals (author_id);
CREATE UNIQUE INDEX ix_journals_16 ON journals (author_id,local_day) WHERE kind='mood' AND deleted_at IS NULL;
CREATE INDEX ix_journals_17 ON journals (author_id,local_day DESC) WHERE deleted_at IS NULL;
CREATE INDEX ix_journal_grants_18 ON journal_grants (journal_id);
CREATE INDEX ix_journal_grants_19 ON journal_grants (space_id,sender_id);
CREATE INDEX ix_journal_grants_20 ON journal_grants (space_id,reader_id);
CREATE UNIQUE INDEX ix_journal_grants_21 ON journal_grants (space_id,journal_id,reader_id) WHERE revoked_at IS NULL;
CREATE INDEX ix_consents_22 ON consents (subject_id);
CREATE INDEX ix_consents_23 ON consents (approver_id);
CREATE INDEX ix_notifications_24 ON notifications (space_id,recipient_id,due_at) WHERE read_at IS NULL AND deleted_at IS NULL;
CREATE INDEX ix_events_25 ON events (space_id,creator_id);
CREATE INDEX ix_events_26 ON events (space_id,starts_at) WHERE deleted_at IS NULL;
CREATE INDEX ix_attendees_27 ON attendees (space_id,member_id);
CREATE INDEX ix_trip_items_28 ON trip_items (space_id,trip_id);
CREATE INDEX ix_tasks_29 ON tasks (space_id,creator_id);
CREATE INDEX ix_tasks_30 ON tasks (space_id,assignee_id);
CREATE INDEX ix_shopping_31 ON shopping (space_id,creator_id);
CREATE INDEX ix_shopping_32 ON shopping (space_id,buyer_id);
CREATE INDEX ix_polls_33 ON polls (space_id,creator_id);
CREATE INDEX ix_ballots_34 ON ballots (space_id,voter_id);
CREATE INDEX ix_ballots_35 ON ballots (space_id,poll_id,option_id);
CREATE INDEX ix_drive_links_36 ON drive_links (owner_id);
CREATE INDEX ix_storage_37 ON storage (connection_id);
CREATE INDEX ix_storage_38 ON storage (space_id,manager_id);
CREATE INDEX ix_assets_39 ON assets (space_id,uploader_id);
CREATE INDEX ix_journal_media_40 ON journal_media (journal_id);
CREATE INDEX ix_resources_41 ON resources (space_id,creator_id);
CREATE INDEX ix_recipients_42 ON recipients (space_id,member_id);
CREATE INDEX ix_resource_files_43 ON resource_files (space_id,resource_id);
CREATE INDEX ix_albums_44 ON albums (space_id,event_id);
CREATE INDEX ix_sensitive_records_45 ON sensitive_records (space_id,subject_id);
CREATE INDEX ix_suggestions_46 ON suggestions (space_id,event_id);
CREATE INDEX ix_suggestions_47 ON suggestions (space_id,recipient_id);
CREATE INDEX ix_wallets_48 ON wallets (space_id,child_id);
CREATE UNIQUE INDEX ix_wallets_49 ON wallets (space_id,child_id) WHERE kind='allowance';
CREATE INDEX ix_budgets_50 ON budgets (space_id,category_id);
CREATE INDEX ix_bills_51 ON bills (space_id,creator_id);
CREATE INDEX ix_bills_52 ON bills (space_id,category_id);
CREATE INDEX ix_goals_53 ON goals (space_id,creator_id);
CREATE INDEX ix_receipts_54 ON receipts (space_id,creator_id);
CREATE INDEX ix_transfers_55 ON transfers (space_id,from_id);
CREATE INDEX ix_transfers_56 ON transfers (space_id,to_id);
CREATE INDEX ix_transfers_57 ON transfers (space_id,actor_id);
CREATE INDEX ix_transfers_58 ON transfers (space_id,category_id);
CREATE INDEX ix_transfers_59 ON transfers (space_id,bill_id);
CREATE INDEX ix_transfers_60 ON transfers (space_id,posted_at DESC);
CREATE INDEX ix_audit_log_61 ON audit_log (space_id,actor_id);
CREATE INDEX ix_audit_log_62 ON audit_log (space_id,created_at DESC);
-- Akses baca terbatas bagi layanan tepercaya. Jangan berikan akses tabel ke klien.
CREATE FUNCTION actor() RETURNS uuid LANGUAGE sql STABLE AS $$
 SELECT nullif(current_setting('rk.profile_id',true),'')::uuid
$$;
CREATE FUNCTION can_read_cash(s uuid) RETURNS boolean LANGUAGE sql STABLE
SECURITY DEFINER SET search_path=pg_catalog,rk AS $$
 SELECT EXISTS (SELECT FROM members m JOIN spaces w ON w.id=m.space_id
 JOIN profiles p ON p.id=m.profile_id
 WHERE w.id=s AND w.kind='core' AND w.archived_at IS NULL AND m.left_at IS NULL
 AND p.id=actor() AND p.status='active' AND p.deleted_at IS NULL
 AND (NOT m.child OR (p.born_on IS NOT NULL AND m.cash_age IS NOT NULL AND
 (CURRENT_TIMESTAMP AT TIME ZONE w.zone)::date >= (p.born_on + make_interval(years=>m.cash_age))::date)))
$$;
CREATE FUNCTION read_journal(j uuid) RETURNS TABLE(entry_id uuid,content bytea,mood_value smallint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,rk AS $$
 SELECT x.id,x.body_cipher,x.mood FROM journals x
 WHERE x.id=j AND x.deleted_at IS NULL AND EXISTS
 (SELECT FROM profiles p WHERE p.id=actor() AND p.status='active' AND p.deleted_at IS NULL)
 AND (x.author_id=actor() OR EXISTS (
 SELECT FROM journal_grants g JOIN spaces s ON s.id=g.space_id
 JOIN members a ON (a.space_id,a.id)=(g.space_id,g.sender_id)
 JOIN members b ON (b.space_id,b.id)=(g.space_id,g.reader_id)
 WHERE g.journal_id=x.id AND g.revoked_at IS NULL AND s.archived_at IS NULL
 AND a.left_at IS NULL AND b.left_at IS NULL AND b.profile_id=actor()
 AND g.space_id=nullif(current_setting('rk.space_id',true),'')::uuid))
$$;
CREATE FUNCTION read_reflection(j uuid) RETURNS bytea LANGUAGE sql STABLE
SECURITY DEFINER SET search_path=pg_catalog,rk AS $$
 SELECT r.result_cipher FROM reflections r JOIN journals x ON x.id=r.journal_id
 JOIN profiles p ON p.id=x.author_id
 WHERE x.id=j AND x.author_id=actor() AND x.deleted_at IS NULL
 AND p.status='active' AND p.deleted_at IS NULL AND r.revision=x.revision AND r.status='ready'
$$;
CREATE FUNCTION journal_revision() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,rk AS $$
BEGIN
 IF NEW.author_id<>OLD.author_id THEN RAISE EXCEPTION 'Immutable author'; END IF;
 NEW.revision:=OLD.revision+1;
 NEW.updated_at:=now();
 UPDATE reflections SET status='discarded', result_cipher=NULL WHERE journal_id=OLD.id;
 IF NEW.deleted_at IS NOT NULL THEN
  UPDATE journal_grants SET revoked_at=now() WHERE journal_id=OLD.id AND revoked_at IS NULL;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER revise BEFORE UPDATE ON journals FOR EACH ROW EXECUTE FUNCTION journal_revision();
CREATE FUNCTION media_owner() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,rk AS $$
BEGIN
 IF NOT EXISTS (SELECT FROM spaces WHERE id=NEW.space_id AND personal_owner=NEW.author_profile)
 THEN RAISE EXCEPTION 'Private media owner mismatch'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER verify_media BEFORE INSERT OR UPDATE ON journal_media FOR EACH ROW EXECUTE FUNCTION media_owner();

CREATE VIEW postings AS
 SELECT space_id,id AS transfer_id,from_id AS wallet_id,-amount_idr AS amount_idr FROM transfers
 UNION ALL SELECT space_id,id,to_id,amount_idr FROM transfers;
CREATE VIEW balances AS
 SELECT w.space_id,w.id AS wallet_id,coalesce(sum(p.amount_idr),0) AS balance_idr
 FROM wallets w LEFT JOIN postings p ON (p.space_id,p.wallet_id)=(w.space_id,w.id)
 GROUP BY w.space_id,w.id;
CREATE VIEW cash_flow AS
 SELECT t.space_id,t.id,t.posted_at,t.category_id,
 CASE WHEN b.kind='external' AND t.reverses_id IS NULL THEN t.amount_idr
      WHEN a.kind='external' AND t.reverses_id IS NOT NULL THEN -t.amount_idr ELSE 0 END AS expense_idr,
 CASE WHEN a.kind='external' AND t.reverses_id IS NULL THEN t.amount_idr
      WHEN b.kind='external' AND t.reverses_id IS NOT NULL THEN -t.amount_idr ELSE 0 END AS income_idr
 FROM transfers t JOIN wallets a ON (a.space_id,a.id)=(t.space_id,t.from_id)
 JOIN wallets b ON (b.space_id,b.id)=(t.space_id,t.to_id);
CREATE FUNCTION validate_transfer() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,rk AS $$
DECLARE orig transfers%ROWTYPE; src wallets%ROWTYPE; dst wallets%ROWTYPE;
BEGIN
 PERFORM id FROM wallets WHERE space_id=NEW.space_id AND id IN (NEW.from_id,NEW.to_id) ORDER BY id FOR UPDATE;
 SELECT * INTO STRICT src FROM wallets WHERE space_id=NEW.space_id AND id=NEW.from_id;
 SELECT * INTO STRICT dst FROM wallets WHERE space_id=NEW.space_id AND id=NEW.to_id;
 IF src.kind='external' AND dst.kind='external' THEN RAISE EXCEPTION 'Two external accounts'; END IF;
 IF NEW.reverses_id IS NOT NULL THEN
  SELECT * INTO STRICT orig FROM transfers WHERE id=NEW.reverses_id AND space_id=NEW.space_id;
  IF orig.reverses_id IS NOT NULL OR orig.from_id<>NEW.to_id OR orig.to_id<>NEW.from_id
    OR orig.amount_idr<>NEW.amount_idr OR orig.category_id IS DISTINCT FROM NEW.category_id
    OR orig.actor_id<>NEW.actor_id OR NEW.receipt_id IS NOT NULL
  THEN RAISE EXCEPTION 'Invalid reversal'; END IF;
 END IF;
 IF NEW.receipt_id IS NOT NULL AND NOT EXISTS (SELECT FROM receipts WHERE space_id=NEW.space_id
 AND id=NEW.receipt_id AND status='confirmed' AND creator_id=NEW.actor_id)
 THEN RAISE EXCEPTION 'Receipt not confirmed'; END IF;
 IF src.kind<>'external' AND (SELECT balance_idr FROM balances WHERE space_id=NEW.space_id AND wallet_id=NEW.from_id)<NEW.amount_idr
 THEN RAISE EXCEPTION 'Insufficient balance'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_transfer BEFORE INSERT ON transfers FOR EACH ROW EXECUTE FUNCTION validate_transfer();
CREATE FUNCTION immutable_row() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Append only'; END $$;
CREATE TRIGGER immutable_ledger BEFORE UPDATE OR DELETE ON transfers FOR EACH ROW EXECUTE FUNCTION immutable_row();
CREATE TRIGGER immutable_audit BEFORE UPDATE OR DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION immutable_row();
CREATE TRIGGER immutable_kind BEFORE UPDATE OF kind,child_id ON wallets FOR EACH ROW EXECUTE FUNCTION immutable_row();
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA rk FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA rk FROM PUBLIC;
COMMIT;
