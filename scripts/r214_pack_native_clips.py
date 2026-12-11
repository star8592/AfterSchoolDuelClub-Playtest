import json,struct,math,pathlib
p=pathlib.Path('Student.glb');d=p.read_bytes();n=struct.unpack_from('<I',d,12)[0];j=json.loads(d[20:20+n]);b=bytearray(d[28+n:])
poses=json.loads(pathlib.Path('baked-poses.json').read_text())
rest=json.loads(pathlib.Path('rest-trs.json').read_text())
names={x['name']:i for i,x in enumerate(j['nodes']) if 'name' in x}
animated=set(next(iter(poses.values()))[0]['bakePose']['quaternions'])
for name in animated:
 x=j['nodes'][names[name]]
 if 'matrix' in x:
  del x['matrix'];x.update(rest[name])
def accessor(arr,typ):
 while len(b)%4:b.append(0)
 flat=[v for row in arr for v in row] if typ!='SCALAR' else arr
 assert all(math.isfinite(v) for v in flat)
 data=struct.pack('<'+'f'*len(flat),*flat);v=len(j['bufferViews']);j['bufferViews'].append({'buffer':0,'byteOffset':len(b),'byteLength':len(data)})
 b.extend(data)
 a={'bufferView':v,'componentType':5126,'count':len(arr),'type':typ}
 if typ=='SCALAR':a.update(min=[min(arr)],max=[max(arr)])
 j['accessors'].append(a);return len(j['accessors'])-1
dur={'OverhandThrow':1.333333333333,'Melee_Hook':.466666666667,'Hit_Knockback':.833333333333,'Yes':2.5}
for name,frames in poses.items():
 clip={'name':'R214_'+name,'samplers':[],'channels':[]}
 ti=accessor([i*dur[name]/(len(frames)-1) for i in range(len(frames))],'SCALAR')
 def track(node,path,values,typ):
  oi=accessor(values,typ);i=len(clip['samplers']);clip['samplers'].append({'input':ti,'output':oi,'interpolation':'LINEAR'});clip['channels'].append({'sampler':i,'target':{'node':names[node],'path':path}})
 for node in sorted(animated):
  vals=[]
  for f in frames:
   q=f['bakePose']['quaternions'][node];length=math.sqrt(sum(x*x for x in q));q=[v/length for v in q]
   if vals and sum(a*b for a,b in zip(q,vals[-1]))<0:q=[-v for v in q]
   vals.append(q)
  track(node,'rotation',vals,'VEC4')
 track('Hips','translation',[f['bakePose']['hips'] for f in frames],'VEC3')
 j['animations'].append(clip)
j['buffers'][0]['byteLength']=len(b)
raw=json.dumps(j,separators=(',',':')).encode();raw+=b' '*(-len(raw)%4);b+=b'\0'*(-len(b)%4)
out=struct.pack('<4sII',b'glTF',2,28+len(raw)+len(b))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(b),b'BIN\0')+b
pathlib.Path('Student-R214-baked.glb').write_bytes(out)
print('candidate',len(out),'original',len(d),'clips',len(j['animations']),'extra',len(out)-len(d))
