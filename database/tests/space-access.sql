-- Fiktif. ID anggota sengaja sama di dua ruang. Tidak ada hak lintas ruang.
BEGIN;
SET LOCAL search_path=rk,pg_catalog;
SET LOCAL plpgsql.check_asserts=on;
DO $$
DECLARE
  writer uuid := gen_random_uuid();
  reader uuid := gen_random_uuid();
  family_a uuid := gen_random_uuid();
  family_b uuid := gen_random_uuid();
  sender uuid := gen_random_uuid();
  recipient uuid := gen_random_uuid();
  entry uuid := gen_random_uuid();
BEGIN
  INSERT INTO profiles(id,display_name,born_on) VALUES (writer,'Penulis uji',date '1980-01-01'), (reader,'Pembaca uji',date '1980-01-01');
  INSERT INTO spaces(id,kind,label) VALUES (family_a,'core','Uji A'),(family_b,'extended','Uji B');
  INSERT INTO members(space_id,id,profile_id,role) VALUES
    (family_a,sender,writer,'owner'),(family_a,recipient,reader,'member'),
    (family_b,sender,writer,'member'),(family_b,recipient,reader,'owner');

  INSERT INTO journals(id,author_id,kind,local_day,body_cipher)
    VALUES(entry,writer,'diary',current_date,'test');
  INSERT INTO journal_grants(space_id,space_kind,journal_id,sender_id,reader_id,author_profile,audience)
    VALUES(family_a,'core',entry,sender,recipient,writer,'selected');

  PERFORM set_config('rk.profile_id',reader::text,true);
  PERFORM set_config('rk.space_id',family_a::text,true);
  ASSERT EXISTS(SELECT FROM read_journal(entry));
  PERFORM set_config('rk.space_id',family_b::text,true);
  ASSERT NOT EXISTS(SELECT FROM read_journal(entry));

  PERFORM set_config('rk.space_id',family_a::text,true);
  UPDATE members SET left_at=now() WHERE space_id=family_a AND id=recipient;
  ASSERT NOT EXISTS(SELECT FROM read_journal(entry));
  INSERT INTO members(space_id,profile_id) VALUES(family_a,reader);
  ASSERT NOT EXISTS(SELECT FROM read_journal(entry));
END $$;
ROLLBACK;
