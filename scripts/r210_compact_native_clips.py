import json,struct,pathlib,hashlib
KEEP={'Idle','Walking_A','Running_A','Unarmed_Melee_Attack_Punch_A','Unarmed_Melee_Attack_Kick','Spellcast_Shoot','Spellcast_Raise','Hit_A','Hit_B','Cheer','Death_A','Jump_Land','Dodge_Backward','Throw','Block'}
def compact(p):
 d=p.read_bytes();n=struct.unpack_from('<I',d,12)[0];j=json.loads(d[20:20+n]);b=d[28+n:];assert j['buffers'][0]['byteLength']<=len(b) and len(j['buffers'])==1
 assert not j.get('extensionsUsed'),j.get('extensionsUsed')
 j['animations']=[a for a in j['animations'] if a['name'] in KEEP]
 used=set()
 for m in j['meshes']:
  for q in m['primitives']:
   used.update(q['attributes'].values())
   if 'indices' in q:used.add(q['indices'])
   for t in q.get('targets',[]):used.update(t.values())
 for s in j['skins']:
  if 'inverseBindMatrices' in s:used.add(s['inverseBindMatrices'])
 for a in j['animations']:
  for s in a['samplers']:used.update([s['input'],s['output']])
 order=sorted(used); amap={x:i for i,x in enumerate(order)}
 j['accessors']=[j['accessors'][x] for x in order]
 for m in j['meshes']:
  for q in m['primitives']:
   q['attributes']={k:amap[v] for k,v in q['attributes'].items()}
   if 'indices' in q:q['indices']=amap[q['indices']]
   if 'targets'in q:q['targets']=[{k:amap[v] for k,v in t.items()} for t in q['targets']]
 for s in j['skins']:
  if 'inverseBindMatrices'in s:s['inverseBindMatrices']=amap[s['inverseBindMatrices']]
 for a in j['animations']:
  for s in a['samplers']:
   s['input']=amap[s['input']];s['output']=amap[s['output']]
 assert all('sparse' not in x for x in j['accessors'])
 views=sorted({x['bufferView'] for x in j['accessors'] if 'bufferView'in x}|{x['bufferView'] for x in j.get('images',[]) if 'bufferView'in x})
 vm={x:i for i,x in enumerate(views)}; buf=bytearray();new=[]
 for i in views:
  v=dict(j['bufferViews'][i]);assert v['buffer']==0
  while len(buf)%4:buf.append(0)
  o=v.get('byteOffset',0);piece=b[o:o+v['byteLength']];assert len(piece)==v['byteLength'];v['byteOffset']=len(buf);buf.extend(piece);new.append(v)
 for x in j['accessors']+j.get('images',[]):
  if 'bufferView'in x:x['bufferView']=vm[x['bufferView']]
 j['bufferViews']=new;j['buffers'][0]['byteLength']=len(buf)
 while len(buf)%4:buf.append(0)
 raw=json.dumps(j,separators=(',',':')).encode()
 while len(raw)%4:raw+=b' '
 out=struct.pack('<4sII',b'glTF',2,28+len(raw)+len(buf))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(buf),b'BIN\0')+buf
 dst=p.with_name(p.stem+'-combat15.glb');dst.write_bytes(out)
 print(p.name,len(d),len(out),'clips',len(j['animations']),'primitives',sum(len(m['primitives']) for m in j['meshes']),'sha256',hashlib.sha256(out).hexdigest())
for p in pathlib.Path('.').glob('*.glb'):
 if '-combat15' not in p.stem:compact(p)
