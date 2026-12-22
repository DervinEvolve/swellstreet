import { HEAD, WAVE, LIGHT, ENV } from './common.js';
// Volumetric white water: spindrift off the crest, the avalanche of the broken wave, the burst where the lip lands
export const mistFS = steps => HEAD + WAVE + LIGHT + ENV + `
in vec2 vU; layout(location=0) out vec4 o;
uniform mat4 uIVP; uniform vec3 uCam; uniform sampler2D uDepth; uniform sampler3D uN3; uniform vec4 uMist; uniform float uJit;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// density per metre; also returns how deep the point sits in the cloud (for self shadowing)
float dens(vec3 p,float H,out float depth,float fine){
  depth=0.;float T=uCurl.z,xi=xiOf(p.x),zn=p.z/H,yn=p.y/H,d=0.;
  float broken=smoothstep(.34,-.30,xi)*smoothstep(-24.,-5.,xi),cr=smoothstep(6.5,2.2,xi)*smoothstep(-7.,-.6,xi);
  bool av=broken>.001&&zn>-1.5&&zn<3.6,sp=cr>.001&&zn<.20&&zn>-3.9&&yn>.55;
  if(!av&&!sp)return 0.;
  float top=envAt(zn,xi);
  if(av){                                                              // avalanche of broken water
    vec3 q=vec3(p.x+T*1.5,p.y-T*2.0,p.z-T*4.6);                        // tumbling forward and over
    float n=texture(uN3,q/(1.05*H)).r,n2=texture(uN3,vec3(q.x,q.y-T*1.8,q.z-T*1.5)/(.37*H)+.4).r;
    float n3=fine>.5?texture(uN3,vec3(q.x,q.y-T*3.,q.z-T*3.)/(.125*H)+.7).r:.5;
    float bil=n*.50+n2*.33+n3*.17;
    if(zn<3.4){
      float gust=texture(uN3,vec3(p.x/(1.5*H),T*.16,.5)).b;             // bursts come and go along the line
      float hot=exp(-sq((xi+.60)/.85))+.55*exp(-sq((xi+2.2)/1.3));
      float thick=(.055+hot*(.10+.52*smoothstep(.30,.72,gust)))*smoothstep(-1.2,.15,zn)*smoothstep(2.35,.95,zn-.25*hot);
      float lim=top+thick*(.10+1.45*smoothstep(.25,.80,bil)),e=(lim-yn)/(.030+.10*thick);
      // the tube stays open until the foam ball at its back
      float roof=tab(uTabA,int(J_TIP),rowOf(xi)).x,hollow=smoothstep(.02,.10,top-yn)*smoothstep(roof+.02,roof-.10,zn)*smoothstep(-1.15,-.70,xi+.45*(bil-.5));
      d+=smoothstep(0.,1.,e)*broken*(.35+1.3*smoothstep(.36,.60,bil+.10*min(e,3.)))*3.2*(1.-hollow);depth=max(0.,lim-yn)*H;
    }
    d+=.022*exp(-max(0.,yn-top)*6.)*smoothstep(.3,-1.6,xi)*smoothstep(-30.,-3.,xi)*smoothstep(3.6,1.2,zn)*bil;
  }
  if(sp){                                                              // spindrift torn off the crest, streaming behind the wave
    float s=max(0.,.12-zn),yc=envAt(0.,xi)+.02+.10*sqrt(s)+.03*sin(p.x*.13+T*.7),w=.028+.085*s,q=(yn-yc)/w;
    if(abs(q)<2.4){
      float str=texture(uN3,vec3(p.x*1.6,p.y*1.2,p.z*.42+T*7.)/(1.1*H)).r*.62+texture(uN3,vec3(p.x*2.2,p.y*2.,p.z*.6+T*9.)/(.5*H)).g*.38;
      float gust=smoothstep(.42,.70,texture(uN3,vec3(p.x*.021,T*.09,.5)).b);
      d+=exp(-q*q)*cr*smoothstep(.20,-.04,zn)*exp(-s*1.5)*smoothstep(.50,.84,str)*(.15+.85*gust)*.95*uMist.y;
    }
  }
  return d*uMist.x;
}
float hg(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(4.*PI*k*sqrt(k));}
void main(){
  float z=textureLod(uDepth,vU,0.).r;vec4 q=uIVP*vec4(vU*2.-1.,z*2.-1.,1.);vec3 P=q.xyz/q.w,rd=P-uCam;float tm=length(rd);rd/=tm;
  float H=uCurl.y;
  vec3 lo=vec3(uCurl.x-22.*H,-2.,-3.6*H),hi=vec3(uCurl.x+6.8*H,2.0*H,3.6*H);
  vec3 a=(lo-uCam)/rd,b=(hi-uCam)/rd,mn=min(a,b),mx=max(a,b);
  float t0=max(max(mn.x,mn.y),max(mn.z,.3)),t1=min(min(mx.x,mx.y),min(mx.z,tm));
  if(t1<=t0){o=vec4(0.,0.,0.,1.);return;}
  t1=min(t1,t0+9.*H);
  const int N=${steps};int n=int(clamp((t1-t0)/(.11*H),6.,float(N)));float j=fract(hash(gl_FragCoord.xy)+uJit);float len=t1-t0,k=.55;
  float c=dot(rd,uSunDir),ph=mix(hg(c,.62),hg(c,-.15),.55)*1.5+.055;
  vec3 amb=irr(vec3(0.,1.,0.)),ambL=irr(normalize(vec3(-rd.x,.25,-rd.z)));
  vec3 L=vec3(0.);float Tr=1.;float tp=t0;
  for(int i=0;i<N;i++){if(i>=n)break;
    float f=(float(i)+j)/float(n);float t=t0+len*mix(f,f*f,k);float dt=len*(mix(1.,2.*f,k))/float(n);
    vec3 p=uCam+rd*t;float dep;float d=dens(p,H,dep,1.);
    if(d>.002){
      float dep2;float ds=dens(p+uSunDir*(.045*H),H,dep2,1.)*.5+dens(p+uSunDir*(.17*H),H,dep2,0.);
      float sh=exp(-ds*.075*H)*.72+.28*exp(-ds*.014*H);
      vec3 sun=uSunE*sunThrough(p)*sh*ph;
      vec3 A=mix(ambL,amb,.55)*vec3(.94,1.,1.06)/PI*(.36+.62*exp(-dep*5.5/H));
      float al=1.-exp(-d*dt*.55);
      L+=Tr*al*(sun+A);Tr*=1.-al;if(Tr<.02){Tr=0.;break;}
    }
  }
  o=vec4(finite(min(L,vec3(60.))),clamp(Tr,0.,1.));
}`;
export const mistUpFS = HEAD + `
in vec2 vU;layout(location=0) out vec4 o;uniform sampler2D uMistT,uDepth,uMistD;uniform vec2 uPx;uniform vec2 uNF;
float lin(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
void main(){float z=lin(textureLod(uDepth,vU,0.).r);vec4 s=vec4(0.);float w=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 u=vU+vec2(i,j)*uPx;float d=lin(textureLod(uDepth,u,0.).r);float k=(i==0?2.:1.)*(j==0?2.:1.)*exp(-abs(d-z)/(.08*z+.35));s+=textureLod(uMistT,u,0.)*k;w+=k;}
  s/=max(w,1e-4);o=vec4(s.rgb,1.-s.a);}`;

// Thrown droplets. Stateless: every particle's path is a closed-form function of its age.
export const dropVS = HEAD + WAVE + LIGHT + `
uniform mat4 uVP; uniform vec3 uCam; uniform vec2 uRes; uniform float uCount,uShutter; uniform vec4 uMist;
out vec2 vQ; out vec4 vC; flat out float vSoft;
float h1(float n){return fract(sin(n*12.9898+4.1414)*43758.5453);}
vec3 h3(float n){return vec3(h1(n),h1(n+17.31),h1(n+41.77));}
void main(){
  float id=float(gl_InstanceID),T=uCurl.z,H=uCurl.y;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  float kind=h1(id*.731+.5);vec3 s=h3(id*1.37+2.);
  float life=mix(1.1,2.2,s.x),ph=T/life+s.y;float n=floor(ph),age=fract(ph)*life;vec3 r=h3(id*.917+n*7.13),r2=h3(id*1.713+n*3.77+9.);
  float xi,j,size,alpha=1.;vec3 v,off=vec3(0.);float drag=.25;vec3 wind=vec3(0.,0.,-(11.5+uSea.w)*.9);vSoft=0.;
  float jet=.6*sqrt(9.81*H);
  if(kind<.42){            // off the edge of the lip
    xi=mix(.02,1.75,r.x);j=J_TIPIN+r.y*(J_TIP-J_TIPIN)+(r.z<.4?(r2.x*20.):0.);
    float tau=(1.9-xi)/1.9*1.42*sqrt(H/9.81);v=vec3((r2.x-.5)*2.4,-9.81*tau*.86+r2.y*2.6,jet*(.9+.35*r2.z));drag=.30;size=mix(.016,.085,r2.z*r2.z*r2.z);
  }else if(kind<.64){      // burst where the lip lands
    xi=mix(-1.1,.22,r.x);j=J_TROUGH-1.-r.y*5.;float p=pow(r2.x,1.6);v=vec3((r.z-.5)*7.,3.+p*13.*sqrt(H/14.),(r2.y*1.1-.12)*10.);drag=.45;size=mix(.022,.12,r2.z*r2.z);
  }else if(kind<.85){      // spindrift
    xi=mix(-1.5,5.2,r.x);j=J_CREST-3.+r.y*6.;v=vec3((r2.x-.5)*2.,1.5+r2.y*4.5,2.+3.*r2.z);drag=3.2;size=mix(.012,.045,r.z);alpha=.75*uMist.y;wind.y=1.6;
  }else{                   // hops out of the foam pile
    xi=-.3-pow(r.x,1.5)*9.;j=mix(J_TIP,J_CREST-4.,r.y);v=vec3((r.z-.5)*4.,2.+r2.x*6.5,3.+r2.y*6.);drag=.5;size=mix(.02,.10,r2.z*r2.z);
  }
  float xc=uCurl.x-uCurl.w*age,x=xc+xi*H;                         // where the curl was when this drop left
  float rw=rowOf(xi+rag(x));vec4 A=tab(uTabA,int(j),rw);float hx=Hs(x).x;
  vec3 p0=vec3(x,hx*A.y,hx*A.x);
  float k=drag,e=(1.-exp(-k*age))/k;vec3 vt=wind*(k>1.?1.:.45)+vec3(0.,-9.81/k*(k>1.?.12:1.),0.);
  vec3 p=p0+vt*(age-e)+v*e,vel=vt+(v-vt)*exp(-k*age);
  float fade=smoothstep(0.,.06,age)*smoothstep(life,life*.6,age);
  if(p.y<-.4&&p.z>0.)fade=0.;
  vec4 c0=uVP*vec4(p,1.),c1=uVP*vec4(p-vel*uShutter,1.);
  float dist=length(p-uCam);
  vec2 a=c0.xy/c0.w*uRes,b=c1.xy/c1.w*uRes,dr=a-b;float L=length(dr);vec2 u=L>1e-3?dr/L:vec2(1.,0.),nn=vec2(-u.y,u.x);
  float px=size*uRes.y*1.2/max(c0.w,.1);float amin=min(1.,px/.8),cap=.0085*uRes.y;px=clamp(px,.8,cap);      // drops close to the lens stay small and quick
  vec2 pos=(a+b)*.5+u*q.x*(L*.5+px)+nn*q.y*px;
  gl_Position=c0.w<.4||fade<=0.?vec4(2.,2.,2.,1.):vec4(pos/uRes*c0.w,c0.z,c0.w);
  vec3 rd=normalize(p-uCam);float c=dot(rd,uSunDir);float fw=.35+2.4*pow(max(0.,.5+.5*c),6.);
  vec3 col=uSunE*sunThrough(p)*fw*.30+irr(vec3(0.,1.,0.))/PI*.75;
  vC=vec4(col,alpha*fade*amin*amin*min(1.,(px*2.4)/(L*.5+px*1.6))*smoothstep(1.5,7.,dist));vQ=q;
}`;
export const dropFS = HEAD + `in vec2 vQ;in vec4 vC;flat in float vSoft;out vec4 o;
void main(){float d=dot(vQ,vQ);if(d>1.)discard;float a=vC.a*(1.-d);o=vec4(vC.rgb*a,a);}`;
