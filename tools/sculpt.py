# Sculpts RAINLINE's characters as signed-distance fields, meshes them, bakes AO + skin weights.
# Output: assets/models.js  (base64 packed, quantised)
import numpy as np, json, base64, sys
from skimage.measure import marching_cubes
import fast_simplification as fs
F=np.float32
def L(*p): return np.array(p,F)
def ln(p): return np.sqrt((p*p).sum(-1))
def sph(p,c,r): return ln(p-L(*c))-r
def ell(p,c,r,rot=None):
    q=p-L(*c)
    if rot is not None: q=q@R(*rot)
    r=L(*r); k0=ln(q/r); k1=ln(q/(r*r)); return k0*(k0-1)/np.maximum(k1,1e-6)
def R(x=0,y=0,z=0):  # columns = local axes ; p@R = to local
    x,y,z=np.radians([x,y,z]); cx,sx,cy,sy,cz,sz=np.cos(x),np.sin(x),np.cos(y),np.sin(y),np.cos(z),np.sin(z)
    X=np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]]);Y=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]]);Z=np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
    return (Y@X@Z).astype(F)
def seg(p,a,b):
    a=L(*a);b=L(*b);ab=b-a;t=np.clip(((p-a)@ab)/(ab@ab),0,1);return ln(p-a-t[...,None]*ab),t
def cap(p,a,b,ra,rb=None):
    d,t=seg(p,a,b); rb=ra if rb is None else rb; return d-(ra+(rb-ra)*t)
def box(p,c,h,r,rot=None):
    q=p-L(*c)
    if rot is not None: q=q@R(*rot)
    q=np.abs(q)-(L(*h)-r); return ln(np.maximum(q,0))+np.minimum(q.max(-1),0)-r
def tor(p,c,Rr,r,rot=None,sc=(1,1,1)):
    q=p-L(*c)
    if rot is not None: q=q@R(*rot)
    q=q/L(*sc); a=np.sqrt(q[...,0]**2+q[...,2]**2)-Rr; return np.sqrt(a*a+q[...,1]**2)-r
def cyl(p,c,rad,h,r,rot=None):
    q=p-L(*c)
    if rot is not None: q=q@R(*rot)
    a=np.sqrt(q[...,0]**2+q[...,2]**2)-rad+r; b=np.abs(q[...,1])-h+r
    return np.sqrt(np.maximum(a,0)**2+np.maximum(b,0)**2)+np.minimum(np.maximum(a,b),0)-r
def su(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def ssub(a,b,k): return -su(-a,b,k)
def sint(a,b,k): return -su(-a,-b,k)
def mn(*a):
    r=a[0]
    for x in a[1:]: r=np.minimum(r,x)
    return r
def sm(a,b,x): x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
def noise(p,s,seed=0):
    q=p*s+seed*7.13; x,y,z=q[...,0],q[...,1],q[...,2]
    return (np.sin(x+1.7*np.sin(y*1.1+z*.7))*np.sin(y*1.3+1.4*np.sin(z*1.2+x*.6))+np.sin(z*1.15+1.5*np.sin(x*1.3-y*.5))*.7)/1.7
def hexc(h):
    c=np.array([int(h[i:i+2],16) for i in(1,3,5)])/255.; return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4).astype(F)
def mesh(f,lo,hi,res,tris):
    n=[max(8,int((hi[i]-lo[i])/res)) for i in range(3)]
    ax=[np.linspace(lo[i],hi[i],n[i],dtype=F) for i in range(3)]
    vol=np.empty(n,F)
    for i0 in range(0,n[0],24):
        g=np.stack(np.meshgrid(ax[0][i0:i0+24],ax[1],ax[2],indexing='ij'),-1); vol[i0:i0+24]=f(g)
    v,t,_,_=marching_cubes(vol,0.); v=v*np.array([(hi[i]-lo[i])/(n[i]-1) for i in range(3)])+np.array(lo)
    v=v.astype(F); t=t[:,::-1].astype(np.int32)
    if len(t)>tris: v,t=fs.simplify(v,t,target_reduction=1-tris/len(t),agg=4)
    v=v.astype(F); e=max(res*.6,.002); N=np.stack([f(v+np.eye(3,dtype=F)[i]*e)-f(v-np.eye(3,dtype=F)[i]*e) for i in range(3)],-1)
    N/=np.maximum(ln(N),1e-9)[:,None]
    fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]);
    if (fn*N[t[:,0]]).sum()<0: t=t[:,::-1]
    return v,N,t.astype(np.int32)

class Model:
    def __init__(s,bones): s.parts=[];s.bones=bones;s.names=list(bones)
    def add(s,name,f,lo,hi,res,tris,col,bones,mat='std',p=5,mirror=False,wfun=None):
        v,N,t=mesh(f,lo,hi,res,tris); C=col(v,N) if callable(col) else np.tile(hexc(col),(len(v),1))
        s.parts.append(dict(name=name,f=f,v=v,N=N,t=t,C=C.astype(F),bones=bones,mat=mat,p=p,lo=np.array(lo)-.03,hi=np.array(hi)+.03,wfun=wfun))
        if mirror:
            m=L(-1,1,1); g=lambda q,f=f:f(q*m); sw=[b[:-1]+('R' if b[-1]=='L' else 'L') if b[-1] in'LR' and b[:-1]+('R' if b[-1]=='L' else 'L') in s.bones else b for b in bones]
            l2=[-hi[0],lo[1],lo[2]];h2=[-lo[0],hi[1],hi[2]]
            s.parts.append(dict(name=name+'_m',f=g,v=v*m,N=N*m,t=t[:,::-1].copy(),C=C.astype(F).copy(),bones=sw,mat=mat,p=p,lo=np.array(l2)-.03,hi=np.array(h2)+.03,wfun=wfun))
        print(name,len(v),len(t),flush=True)
    def field(s,q):
        d=np.full(len(q),9.,F)
        for P in s.parts:
            m=((q>P['lo'])&(q<P['hi'])).all(1)
            if m.any(): d[m]=np.minimum(d[m],P['f'](q[m]))
        return d
    def bake(s,ao=(.012,.03,.06,.11),k=.85):
        for P in s.parts:
            o=np.zeros(len(P['v']),F);w=1.;tot=0
            for h in ao: o+=w*np.clip((h-s.field(P['v']+P['N']*h))/h,0,1);tot+=w;w*=.75
            P['ao']=np.clip(1-k*o/tot,.12,1)
            sk=np.zeros((len(P['v']),len(s.names)),F)
            if P['wfun']:
                for b,wt in P['wfun'](P['v']).items(): sk[:,s.names.index(b)]=wt
            else:
                for b in P['bones']:
                    a,e=s.bones[b]; d,_=seg(P['v'],a,e); sk[:,s.names.index(b)]=1/(np.maximum(d,.004)**P['p'])
            idx=np.argsort(-sk,1)[:,:4]; ww=np.take_along_axis(sk,idx,1); ww/=ww.sum(1,keepdims=True)
            if idx.shape[1]<4: q=4-idx.shape[1]; idx=np.pad(idx,((0,0),(0,q))); ww=np.pad(ww,((0,0),(0,q)))
            P['si']=idx.astype(np.uint8); W=np.round(ww*255).astype(int); W[:,0]+=255-W.sum(1); P['sw']=np.clip(W,0,255).astype(np.uint8)
    def pack(s):
        s.bake(); out={'bones':{b:[list(map(float,x)) for x in s.bones[b]] for b in s.names},'groups':{}}
        mats=sorted({P['mat'] for P in s.parts})
        for m in mats:
            ps=[P for P in s.parts if P['mat']==m]; off=0;I=[]
            for P in ps: I.append(P['t']+off); off+=len(P['v'])
            cat=lambda k:np.concatenate([P[k] for P in ps])
            v=cat('v');lo=v.min(0);hi=v.max(0);sc=float((hi-lo).max())/65535
            q=np.round((v-lo)/sc).astype(np.uint16); n=np.round(cat('N')*127).astype(np.int8)
            c=np.round(np.clip(np.sqrt(np.clip(cat('C'),0,1)),0,1)*255).astype(np.uint8); a=np.round(cat('ao')*255).astype(np.uint8)
            I=np.concatenate(I); I=I.astype(np.uint16 if off<65536 else np.uint32)
            b=lambda x:base64.b64encode(np.ascontiguousarray(x).tobytes()).decode()
            pad4=lambda x:np.concatenate([x,np.zeros((len(x),1),x.dtype)],1)
            out['groups'][m]=dict(n=off,lo=lo.tolist(),sc=sc,p=b(pad4(q)),nm=b(pad4(n)),c=b(np.concatenate([c,a[:,None]],1)),si=b(cat('si')),sw=b(cat('sw')),i=b(I),w=I.itemsize)
        return out
