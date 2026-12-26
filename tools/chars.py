from sculpt import *
rng=np.random.default_rng(4)
def two(a,b,t): t=np.clip(t,0,1)[:,None]; return hexc(a)*(1-t)+hexc(b)*t
# ---------------- NELL (faces +Z, her left = +X) ----------------
B={'hips':([0,.90,0],[0,.97,0]),'spine':([0,.98,0],[0,1.10,.0]),'chest':([0,1.12,0],[0,1.27,0]),'neck':([0,1.29,0],[0,1.37,.01]),'head':([0,1.40,.01],[0,1.62,0]),
 'armL':([.165,1.245,-.005],[.315,1.03,-.01]),'foreL':([.325,1.015,-.01],[.45,.835,.02]),'handL':([.455,.825,.025],[.505,.75,.035]),
 'thighL':([.088,.86,0],[.108,.50,.015]),'shinL':([.11,.48,.015],[.112,.12,-.02]),'footL':([.112,.10,-.01],[.118,.04,.11])}
for b in [k for k in B if k[-1]=='L']: B[b[:-1]+'R']=tuple([-p[0],p[1],p[2]] for p in B[b])
N=Model(B)
SK='#a4623c'
def head(p):
    q=p*L(1,1,1)
    d=ell(q,(0,1.505,.0),(.112,.128,.122)); d=su(d,ell(q,(0,1.438,.035),(.074,.062,.078)),.05)
    d=su(d,sph(q*L(1,1,1),(.052,1.462,.066),.036),.035); d=su(d,sph(q,(-.052,1.462,.066),.036),.035)
    d=su(d,cap(q,(0,1.492,.112),(0,1.470,.130),.007,.0135),.022)
    d=su(d,ell(q,(0,1.428,.098),(.026,.011,.014)),.014)
    a=q*L(1,1,1); a=np.stack([np.abs(q[...,0]),q[...,1],q[...,2]],-1)
    d=su(d,ell(a,(.113,1.482,-.005),(.014,.032,.021),(0,-20,-8)),.012); d=ssub(d,ell(a,(.122,1.484,.002),(.006,.018,.010)),.008)
    d=ssub(d,ell(a,(.045,1.494,.123),(.027,.022,.014)),.02)
    d=su(d,cap(q,(0,1.25,-.012),(0,1.42,-.005),.046,.044),.03); return d
def headc(v,n):
    c=np.tile(hexc(SK),(len(v),1)); a=np.stack([np.abs(v[:,0]),v[:,1],v[:,2]],1)
    t=np.exp(-((a-L(.056,1.462,.098))**2).sum(1)/.0007)*.5; t+=np.exp(-((v-L(0,1.472,.14))**2).sum(1)/.0003)*.35
    c=c*(1-t[:,None])+hexc('#b9502f')*t[:,None]
    li=np.exp(-(((v-L(0,1.427,.108))/L(.026,.010,.02))**2).sum(1)*1.2)*.75; return c*(1-li[:,None])+hexc('#8e3a2c')*li[:,None]
N.add('head',head,(-.15,1.22,-.15),(.15,1.66,.17),.0034,6500,headc,['head','neck','chest'],'skin',p=6)
def fore(p):
    d=cap(p,(.31,1.035,-.01),(.452,.832,.02),.036,.025); d=su(d,ell(p,(.36,.965,0),(.036,.055,.036),(0,0,35)),.03)
    # palm + curled fingers
    d=su(d,ell(p,(.478,.795,.028),(.021,.036,.030),(0,0,34)),.02)
    for i,z in enumerate((.052,.036,.020,.005)):
        k=.95 if i in(0,3) else 1.05
        d=su(d,cap(p,(.493,.775,z),(.512,.748-.004*k,z),.0105),.006); d=su(d,cap(p,(.512,.748,z),(.500,.725,z),.0098),.004); d=su(d,cap(p,(.500,.725,z),(.480,.728,z),.009),.003)
    d=su(d,cap(p,(.468,.805,.05),(.474,.765,.066),.0115,.0095),.012); return d
# Nell's mouth is animated in js/actors.js; this prints the face surface it sits on
for _x in (0,.008,.016,.024,.030):
    _z=np.linspace(.06,.16,2001,dtype=F); _d=head(np.stack([np.full_like(_z,_x),np.full_like(_z,1.4275),_z],-1)); print('mouthz',_x,round(float(_z[np.argmax(_d>0)]),4))
N.add('fore',fore,(.24,.70,-.06),(.55,1.09,.10),.0036,2600,SK,['armL','foreL','handL'],'skin',mirror=True)
N.add('belly',lambda p:ell(p,(0,1.02,0),(.098,.12,.074)),(-.12,.9,-.1),(.12,1.14,.1),.006,700,SK,['hips','spine','chest'],'skin')
# hair : curls = spheres with spiral grooves
curls=[]
def cu(c,r): curls.append((c,r,rng.uniform(0,360,3)))
for i in range(64):   # bun
    k=i+.5; ph=np.arccos(1-2*k/64); th=np.pi*(1+5**.5)*k; d=L(np.cos(th)*np.sin(ph),np.sin(th)*np.sin(ph),np.cos(ph)); cu(L(0,1.70,-.075)+d*L(.128,.108,.118),rng.uniform(.036,.050))
for s in(-1,1):
    for y,z,r in((1.565,.095,.030),(1.55,.055,.034),(1.52,.022,.031),(1.485,.012,.026),(1.45,.006,.021),(1.60,.10,.032)): cu(L(s*(.098+.012*rng.random()),y,z),r)
for x,z in((-.06,.118),(-.02,.128),(.03,.126),(.075,.112),(.0,.115)): cu(L(x,1.598+.006*rng.random(),z),.031)
for a in np.linspace(-2.4,2.4,11):
    for y,r in((1.47,.030),(1.43,.026)): cu(L(np.sin(a)*.108,y,-np.cos(a)*.108-.004),r)
def hair(p):
    d=ell(p,(0,1.53,-.012),(.124,.118,.126)); d=np.maximum(d,-(p[...,2]-.085)-(1.0*(p[...,1]-1.575))*-1) if False else d
    face=ell(p,(0,1.47,.10),(.10,.115,.10)); d=ssub(d,face,.02)
    d=np.minimum(d,sph(p,(0,1.70,-.075),.10))
    for c,r,rot in curls:
        q=(p-c)@R(*rot); l=ln(q); m=l<r+.03
        if not m.any(): continue
        qm=q[m]; a=np.arctan2(qm[...,1],qm[...,0]); g=np.cos(a+np.sqrt(qm[...,0]**2+qm[...,1]**2)/r*7.5)
        dd=l[m]-r-g*r*.085; d[m]=su(d[m],dd,.006)
    return d
def hairc(v,n): t=sm(1.45,1.80,v[:,1])*.5+.5*sm(-.2,1,n[:,1]); return two('#1f110d','#4a2a1b',t)
N.add('hair',hair,(-.2,1.38,-.25),(.2,1.87,.18),.0042,15000,hairc,['head'],'hair')
band=lambda p:np.maximum(np.abs(ell(p,(0,1.532,-.012),(.131,.128,.134),None))-.0045,np.abs((p[...,1]-1.592)+(p[...,2])*-.10+.0)-.021-.004*np.sin(p[...,0]*40))-.003
N.add('scarf',lambda p:mn(band(p),su(ell(p,(.0,1.545,-.152),(.030,.022,.020)),sph(p,(.0,1.56,-.150),.016),.01)),(-.16,1.5,-.2),(.16,1.66,.15),.0035,3600,'#e8480f',['head'],'cloth')
def gog(p):
    a=np.stack([np.abs(p[...,0]),p[...,1],p[...,2]],-1); d=tor(a,(.052,1.628,.098),.034,.0095,(62,18,0)); return mn(d,cap(p,(-.02,1.632,.116),(.02,1.632,.116),.007),tor(p,(0,1.612,-.01),.128,.006,(-6,0,0)))
N.add('gog',gog,(-.16,1.56,-.17),(.16,1.7,.16),.0036,3200,lambda v,n:np.where((v[:,2]>.045)[:,None],hexc('#f0a81c'),hexc('#4c2c1c')),['head'],'gloss')
N.add('lens',lambda p:cyl(np.stack([np.abs(p[...,0]),p[...,1],p[...,2]],-1),(.052,1.629,.097),.031,.006,.003,(62,18,0)),(-.1,1.59,.06),(.1,1.67,.13),.004,500,'#3a2412',['head'],'gloss')
# jacket
def jac(p):
    f=noise(p,38,1)*.0035+noise(p,17,2)*.004
    d=ell(p,(0,1.165,-.002),(.142,.125,.100)); d=su(d,ell(p,(0,1.235,-.004),(.165,.058,.075)),.05)
    hem=tor(p,(0,1.062,0),.098,.021,None,(1.16,1,.86)); d=np.maximum(d,1.05-p[...,1]); d=d-f; d=su(d,hem,.012)
    col=tor(p,(0,1.318,-.002),.060,.019,(14,0,0),(1.05,1.25,1)); return su(d,col,.018)
def jacc(v,n):
    c=np.tile(hexc('#e2500f'),(len(v),1)); c[v[:,1]<1.074]=hexc('#b93a0a'); return c
N.add('jacket',jac,(-.2,1.02,-.14),(.2,1.37,.14),.0042,6000,jacc,['spine','chest','armL','armR','neck'],'cloth',p=6)
N.add('zip',lambda p:np.maximum(np.abs(jac(p)-.001)-.004,np.abs(p[...,0])-.0055),(-.02,1.07,.02),(.02,1.35,.14),.003,700,'#f3e6cc',['spine','chest','neck'],'metal')
def slv(p):
    f=noise(p,34,3)*.0045+noise(p,16,5)*.006
    d=cap(p,(.150,1.243,-.005),(.300,1.052,-.01),.056,.064)-f; d=su(d,ell(p,(.285,1.075,-.01),(.066,.050,.064),(0,0,36)),.03); return d
def slvc(v,n): return np.tile(hexc('#ea5a14'),(len(v),1))
N.add('sleeve',slv,(.07,.95,-.1),(.40,1.33,.09),.0042,3600,slvc,['chest','armL'],'cloth',mirror=True,p=6)
N.add('cuff',lambda p:cyl(p,(.322,1.022,-.01),.060,.026,.018,(0,0,-145+180+0))-noise(p,60,2)*.002,(.22,.93,-.1),(.43,1.11,.09),.0042,1400,'#f2e5cd',['armL'],'cloth',mirror=True)
# trousers
def trs(p):
    a=np.stack([np.abs(p[...,0]),p[...,1],p[...,2]],-1)
    fold=np.sin(p[...,1]*95+np.sin(p[...,0]*50+p[...,2]*42)*1.6)*.0040*sm(.34,.24,p[...,1])+noise(p,24,7)*.0045+noise(p,48,4)*.0022
    hip=ell(p,(0,.905,-.006),(.128,.092,.100)); 
    leg=cap(a,(.078,.86,-.002),(.108,.52,.010),.088,.079); sh=cap(a,(.109,.52,.010),(.114,.255,-.012),.080,.083); leg=su(leg,sh,.03); leg=su(leg,ell(a,(.114,.262,-.012),(.090,.066,.086)),.03)
    d=su(hip,leg,.035)-fold; d=np.maximum(d,p[...,1]-.972); pk=box(a,(.186,.60,.0),(.020,.068,.058),.014,(0,0,4)); fl=box(a,(.192,.650,.0),(.021,.020,.062),.010,(0,0,4))
    d=su(d,pk,.008); d=su(d,fl,.004); return su(d,tor(a,(.114,.196,-.014),.056,.016),.012)
def trc(v,n): return two('#1b2440','#2c3a5e',.5+.5*n[:,1]+.2*noise(v,30,3))
N.add('trousers',trs,(-.24,.15,-.14),(.24,.99,.14),.0052,13000,trc,['hips','thighL','thighR','shinL','shinR'],'cloth',p=6,
  wfun=lambda v:(lambda s,h,k:{'hips':h,'thighL':(1-h)*k*s,'thighR':(1-h)*k*(1-s),'shinL':(1-h)*(1-k)*s,'shinR':(1-h)*(1-k)*(1-s)})(sm(-.018,.018,v[:,0]),sm(.78,.91,v[:,1]),sm(.43,.55,v[:,1])))
def belt(p):
    d=tor(p,(0,.958,-.004),.118,.012,(0,0,3),(1.02,1.7,.80)); return mn(d,box(p,(0,.957,.098),(.022,.020,.008),.004))
N.add('belt',belt,(-.16,.92,-.13),(.16,1.0,.12),.004,1600,lambda v,n:np.where(((v[:,2]>.088)&(np.abs(v[:,0])<.026))[:,None],hexc('#d9a441'),hexc('#7a4a22')),['hips'],'leather')
N.add('pouch',lambda p:mn(su(box(p,(-.150,.905,-.055),(.036,.052,.044),.018,(0,20,-6)),box(p,(-.158,.935,-.057),(.036,.026,.047),.012,(0,20,-6)),.004),box(p,(.142,.915,-.045),(.022,.034,.032),.012,(0,-20,6))),(-.22,.83,-.13),(.19,.99,.02),.0045,1500,'#8a5a2e',['hips'],'leather')
N.add('strap',lambda p:tor(p,(-.104,.735,.0),.094,.0095,(0,0,-14),(1,1.6,1.0)),(-.22,.68,-.12),(.01,.79,.12),.0045,900,'#7a4a22',['thighR'],'leather')
# harness + pack
def har(p):
    a=np.stack([np.abs(p[...,0]),p[...,1],p[...,2]],-1); sh=jac(p); d=np.maximum(np.abs(sh-.004)-.006,np.abs(a[...,0]-.078-(1.25-p[...,1])*.12)-.017); d=np.maximum(d,1.075-p[...,1]); return d
N.add('harness',har,(-.17,1.05,-.13),(.17,1.34,.14),.0042,3000,'#2a2f3d',['spine','chest'],'leather',p=6)
def pack(p):
    d=box(p,(0,1.185,-.155),(.083,.098,.052),.034); d=su(d,box(p,(0,1.265,-.150),(.055,.030,.040),.018),.012)
    a=np.stack([np.abs(p[...,0]),p[...,1],p[...,2]],-1); d=su(d,box(a,(.082,1.15,-.150),(.018,.045,.036),.012),.008)
    d=ssub(d,cyl(p,(0,1.185,-.206),.047,.012,.004,(90,0,0)),.006); g=np.abs(p[...,1]-1.108)-.0025; d=ssub(d,np.maximum(g,-(d+.006)),.003)
    d=np.minimum(d,tor(p,(0,1.185,-.204),.044,.0065,(90,0,0))); return d
def packc(v,n):
    c=np.tile(hexc('#efe6d6'),(len(v),1)); c[np.abs(v[:,0])>.086]=hexc('#cbbfa9'); c[v[:,1]<1.107]=hexc('#d8ccb6'); r=np.hypot(v[:,0],v[:,1]-1.185); c[(r<.052)&(v[:,2]<-.196)]=hexc('#565c68'); return c
N.add('pack',pack,(-.13,1.05,-.24),(.13,1.32,-.08),.0036,5200,packc,['chest'],'gloss')
N.add('packlid',lambda p:np.maximum(pack(p)-.004,1.258-p[...,1]),(-.1,1.24,-.22),(.1,1.32,-.09),.0036,900,'#e2500f',['chest'],'cloth')
N.add('core',lambda p:ell(p,(0,1.185,-.199),(.036,.036,.012)),(-.05,1.13,-.23),(.05,1.24,-.17),.004,500,'#2fe6d2',['chest'],'glow')
# boots
def boot(p):
    d=cap(p,(.113,.205,-.018),(.113,.10,-.016),.056,.050); d=su(d,ell(p,(.115,.075,.030),(.052,.050,.105)),.035); d=su(d,ell(p,(.117,.062,.085),(.050,.042,.058)),.03); d=su(d,tor(p,(.113,.205,-.018),.047,.014),.008)
    d=np.maximum(d,.034-p[...,1]); return ssub(d,np.abs(p[...,1]-.150)-.003+np.maximum(0,-(d+.004)),.003)
def bootc(v,n):
    c=np.tile(hexc('#f3ede2'),(len(v),1)); c[v[:,1]>.192]=hexc('#dcd2c2'); return c
N.add('boot',boot,(.03,.02,-.1),(.2,.24,.17),.004,3000,bootc,['shinL','footL'],'gloss',mirror=True,wfun=None)
N.add('caps',lambda p:np.maximum(boot(p)-.0035,-np.maximum(np.minimum(p[...,2]-.098+(p[...,1]-.05)*.5,.080-p[...,1]),np.minimum(-.046-p[...,2],.115-p[...,1]))),(.03,.02,-.11),(.2,.13,.18),.0036,1300,'#ef6a1a',['footL'],'gloss',mirror=True)
def sole(p):
    q=p-L(.116,.020,.026); x=np.abs(q[...,0])-(.036+.012*sm(-.06,.07,q[...,2])); z=np.abs(q[...,2])-.105; d=np.sqrt(np.maximum(x+.03,0)**2+np.maximum(z+.03,0)**2)+np.minimum(np.maximum(x,z)+.03,0)-.03-.006
    d=np.maximum(d,np.abs(q[...,1])-.020)-.002; return np.maximum(d,-(np.maximum(np.abs(((p[...,2]+.012)%.036)-.018)-.0045,p[...,1]-.012)))
N.add('sole',sole,(.04,-.01,-.11),(.2,.06,.17),.0042,1900,'#f0701a',['footL'],'cloth',mirror=True)
N.add('bootglow',lambda p:box(p,(.166,.155,-.015),(.006,.016,.020),.005),(.14,.12,-.05),(.19,.19,.03),.0035,240,'#2fe6d2',['shinL'],'glow',mirror=True)
N.add('wrist',lambda p:cyl(p,(.437,.853,.016),.034,.017,.007,(0,0,35)),(.38,.80,-.04),(.49,.91,.07),.0036,900,'#2a2f3d',['foreL'],'leather',mirror=True)
nell=N.pack()
# hook tool : handle along +Y at origin (grip), hook at top
T=Model({'root':([0,-.1,0],[0,.5,0])})
def hk(p,r=.016):
    q=p-L(0,.47,.075); a=np.arctan2(q[...,1],-q[...,2]); rr=np.sqrt(q[...,1]**2+q[...,2]**2); d=np.sqrt((rr-.075)**2+p[...,0]**2*1.0)-r*(1-.35*sm(1.2,3.6,np.abs(a+.0))); 
    keep=np.minimum(1,1); m=np.maximum(d,-(q[...,1]+ (q[...,2]>0)*0.055*1.2 )-.004); return m
T.add('handle',lambda p:mn(cap(p,(0,-.09,0),(0,.10,0),.0185,.0165)-.0016*np.sign(np.sin(p[...,1]*260)),sph(p,(0,-.10,0),.022)),(-.03,-.14,-.03),(.03,.14,.03),.003,1500,'#23262f',['root'],'leather')
T.add('shaft',lambda p:mn(cap(p,(0,.10,0),(0,.46,0),.0125),cyl(p,(0,.13,0),.026,.018,.005),box(p,(0,.335,0),(.021,.045,.028),.008)),(-.035,.08,-.04),(.035,.5,.04),.0036,1700,lambda v,n:np.where((np.abs(v[:,1]-.13)<.022)[:,None],hexc('#e2500f'),hexc('#8d97a6')),['root'],'metal')
T.add('hook',hk,(-.03,.36,-.03),(.03,.58,.18),.0036,2000,'#c3ccd6',['root'],'metal')
def edge(p):
    q=p-L(0,.47,.075); rr=np.sqrt(q[...,1]**2+q[...,2]**2); d=np.sqrt((rr-.0585)**2+p[...,0]**2)-.0065; return np.maximum(d,-(q[...,1]+(q[...,2]>0)*.05)-.002)
T.add('edge',edge,(-.02,.38,-.02),(.02,.56,.17),.003,900,'#2fe6d2',['root'],'glow')
T.add('cell',lambda p:mn(box(p,(.0,.335,.0),(.0235,.028,.012),.004)),(-.03,.29,-.02),(.03,.38,.02),.003,300,'#2fe6d2',['root'],'glow')
tool=T.pack()
# ---------------- RAIN RAYS (face +Z) ----------------
def ray(name,span,adult,tris,res):
    B={'body':([0,0,-.2],[0,0,.25])}
    M=Model(B)
    def f(p):
        a=np.stack([np.abs(p[...,0]),p[...,1],p[...,2]],-1); x=a[...,0]; u=np.clip(x/span,0,1.2)
        if adult:
            d=ell(p,(0,0,.02),(.17,.085,.40)); lead=.30-.42*u**1.5+.10*np.sin(u*3.0); trail=-.34+.36*u**.75-.10*np.sin(u*3.1); th=.040*np.maximum(1-u,0)**.8+.004; y0=.02*np.sin(u*3)
        else:
            d=ell(p,(0,-.005,-.03),(.155,.110,.235)); d=su(d,ell(p,(0,.045,.150),(.128,.118,.118)),.07); lead=.12-.22*u**2.0+.08*np.sin(u*3.0); trail=-.22+.10*u-.05*np.sin(u*6.)+.02; th=.034*np.maximum(1-u,0)**.7+.006; y0=.018*np.sin(u*3)
        th=th*np.sqrt(np.clip(np.minimum(lead-p[...,2],p[...,2]-trail)/(.10 if not adult else .13),.012,1))
        w=np.maximum(np.maximum(p[...,2]-lead,trail-p[...,2])*.75,x-span); w=np.sqrt(np.maximum(w+.03,0)**2+np.maximum(np.abs(p[...,1]-y0)-th+.004,0)**2)-.03*0-.004+np.minimum(0,0); w=np.maximum(np.maximum(p[...,2]-lead,trail-p[...,2])*.75,np.maximum(x-span,np.abs(p[...,1]-y0)-th))
        d=su(d,w,.075 if not adult else .06)
        if adult:
            d=su(d,cap(p,(0,.01,-.35),(0,.02,-1.35),.026,.004),.05); d=su(d,cap(a,(.10,-.01,.36),(.085,-.035,.56),.030,.010),.04)
            d=su(d,ell(p,(0,.05,-.33),(.010,.06,.07)),.02)
        else:
            d=su(d,cap(p,(0,-.02,-.24),(0,-.05,-.50),.026,.012),.05); d=su(d,cap(p,(0,-.05,-.50),(0,-.10,-.68),.012,.006),.02)
            d=su(d,ell(a,(.062,.215,.125),(.030,.085,.018),(-14,0,-20)),.025); d=ssub(d,ell(a,(.064,.222,.146),(.016,.056,.008),(-14,0,-20)),.012)
            d=ssub(d,ell(p,(0,.012,.262),(.024,.017,.022)),.008)
        return d
    sp=[]; r2=np.random.default_rng(9)
    for i in range(420 if not adult else 0):
        c=(r2.uniform(0,span*.97),r2.uniform(-.34,.22) if not adult else r2.uniform(-.34,.38)); rr=r2.uniform(.006,.0135) if not adult else r2.uniform(.004,.012)
        if all((c[0]-q[0])**2+(c[1]-q[1])**2>(rr+q[2]+.012)**2 for q in sp): sp.append((*c,rr))
    def col(v,n):
        x=np.abs(v[:,0]);u=x/span
        if adult:
            top=sm(-.05,.35,n[:,1]); bk=two('#0e3f7d','#2f9fd0',sm(.2,1,u)); bk=bk*(1-.45*sm(.0,.18,.10-x)[:,None]); be=two('#e9f4f2','#9fd8e6',sm(.2,1,u))
        else:
            line=.050+.5*np.maximum(0,v[:,2]-.02)*1.0; top=sm(-.05,.25,n[:,1])*sm(.13,.055,v[:,2]-np.maximum(0,.10-v[:,1])*0-x*.25); bk=two('#2a7fd0','#6cc0ee',sm(.25,1.0,u)); be=two('#fbf3e2','#d9eef4',sm(.3,1,u))
        for a,b,r in sp:
            m=np.hypot(x-a,v[:,2]-b); w=sm(r*1.25,r*.8,m)[:,None]; bk=bk*(1-w)+hexc('#f4fbff' if not adult else '#9ff3ff')*w
        c=be*(1-top[:,None])+bk*top[:,None]
        if not adult:
            e=sm(.20,.285,v[:,1])[:,None]; c=c*(1-e)+hexc('#f58a2c')*e
            ck=np.exp(-((np.stack([x,v[:,1],v[:,2]],1)-L(.092,.035,.232))**2).sum(1)/.0006)[:,None]*.75; c=c*(1-ck)+hexc('#f58f86')*ck
            m=(sm(.032,.022,np.hypot(v[:,0],(v[:,1]-.012)*1.3))*sm(.235,.245,v[:,2]))[:,None]; c=c*(1-m)+hexc('#7a2426')*m
        return c
    M.add(name,f,(-span-.03,-.16,-.72 if not adult else -1.4),(span+.03,.34 if not adult else .16,.30 if not adult else .6),res,tris,col,['body'],'ray')
    return M.pack()
pip=ray('pip',.52,False,17000,.0042); adult=ray('adult',1.12,True,22000,.0062)
# ---------------- TOWNSFOLK (two poses) ----------------
def folk(sit):
    # arms are separate pieces on their own bone, so the game can bend them cleanly
    M=Model({'root':([0,0,0],[0,1.6,0]),'arm':([.2,.8,0],[.2,1.2,0])}); a=lambda p:np.stack([np.abs(p[...,0]),p[...,1],p[...,2]],-1)
    y=-.42 if sit else 0
    M.add('skin',lambda p:su(ell(p,(0,1.50+y,.01),(.10,.125,.11)),cap(p,(0,1.25+y,0),(0,1.42+y,0),.043),.03),(-.14,1.18+y,-.15),(.14,1.68+y,.16),.010,900,'#b87a50',['root'],'skin')
    M.add('hand',lambda p:sph(p,(.20,.86 if not sit else .72,.06 if not sit else .24),.040),(.13,.6 if sit else .78,-.03),(.27,.80 if sit else .94,.32),.010,160,'#b87a50',['arm'],'skin',mirror=True)
    M.add('hair',lambda p:ssub(su(ell(p,(0,1.54+y,-.015),(.118,.118,.125)),ell(p,(0,1.48+y,-.075),(.10,.12,.07)),.03),ell(p,(0,1.47+y,.12),(.09,.12,.10)),.02),(-.15,1.3+y,-.18),(.15,1.7+y,.14),.012,700,'#ffffff',['root'],'hair')
    M.add('top',lambda p:su(ell(p,(0,1.10+y,0),(.145,.20,.10)),ell(p,(0,1.225+y,0),(.165,.055,.078)),.05),(-.2,.86+y,-.14),(.2,1.36+y,.14),.011,700,'#ffffff',['root'],'cloth')
    if sit: arm=lambda p:su(cap(p,(.160,.80,0),(.215,.62,.02),.054,.046),cap(p,(.215,.62,.02),(.20,.70,.22),.045,.036),.02)
    else: arm=lambda p:cap(p,(.160,1.225,0),(.205,.89,.045),.055,.038)
    M.add('sleeve',arm,(.08,.5 if sit else .82,-.09),(.30,.90 if sit else 1.32,.29),.010,520,'#ffffff',['arm'],'cloth',mirror=True)
    def leg(p):
        q=a(p); d=ell(p,(0,.90+y,0),(.14,.10,.105))
        if sit: d=su(d,cap(q,(.075,.47,0),(.09,.47,.40),.072,.058),.03); return su(d,cap(q,(.09,.47,.40),(.09,.06,.42),.056,.042),.03)
        return su(d,cap(q,(.075,.86,0),(.09,.07,0),.076,.048),.03)
    M.add('leg',leg,(-.2,.0,-.14),(.2,1.02+y,.52),.012,1000,'#3b4a63',['root'],'cloth')
    M.add('shoe',lambda p:ell(p,(.09,.045,.035+(.42 if sit else 0)),(.052,.045,.098)),(.02,-.01,-.09),(.16,.11,.60),.011,240,'#f1ece2',['root'],'skin',mirror=True)
    return M.pack()
out=dict(nell=nell,tool=tool,pip=pip,adult=adult,sit=folk(True),stand=folk(False))
open('../assets/models.js','w').write('// Generated by tools/chars.py - quantised, base64-packed character meshes.\nexport default '+json.dumps(out,separators=(',',':'))+';\n')
import os;print(os.path.getsize('../assets/models.js')/1e6,'MB')
