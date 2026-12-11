#!/usr/bin/env python3
"""Generate an opt-in GLB/GLB.gz texture candidate, never overwrite source.
Only named WebP normal maps are reduced; exactly uniform WebP images can
be represented by 4x4 constant images. Meshopt data and all non-image
bufferViews remain byte-identical. Pillow required.
"""
import argparse, copy, gzip, hashlib, io, json, struct
from pathlib import Path
from PIL import Image

def parse(data):
    magic, version, length = struct.unpack_from('<4sII', data)
    assert (magic, version, length) == (b'glTF', 2, len(data))
    n, kind = struct.unpack_from('<I4s', data, 12)
    assert kind == b'JSON'
    doc = json.loads(data[20:20+n])
    size, kind = struct.unpack_from('<I4s', data, 20+n)
    assert kind == b'BIN\0' and 28+n+size == len(data)
    return doc, bytearray(data[28+n:])

def build(doc, binary):
    j = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode()
    j += b' ' * (-len(j) % 4)
    return (struct.pack('<4sII', b'glTF',2,28+len(j)+len(binary)) +
            struct.pack('<I4s',len(j),b'JSON')+j+
            struct.pack('<I4s',len(binary),b'BIN\0')+binary)

def compact_images(doc,binary,original_views,changed):
    # Only supported extensions with known byte-offset semantics. Unknown
    # binary extensions stay on the original padded path, never guessed.
    supported={'EXT_meshopt_compression','EXT_texture_webp','KHR_materials_unlit','VRM','KHR_texture_transform','KHR_materials_emissive_strength'}
    assert set(doc.get('extensionsUsed',[]))<=supported, 'unknown extension: use padded candidate'
    old=bytes(binary);cuts=[]
    for i in changed:
        v=doc['bufferViews'][i];o=original_views[i]
        start=o.get('byteOffset',0);end=start+o['byteLength']
        keep=(v['byteLength']+3)//4*4
        a=start+keep;b=a+(end-a)//4*4
        if b>a:cuts.append((a,b))
    cuts.sort()
    assert all(a>=0 and b<=len(old) and (b-a)%4==0 for a,b in cuts)
    assert all(cuts[i][1]<=cuts[i+1][0] for i in range(len(cuts)-1))
    def shifted(a,n):
        assert all(a+n<=lo or a>=hi for lo,hi in cuts), 'referenced span overlaps removed padding'
        return a-sum(hi-lo for lo,hi in cuts if hi<=a)
    out=bytearray();at=0
    for lo,hi in cuts:out.extend(old[at:lo]);at=hi
    out.extend(old[at:]);removed=len(old)-len(out)
    for v in doc['bufferViews']:
        for span in [v,v.get('extensions',{}).get('EXT_meshopt_compression')]:
            if not span or span.get('buffer',0)!=0:continue
            a=span.get('byteOffset',0);n=span['byteLength'];b=shifted(a,n)
            assert out[b:b+n]==old[a:a+n]
            span['byteOffset']=b
    doc['buffers'][0]['byteLength']-=removed
    assert 0<=len(out)-doc['buffers'][0]['byteLength']<=3
    return out,removed

def metadata_thumbnail_images(doc):
    # VRM0 thumbnail is metadata, not part of a visible avatar. Prove that
    # no other texture aliases or material/extension references use it.
    vrm=doc.get('extensions',{}).get('VRM',{})
    index=vrm.get('meta',{}).get('texture')
    textures=doc.get('textures',[])
    if not isinstance(index,int) or not 0<=index<len(textures):return set()
    def source(t):return t.get('extensions',{}).get('EXT_texture_webp',{}).get('source',t.get('source'))
    image=source(textures[index])
    if image is None or sum(source(t)==image for t in textures)!=1:return set()
    # All standard glTF texture uses reside in materials; the VRM0 material
    # properties also have a dedicated textureProperties dictionary.
    def uses_texture(node):
        if isinstance(node,dict):
            if node.get('index')==index:return True
            return any(uses_texture(v) for v in node.values())
        if isinstance(node,list):return any(uses_texture(v) for v in node)
        return False
    if uses_texture(doc.get('materials',[])):return set()
    if any(index in m.get('textureProperties',{}).values() for m in vrm.get('materialProperties',[])):return set()
    # Decline nonstandard extension consumers rather than assume semantics.
    if set(doc.get('extensionsUsed',[]))-{'VRM','EXT_meshopt_compression','EXT_texture_webp','KHR_materials_unlit'}:return set()
    if doc.get('images',[])[image].get('name','').lower()!='thumbnail':return set()
    return {image}

def main():
    p=argparse.ArgumentParser()
    p.add_argument('source',type=Path);p.add_argument('output',type=Path)
    p.add_argument('--normal-max',type=int,default=1024)
    p.add_argument('--thumbnail-max',type=int,default=0,choices=[0,128,256,512])
    p.add_argument('--cloth-max',type=int,default=1024,choices=[768,1024,1536])
    p.add_argument('--compact',action='store_true',help='remove only unreferenced image padding and verify relocated spans')
    args=p.parse_args()
    assert args.source.resolve()!=args.output.resolve() and not args.output.exists()
    assert args.normal_max in (512,1024,2048)
    wire=args.source.read_bytes()
    raw=gzip.decompress(wire) if wire[:2]==b'\x1f\x8b' else wire
    doc,binary=parse(raw);before=bytes(binary)
    views=doc['bufferViews'];original_views=copy.deepcopy(views);changed=set();results=[]
    # Do not rewrite any overlapping view or one referenced by an accessor.
    accessors={a.get('bufferView') for a in doc.get('accessors',[])}
    for a in doc.get('accessors',[]):
        sparse=a.get('sparse',{})
        for k in ('indices','values'):
            if k in sparse:accessors.add(sparse[k].get('bufferView'))
    thumbnail_images=metadata_thumbnail_images(doc) if args.thumbnail_max else set()
    for image_index,im in enumerate(doc.get('images',[])):
        i=im.get('bufferView')
        if i is None or i in accessors or i in changed or im.get('mimeType')!='image/webp':continue
        v=views[i];start=v.get('byteOffset',0);end=start+v['byteLength']
        if v.get('buffer',0)!=0 or v.get('extensions'):continue
        if any(k!=i and w.get('buffer',0)==0 and w.get('byteOffset',0)<end and
               w.get('byteOffset',0)+w['byteLength']>start for k,w in enumerate(views)):continue
        # Meshopt may reference compressed spans outside its nominal view.
        if any((e:=w.get('extensions',{}).get('EXT_meshopt_compression')) and
               e.get('buffer',0)==0 and e.get('byteOffset',0)<end and
               e.get('byteOffset',0)+e['byteLength']>start for w in views):continue
        image=Image.open(io.BytesIO(binary[start:end]));image.load()
        old=image.size;name=im.get('name','')
        if name.lower() in {'pants_diffuse','shirt_diffuse','shoes_diffuse','tex-rain_jeans_diffuse'} and max(old)>args.cloth_max:
            image.thumbnail((args.cloth_max,args.cloth_max),Image.Resampling.LANCZOS)
            reason='clothing-only-resolution'
        elif all(a==b for a,b in image.getextrema()):
            image=Image.new(image.mode,(4,4),image.getpixel((0,0)))
            reason='constant'
        elif image_index in thumbnail_images and max(old)>args.thumbnail_max:
            image.thumbnail((args.thumbnail_max,args.thumbnail_max),Image.Resampling.LANCZOS)
            reason='metadata-thumbnail-only'
        elif ('normal' in name.lower() or name.lower().endswith('_nml')) and max(old)>args.normal_max:
            image.thumbnail((args.normal_max,args.normal_max),Image.Resampling.LANCZOS)
            reason='normal-map-resolution'
        else:continue
        out=io.BytesIO();image.save(out,format='WEBP',lossless=True,method=4)
        payload=out.getvalue()
        if len(payload)>=end-start:continue
        binary[start:end]=payload+b'\0'*(end-start-len(payload))
        v['byteLength']=len(payload);changed.add(i)
        results.append({'name':name,'reason':reason,'original':old,'candidate':image.size,
                        'oldBytes':end-start,'newBytes':len(payload)})
    for i,v in enumerate(views):
        if i not in changed and v.get('buffer',0)==0:
            a=v.get('byteOffset',0);b=a+v['byteLength']
            assert binary[a:b]==before[a:b]
    removed=0
    if args.compact:binary,removed=compact_images(doc,binary,original_views,changed)
    packed=build(doc,binary)
    check,checkbin=parse(packed);assert check==doc and checkbin==binary
    out=gzip.compress(packed,compresslevel=6,mtime=0) if args.output.suffix=='.gz' else packed
    args.output.write_bytes(out)
    print(json.dumps({'sourceBytes':len(wire),'candidateBytes':len(out),
        'sourceSHA256':hashlib.sha256(wire).hexdigest(),'candidateSHA256':hashlib.sha256(out).hexdigest(),
        'changedImages':results,'nonImageViewsUnchanged':True,'compactedPaddingBytes':removed},indent=2))

if __name__=='__main__':main()
