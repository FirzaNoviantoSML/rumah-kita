-- Jalankan dengan psql -v ON_ERROR_STOP=1 pada database uji sebagai pemilik skema.
BEGIN;
SET LOCAL search_path=rk,pg_catalog;
SET LOCAL plpgsql.check_asserts=on;
DO $$
DECLARE
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid();
 f uuid:=gen_random_uuid(); ma uuid:=gen_random_uuid(); mb uuid:=gen_random_uuid();
 j uuid:=gen_random_uuid(); src uuid:=gen_random_uuid(); cash uuid:=gen_random_uuid();
 kid uuid:=gen_random_uuid(); tx uuid:=gen_random_uuid();
BEGIN
 INSERT INTO profiles(id,display_name,born_on) VALUES (a,'Wali',current_date - interval '40 years'),(b,'Anak',current_date - interval '16 years'),(c,'Lain',NULL);
 INSERT INTO spaces(id,kind,label) VALUES(f,'core','Uji');
 INSERT INTO members(space_id,id,profile_id,role,child,cash_age) VALUES(f,ma,a,'owner',false,NULL),(f,mb,b,'member',true,17);
 PERFORM set_config('rk.profile_id',b::text,true);
 PERFORM set_config('rk.space_id',f::text,true);
 ASSERT NOT can_read_cash(f);
 UPDATE members SET cash_age=15 WHERE space_id=f AND id=mb;
 ASSERT can_read_cash(f);
 INSERT INTO journals(id,author_id,kind,local_day,body_cipher) VALUES(j,b,'diary',current_date,'demo');
 INSERT INTO reflections(journal_id,revision,result_cipher,status) VALUES(j,1,'ref','ready');
 ASSERT read_reflection(j) IS NULL; -- 012 blocks legacy plaintext
 PERFORM set_config('rk.profile_id',a::text,true);
 ASSERT NOT EXISTS (SELECT FROM read_journal(j));
 INSERT INTO journal_grants(space_id,space_kind,journal_id,sender_id,reader_id,author_profile,audience)
 VALUES(f,'core',j,mb,ma,b,'selected');
 ASSERT EXISTS (SELECT FROM read_journal(j));
 ASSERT read_reflection(j) IS NULL;
 UPDATE journal_grants SET revoked_at=now() WHERE journal_id=j;
 ASSERT NOT EXISTS (SELECT FROM read_journal(j));
 UPDATE journals SET deleted_at=now() WHERE id=j;
 PERFORM set_config('rk.profile_id',b::text,true);
 ASSERT read_reflection(j) IS NULL;
 INSERT INTO wallets(space_id,id,kind,label,child_id) VALUES(f,src,'external','Luar',NULL),(f,cash,'cash','Kas',NULL),(f,kid,'allowance','Jajan',mb);
 INSERT INTO transfers(space_id,from_id,to_id,actor_id,amount_idr,request_key) VALUES(f,src,cash,ma,100000,gen_random_uuid());
 INSERT INTO transfers(space_id,from_id,to_id,actor_id,amount_idr,request_key) VALUES(f,cash,kid,ma,100000,gen_random_uuid());
 INSERT INTO transfers(space_id,id,from_id,to_id,actor_id,amount_idr,request_key) VALUES(f,tx,kid,src,mb,25000,gen_random_uuid());
 ASSERT (SELECT sum(expense_idr) FROM cash_flow WHERE space_id=f)=25000;
 ASSERT (SELECT balance_idr FROM balances WHERE space_id=f AND wallet_id=kid)=75000;
 BEGIN
  INSERT INTO transfers(space_id,from_id,to_id,actor_id,amount_idr,request_key) VALUES(f,kid,src,mb,80000,gen_random_uuid());
  RAISE EXCEPTION 'Negative balance accepted' USING ERRCODE='22000';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'Insufficient balance' THEN RAISE; END IF; END;
 INSERT INTO transfers(space_id,from_id,to_id,actor_id,amount_idr,request_key,reverses_id) VALUES(f,src,kid,mb,25000,gen_random_uuid(),tx);
 ASSERT (SELECT sum(expense_idr) FROM cash_flow WHERE space_id=f)=0;
END $$;
ROLLBACK;
