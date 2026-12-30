"""Pemeriksaan portabel subset relasional. Bukan emulator PostgreSQL."""
import re,sqlite3,pathlib,uuid
s=(pathlib.Path(__file__).resolve().parents[1]/'migrations/001-initial.sql').read_text()
db=sqlite3.connect(':memory:')
db.execute('PRAGMA foreign_keys=ON')
sql=s[s.index('CREATE TABLE'):s.index('CREATE FUNCTION')]
sql=sql.replace(' DEFAULT gen_random_uuid()','').replace('DEFAULT now()','DEFAULT CURRENT_TIMESTAMP')
sql=sql.replace('last_space_id uuid,','last_space_id uuid REFERENCES spaces(id),').replace('ALTER TABLE sessions ADD FOREIGN KEY (last_space_id) REFERENCES spaces (id);','')
db.executescript(sql)
db.executescript(s[s.index('CREATE VIEW postings'):s.index('CREATE FUNCTION validate_transfer')])
n=0
def add(t,id,**kwargs):
 data=dict(id=id,**kwargs)
 db.execute('insert into '+t+' ('+','.join(data)+') values ('+','.join('?' for x in data)+')',list(data.values()))
def reject(case,*args,**k):
 try:add(*args,**k)
 except sqlite3.IntegrityError:print('OK',case);return
 raise AssertionError(case)
for i in ('a','b','c'):add('profiles',i,display_name=i)
for sp in ('A','B','C'):
 add('spaces',sp,label=sp,kind='extended' if sp=='C' else 'core')
 add('members','m'+sp,profile_id='a',space_id=sp,role='owner')
add('members','kid',space_id='A',profile_id='b',child=True)
reject('Second owner','members','x',space_id='A',profile_id='c',role='owner')
reject('Duplicate active membership','members','y',space_id='A',profile_id='a')
reject('Cross-space event','events','e',space_id='B',creator_id='mA',kind='event',title='demo',starts_at='2026-12-24',zone='Asia/Jakarta')
reject('Extended cash','wallets','x',space_id='C',kind='cash',label='x')
add('journals','j',kind='diary',author_id='b',local_day='2026-12-24',body_cipher=b't')
reject('Forged sender','journal_grants','g',space_id='A',journal_id='j',sender_id='mA',reader_id='kid',author_profile='a',audience='family',space_kind='core')
add('journal_grants','g',space_id='A',journal_id='j',sender_id='kid',reader_id='mA',author_profile='b',audience='family',space_kind='core')
for i in ('external','cash','allowance'):add('wallets',i,kind=i,space_id='A',label=i,child_id='kid' if i=='allowance' else None)
def tr(i,a,b,n,rev=None):return dict(space_id='A',actor_id='mA',request_key=i,from_id=a,to_id=b,amount_idr=n,reverses_id=rev)
for i,a,b,n in [('1','external','cash',150000),('2','cash','allowance',100000),('3','allowance','external',25000)]:add('transfers',i,**tr(i,a,b,n))
reject('Retry','transfers','4',**tr('3','allowance','external',25000))
reject('Zero amount','transfers','4',**tr('4','cash','external',0))
reject('Self transfer','transfers','4',**tr('4','cash','cash',100))
def check(exp,saldo):
 assert db.execute('SELECT sum(income_idr),sum(expense_idr) FROM cash_flow').fetchone()==(150000,exp)
 assert db.execute("SELECT balance_idr FROM balances WHERE wallet_id='allowance'").fetchone()==(saldo,)
 assert db.execute('SELECT sum(amount_idr) FROM postings').fetchone()==(0,)
 print('OK expense',exp,'allowance',saldo)
check(25000,75000)
add('transfers','4',**tr('4','external','allowance',25000,'3'));check(0,100000)
reject('Duplicate reversal','transfers','5',**tr('5','external','allowance',25000,'3'))
assert not db.execute('PRAGMA foreign_key_check').fetchall()
for (t,) in db.execute("SELECT name FROM sqlite_master WHERE type='table'"):
 db.execute('EXPLAIN DELETE FROM '+t)
print('OK all relational foreign keys')
