import json,struct,sys,os,io
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, distance_transform_edt
from PIL import Image
MH='makehuman/makehuman/data/'; M2='mesh2motion-app/static/assets/human/'
nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
rng=np.random.default_rng(5)
# ---------- load base ----------
def load_obj():
    V=[];T=[];F={};g=None
    for l in open(MH+'3dobjs/base.obj'):
        s=l.split()
        if not s: continue
        if s[0]=='v': V.append([float(x) for x in s[1:4]])
        elif s[0]=='vt': T.append([float(x) for x in s[1:3]])
        elif s[0]=='g': g=s[1]
        elif s[0]=='f':
            q=[tuple(int(k)-1 for k in p.split('/')[:2]) for p in s[1:]]
            for i in range(1,len(q)-1):
                t=(q[0],q[i],q[i+1])
                if t[0][0]!=t[1][0] and t[1][0]!=t[2][0] and t[0][0]!=t[2][0]: F.setdefault(g,[]).append(t)
    return np.array(V),np.array(T),{k:np.array(v) for k,v in F.items()}
V0,UV,FG=load_obj()
def target(name):
    d=np.zeros_like(V0)
    for l in open(MH+'targets/'+name+'.target'):
        if l[0]=='#' or not l.strip(): continue
        s=l.split(); d[int(s[0])]=[float(x) for x in s[1:4]]
    return d
SK=json.load(open(MH+'rigs/default.mhskel')); WJ=json.load(open(MH+'rigs/default_weights.mhw'))['weights']
# ---------- target skeleton (Mesh2Motion human, CC0) ----------
def glb(f):
    d=open(f,'rb').read(); n=struct.unpack('<I',d[12:16])[0]; return json.loads(d[20:20+n])
J=glb(M2+'model.glb'); par={c:i for i,n in enumerate(J['nodes']) for c in n.get('children',[])}
def q2m(q):
    x,y,z,w=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def m2q(m):
    t=np.trace(m)
    if t>0: s=np.sqrt(t+1)*2; q=[(m[2,1]-m[1,2])/s,(m[0,2]-m[2,0])/s,(m[1,0]-m[0,1])/s,s/4]
    else:
        i=int(np.argmax(np.diag(m))); j,k=(i+1)%3,(i+2)%3; s=np.sqrt(1+m[i,i]-m[j,j]-m[k,k])*2; q=[0]*4; q[i]=s/4; q[j]=(m[j,i]+m[i,j])/s; q[k]=(m[k,i]+m[i,k])/s; q[3]=(m[k,j]-m[j,k])/s
    return np.array(q)/np.linalg.norm(q)
def WM(i):
    n=J['nodes'][i]; M=np.eye(4); M[:3,:3]=q2m(n.get('rotation',[0,0,0,1]))*np.array(n.get('scale',[1,1,1])); M[:3,3]=n.get('translation',[0,0,0]); return WM(par[i])@M if i in par else M
BN=[];BP={};BM={}
for i in J['skins'][0]['joints']:
    n=J['nodes'][i]['name']
    if 'leaf' in n: BM[n]=WM(i); continue
    BN.append(n); BM[n]=WM(i); BP[n]=J['nodes'][par[i]]['name'] if n!='root' else None
BI={n:i for i,n in enumerate(BN)}
def bmap(b):
    s='_l' if b.endswith('.L') else '_r'; k=b[:-2] if b[-2:] in('.L','.R') else b
    if k in('root','pelvis') : return 'pelvis'
    if k in('spine05','spine04'): return 'spine_01'
    if k=='spine03': return 'spine_02'
    if k in('spine02','spine01','breast'): return 'spine_03'
    if k in('clavicle','shoulder01'): return 'clavicle'+s
    if k.startswith('upperarm'): return 'upperarm'+s
    if k.startswith('lowerarm'): return 'lowerarm'+s
    if k.startswith('wrist') or k.startswith('metacarpal'): return 'hand'+s
    if k.startswith('finger'): return ['thumb','index','middle','ring','pinky'][int(k[6])-1]+'_0'+k[8]+s
    if k.startswith('neck'): return 'neck_01'
    if k.startswith('upperleg'): return 'thigh'+s
    if k.startswith('lowerleg'): return 'calf'+s
    if k.startswith('foot'): return 'foot'+s
    if k.startswith('toe'): return 'ball'+s
    return 'head'
W=np.zeros((len(V0),len(BN)))
for b,l in WJ.items():
    a=np.array(l); np.add.at(W,(a[:,0].astype(int),BI[bmap(b)]),a[:,1])
nw=W.sum(1); 
bad=np.where(nw<1e-6)[0]
if len(bad):
    good=np.where(nw>1e-6)[0]; _,ii=cKDTree(V0[good]).query(V0[bad]); W[bad]=W[good[ii]]
W/=W.sum(1,keepdims=True)
def jnt(V,name,end='head'): return V[SK['joints'][SK['bones'][name][end]]].mean(0)
HEADJ={'pelvis':None,'spine_01':'spine05','spine_02':'spine03','spine_03':'spine02','neck_01':'neck01','head':'head'}
for s,S in(('_l','.L'),('_r','.R')):
    HEADJ.update({'clavicle'+s:'clavicle'+S,'upperarm'+s:'upperarm01'+S,'lowerarm'+s:'lowerarm01'+S,'hand'+s:'wrist'+S,'thigh'+s:'upperleg01'+S,'calf'+s:'lowerleg01'+S,'foot'+s:'foot'+S,'ball'+s:'toe2-1'+S})
    for i,f in enumerate(['thumb','index','middle','ring','pinky']):
        for k in(1,2,3): HEADJ[f'{f}_0{k}{s}']=f'finger{i+1}-{k}{S}'
def align(a,b):
    a,b=nz(a),nz(b); v=np.cross(a,b); c=a@b
    if c<-0.9999: return np.eye(3)
    K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
NEXT={}
for s in('_l','_r'):
    NEXT.update({'upperarm'+s:'lowerarm'+s,'lowerarm'+s:'hand'+s,'hand'+s:'middle_01'+s,'thigh'+s:'calf'+s,'calf'+s:'foot'+s})
    for f in['thumb','index','middle','ring','pinky']: NEXT.update({f'{f}_01{s}':f'{f}_02{s}',f'{f}_02{s}':f'{f}_03{s}'})
# ---------- mesh helpers ----------
class Mesh:
    def __init__(s,P,F,W,uv=None,col=None): s.P=P;s.F=F;s.W=W;s.uv=np.zeros((len(P),2)) if uv is None else uv;s.col=np.ones((len(P),3)) if col is None else col
    def copy(s): return Mesh(s.P.copy(),s.F.copy(),s.W.copy(),s.uv.copy(),s.col.copy())
    def compact(s):
        u,i=np.unique(s.F,return_inverse=True); return Mesh(s.P[u],i.reshape(-1,3),s.W[u],s.uv[u],s.col[u])
    def normals(s):
        a,b,c=(s.P[s.F[:,k]] for k in range(3)); n=np.cross(b-a,c-a); N=np.zeros_like(s.P)
        key=np.round(s.P*1e5).astype(np.int64); _,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.ravel(); A=np.zeros((inv.max()+1,3))
        for k in range(3): np.add.at(A,inv[s.F[:,k]],n)
        return nz(A[inv])
    def adj(s):
        from scipy.sparse import coo_matrix
        e=np.concatenate([s.F[:,[0,1]],s.F[:,[1,2]],s.F[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]]); n=len(s.P)
        A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)).tocsr(); A.data[:]=1; return A
    def boundary(s):
        e=np.concatenate([s.F[:,[0,1]],s.F[:,[1,2]],s.F[:,[2,0]]]); k={}; 
        for a,b in e: k[(a,b)]=1
        return [(a,b) for a,b in k if (b,a) not in k]
    def relax(s,it=5,l=0.5,w=None):
        A=s.adj(); d=np.asarray(A.sum(1)).ravel(); bd=s.boundary(); B=set(x for e in bd for x in e); nb={}
        for a,b in bd: nb.setdefault(a,[]).append(b); nb.setdefault(b,[]).append(a)
        for _ in range(it):
            Q=(A@s.P)/np.maximum(d,1)[:,None]
            for v,n in nb.items(): Q[v]=s.P[n].mean(0)
            k=l if w is None else (l*w)[:,None]; s.P=s.P+(Q-s.P)*k
        return s
    def off(s,d): s.P=s.P+s.normals()*(d if np.isscalar(d) else np.asarray(d)[:,None]); return s
    def rim(s,t=0.006):
        N=s.normals(); bd=s.boundary(); 
        if not bd: return s
        ids=sorted(set(x for e in bd for x in e)); m={v:len(s.P)+i for i,v in enumerate(ids)}
        F=[]; 
        for a,b in bd: F+= [[b,a,m[a]],[b,m[a],m[b]]]
        i=np.array(ids); return Mesh(np.concatenate([s.P,s.P[i]-N[i]*t]),np.concatenate([s.F,np.array(F)]),np.concatenate([s.W,s.W[i]]),np.concatenate([s.uv,s.uv[i]]),np.concatenate([s.col,s.col[i]*.55]))
    def clip(s,f):  # keep f>=0, cutting triangles exactly along the line
        P,F_,Wt,uv,c=list(s.P),[],list(s.W),list(s.uv),list(s.col); cache={}
        def cut(a,b):
            k=(min(a,b),max(a,b))
            if k not in cache:
                t=np.clip(f[a]/(f[a]-f[b]),.02,.98); cache[k]=len(P)
                for L in(P,Wt,uv,c): L.append(L[a]*(1-t)+L[b]*t)
            return cache[k]
        for t in s.F:
            i=[f[v]>=0 for v in t]; n=sum(i)
            if n==3: F_.append(list(t))
            elif n==1:
                k=i.index(True); a,b,d=t[k],t[(k+1)%3],t[(k+2)%3]; F_.append([a,cut(a,b),cut(a,d)])
            elif n==2:
                k=i.index(False); a,b,d=t[k],t[(k+1)%3],t[(k+2)%3]; x,y=cut(a,b),cut(a,d); F_+= [[x,b,d],[x,d,y]]
        if not F_: raise Exception('empty clip')
        return Mesh(np.array(P),np.array(F_),np.array(Wt),np.array(uv),np.array(c)).compact()
    def subdiv(s):
        e={};P,Wt,uv,c=list(s.P),list(s.W),list(s.uv),list(s.col);F=[]
        def mid(a,b):
            k=(min(a,b),max(a,b))
            if k not in e:
                e[k]=len(P)
                for L in(P,Wt,uv,c): L.append((L[a]+L[b])/2)
            return e[k]
        for a,b,d in s.F: x,y,z=mid(a,b),mid(b,d),mid(d,a); F+= [[a,x,z],[x,b,y],[z,y,d],[x,y,z]]
        return Mesh(np.array(P),np.array(F),np.array(Wt),np.array(uv),np.array(c))
def merge(ms):
    o=0;P=[];F=[];Wt=[];U=[];C=[]
    for m in ms: P.append(m.P);F.append(m.F+o);Wt.append(m.W);U.append(m.uv);C.append(m.col);o+=len(m.P)
    return Mesh(np.concatenate(P),np.concatenate(F),np.concatenate(Wt),np.concatenate(U),np.concatenate(C))
def noise(P,f,seed=0): # smooth pseudo-noise in 3D
    r=np.random.default_rng(seed); o=np.zeros(len(P))
    for k in range(6): d=nz(r.normal(size=3)); o+=np.sin(P@d*f*(1+k*.23)+r.uniform(0,6.28))
    return o/3
def rigid(P,F,bone,uv=None,col=None):
    Wt=np.zeros((len(P),len(BN))); Wt[:,BI[bone]]=1; return Mesh(np.array(P,float),np.array(F),Wt,uv,col)
def sphere(n=12,m=8):
    P=[];F=[]
    for j in range(m+1):
        for i in range(n+1): a=i/n*2*np.pi;b=j/m*np.pi; P.append([np.sin(b)*np.cos(a),np.cos(b),np.sin(b)*np.sin(a)])
    for j in range(m):
        for i in range(n): a=j*(n+1)+i;b=a+n+1; F+= [[a,a+1,b],[a+1,b+1,b]]
    return np.array(P),np.array(F)
def rbox(sz,r=.35,bone='pelvis',k=8): # rounded box
    P,F=sphere(k*3,k*2); Q=np.sign(P)*np.abs(P)**r; Q/=np.abs(Q).max(0); return rigid(Q*np.array(sz)/2,F,bone)
def lathe(prof,n=28,bone='head',sx=1,sz=1):
    P=[];F=[]
    for r,y in prof:
        for i in range(n+1): a=i/n*2*np.pi; P.append([np.sin(a)*r*sx,y,np.cos(a)*r*sz])
    for j in range(len(prof)-1):
        for i in range(n): a=j*(n+1)+i;b=a+n+1; F+= [[a,a+1,b],[a+1,b+1,b]]
    return rigid(P,F,bone)

FACEMASK={k:np.linalg.norm(sum(target(t) for t in v),axis=1) for k,v in {
 'lip':['mouth/mouth-upperlip-volume-incr','mouth/mouth-lowerlip-volume-incr'],'nose':['nose/nose-point-width-incr'],'cheek':['cheek/l-cheek-volume-incr','cheek/r-cheek-volume-incr']}.items()}
for k in FACEMASK: FACEMASK[k]/=np.percentile(FACEMASK[k][FACEMASK[k]>1e-6],96)

def raster(uvs,F,attrs,N):
    out=np.zeros((N,N,attrs.shape[1]),np.float32); hit=np.zeros((N,N),bool); p=uvs*N; p[:,1]=N-p[:,1]
    for fu,fv in F:
        a,b,c=p[fu]; x0,y0=np.floor(np.minimum(np.minimum(a,b),c)).astype(int); x1,y1=np.ceil(np.maximum(np.maximum(a,b),c)).astype(int); x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,N-1),min(y1,N-1)
        if x1<x0 or y1<y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9: continue
        u=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d; v=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d; w=1-u-v; m=(u>-.02)&(v>-.02)&(w>-.02)
        A=attrs[fv]; val=u[...,None]*A[0]+v[...,None]*A[1]+w[...,None]*A[2]; ys,xs=np.where(m); out[Y[ys,xs].astype(int),X[ys,xs].astype(int)]=val[ys,xs]; hit[Y[ys,xs].astype(int),X[ys,xs].astype(int)]=True
    ii=distance_transform_edt(~hit,return_distances=False,return_indices=True); return out[ii[0],ii[1]]

HEROES=json.load(open('heroes.json'))
def build(h):
    g=h['g']; sex='female' if g=='f' else 'male'; V=V0.copy()
    for race,k in h['race'].items(): V+=k*target(f'macrodetails/{race}-{sex}-young')
    V+=target(f'macrodetails/universal-{sex}-young-averagemuscle-averageweight')+h.get('ideal',.8)*target(f'macrodetails/proportions/{sex}-young-averagemuscle-averageweight-idealproportions')
    for t,k in {'mouth/mouth-angles-up':.55,'mouth/mouth-scale-horiz-incr':.15,'eyebrows/eyebrows-angle-down':.35,**h.get('shape',{})}.items(): V+=k*target(t)
    V=V/10
    # scale to a common height, slightly larger head so faces read on a phone
    body=np.unique(FG['body'][:,:,0]); V[:,1]-=V[body,1].min(); V*=h['height']/V[body,1].max()
    hj=jnt(V,'head'); k=W[:,BI['head']][:,None]; V=V+(V-hj)*0.10*k; V=V+(V-hj)*0.10*0*k
    V[:,1]+=0.012
    P={b:jnt(V,j) for b,j in HEADJ.items() if j}
    P['root']=np.zeros(3); m=(P['thigh_l']+P['thigh_r'])/2; P['pelvis']=m+np.array([0,-.01,-.03])
    tights=FG['helper-tights'][:,:,0]; skirtF=FG['helper-skirt'][:,:,0]; bodyF=FG['body'][:,:,0]
    T=Mesh(V.copy(),tights,W.copy()).compact(); S=Mesh(V.copy(),skirtF,W.copy()).compact(); B=Mesh(V.copy(),bodyF,W.copy())
    eyeL=V[np.unique(FG['helper-l-eye'][:,:,0])]; eyeR=V[np.unique(FG['helper-r-eye'][:,:,0])]; eL,eR=eyeL.mean(0),eyeR.mean(0); er=(eyeL.max(0)-eyeL.min(0)).max()/2; ey=(eL[1]+eR[1])/2; ez=(eL[2]+eR[2])/2
    hc=np.array([0,ey+.025,P['head'][2]+.005]) ; top=V[body,1].max()
    parts={}
    def part(n,m): parts.setdefault(n,[]).append(m)
    arm=lambda P_,s:((P_-P['upperarm'+s])@nz(P['lowerarm'+s]-P['upperarm'+s]))/np.linalg.norm(P['lowerarm'+s]-P['upperarm'+s])
    fore=lambda P_,s:((P_-P['lowerarm'+s])@nz(P['hand'+s]-P['lowerarm'+s]))/np.linalg.norm(P['hand'+s]-P['lowerarm'+s])
    armW=lambda m:sum(m.W[:,BI[b+s]] for b in('upperarm','lowerarm','hand') for s in('_l','_r'))
    def armT(m): # 0 at shoulder .. 1 elbow .. 2 wrist, -1 on torso
        o=np.full(len(m.P),-1.); 
        for s in('_l','_r'):
            sd=np.sign(P['upperarm'+s][0]); on=(m.P[:,0]*sd>abs(P['upperarm'+s][0])*.9)&(armW(m)>.25); a=arm(m.P,s); b=fore(m.P,s); o[on]=np.where(a<1,a,1+np.maximum(b,0))[on]
        return o
    hipY=P['thigh_l'][1]; knee=P['calf_l'][1]; ankle=P['foot_l'][1]; waist=hipY+.10 if g=='m' else hipY+.115
    torsoFemale=g=='f'
    # ---- tunic (torso + sleeves), belt, skirt of the tunic
    t=T.copy(); a=armT(t); sl=h.get('sleeve',.72)
    neckY=P['neck_01'][1]; f=np.minimum(np.where(a>=0,sl-a,1),np.where(a<0,t.P[:,1]-(waist-.03),1)*8); f=np.minimum(f,(neckY+.012-(t.P[:,2]-P['neck_01'][2])*.55-t.P[:,1])*8)
    tn=t.clip(f); tn=tn.subdiv(); a=armT(tn); tn.off(.012+.006*(a>0)); tn.relax(6,.5)
    fold=noise(tn.P*[1,.55,1],58,3)*.0032*(.6+.8*smooth(.16,0,np.abs(tn.P[:,1]-waist))); tn.off(fold+.002+np.where(a>0,.006*smooth(.2,.7,a),0)); part('tunic',tn.rim(.012))
    # rolled cuffs
    for s in('_l','_r'):
        t=T.copy(); a=armT(t); on=(t.P[:,0]*np.sign(P['upperarm'+s][0])>0); f=np.where(on,np.minimum(a-(sl-.14),sl+.03-a),-1); c=t.clip(f).subdiv(); c.off(.031).relax(2,.4); c.off(noise(c.P,90,1)*.0015); part('band',c.rim(.014))
    hem=h.get('hem',.17); sk=S.copy(); f=np.minimum(sk.P[:,1]-(hipY-hem),waist+.0-sk.P[:,1]); sk=sk.clip(f).subdiv()
    ang=np.arctan2(sk.P[:,0],sk.P[:,2]); dn=smooth(waist,hipY-hem,sk.P[:,1]); cxz=np.array([0,0,P['pelvis'][2]+.01]); r=sk.P-cxz; r[:,1]=0; sk.P+=nz(r)*(.014+dn*.016+np.sin(ang*11+1)*.007*dn+np.sin(ang*23)*.002*dn)[:,None]; sk.relax(1,.3)
    # hem follows the thighs softly
    th=np.zeros_like(sk.W); lr=smooth(-.055,.055,sk.P[:,0]); kk=smooth(waist-.02,hipY-.05,sk.P[:,1])*.97; th[:,BI['pelvis']]=1-kk; th[:,BI['thigh_l']]=kk*lr; th[:,BI['thigh_r']]=kk*(1-lr); sk.W=th; part('tunic',sk.copy().rim(.01))
    tr=sk.clip(hipY-hem+.026-sk.P[:,1]); r=tr.P-cxz; r[:,1]=0; tr.P+=nz(r)*.004; part('band',tr.rim(.008))
    bl=S.copy(); bl=bl.clip(np.minimum(bl.P[:,1]-(waist-.03),waist+.022-bl.P[:,1])) if (bl.P[:,1]>waist+.022).any() else T.copy().clip(np.minimum(np.minimum(T.P[:,1]-(waist-.03),waist+.022-T.P[:,1]),.3-np.abs(T.P[:,0])))
    r=bl.P-cxz; r[:,1]=0; bl.P+=nz(r)*.028; bl.relax(4,.5); bl.W[:]=0; bl.W[:,BI['pelvis']]=.7; bl.W[:,BI['spine_01']]=.3; part('leather',bl.rim(.014))
    front=bl.P[:,2].max(); bk=rbox([.055,.05,.014],.3,'pelvis',4); bk.P+=[0,waist-.004,front+.005]; part('metal',bk); bk=rbox([.034,.028,.012],.3,'pelvis',4); bk.P+=[0,waist-.004,front+.011]; part('leather',bk)
    sideX=np.abs(bl.P[:,0]).max()
    for sx,sz in((-1,.045),(1,-.03),(1,.05)): # pouches
        q=rbox([.05,.075,.08],.42,'pelvis',5); q.P+=[sx*(sideX+.016),waist-.045,cxz[2]+sz]; part('leather',q); q=rbox([.056,.03,.086],.42,'pelvis',4); q.P+=[sx*(sideX+.017),waist-.014,cxz[2]+sz]; part('leather2',q); q=rbox([.012,.014,.014],.6,'pelvis',3); q.P+=[sx*(sideX+.045),waist-.03,cxz[2]+sz]; part('metal',q)
    # ---- trousers
    t=T.copy(); a=armT(t); bootTop=h.get('boot',ankle+(knee-ankle)*.62); long=h.get('pants','long')=='long'; bot=bootTop-.03 if long else knee-.02
    f=np.where(a>=0,-1,np.minimum(hipY+.03-t.P[:,1],t.P[:,1]-bot)); pn=t.clip(f).subdiv(); d=(.004+.010*smooth(hipY+.02,knee,pn.P[:,1])*(1 if g=='m' else .55)+.004*smooth(hipY,hipY-.1,pn.P[:,1]))*smooth(bootTop-.03,bootTop+.03,pn.P[:,1])+.003; pn.off(d); pn.relax(4,.5)
    kz=np.exp(-((pn.P[:,1]-knee)/.05)**2)+np.exp(-((pn.P[:,1]-bootTop)/.05)**2)*1.3; pn.off(noise(pn.P*[.6,1.5,.6],75,8)*(.0022+.004*kz)+.004*np.exp(-((pn.P[:,1]-bootTop-.03)/.035)**2)); part('pants',pn.rim(.01))
    if not long:
        for s in(-1,1): t=T.copy(); c=t.clip(np.where(armT(t)>=0,-1,np.minimum(np.minimum(t.P[:,1]-(bot-.004),bot+.03-t.P[:,1]),t.P[:,0]*s*4))).subdiv(); c.off(.024).relax(2,.4); part('pants',c.rim(.012))
    # ---- boots
    t=T.copy(); bt=t.clip(np.where(armT(t)>=0,-1,bootTop-t.P[:,1])).subdiv(); up=smooth(ankle-.03,bootTop,bt.P[:,1]); bt.relax(4,.5,smooth(ankle+.02,ankle-.03,bt.P[:,1])); bt.off(.014+.007*up); bt.off(noise(bt.P*[.5,1.6,.5],80,12)*.003*np.exp(-((bt.P[:,1]-ankle-.03)/.05)**2)); bt.P[:,1]=np.maximum(bt.P[:,1],.012); part('boots',bt.rim(.012))
    for lo,hi,d,n in((bootTop-.045,bootTop+.006,.031,'leather2'),(ankle+.028,ankle+.05,.03,'leather')):
        t=T.copy(); c=t.clip(np.where(armT(t)>=0,-1,np.minimum(t.P[:,1]-lo,hi-t.P[:,1]))).subdiv(); c.off(d).relax(3,.5); part(n,c.rim(.012))
    for s in(-1,1): # sole from the boot outline
        q=bt.P[(bt.P[:,0]*s>0)&(bt.P[:,1]<.05)]; c=(q.max(0)+q.min(0))/2; an=np.linspace(0,2*np.pi,29); R=[]
        for x in an[:-1]: dv=np.array([np.sin(x),np.cos(x)]); R.append((( q[:,[0,2]]-c[[0,2]])@dv).max())
        R=np.array(R+R[:1]); 
        # support function -> outline points
        pts=[]; 
        for i,x in enumerate(an): dv=np.array([np.sin(x),np.cos(x)]); dd=(q[:,[0,2]]-c[[0,2]]); j=np.argmax(dd@dv-.18*np.abs(dd@np.array([dv[1],-dv[0]]))); pts.append(dd[j])
        pts=np.array(pts); pts[-1]=pts[0]; 
        for _ in range(3): e=(np.roll(pts[:-1],1,0)+np.roll(pts[:-1],-1,0))/2; pts[:-1]=pts[:-1]*.5+e*.5; pts[-1]=pts[0]
        rings=[(1.02,-.001),(1.08,.004),(1.08,.022),(1.0,.027)]; Pp=[];Ff=[]
        for kf,y in rings:
            for p in pts: Pp.append([c[0]+p[0]*kf,y,c[2]+p[1]*(1+(kf-1)*.5)])
        m_=len(pts)
        for j in range(3):
            for i in range(m_-1): A=j*m_+i;D=A+m_; Ff+= [[A,A+1,D],[A+1,D+1,D]]
        so=rigid(Pp,Ff,'foot_l' if s>0 else 'foot_r'); bz=P['ball_l'][2]; wb=smooth(bz-.02,bz+.03,so.P[:,2]); so.W[:]=0; so.W[:,BI['foot_l' if s>0 else 'foot_r']]=1-wb; so.W[:,BI['ball_l' if s>0 else 'ball_r']]=wb; part('sole',so)
    # ---- bracers
    for s in('_l','_r'):
        t=T.copy(); src=B if (armT(T)<1.9).all() else T; m=src.copy(); a=armT(m); on=m.P[:,0]*np.sign(P['upperarm'+s][0])>0; c=m.clip(np.where(on,np.minimum(a-1.42,1.93-a),-1)).subdiv(); c.off(.008).relax(3,.4); part('leather',c.rim(.006))
        for q in(1.47,1.86): m=src.copy(); c=m.clip(np.where(on,np.minimum(a-q,q+.05-a),-1)).subdiv(); c.off(.012).relax(2,.4); part('leather2',c.rim(.006))
    # ---- diagonal chest strap lying on the tunic, with a satchel
    a=armT(tn); n=nz(np.array([.78,-.62,0])) ; p0=np.array([0,(waist+neckY)/2+.02,0]); st=tn.copy(); f=.019-np.abs((st.P-p0)@n); f=np.minimum(f,np.where(a<0,1,.02-a*.1)); f=np.minimum(f,st.P[:,1]-waist-.02); st=st.clip(f).subdiv(); st.off(.009).relax(2,.4); part('leather',st.rim(.008))
    sg=-np.sign(n[0]*n[1])*-1
    sb=rbox([.075,.17,.21],.38,'pelvis',7); sb.P+=[(sideX+.05)*(-1),hipY-.05,cxz[2]-.045]; part('leather2',sb); fl=rbox([.085,.10,.222],.38,'pelvis',6); fl.P+=[(sideX+.052)*(-1),hipY+.0,cxz[2]-.045]; part('leather',fl); q=rbox([.02,.03,.026],.5,'pelvis',3); q.P+=[-(sideX+.095),hipY-.045,cxz[2]-.045]; part('metal',q)
    # ---- scarf
    t=B.copy(); f=np.minimum(t.P[:,1]-(neckY-.0-(t.P[:,2]-P['neck_01'][2])*.35),neckY+.052-(t.P[:,2]-P['neck_01'][2])*.35-t.P[:,1]); f=np.where((t.W[:,BI['neck_01']]+t.W[:,BI['spine_03']]+t.W[:,BI['head']]+t.W[:,BI['clavicle_l']]+t.W[:,BI['clavicle_r']])>.5,f,-1)
    if h.get('scarf',1):
        c=t.clip(np.where(np.abs(t.P[:,0])<.13,f,-1)).subdiv(); q=(c.P[:,1]-neckY+(c.P[:,2]-P['neck_01'][2])*.35)/.052; c.off(.012+.022*np.sin(np.clip(q,0,1)*np.pi)).relax(3,.5); an=np.arctan2(c.P[:,0],c.P[:,2]-P['neck_01'][2]); c.off(np.sin(q*9+an*3)*.0035+np.sin(q*17-an*5)*.0015); c.W=c.W*.3; c.W[:,BI['neck_01']]+=.35; c.W[:,BI['spine_03']]+=.35; part('band',c.rim(.012))
    # ---- hair
    hairparts(h,V,B,part,eL,eR,ey,ez,hc,top,P)
    # ---- eyes: real geometry with an iris texture mapped straight on
    for c,s in((eL,1),(eR,-1)):
        Q,F=sphere(20,14); Q=Q[:,[0,2,1]]*[1,1,1]; F=F[:,::-1] ; r=er*.985; gaze=nz(np.array([-.02*s,-.01,1])); u=np.stack([.5+Q[:,0]*.5,.5+Q[:,1]*.5],1); u=np.where((Q[:,2]>0)[:,None],u,.02)
        m=rigid(c+Q*r,F,'head',u); part('eye',m)
    lash=np.concatenate([v[:,:,0] for k_,v in FG.items() if 'eyelashes-2' in k_]); h['g']=='f' and part('lash',Mesh(V.copy(),lash,W.copy()).compact())
    # ---- skin: keep only what shows
    f=np.ones(len(V)); a=armT(B); f=np.where(a>=0,a-(sl-.1),np.where(B.P[:,1]>neckY-.075,1,-1)); f=np.where((np.abs(B.P[:,0])<.2)&(B.P[:,1]>neckY-.075)&(a<0),1,f)
    if not long: f=np.where((a<0)&(B.P[:,1]<knee+.03)&(B.P[:,1]>bootTop-.03),1,f)
    keep=[(t_[:,0]) for t_ in FG['body'] if f[t_[:,0]].max()>0]; ks={tuple(t) for t in keep}
    F2=np.array([t_ for t_ in FG['body'] if f[t_[:,0]].max()>0]); pair=F2.reshape(-1,2); up_,inv=np.unique(pair,axis=0,return_inverse=True); sm=Mesh(V[up_[:,0]],inv.reshape(-1,3),W[up_[:,0]],UV[up_[:,1]]); part('skin',sm)
    tex=skintex(h,V,B,F2,eL,eR,ey,ez,er,hc,P)
    return finish(h,P,parts,tex)

def hairline(h,Q,ey,hc): # >0 inside the hair area
    zf=(Q[:,2]-hc[2])/.085; fr=h.get('front',.062); y=np.where(zf>.55,ey+fr-.012*np.abs(Q[:,0]/.05)**2*0,0); 
    front=ey+fr-np.abs(Q[:,0])*.10; side=ey-.006; back=ey-h.get('nape',.088)
    y=side+(front-side)*smooth(.32,.62,zf)+(back-side)*smooth(.02,-.42,zf); return Q[:,1]-y
def hairparts(h,V,B,part,eL,eR,ey,ez,hc,top,P):
    r=np.random.default_rng(h['seed']); st=h['hair']; b=B.clip(B.W[:,BI['head']]-.3); ears=np.abs(b.P[:,0])>np.percentile(np.abs(b.P[np.abs(b.P[:,1]-ey)<.02][:,0]),88)
    hl=hairline(h,b.P,ey,hc); hl=np.where(ears&(b.P[:,1]<ey+.02),-.02,hl)
    cap=b.clip(hl).subdiv(); cap.relax(2,.4); cn=cap.normals(); vol=h.get('vol',.012); e=smooth(0,.03,hairline(h,cap.P,ey,hc)); cap.off(.001+vol*.75*e+noise(cap.P,120,2)*.0012*e); cap.col=np.tile(np.array([.62,.62,.62]),(len(cap.P),1))
    allH=[cap]; tree=cKDTree(b.P); bn=b.normals()
    def lock(p,d0,L,w,flow,seg=6,lift=.25,grav=.0,hug=.006,shade=1.0):
        pts=[p]; d=nz(d0); s=L/seg
        for k in range(seg):
            q=pts[-1]; i=tree.query(q)[1]; n=bn[i]; fl=flow(q,n); d=nz(d*.45+fl*.75+n*lift*(1-k/seg)+np.array([0,-grav*(k+1)/seg,0])); q=q+d*s; i=tree.query(q)[1]; dist=(q-b.P[i])@bn[i]; 
            if dist<hug+vol*.8*(1-k/seg)**.5: q=q+bn[i]*(hug+vol*.8*(1-k/seg)**.5-dist)
            pts.append(q)
        pts=np.array(pts); Pp=[];Ff=[];C=[]
        if h.get('headband'):
            bt=lambda q:ey+.046+(q[2]-hc[2])*.16
            if pts[0][1]>bt(pts[0]) and any(q[1]<bt(q)+.034 for q in pts): return pts
        if st=='bob' and ((np.abs(pts[:,0])<.058)&(pts[:,1]<ey+.034)&(pts[:,2]>hc[2]+.045)).any(): return pts
        for k,q in enumerate(pts):
            t=nz(pts[min(k+1,seg)]-pts[max(k-1,0)]); n=nz(q-hc); n=nz(n-t*(n@t)); sd=np.cross(t,n); u=k/seg; ww=w*(np.sin(min(1,u*1.6+.25)*np.pi/2))*(1-u**3)+.0004
            Pp+= [q-sd*ww-n*ww*.35,q+n*ww*.42,q+sd*ww-n*ww*.35]; c=shade*(.66+.42*u); C+= [[c*.82]*3,[c]*3,[c*.82]*3]
            if k<seg: a=k*3; Ff+= [[a,a+1,a+3],[a+1,a+4,a+3],[a+1,a+2,a+4],[a+2,a+5,a+4]]
        m=rigid(Pp,np.array(Ff)[:,::-1],'head',None,np.array(C)); allH.append(m); return pts
    tri=cap.P[cap.F]; area=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1); area/=area.sum()
    def pts(n):
        i=r.choice(len(tri),n,p=area); u=r.random((n,2)); u=np.where(u.sum(1,keepdims=True)>1,1-u,u); return tri[i,0]+(tri[i,1]-tri[i,0])*u[:,:1]+(tri[i,2]-tri[i,0])*u[:,1:],cn_[cap.F[i,0]]
    cn_=cap.normals(); crown=hc+np.array([.012,.12,-.045]); tan=lambda v,n:nz(v-n*(v@n))
    if st in('short','undercut'):
        def flow(q,n): # forward and to the side on top, down at the back and sides
            up=smooth(ey+.03,ey+.10,q[1]); f1=np.array([.55,.05,.75]) if q[2]>hc[2]-.04 else np.array([.15*np.sign(q[0]),-.8,-.5]); return tan(f1*up+np.array([0,-1,-.25])*(1-up),n)
        A,N=pts(430)
        for p,n in zip(A,N):
            up=smooth(ey+.02,ey+.09,p[1]); fr=smooth(hc[2]+.03,hc[2]+.08,p[2])*up; L=(.026+.034*up+.02*fr)*r.uniform(.8,1.25); lock(p-n*.004,n+flow(p,n),L,r.uniform(.0055,.0095)*(.7+.5*up),flow,5,lift=.34*up+.10+fr*.35,shade=r.uniform(.8,1.12))
    if st=='pony':
        knot=hc+np.array([0,.075,-.125])
        def flow(q,n): return tan(knot-q,n)
        A,N=pts(460)
        for p,n in zip(A,N): L=min(np.linalg.norm(knot-p)*1.02,.2); lock(p-n*.004,flow(p,n),L,r.uniform(.006,.009),flow,7,lift=-.12,shade=r.uniform(.82,1.1))
        for k in range(60): # tail
            a=r.uniform(0,6.28); o=np.array([np.cos(a),np.sin(a)*.8,0])*.016*r.random()**.5; q=knot+o+[0,0,-.004]; L=r.uniform(.20,.30); seg=8; Q=[q]
            for j in range(seg): u=j/seg; dv=nz(np.array([o[0]*9,.25-1.9*u,-.95+.85*u])+[0,0,0]); Q.append(Q[-1]+dv*L/seg)
            ribbon(allH,np.array(Q),.011,r.uniform(.8,1.12),knot+np.array([0,-.12,.03]))
        for s in(-1,1): # loose strands by the face
            for j in range(3): p=np.array([s*(.052+.006*j),ey+.052-j*.012,hc[2]+.06-.012*j]); i=tree.query(p)[1]; p=b.P[i]+bn[i]*.004; lock(p,np.array([s*.6,-.4,.5]),.10+.02*j,.0026,lambda q,n:nz(np.array([s*.12,-1,.0])),7,lift=.05,grav=.4,shade=1.05)
        k=lathe([(.012,-.012),(.02,-.009),(.022,0),(.02,.009),(.012,.012)],14); k.P=k.P[:,[0,2,1]]+knot+[0,-.0,-.004]; k.F=k.F[:,::-1]; part('band',k)
    if st=='bob':
        part_=np.array([.02,0,0])
        def flow(q,n):
            up=smooth(ey+.05,ey+.11,q[1]); sx=1 if q[0]>.02 else -1; return tan(np.array([sx*.9,-.25,.12])*up+np.array([sx*.12,-1,.10 if q[2]>hc[2] else -.05])*(1-up),n)
        A,N=pts(400); chin=ey-.115
        for p,n in zip(A,N): 
            if p[2]>hc[2]+.055 and p[1]<ey+.05: continue
            L=np.clip((p[1]-chin)*1.12+abs(p[0])*0+.02,.05,.25)*r.uniform(.92,1.04); lock(p-n*.004,n*.4+flow(p,n),L,r.uniform(.0075,.011),flow,9,lift=.10,grav=.75,hug=.012,shade=r.uniform(.84,1.1))
        for j in range(26): # swept fringe
            u=j/25; p=np.array([.03-.0*u,ey+.082,hc[2]+.072]); i=tree.query(p+[r.uniform(-.02,.01),r.uniform(0,.02),r.uniform(-.015,0)])[1]; p=b.P[i]; lock(p,bn[i],.075+.03*u,.008,lambda q,n,u=u:tan(np.array([-1,-.12-.2*u,.05]),n),7,lift=.12,hug=.008,shade=r.uniform(.9,1.12))
    if st=='puffs':
        for s in(-1,1):
            c=hc+np.array([s*.082,.118,-.045]); Q,F=sphere(26,18); d=1+.10*noise(Q,9,4+s)+.07*noise(Q,21,7+s)+.05*noise(Q,44,9); P_=c+Q*d[:,None]*np.array([.066,.066,.066]); sh=np.clip(.62+(d-1)*2.6,.35,1.1); allH.append(rigid(P_,F,'head',None,np.repeat(sh[:,None],3,1)))
            for k in range(170): # curls around the puff
                n=nz(r.normal(size=3)); a=nz(np.cross(n,[.3,1,.2])); e=np.cross(n,a); q0=c+n*.064; R_=r.uniform(.006,.010); ang=np.linspace(0,r.uniform(4.5,7),8); Q_=q0+(np.outer(np.cos(ang),a)+np.outer(np.sin(ang),e))*R_+np.outer(np.linspace(0,.013,8),n); ribbon(allH,Q_,.0032,r.uniform(.75,1.25),c)
            k=lathe([(.026,-.01),(.034,-.007),(.036,0),(.034,.007),(.026,.01)],16); k.P=(k.P@align(np.array([0,1.,0]),nz(c-hc-[0,.02,0])).T)+hc+(c-hc)*.60; part('band',k)
        def flow(q,n): return tan(hc+np.array([np.sign(q[0]+1e-6)*.07,.10,-.045])-q,n)
        A,N=pts(260)
        for p,n in zip(A,N): lock(p-n*.004,flow(p,n),.05,r.uniform(.004,.006),flow,4,lift=.02,shade=r.uniform(.7,1.05))
    if st=='hat':
        def flow(q,n): return tan(np.array([0,-1,-.3]),n)
        A,N=pts(260)
        for p,n in zip(A,N):
            if p[1]<ey+.055: lock(p-n*.004,n*.3+flow(p,n),r.uniform(.022,.036),r.uniform(.005,.008),flow,4,lift=.08,shade=r.uniform(.8,1.12))
        y0=ey+.052; hw=.098;hd=.118; t=Mesh(np.zeros((1,3)),np.zeros((0,3),int),np.zeros((1,len(BN))))
        crown=lathe([(1.0,0),(1.01,.02),(.985,.06),(.93,.098),(.80,.116),(.45,.108),(.02,.100)],36,'head',hw,hd); a=np.arctan2(crown.P[:,0],crown.P[:,2]); yy=crown.P[:,1].copy(); crown.P[:,1]-=.018*np.exp(-(crown.P[:,0]/.022)**2)*smooth(.09,.115,yy); pin=np.exp(-((np.abs(a)-.62)/.35)**2)*smooth(.03,.10,yy); crown.P[:,0]*=1-.20*pin; crown.P[:,2]*=1-.06*pin
        def brim(yo): 
            m=lathe([(1.0,0),(1.25,-.004),(1.55,-.010),(1.80,-.010),(1.83,-.006)],40,'head',hw,hd*.96); a=np.arctan2(m.P[:,0],m.P[:,2]); k=smooth(1.0,1.8,np.hypot(m.P[:,0]/hw,m.P[:,2]/hd)); m.P[:,1]+=yo+k*(.034*np.abs(np.sin(a))**2-.016*np.cos(a)**2); return m
        bu=brim(.003); bu.F=bu.F[:,::-1]; bd=brim(-.003)
        band_=lathe([(1.03,.002),(1.045,.008),(1.04,.03),(1.02,.034)],36,'head',hw,hd)
        for m,n in((crown,'felt'),(bu,'felt'),(bd,'felt'),(band_,'band')): m.P=m.P@align(np.array([0,1.,0]),nz(np.array([.03,1,-.10]))).T+[0,y0,hc[2]-.004]; part(n,m)
    if h.get('headband'):
        c=b.copy(); y=ey+.052-(c.P[:,2]-hc[2])*-.10; c=c.clip(np.minimum(c.P[:,1]-(ey+.046+(c.P[:,2]-hc[2])*.16),ey+.076+(c.P[:,2]-hc[2])*.16-c.P[:,1])).subdiv(); c.off(.0215).relax(3,.4); part('band',c.rim(.014))
        for s in(-1,1): z=c.P[:,2].min(); Q=np.array([[0,ey+.04,z-.004],[s*.012,ey+.02,z-.016],[s*.02,ey-.02,z-.024],[s*.024,ey-.065,z-.022],[s*.034,ey-.105,z-.03]]); hh=[]; ribbon(hh,Q,.014,1,hc,flat=True); part('band',merge(hh))
        k=rbox([.024,.026,.018],.6,'head',4); k.P+=[0,ey+.045,c.P[:,2].min()-.004]; part('band',k)
    part('hair',merge(allH))
def ribbon(out,Q,w,shade,c,flat=False):
    n_=len(Q)-1; Pp=[];Ff=[];C=[]
    for k,q in enumerate(Q):
        t=nz(Q[min(k+1,n_)]-Q[max(k-1,0)]); n=nz(q-c); n=nz(n-t*(n@t)); s=np.cross(t,n); u=k/n_; ww=w*(1 if flat else (np.sin(min(1,u*1.4+.3)*np.pi/2)*(1-u**4)))+.0003
        Pp+= [q-s*ww,q+n*ww*(.1 if flat else .5),q+s*ww]; g=shade*(1 if flat else .68+.4*u); C+= [[g*.85]*3,[g]*3,[g*.85]*3]
        if k<n_: a=k*3; f=[[a,a+3,a+1],[a+1,a+3,a+4],[a+1,a+4,a+2],[a+2,a+4,a+5]]; Ff+=f+([x[::-1] for x in f] if flat else [])
    out.append(rigid(Pp,Ff,'head',None,np.array(C)))

def skintex(h,V,B,F2,eL,eR,ey,ez,er,hc,P,N=1024):
    bn=Mesh(V,FG['body'][:,:,0],W).normals(); at=np.concatenate([V,bn,W[:,[BI['head']]],FACEMASK['lip'][:,None],FACEMASK['nose'][:,None],FACEMASK['cheek'][:,None]],1).astype(np.float32)
    pr=[(t[:,1],t[:,0]) for t in F2]; A=raster(UV,pr,at,N); X=A[...,:3]; Nn=A[...,3:6]; hd=A[...,6]; lip,nose,cheek=(np.clip(A[...,k],0,1) for k in(7,8,9))
    col=np.array([int(h['skin'][i:i+2],16) for i in(1,3,5)])/255.; C=np.tile(col,(N,N,1)); r=np.random.default_rng(1); n1=gaussian_filter(r.normal(size=(N,N)),9)*22; n2=gaussian_filter(r.normal(size=(N,N)),1.1)*2.6
    C*=(1+.035*n1+.022*n2)[...,None]; warm=np.array([1.04,.80,.76])
    red=np.clip(.55*cheek+.55*nose+.0,0,1)*(.75 if h['g']=='f' else .55); C=C*(1-red[...,None])+C*warm*red[...,None]
    knuck=(hd<.2)*np.clip(gaussian_filter((np.abs(X[...,0])>abs(P['hand_l'][0])).astype(float),2),0,1)*.35; C=C*(1-knuck[...,None])+C*warm*knuck[...,None]
    face=(hd>.5)&(Nn[...,2]>-.2)
    # lips
    L=smooth(.30,.62,lip)*face; lc=np.array(h.get('lip',[.72,.36,.33])); C=C*(1-L[...,None]*.72)+lc*L[...,None]*.72
    # eye sockets, liner
    for c,s in((eL,1),(eR,-1)):
        dx=(X[...,0]-c[0]);dy=X[...,1]-c[1]; d=np.hypot(dx/1.25,dy); sh=np.exp(-(d/(er*1.15))**2)*face*(X[...,2]>c[2]-.01); k=sh*.2; C=C*(1-k[...,None])+C*np.array([.72,.56,.54])*k[...,None]
        if h['g']=='f': k=np.exp(-((d-er*.88)/.0022)**2)*(dy>-.002)*face*.35; C=C*(1-k[...,None])+np.array([.18,.10,.08])*k[...,None]
        # brows: short strokes along an arch
        hx=np.array([int(h['haircol'][i:i+2],16) for i in(1,3,5)])/255.*np.array(h.get('browk',[.75]*3)); u=(dx*s+.021)/.050; arch=c[1]+er*h.get('browy',1.42)+.0062*np.sin(np.clip(u,0,1)*2.3)-.0036*(1-u)-.001; th=(.0052 if h['g']=='m' else .0034)*np.clip(np.minimum(u*6+.45,(1.05-u)*2.2),0,1); dd=X[...,1]-arch; w=(1-smooth(th*.55,th*1.15+1e-6,np.abs(dd)))*(u>-.04)*(u<1.05)*face*(X[...,2]>c[2]); st=.74+.30*gaussian_filter(r.normal(size=(N,N)),(2.0,.6))*2.2; k=np.clip(w*st*1.15,0,.95); C=C*(1-k[...,None])+hx*k[...,None]
    # hair shadow and stubble
    hl=A[...,1]-0; q=X.reshape(-1,3); H=hairline(h,q,ey,hc).reshape(N,N); hx=np.array([int(h['haircol'][i:i+2],16) for i in(1,3,5)])/255.; k=smooth(-.006,.006,H)*(hd>.4)*.9; C=C*(1-k[...,None])+hx*.55*k[...,None]
    if h.get('beard'):
        jaw=(hd>.35)*face*smooth(ey-.045,ey-.062,X[...,1])*smooth(P['neck_01'][1]+.045,P['neck_01'][1]+.075,X[...,1])*(1-L)*smooth(-.03,.02,X[...,2]-hc[2]+.0); mou=np.exp(-((X[...,1]-(ey-.062))/.0055)**2)*(np.abs(X[...,0])<.03)*face*(1-L); chk=1-smooth(.35,.9,cheek)*.85; sp=.55+.45*(r.random((N,N))>.45); k=np.clip((jaw*chk+mou*.9)*h['beard']*sp,0,.85); k=gaussian_filter(k,.7); C=C*(1-k[...,None])+hx*.8*k[...,None]
    if h.get('freckles'):
        f=(r.random((N,N))>.9965).astype(float); f=np.clip(gaussian_filter(f,1.1)*6,0,1)*np.clip(cheek+nose,0,1)*face*.4; C=C*(1-f[...,None])+C*np.array([.72,.5,.4])*f[...,None]
    return Image.fromarray((np.clip(C,0,1)*255).astype(np.uint8))

def eyetex(h,N=256):
    y,x=np.mgrid[0:N,0:N]; u=(x+.5)/N*2-1;v=(y+.5)/N*2-1; r=np.hypot(u,v); a=np.arctan2(v,u); C=np.ones((N,N,3))*[.93,.91,.89]; C*=1-smooth(.55,1,r)[...,None]*np.array([.12,.25,.25]); ic=np.array([int(h['eye'][i:i+2],16) for i in(1,3,5)])/255.; R=.50
    fib=.78+.3*np.sin(a*23+np.sin(a*7)*2)*.5+.22*np.sin(a*41); ir=ic*(fib*(.75+.75*smooth(.18,.45,r)))[...,None]; ir=ir+np.array([.25,.16,.05])*np.exp(-((r-.24)/.06)**2)[...,None]*.6; ir*=(1-.75*smooth(.40,.50,r))[...,None]; k=1-smooth(R-.02,R+.02,r); C=C*(1-k[...,None])+ir*k[...,None]; k=1-smooth(.18,.215,r); C=C*(1-k[...,None])+.015*k[...,None]
    for cx,cy,s,q in((-.17,-.2,.085,1),(.16,.15,.045,.55)): k=(1-smooth(s*.6,s,np.hypot(u-cx,v-cy)))*q; C=C*(1-k[...,None])+k[...,None]
    C*=(1-.35*smooth(-.2,-.75,v))[...,None]; return Image.fromarray((np.clip(C,0,1)*255).astype(np.uint8))

MATS={'tunic':('fabric',.85,0,3.2),'band':('fabric',.85,0,4),'pants':('fabric',.9,0,3.2),'leather':('leather',.6,0,3),'leather2':('leather',.65,0,3),'boots':('leather',.55,0,3),'sole':(None,.9,0,1),'metal':(None,.35,.85,1),'felt':('fabric',.95,0,5),'hair':(None,.55,0,1),'lash':(None,.9,0,1),'eye':('eye',.12,0,1),'skin':('skin',.62,0,1)}
def finish(h,P,parts,tex):
    # ---- pose into the clip skeleton's rest pose
    R={};N={}
    for b in BN:
        p=BP[b]
        if p is None: R[b]=np.eye(3);N[b]=P[b].copy();continue
        Rp=R[p]; N[b]=N[p]+Rp@(P[b]-P[p]); 
        if b in NEXT: d=BM[NEXT[b]][:3,3]-BM[b][:3,3]; c=Rp@(P[NEXT[b]]-P[b]); R[b]=align(c,d)@Rp
        elif b.startswith(('foot','ball')): R[b]=np.eye(3)
        else: R[b]=Rp
    Rm=np.array([R[b] for b in BN]); Pm=np.array([P[b] for b in BN]); Nm=np.array([N[b] for b in BN]); tm=Nm-np.einsum('bij,bj->bi',Rm,Pm)
    M={n:merge(l) for n,l in parts.items()}
    allP=np.concatenate([m.P for m in M.values()]); 
    # ---- ambient occlusion baked to vertex colours
    from mathutils.bvhtree import BVHTree
    PP=[];FF=[];o=0
    for n,m in M.items():
        if n in('lash','eye'): continue
        PP.append(m.P);FF.append(m.F+o);o+=len(m.P)
    bvh=BVHTree.FromPolygons(np.concatenate(PP).tolist(),np.concatenate(FF).tolist()); r=np.random.default_rng(2); D=nz(r.normal(size=(20,3)))
    out={}; tot=0
    for n,m in M.items():
        nn=m.normals(); ao=np.ones(len(m.P))
        if n not in('lash','eye'):
            for i in range(len(m.P)):
                s=0;w=0; o_=m.P[i]+nn[i]*.0025
                for d in D:
                    c=d@nn[i]; dd=d if c>0 else -d; c=abs(c); hit=bvh.ray_cast(o_.tolist(),dd.tolist(),.14); w+=c; s+=c*(1 if hit[0] is None else min(1,(hit[3]/.14))**.8)
                ao[i]=s/w
            ao=.30+.70*ao if n!='skin' else .5+.5*ao
        p=np.einsum('vb,bij,vj->vi',m.W,Rm,m.P)+m.W@tm; m.P=p; nn=m.normals(); top4=np.argsort(-m.W,axis=1)[:,:4]; w4=np.take_along_axis(m.W,top4,1); w4/=w4.sum(1,keepdims=True); wq=np.round(w4*255).astype(int); wq[:,0]+=255-wq.sum(1); top4=np.where(wq>0,top4,0)
        uv=m.uv.copy()
        if n not in('skin','eye'):
            k=MATS[n][3]*3; an=np.abs(nn); uv=np.stack([np.where(an[:,0]>an[:,2],m.P[:,2],m.P[:,0]),m.P[:,1]],1)*k; q=an[:,1]>.8; uv[q]=m.P[q][:,[0,2]]*k
        else: uv[:,1]=1-uv[:,1]
        out[n]=dict(P=p,N=nn,uv=uv,col=np.clip(m.col*ao[:,None],0,1),J=top4,W=wq,F=m.F); tot+=len(p)
    write(h,out,Nm,tex); print(h['name'],'verts',tot,'tris',sum(len(o['F']) for o in out.values()),{n:len(o['P']) for n,o in out.items()})

def detail(kind,N=128):
    r=np.random.default_rng(3); y,x=np.mgrid[0:N,0:N]
    if kind=='fabric': a=.88+.03*np.sin(x*2*np.pi/4)*np.sin(y*2*np.pi/4)+gaussian_filter(r.normal(size=(N,N)),(1,6),mode='wrap')*.10+gaussian_filter(r.normal(size=(N,N)),8,mode='wrap')*.5
    else: n=gaussian_filter(r.normal(size=(N,N)),2.2,mode='wrap'); n/=n.std(); m=gaussian_filter(r.normal(size=(N,N)),9,mode='wrap'); m/=m.std(); a=.84-.07*np.abs(n)+.05*m
    return Image.fromarray((np.clip(np.stack([a]*3,-1),0,1)*255).astype(np.uint8))
def write(h,out,Nm,tex):
    buf=bytearray(); bv=[];ac=[];
    def add(a,ct,ty,tg=None,norm=False,mm=False):
        while len(buf)%4: buf.append(0)
        o=len(buf); buf.extend(a.tobytes()); v={'buffer':0,'byteOffset':o,'byteLength':a.nbytes}; 
        if tg: v['target']=tg
        bv.append(v); c={'bufferView':len(bv)-1,'componentType':ct,'count':len(a),'type':ty}
        if norm: c['normalized']=True
        if mm: c['min']=a.min(0).tolist();c['max']=a.max(0).tolist()
        ac.append(c); return len(ac)-1
    imgs=[];texs=[]
    def img(im,fmt='PNG',**k):
        b=io.BytesIO(); im.save(b,fmt,**k); 
        while len(buf)%4: buf.append(0)
        bv.append({'buffer':0,'byteOffset':len(buf),'byteLength':len(b.getvalue())}); buf.extend(b.getvalue()); imgs.append({'bufferView':len(bv)-1,'mimeType':'image/'+fmt.lower()}); texs.append({'source':len(imgs)-1,'sampler':0}); return len(texs)-1
    TX={'skin':img(tex,'JPEG',quality=88),'eye':img(eyetex(h),'JPEG',quality=90),'fabric':img(detail('fabric'),'JPEG',quality=88),'leather':img(detail('leather'),'JPEG',quality=88)}
    s2l=lambda c:[(int(c[i:i+2],16)/255)**2.2 for i in(1,3,5)]+[1]
    CC={'tunic':'#3f8f3a','band':'#e8392f','pants':h.get('pantscol','#8a7350'),'leather':'#8a5a30','leather2':'#5e3a1e','boots':'#6a4526','sole':'#2a2320','metal':'#e8c060','felt':h.get('feltcol','#a9794a'),'hair':h['haircol'],'lash':'#2c1c14','eye':'#ffffff','skin':'#ffffff'}
    prims=[];mats=[]
    for n,o in out.items():
        m=MATS[n]; pb={'baseColorFactor':s2l(CC[n]),'metallicFactor':m[2],'roughnessFactor':m[1]}
        if m[0]: pb['baseColorTexture']={'index':TX[m[0]]}
        mt={'name':n,'pbrMetallicRoughness':pb}; 
        if n in('lash','hair','tunic','band','felt'): mt['doubleSided']=True
        mats.append(mt); A={'POSITION':add(o['P'].astype('<f4'),5126,'VEC3',34962,mm=True),'NORMAL':add(o['N'].astype('<f4'),5126,'VEC3',34962),'TEXCOORD_0':add(o['uv'].astype('<f4'),5126,'VEC2',34962),'JOINTS_0':add(o['J'].astype('u1'),5121,'VEC4',34962),'WEIGHTS_0':add(o['W'].astype('u1'),5121,'VEC4',34962,True)}
        if n not in('eye',): c=np.concatenate([o['col'],np.ones((len(o['col']),1))],1); A['COLOR_0']=add((c*255).round().astype('u1'),5121,'VEC4',34962,True)
        prims.append({'attributes':A,'indices':add(o['F'].astype('<u4').ravel(),5125,'SCALAR',34963),'material':len(mats)-1})
    nodes=[];IB=[]
    RW={b:BM[b][:3,:3]/np.linalg.norm(BM[b][:3,:3],axis=0) for b in BN}
    for i,b in enumerate(BN):
        p=BP[b]; 
        if p is None: q=m2q(RW[b]);t=Nm[i]
        else: q=m2q(RW[p].T@RW[b]); t=RW[p].T@(Nm[i]-Nm[BI[p]])
        nodes.append({'name':b,'rotation':q.tolist(),'translation':t.tolist(),'children':[BI[c] for c in BN if BP[c]==b]}); 
        if not nodes[-1]['children']: del nodes[-1]['children']
        M=np.eye(4);M[:3,:3]=RW[b];M[:3,3]=Nm[i];IB.append(np.linalg.inv(M).T.ravel())
    ib=add(np.array(IB).astype('<f4'),5126,'MAT4'); nodes.append({'name':'hero','mesh':0,'skin':0})
    g={'asset':{'version':'2.0','generator':'Sunstone Quest hero builder','copyright':'CC0 base: MakeHuman, Mesh2Motion'},'scene':0,'scenes':[{'nodes':[0,len(nodes)-1]}],'nodes':nodes,'meshes':[{'primitives':prims}],'skins':[{'joints':list(range(len(BN))),'inverseBindMatrices':ib,'skeleton':0}],'materials':mats,'textures':texs,'images':imgs,'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}],'accessors':ac,'bufferViews':bv}
    while len(buf)%4: buf.append(0)
    g['buffers']=[{'byteLength':len(buf)}]; js=json.dumps(g,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
    with open(f"out/{h['name'].lower()}.glb",'wb') as f: f.write(struct.pack('<III',0x46546C67,2,28+len(js)+len(buf))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(buf),0x004E4942)+bytes(buf))
if __name__=='__main__':
    import bpy
    for h in HEROES:
        if len(sys.argv)<2 or h['name'].lower() in sys.argv[1:]: build(h)
