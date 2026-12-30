from pathlib import Path
import json,yaml,re,copy
from fastapi.openapi.models import OpenAPI
from jsonschema import Draft202012Validator as V,FormatChecker
d=Path(__file__).parent
a=json.loads((d/'openapi.json').read_text())
assert a==yaml.safe_load((d/'openapi.yaml').read_text())
OpenAPI(**a)
def deref(o):
 if isinstance(o,dict):
  if '$ref' in o:
   u=a
   for k in o['$ref'].split('/')[1:]:u=u[k]
   return deref(u)
  return {k:deref(v) for k,v in o.items()}
 return [deref(i) for i in o] if isinstance(o,list) else o
deref(a)
S=a['components']['schemas']
for v in S.values():V.check_schema(deref(v))
ids=set();tags=set();patterns=set();n=0
for p,ops in a['paths'].items():
 canon=re.sub(r'{[^}]+}','{}',p)
 assert canon not in patterns,p
 patterns.add(canon)
 for m,o in ops.items():
  assert o['operationId'] not in ids
  ids.add(o['operationId']);tags.update(o['tags'])
  assert set(re.findall(r'{([^}]+)}',p))=={k['name'] for k in o.get('parameters',[]) if k['in']=='path' and k['required']},p
  if not o.get('security',a['security']):assert p.startswith('/auth/')
  if '204' in o['responses']:assert not o['responses']['204'].get('content')
  for c in [o.get('requestBody',{})]+list(o['responses'].values()):
   j=deref(c).get('content',{}).get('application/json')
   if not j:continue
   e=list(V(j['schema'],format_checker=FormatChecker()).iter_errors(j['example']))
   assert not e,(p,m,e[0].message)
   n+=1
assert tags==set(t['name'] for t in a['tags']) and len(tags)==33
tests=[('Audience',{'visibility':'private'},True),('Audience',{'visibility':'selected'},False),('Audience',{'visibility':'private','memberIds':[]},False),('Audience',{'visibility':'family','spaceId':'x'},False),('SharedDiary',{'id':'3e0569a5-3b97-4540-a26a-3181b453deec','localDay':'2026-12-24','body':'ok','author':{'id':'3e0569a5-3b97-4540-a26a-3181b453deec','displayName':'Dini'},'reflection':'private'},False)]
for name,x,exp in tests:assert V(deref(S[name]),format_checker=FormatChecker()).is_valid(x)==exp
for p,ops in a['paths'].items():
 for m,o in ops.items():
  if m=='post' and ('/finance/' in p or '/allowance/' in p) and ('Transfer' in str(o['responses'])):
   assert any(z['name']=='Idempotency-Key' and z['required'] for z in o['parameters'])
   if 'requestBody' in o:
    j=deref(o['requestBody'])['content']['application/json']
    if 'amountIdr' in j['example']:
     for bad in [0,'0','-1','120.00',12345,'1e5']:
      assert not V(j['schema']).is_valid(dict(j['example'],amountIdr=bad))
print(f"OK • {len(tags)} modules, {len(patterns)} paths, {len(ids)} unique operations, {len(S)} JSON schemas, {n} JSON examples including repeated error responses")
print('OK • FastAPI OpenAPI models, YAML/JSON equality, local refs, path parameters, private audience, shared response, transfer keys, IDR negative cases')
print('Contract only. No server, database, authorization, provider, or load tests.')
