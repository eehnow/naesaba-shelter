import json, struct, io, math, os, sys
import numpy as np
from PIL import Image

SRC='downloads/shelter_props_3d'
DST='work/naesaba-shelter-web/world3d-v3/assets/props_clay'

def read_glb(p):
    d=open(p,'rb').read()
    ln=struct.unpack('<I',d[8:12])[0]; off=12; j=None; b=None
    while off<ln:
        cl,ct=struct.unpack('<II',d[off:off+8]); data=d[off+8:off+8+cl]
        if ct==0x4E4F534A: j=json.loads(data)
        elif ct==0x004E4942: b=data
        off+=8+cl
    return j,b

COMP={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}

def acc(json_,bin_,i):
    a=json_['accessors'][i]; bv=json_['bufferViews'][a['bufferView']]
    off=bv.get('byteOffset',0)+a.get('byteOffset',0)
    dt=COMP[a['componentType']]; n=NC[a['type']]
    arr=np.frombuffer(bin_,dtype=dt,count=a['count']*n,offset=off).reshape(a['count'],n)
    return arr.astype(np.float32 if dt==np.float32 else arr.dtype)

def optimize(src, dst, grid=34):
    j,b=read_glb(src)
    prim=j['meshes'][0]['primitives'][0]
    pos=acc(j,b,prim['attributes']['POSITION']).astype(np.float64)
    uv=acc(j,b,prim['attributes']['TEXCOORD_0']).astype(np.float64) if 'TEXCOORD_0' in prim['attributes'] else None
    idx=acc(j,b,prim['indices']).reshape(-1).astype(np.int64) if 'indices' in prim else np.arange(len(pos))
    mn=pos.min(0); mx=pos.max(0); cell=(mx-mn).max()/grid
    keys=np.floor((pos-mn)/max(cell,1e-9)).astype(np.int64)
    _,inv=np.unique(keys,axis=0,return_inverse=True)
    nv=inv.max()+1
    # average positions & uv per cluster
    npos=np.zeros((nv,3)); nuv=np.zeros((nv,2)) if uv is not None else None; cnt=np.zeros(nv)
    np.add.at(npos,inv,pos); cnt_=np.bincount(inv,minlength=nv); npos/=cnt_[:,None]
    if uv is not None:
        np.add.at(nuv,inv,uv); nuv/=cnt_[:,None]
    tri=inv[idx].reshape(-1,3)
    ok=(tri[:,0]!=tri[:,1])&(tri[:,1]!=tri[:,2])&(tri[:,0]!=tri[:,2])
    tri=tri[ok]
    # ---- shell pruning: 같은 셀·같은 법선 방향의 겹친 삼각형은 가장 큰 것 1개만 남긴다 (TRELLIS 껍질 다층 제거)
    c0=npos[tri[:,0]]; c1=npos[tri[:,1]]; c2=npos[tri[:,2]]
    cen=(c0+c1+c2)/3.0
    fn0=np.cross(c1-c0,c2-c0); ar=np.linalg.norm(fn0,axis=1); fn0=fn0/np.maximum(ar,1e-12)[:,None]
    nb=np.floor((cen-mn)/max(cell,1e-9)).astype(np.int64)
    nq=np.round(fn0*2).astype(np.int64)+2
    key=nb[:,0]*100000000+nb[:,1]*1000000+nb[:,2]*10000+nq[:,0]*100+nq[:,1]*10+nq[:,2]
    order=np.argsort(-ar,kind='stable'); seen={}; keep=[]
    for t in order:
        k=int(key[t])
        if k in seen: continue
        seen[k]=1; keep.append(t)
        if len(seen)>=9000: break
    tri=tri[np.array(keep,dtype=np.int64)]
    used=np.unique(tri.reshape(-1)); remap=np.zeros(nv,dtype=np.int64); remap[used]=np.arange(len(used)); tri=remap[tri]
    npos=npos[used]; nv=len(used)
    if uv is not None: uv=uv[used]
    # smooth normals
    v0=npos[tri[:,0]]; v1=npos[tri[:,1]]; v2=npos[tri[:,2]]
    fn=np.cross(v1-v0,v2-v0)
    nrm=np.zeros((nv,3)); np.add.at(nrm,tri[:,0],fn); np.add.at(nrm,tri[:,1],fn); np.add.at(nrm,tri[:,2],fn)
    ln=np.linalg.norm(nrm,axis=1); ln[ln<1e-12]=1; nrm/=ln[:,None]
    npos32=npos.astype(np.float32); nrm32=nrm.astype(np.float32)
    if nv<65536: tri32=tri.astype(np.uint16); ict=5123
    else: tri32=tri.astype(np.uint32); ict=5125
    # textures
    texs=[]
    mats=j.get('materials',[])
    mat=mats[prim['material']] if 'material' in prim and mats else {}
    pbr=mat.get('pbrMetallicRoughness',{})
    def getimg(ti):
        t=j['textures'][ti]; si=t.get('source');
        if si is None: si=t.get('extensions',{}).get('EXT_texture_webp',{}).get('source')
        if si is None: raise KeyError('no src')
        s=j['images'][si]
        bv=j['bufferViews'][s['bufferView']]
        data=b[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]
        im=Image.open(io.BytesIO(data)).convert('RGBA')
        # white bg for alpha
        bg=Image.new('RGB',im.size,(255,255,255)); bg.paste(im,mask=im.split()[3])
        return bg.resize((512,512),Image.LANCZOS)
    base=imgs={}
    out=io.BytesIO(); out.write(b'\0'*0)  # placeholder
    chunks=[]; offs=0
    def add(arr):
        nonlocal offs
        data=arr.tobytes(); pad=(-len(data))%4; data=data+b'\0'*pad
        chunks.append((offs,len(data),data)); offs+=len(data); return offs-len(data)
    bv=[]; accs=[]
    o_pos=add(npos32); bv.append({'buffer':0,'byteOffset':o_pos,'byteLength':nv*12}); accs.append({'bufferView':0,'componentType':5126,'count':nv,'type':'VEC3','min':[float(x) for x in npos32.min(0)],'max':[float(x) for x in npos32.max(0)]})
    o_nrm=add(nrm32); bv.append({'buffer':0,'byteOffset':o_nrm,'byteLength':nv*12}); accs.append({'bufferView':1,'componentType':5126,'count':nv,'type':'VEC3'})
    o_idx=add(tri32); bv.append({'buffer':0,'byteOffset':o_idx,'byteLength':int(tri32.size*tri32.itemsize)}); accs.append({'bufferView':2,'componentType':int(ict),'count':int(tri32.size),'type':'SCALAR'})
    attrs={'POSITION':0,'NORMAL':1}
    material={'name':mat.get('name','clay'),'pbrMetallicRoughness':{'metallicFactor':0.0,'roughnessFactor':0.85}}
    if uv is not None:
        nuv32=nuv.astype(np.float32); o_uv=add(nuv32); bv.append({'buffer':0,'byteOffset':o_uv,'byteLength':nv*8}); accs.append({'bufferView':3,'componentType':5126,'count':nv,'type':'VEC2'}); attrs['TEXCOORD_0']=3
    images=[]
    if 'baseColorTexture' in pbr:
        im=getimg(pbr['baseColorTexture']['index']); bio=io.BytesIO(); im.save(bio,'WEBP',quality=80)
        o_im=add(np.frombuffer(bio.getvalue(),dtype=np.uint8)); bv.append({'buffer':0,'byteOffset':o_im,'byteLength':len(bio.getvalue())}); images.append({'bufferView':len(bv)-1,'mimeType':'image/webp'})
        material['pbrMetallicRoughness']['baseColorTexture']={'index':0}
    if images: material['pbrMetallicRoughness']['baseColorFactor']=[1,1,1,1]
    jout={'asset':{'version':'2.0','generator':'naesaba-v36-slimport'},
          'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0,'name':os.path.splitext(os.path.basename(src))[0]}],
          'meshes':[{'primitives':[dict({'attributes':attrs,'indices':2,'material':0},**({} if True else {}))]}],
          'materials':[material],'accessors':accs,'bufferViews':bv,'buffers':[{'byteLength':offs}],
          'images':images,'textures':[{'source':0}] if images else [],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}] if images else []}
    js=json.dumps(jout,separators=(',',':'),default=lambda o:int(o)).encode(); js+=b' '*((-len(js))%4)
    binall=b''.join(c[2] for c in chunks)
    glb=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(binall))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(binall),0x004E4942)+binall
    open(dst,'wb').write(glb)
    print(os.path.basename(src), len(b)//1024,'KB ->', len(glb)//1024,'KB', 'verts',len(pos),'->',nv,'tris',len(tri))

if __name__=='__main__':
    for f in sorted(os.listdir(SRC)):
        if f.endswith('.glb'): optimize(os.path.join(SRC,f), os.path.join(DST,f))
