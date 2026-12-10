#!/usr/bin/env python3
"""Generate an opt-in GLB/GLB.gz texture candidate, never overwrite source.
Only named WebP normal maps are reduced; exactly uniform WebP images can
be represented by 4x4 constant images. Meshopt data and all non-image
bufferViews remain byte-identical. Pillow required.
"""
import argparse, gzip, hashlib, io, json, struct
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

def main():
    p=argparse.ArgumentParser()
    p.add_argument('source',type=Path);p.add_argument('output',type=Path)
    p.add_argument('--normal-max',type=int,default=1024)
    args=p.parse_args()
    assert args.source.resolve()!=args.output.resolve() and not args.output.exists()
    assert args.normal_max in (512,1024,2048)
    wire=args.source.read_bytes()
    raw=gzip.decompress(wire) if wire[:2]==b'\x1f\x8b' else wire
    doc,binary=parse(raw);before=bytes(binary)
    views=doc['bufferViews'];changed=set();results=[]
    # Do not rewrite any overlapping view or one referenced by an accessor.
    accessors={a.get('bufferView') for a in doc.get('accessors',[])}
    for a in doc.get('accessors',[]):
        sparse=a.get('sparse',{})
        for k in ('indices','values'):
            if k in sparse:accessors.add(sparse[k].get('bufferView'))
    for im in doc.get('images',[]):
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
        if all(a==b for a,b in image.getextrema()):
            image=Image.new(image.mode,(4,4),image.getpixel((0,0)))
            reason='constant'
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
    packed=build(doc,binary)
    check,checkbin=parse(packed);assert check==doc and checkbin==binary
    out=gzip.compress(packed,compresslevel=6,mtime=0) if args.output.suffix=='.gz' else packed
    args.output.write_bytes(out)
    print(json.dumps({'sourceBytes':len(wire),'candidateBytes':len(out),
        'sourceSHA256':hashlib.sha256(wire).hexdigest(),'candidateSHA256':hashlib.sha256(out).hexdigest(),
        'changedImages':results,'nonImageViewsUnchanged':True},indent=2))

if __name__=='__main__':main()
