import json,struct,math,pathlib
p=pathlib.Path('Student-R214-baked.glb');raw=p.read_bytes()
n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);b=bytearray(raw[28+n:])
poses=json.loads(pathlib.Path('r216-sequences-120hz.json').read_text())
channels=j['animations'][0]['channels'];targets=[(c['target']['node'],c['target']['path']) for c in channels]
assert len(targets)==23 and all('matrix' not in j['nodes'][i] for i,_ in targets)
def accessor(arr,typ):
 while len(b)%4:b.append(0)
 flat=[v for row in arr for v in row] if typ!='SCALAR' else arr
 assert all(math.isfinite(v) for v in flat)
 data=struct.pack('<'+'f'*len(flat),*flat);v=len(j['bufferViews']);j['bufferViews'].append({'buffer':0,'byteOffset':len(b),'byteLength':len(data)})
 b.extend(data);a={'bufferView':v,'componentType':5126,'count':len(arr),'type':typ}
 if typ=='SCALAR':a.update(min=[min(arr)],max=[max(arr)])
 j['accessors'].append(a);return len(j['accessors'])-1
for name,frames in poses.items():
 clip={'name':'R216_'+name,'samplers':[],'channels':[]}
 ti=accessor([i/120 for i in range(len(frames))],'SCALAR')
 for node,path in targets:
  bone=j['nodes'][node]['name']
  vals=[f['pose'][bone]['q' if path=='rotation' else 'p'] for f in frames]
  if path=='rotation':
   normalized=[]
   for q in vals:
    norm=math.sqrt(sum(v*v for v in q));q=[v/norm for v in q]
    if normalized and sum(a*b for a,b in zip(q,normalized[-1]))<0:q=[-v for v in q]
    normalized.append(q)
   vals=normalized
  oi=accessor(vals,'VEC4' if path=='rotation' else 'VEC3')
  ix=len(clip['samplers']);clip['samplers'].append({'input':ti,'output':oi,'interpolation':'LINEAR'});clip['channels'].append({'sampler':ix,'target':{'node':node,'path':path}})
 j['animations'].append(clip)
j['buffers'][0]['byteLength']=len(b)
assert b[:len(raw[28+n:])]==raw[28+n:]
data=json.dumps(j,separators=(',',':')).encode();data+=b' '*(-len(data)%4);b+=b'\0'*(-len(b)%4)
out=struct.pack('<4sII',b'glTF',2,28+len(data)+len(b))+struct.pack('<I4s',len(data),b'JSON')+data+struct.pack('<I4s',len(b),b'BIN\0')+b
pathlib.Path('Student-R216-sequences-120hz.glb').write_bytes(out)
print('R216',len(out),'R214',len(raw),'extra',len(out)-len(raw),'clips',len(j['animations']))
