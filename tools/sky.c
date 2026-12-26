// Bakes two sky panoramas for RAINLINE: a sunny cumulus day and a storm.
// mapping: u = azimuth/2pi (atan2(x,-z)), t in [0,1] bottom->top, elev = -0.1 + (pi/2+0.1)*t^1.5
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef struct{float x,y,z;}v3;
static v3 V(float x,float y,float z){v3 r={x,y,z};return r;}
static v3 nrm(v3 a){float l=sqrtf(a.x*a.x+a.y*a.y+a.z*a.z);return V(a.x/l,a.y/l,a.z/l);}
static float dot(v3 a,v3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static float cl(float x,float a,float b){return x<a?a:x>b?b:x;}
static float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);}
static float mixf(float a,float b,float t){return a+(b-a)*t;}
static unsigned h3(int x,int y,int z){unsigned h=x*374761393u+y*668265263u+z*2147483647u*3u+z*1274126177u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static float r3(int x,int y,int z){return (h3(x,y,z)&0xffffff)/16777216.f;}
static float vn(float x,float y,float z){int X=floorf(x),Y=floorf(y),Z=floorf(z);float a=x-X,b=y-Y,c=z-Z;
 a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
 #define L(i,j) mixf(r3(X,Y+i,Z+j),r3(X+1,Y+i,Z+j),a)
 return mixf(mixf(L(0,0),L(1,0),b),mixf(L(0,1),L(1,1),b),c);}
static float fbm(float x,float y,float z,int o){float s=0,a=.5f,n=0;for(int i=0;i<o;i++){s+=a*vn(x,y,z);n+=a;a*=.5f;x=x*2.03f+17;y=y*2.03f+5;z=z*2.03f+9;}return s/n;}
// inverted worley = billow
static float wor(float x,float y,float z){int X=floorf(x),Y=floorf(y),Z=floorf(z);float m=9;
 for(int k=-1;k<2;k++)for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){float dx=X+i+r3(X+i,Y+j,Z+k)-x,dy=Y+j+r3(X+i+91,Y+j,Z+k)-y,dz=Z+k+r3(X+i,Y+j+57,Z+k)-z;float d=dx*dx+dy*dy+dz*dz;if(d<m)m=d;}
 return 1-cl(sqrtf(m),0,1);}
#define NX 224
#define NY 128
#define NZ 160
typedef struct{float*d,*l;float sx,sy,sz;}Cloud;
static float rnd(){return rand()/(float)RAND_MAX;}
static v3 SUN;
static float samp(float*g,float x,float y,float z){ if(x<0||y<0||z<0||x>=NX-1||y>=NY-1||z>=NZ-1)return 0;
 int X=x,Y=y,Z=z;float a=x-X,b=y-Y,c=z-Z;
 #define G(i,j,k) g[((Z+k)*NY+(Y+j))*NX+X+i]
 float p=mixf(mixf(G(0,0,0),G(1,0,0),a),mixf(G(0,1,0),G(1,1,0),a),b),q=mixf(mixf(G(0,0,1),G(1,0,1),a),mixf(G(0,1,1),G(1,1,1),a),b);return mixf(p,q,c);}
static Cloud mk(int seed,float w,float h,float dz,int n){ Cloud c;srand(seed);c.d=malloc(NX*NY*NZ*4);c.l=malloc(NX*NY*NZ*4);c.sx=w;c.sy=h;c.sz=dz;
 float S[120][4];
 int towers=2+rand()%3;float tx[5],th[5];for(int i=0;i<towers;i++){tx[i]=(rnd()-.5f)*.55f*w;th[i]=.45f+.5f*rnd();}
 for(int i=0;i<n;i++){int t=rand()%towers;float u=rnd();float hh=u*u*th[t];
   float spread=(1-hh*.75f);float x=tx[t]+(rnd()-.5f)*w*.42f*spread,z=(rnd()-.5f)*dz*.55f*spread;
   float r=h*(.20f*(1-hh*.55f)+.05f*rnd());
   if(i>n*2/3){x=(rnd()-.5f)*w*.82f;hh=.02f+rnd()*.12f;r=h*(.10f+.08f*rnd());z=(rnd()-.5f)*dz*.6f;}
   S[i][0]=x;S[i][1]=h*.14f+hh*h*.72f;S[i][2]=z;S[i][3]=r;}
 #pragma omp parallel for schedule(dynamic)
 for(int k=0;k<NZ;k++)for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){
   float x=(i/(float)NX-.5f)*w,y=j/(float)NY*h,z=(k/(float)NZ-.5f)*dz;float acc=0;
   float m=1e9;for(int s=0;s<n;s++){float dx=x-S[s][0],dy=(y-S[s][1])*(y<S[s][1]?1.5f:1.f),d=sqrtf(dx*dx+dy*dy+(z-S[s][2])*(z-S[s][2]))-S[s][3];if(d<m)m=d;}
   float dens=0; if(m<h*.12f){float q=1.f/(h*.115f);
     float b=wor(x*q+seed,y*q,z*q)*.62f+wor(x*q*2.3f,y*q*2.3f+seed,z*q*2.3f)*.26f+wor(x*q*5,y*q*5,z*q*5)*.12f;
     float dd=m-(b-.42f)*h*.13f; dens=ss(0,-h*.022f,dd); dens*=ss(h*.05f,h*.11f,y+ (vn(x*q*.7f,3,z*q*.7f)-.5f)*h*.05f);}
   c.d[(k*NY+j)*NX+i]=dens; acc+=dens;}
 float vx=NX/w,vy=NY/h,vz=NZ/dz,st=h/40.f;
 #pragma omp parallel for schedule(dynamic)
 for(int k=0;k<NZ;k++)for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){float t=0;float s=st*.6f;for(int q=1;q<26;q++){float D=s;s+=st*(1+q*.05f);float v=samp(c.d,i+SUN.x*D*vx,j+SUN.y*D*vy,k+SUN.z*D*vz);t+=v*st*(1+q*.05f);}c.l[(k*NY+j)*NX+i]=t/h;}
 return c;}
static unsigned char enc(float c){c=cl(c,0,1);c=c<=.0031308f?c*12.92f:1.055f*powf(c,1/2.4f)-.055f;return (unsigned char)(c*255+.5f);}
int main(){ int W=4096,H=1024; SUN=nrm(V(.55f,.80f,-.50f));
 Cloud cs[7];float wh[7][3]={{1900,1150,900},{2600,1000,1000},{1500,1300,900},{2200,700,900},{1200,520,700},{3000,1350,1200},{1500,450,700}};
 for(int i=0;i<7;i++){cs[i]=mk(11+i*7,wh[i][0],wh[i][1],wh[i][2],i==4||i==6?46:90);fprintf(stderr,"cloud %d\n",i);}
 // model, azimuth deg (0 = north/-z, + = right/east), distance, base height, scale
 float P[][5]={{0,33,5200,330,1.15},{5,58,7800,260,1.2},{2,16,8200,330,.8},{3,80,6500,300,1.2},{4,3,6000,900,.9},{6,44,5200,1700,.9},{1,-18,9500,300,1.0},{4,-34,5200,1300,1.0},
  {0,104,7000,300,1.2},{2,128,8000,300,1.2},{6,96,4200,1500,1},{3,155,6500,300,1.2},{5,-172,8000,250,1.1},{1,-140,7000,300,1.1},{4,-118,5000,1100,1.1},{2,-98,8200,320,1},{3,-70,6800,320,1.1},{6,-52,4600,1700,1},{4,22,3600,1750,.7},{6,-160,4600,1600,1},{4,68,9000,1900,1.2}};
 int NP=sizeof P/sizeof P[0];
 unsigned char*o=malloc(W*H*3);
 #pragma omp parallel for schedule(dynamic,4)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){ float t=1-(y+.5f)/H,el=-.1f+(M_PI/2+.1f)*powf(t,1.5f),az=(x+.5f)/W*2*M_PI-M_PI;
  v3 d=V(sinf(az)*cosf(el),sinf(el),-cosf(az)*cosf(el));
  float e=cl(sinf(el),0,1),k=powf(1-e,3.2f),k2=powf(1-e,14.f);
  float c[3]={mixf(.012f,.17f,k),mixf(.15f,.55f,k),mixf(.66f,.95f,k)};
  c[0]=mixf(c[0],.62f,k2*.8f);c[1]=mixf(c[1],.80f,k2*.8f);c[2]=mixf(c[2],.96f,k2*.8f);
  float sd=cl(dot(d,SUN),0,1);float gl=powf(sd,14)*.12f+powf(sd,120)*.4f;c[0]+=gl;c[1]+=gl*1.05f;c[2]+=gl*.55f;
  // high cirrus wisps
  if(d.y>.05f){float px=d.x/d.y,pz=d.z/d.y;float q=fbm(px*.9f+pz*.35f+3,pz*2.6f,1.5f,5);float w=fbm(px*.4f,pz*.4f,7,3);float a=ss(.55f,.85f,q)*ss(.45f,.7f,w)*.35f*ss(.05f,.3f,d.y);for(int i=0;i<3;i++)c[i]=mixf(c[i],1.f,a);}
  // depth sorted clouds
  int id[32];float ds[32];int n=0;for(int i=0;i<NP;i++){id[n]=i;ds[n]=P[i][2];n++;}
  for(int i=0;i<n;i++)for(int j=i+1;j<n;j++)if(ds[j]<ds[i]){float a=ds[i];ds[i]=ds[j];ds[j]=a;int b=id[i];id[i]=id[j];id[j]=b;}
  float T=1,C[3]={0,0,0};
  for(int q=0;q<n&&T>.01f;q++){float*p=P[id[q]];Cloud*cc=&cs[(int)p[0]];float s=p[4]*(p[3]>800?1.2f:1.55f),A=p[1]*M_PI/180;v3 o3=V(sinf(A)*p[2],p[3],-cosf(A)*p[2]);
    float bx=cc->sx*s,by=cc->sy*s,bz=cc->sz*s;float t0=0,t1=1e9;
    float lo[3]={o3.x-bx/2,o3.y,o3.z-bz/2},hi[3]={o3.x+bx/2,o3.y+by,o3.z+bz/2},dd[3]={d.x,d.y,d.z};
    for(int i=0;i<3;i++){float iv=1/(fabsf(dd[i])<1e-6f?1e-6f:dd[i]);float a=lo[i]*iv,b=hi[i]*iv;if(a>b){float z=a;a=b;b=z;}if(a>t0)t0=a;if(b<t1)t1=b;}
    if(t1<=t0)continue;float step=by/70;float hz=1-expf(-p[2]/11000);
    for(float u=t0+step*r3(x,y,q);u<t1&&T>.01f;u+=step){float X=(d.x*u-lo[0])/bx*NX,Y=(d.y*u-lo[1])/by*NY,Z=(d.z*u-lo[2])/bz*NZ;float de=samp(cc->d,X,Y,Z);if(de<.004f)continue;
      float L=samp(cc->l,X,Y,Z);float od=L*26;float sh=expf(-od)*.75f+expf(-od*.16f)*.52f;float hg=.72f+.55f*powf(sd,6);float hy=Y/NY;
      float am=.55f+.45f*hy; float R=sh*1.25f*hg+.66f*am,Gc=sh*1.20f*hg+.74f*am,B=sh*1.10f*hg+.86f*am;
      float a=1-expf(-de*step/by*62);
      R=mixf(R,.50f,hz*.62f);Gc=mixf(Gc,.72f,hz*.62f);B=mixf(B,.95f,hz*.62f);
      C[0]+=T*a*R;C[1]+=T*a*Gc;C[2]+=T*a*B;T*=1-a;}}
  for(int i=0;i<3;i++)c[i]=c[i]*T+C[i];
  // soft shoulder so highlights keep shape
  for(int i=0;i<3;i++){float v=c[i];if(v>.72f)v=.72f+(1-expf(-(v-.72f)/.27f))*.27f;o[(y*W+x)*3+i]=enc(v);} }
 FILE*f=fopen("sky_day.ppm","wb");fprintf(f,"P6 %d %d 255\n",W,H);fwrite(o,1,W*H*3,f);fclose(f);fprintf(stderr,"day done\n");
 // storm
 W=2048;H=512;
 #pragma omp parallel for schedule(dynamic,4)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){ float t=1-(y+.5f)/H,el=-.1f+(M_PI/2+.1f)*powf(t,1.5f),az=(x+.5f)/W*2*M_PI-M_PI;
  v3 d=V(sinf(az)*cosf(el),sinf(el),-cosf(az)*cosf(el));float e=cl(d.y,0,1);
  float br=powf(cl(cosf(az-.75f)*.5f+.5f,0,1),4); // bright break over the bay
  float c[3]={mixf(.055f,.20f,powf(1-e,5)),mixf(.10f,.32f,powf(1-e,5)),mixf(.17f,.40f,powf(1-e,5))};
  float hb=powf(1-e,16);c[0]+=hb*br*.75f;c[1]+=hb*br*.62f;c[2]+=hb*br*.36f;
  float yy=e+.10f;float px=d.x/yy,pz=d.z/yy;
  float wx=fbm(px*.6f,pz*.6f,3,4),wz=fbm(px*.6f+9,pz*.6f,5,4);
  float n1=fbm(px*.75f+wx*.7f,pz*.75f+wz*.7f,1,7),n2=fbm(px*.75f+wx*.7f+.16f,pz*.75f+wz*.7f-.12f,1,7);
  float bil=wor(px*1.1f+wx*2,pz*1.1f+wz*2,2);float den=ss(.30f,.62f,n1*.6f+bil*.5f)*ss(0,.09f,e);float lit=cl((n1-n2)*3.2f+.38f,0,1);
  float cc[3]={mixf(.035f,.25f,lit)+br*.10f*lit,mixf(.065f,.345f,lit)+br*.09f*lit,mixf(.115f,.44f,lit)+br*.04f*lit};
  for(int i=0;i<3;i++){float v=mixf(c[i],cc[i],den*.93f);o[(y*W+x)*3+i]=enc(v);} }
 f=fopen("sky_storm.ppm","wb");fprintf(f,"P6 %d %d 255\n",W,H);fwrite(o,1,W*H*3,f);fclose(f);return 0;}
