import gzip,json,struct,hashlib
from pathlib import Path
def prune(p,dst):
 wire=p.read_bytes();raw=gzip.decompress(wire)
 magic,version,length=struct.unpack_from('<4sII',raw);assert (magic,version,length)==(b'glTF',2,len(raw))
 n,kind=struct.unpack_from('<I4s',raw,12);assert kind==b'JSON'
 j=json.loads(raw[20:20+n]);binary=raw[20+n:]
 assert set(j.get('extensionsUsed',[]))<={'EXT_meshopt_compression','EXT_texture_webp'}
 nodes=j['nodes'];assert not any('skin' in x for x in nodes)
 assert not any(x.get('extensions') for x in nodes)
 assert not any(k.startswith(('JOINTS_','WEIGHTS_')) for m in j['meshes'] for q in m['primitives'] for k in q['attributes'])
 keep=set()
 def visit(i):
  if i in keep:return
  keep.add(i)
  for c in nodes[i].get('children',[]):visit(c)
 default=j.get('scene',0)
 assert len(j['scenes'])==2 and default==0
 for i in j['scenes'][default]['nodes']:visit(i)
 # Non-default scene contains only discarded export rig, proven below.
 j['scenes']=[j['scenes'][default]];j['scene']=0
 assert all(c['target'].get('path')=='weights' and c['target']['node'] in keep for a in j['animations'] for c in a['channels'])
 assert all(not ('mesh'in x or 'camera'in x) for i,x in enumerate(nodes) if i not in keep)
 order=sorted(keep);remap={old:i for i,old in enumerate(order)}
 j['nodes']=[nodes[i] for i in order]
 for x in j['nodes']:
  if 'children'in x:x['children']=[remap[i] for i in x['children']]
 for sc in j['scenes']:sc['nodes']=[remap[i] for i in sc['nodes']]
 for a in j['animations']:
  for c in a['channels']:c['target']['node']=remap[c['target']['node']]
 skins=j.pop('skins',[])
 # Preserve the complete original BIN chunk, including unreferenced bytes.
 # Do not relocate or modify Meshopt or any morph/texture data.
 data=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode();data+=b' '*(-len(data)%4)
 out=struct.pack('<4sII',b'glTF',2,20+len(data)+len(binary))+struct.pack('<I4s',len(data),b'JSON')+data+binary
 assert out[20+len(data):]==binary
 packed=gzip.compress(out,compresslevel=6,mtime=0);assert not dst.exists();dst.write_bytes(packed)
 return {'file':p.name,'before':len(wire),'after':len(packed),'nodesBefore':len(nodes),'nodesAfter':len(order),'unusedSkinJoints':sum(len(s['joints']) for s in skins),'binChunkIdentical':True,'sha256':hashlib.sha256(packed).hexdigest()}
if __name__=='__main__':
 root=Path('/tmp/asdc-r208-summon-audit');out=Path('/tmp/asdc-r215-default-scene')
 rows=[]
 for p in root.glob('*.gz'):
  if any(n in p.name for n in ('Snow','Rain','Jay','Ellie')):
   r=prune(p,out/p.name);rows.append(r);print(json.dumps(r))
 (out/'report.json').write_text(json.dumps(rows,indent=2))
