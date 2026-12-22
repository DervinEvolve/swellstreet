import { HEAD, WAVE, LIGHT } from './common.js';
export const oceanVS = HEAD + WAVE + `
layout(location=0) in vec2 aG;            // x offset, section column
uniform mat4 uVP; uniform float uRef; uniform vec3 uCam;
uniform sampler2D uPatch; uniform sampler3D uN3;
out vec3 vP,vN,vTa; out vec4 vW,vT; out vec3 vJ;
void main(){
  float x=uRef+aG.x; int j=int(aG.y+.5); float J=aG.y;
  float xi=xiOf(x);
  float lipc=smoothstep(J_WALL+16.,J_ROOT+6.,J)*(1.-smoothstep(J_CREST-14.,J_CREST-1.,J))*smoothstep(-.6,.1,xi)*smoothstep(2.3,1.5,xi);
  xi+=lipc*(.020*sin(x*1.31+uCurl.z*1.1)+.011*sin(x*2.77-uCurl.z*1.9+2.)+.009*sin(x*5.3+1.)+.008*sin(x*8.3-uCurl.z*3.));      // the thrown edge is never straight
  float r=rowOf(xi);
  vec4 A=tab(uTabA,j,r),B=tab(uTabB,j,r); vec2 h=Hs(x);
  float far=smoothstep(3.,9.,abs(A.x)),Hz=mix(h.x,uCurl.y,far),ix=1./uCurl.y+dRag(x);
  vec3 P=vec3(x,h.x*A.y,Hz*A.x);
  vec3 Tx=vec3(1.,h.y*A.y+h.x*A.w*ix,(1.-far)*(h.y*A.x+h.x*A.z*ix));
  vec3 Ta=normalize(vec3(0.,B.y,B.x)),N=normalize(cross(Tx,Ta));
  float W=Hz*B.z+uSea.x,q=B.w;
  // sun path through the wave, sampled where the ray actually crosses it
  vec2 L=vec2(0.);
  if(uSunDir.z<-.02){float t=max(P.z,0.)/-uSunDir.z;float xs=x+uSunDir.x*t*.85;vec4 Cc=tab(uTabC,j,rowOf(xiOf(xs)));float k=Hs(xs).x/length(uSunDir.yz);L=vec2(mix(Cc.x,Cc.y,smoothstep(-.12,.12,q))*k,0.);}
  float ao=tab(uTabC,j,r).z;
  // broken water
  float front=smoothstep(J_TROUGH-26.,J_TROUGH+2.,J)*(1.-smoothstep(J_CREST+4.,J_CREST+34.,J));
  float ww=smoothstep(.12,-.75,xi)*front*smoothstep(-26.,-9.,xi);
  float lip=smoothstep(J_WALL+12.,J_ROOT,J)*(1.-smoothstep(J_CREST-2.,J_CREST+12.,J))*smoothstep(1.9,1.2,xi);
  float amp=uSea.y*mix(1.,.55,smoothstep(-.1,.6,q))*(1.-.8*lip)*(1.-far*.4);
  vec2 uv=vec2(x,W);
  float ch=textureLod(uPatch,uv/64.,1.).a*64.+textureLod(uPatch,uv.yx/23.7+.31,1.).a*19.;
  P+=N*ch*amp;
  if(lipc>.01)P+=N*(textureLod(uN3,vec3(x*.11,J*.010+uCurl.z*.22,.3),0.).b-.5)*.045*uCurl.y*lipc;
  if(ww>.001){float H=uCurl.y;vec3 p=vec3(P.x,P.y*1.1+uCurl.z*1.7,P.z-uCurl.z*2.6);
    float a=textureLod(uN3,p/(2.1*H),1.3).r-.5,b=textureLod(uN3,p/(.8*H)+.37,.8).r-.52;
    float g=smoothstep(-26.,-3.,xi);P+=normalize(N+vec3(0.,.35,.25))*(a*.46+b*.13)*H*ww*mix(.35,1.,g);}
  vP=P;vN=N;vTa=Ta;vW=vec4(x,W,q,xi);vT=vec4(L.x,ao,ww,lip);vJ=vec3(J,h.x,(tab(uTabB,int(J_TIPIN)+4,r).w-q)*h.x);
  gl_Position=uVP*vec4(P,1.);
}`;
export const oceanFS = HEAD + WAVE + LIGHT + `
in vec3 vP,vN,vTa; in vec4 vW,vT; in vec3 vJ; layout(location=0) out vec4 o;
uniform vec3 uCam,uDeep,uGlow,uAir; uniform sampler2D uPatch,uFoam,uTrail; uniform sampler3D uN3;
uniform vec4 uTrailM; uniform vec4 uRider[4]; uniform float uFoamAmt,uFogK;
vec2 rot(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
void lay(inout vec2 g,inout float var,vec2 uv,float L,float a,float w,vec2 dr){vec4 t=texture(uPatch,rot(uv,a)/L+dr);g+=rot(t.xy,-a)*w;var+=max(0.,t.z-dot(t.xy,t.xy))*w*w;}
uniform vec4 uWh;                              // a whale inside the wave: x, metres up the face, heading, strength
float whale(vec2 p){float t=(1.-p.x)*.5,y=abs(p.y),s=.05,w=.225*smoothstep(-.02,.18,t)*(1.-.87*smoothstep(.36,1.,t));float m=smoothstep(w+s,w-s,y)*step(0.,t)*smoothstep(1.02,.98,t);
  vec2 a=vec2(p.x-.36,y-.16),d=vec2(-.42,.50);float h=clamp(dot(a,d)/dot(d,d),0.,1.);m=max(m,smoothstep(.098+s,.098-s,length(a-d*h)+.045*h));
  a=vec2(p.x+.93,y);d=vec2(-.17,.34);h=clamp(dot(a,d)/dot(d,d),0.,1.);return max(m,smoothstep(.105+s,.105-s,length(a-d*h)+.07*h));}
uniform vec4 uFi;                              // a school of small fish: x, metres up the face, heading, strength
float dart(vec2 p){float t=.5-p.x,y=abs(p.y),w=.128*smoothstep(-.02,.24,t)*(1.-.88*smoothstep(.36,.88,t)),k=(t-.82)/.22;return max(smoothstep(w+.05,w-.03,y)*step(0.,t)*step(t,.92),step(0.,k)*step(k,1.)*smoothstep(.075,.03,abs(y-.13*k)));}
vec2 school(vec2 d,float T){float dk=0.,gl=0.;for(int l=0;l<2;l++){float e=float(l);vec2 c=vec2(1.62,.74),p=d*(1.+.23*e)+vec2(3.7,1.9)*e;float row=floor(p.y/c.y);p.x+=mod(row,2.)*.81+.42*sin(row*2.3+e);vec2 id=vec2(floor(p.x/c.x),row),f=(p/c-id-.5)*c,h=fract(sin(vec2(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3)))+e*9.7)*vec2(43758.5453,22578.1459));
  float in_=smoothstep(1.,.70,length(d/vec2(7.2,2.7))+(h.x-.5)*.5);if(in_<=0.||h.y>.80)continue;f-=vec2((h.x-.5)*.34,(h.y-.40)*.26+.05*sin(T*2.1+h.x*20.));f.y-=.16*sin(T*11.+h.x*30.-f.x*4.)*max(0.,.36-f.x)*.45;float m=dart(f/(.98+.30*h.y))*in_;dk=max(dk,m);gl=max(gl,m*pow(max(0.,sin(T*1.8+h.x*40.+h.y*9.)),20.));}return vec2(dk,gl);}
float cover(float f,float d,float w){return smoothstep(1.-d-w,1.-d+w,f);}
void main(){
  vec3 V=uCam-vP;float dist=length(V);V/=dist;
  float x=vW.x,W=vW.y,q=vW.z,xi=vW.w,J=vJ.x,H=vJ.y,T=uCurl.z;
  vec2 uv=vec2(x,W);
  vec3 N0=normalize(vN),Ta=normalize(vTa-N0*dot(N0,vTa)),Tx=cross(Ta,N0);
  float face=smoothstep(-.05,.55,q)*(1.-smoothstep(J_CREST-4.,J_CREST+14.,J));
  float ww=vT.z,lip=vT.w,back=smoothstep(J_CREST-3.,J_CREST+10.,J);
  // ---- small waves
  vec2 g=vec2(0.);float var=0.;
  lay(g,var,uv,64.,0.,mix(.50,.26,face)*uSea.y,vec2(0.));
  lay(g,var,uv,19.3,.9,mix(.42,.26,face)*uSea.y,vec2(.013,.021)*T);
  lay(g,var,uv,5.7,-.55,mix(.42,.26,face),vec2(-.03,.05)*T);
  lay(g,var,uv,1.63,.35,mix(.40,.20,face),vec2(.09,-.13)*T);
  // water drawn up the face leaves fine vertical ribs
  vec2 us=vec2(x/9.,(W-uSea.x*.62)/46.);
  float st=texture(uFoam,us).b,st2=texture(uFoam,us*vec2(1.,1.)+vec2(.011,0.)).b;
  g.x+=(st-st2)*.26*face*(1.-lip)*smoothstep(70.,12.,dist);
  g*=1.-.55*lip;
  vec3 N=normalize(N0-(g.x*Tx-g.y*Ta));
  float nv=dot(N,V);if(nv<.02)N=normalize(N+V*(.02-nv+.01));
  // ---- sunlight that crossed the wave
  float path=vT.x,ao=vT.y;
  vec3 thr=exp(-uAbs*path);
  float dark=exp(-path*.10);
  vec3 sunV=mix(thr*dark,vec3(1.),smoothstep(.35,0.,path));
  // ---- foam density
  float n1=texture(uN3,vec3(uv/170.,.31)).b,n2=texture(uN3,vec3(uv.yx/47.,.77)).b;
  float D=.05+.55*smoothstep(.50,.80,n1*.72+n2*.33)*uFoamAmt;
  D=mix(D,D*.48+.012,face);
  float infl=smoothstep(2.6,-.6,xi);
  float zn=vP.z/H;
  D+=infl*(1.-face)*(1.-back)*(.34*smoothstep(5.,1.,zn)+.30*n2)*uFoamAmt;             // soup left in front of the curl
  D+=smoothstep(.55,-.35,xi)*(1.-back)*smoothstep(3.4,1.0,zn)*.75;
  float crestD=(J-J_CREST+6.)/13.;
  D+=exp(-crestD*crestD)*smoothstep(4.6,1.3,xi)*(.25+.75*n2);                                  // feathering crest
  D+=back*smoothstep(.9,-.5,xi)*mix(.35,.95,exp(vP.z/(2.2*H)))*smoothstep(-40.,-4.,xi);        // carpet behind
  float outer=smoothstep(J_TIPIN-1.,J_TIP+1.,J)*(1.-smoothstep(J_CREST-6.,J_CREST+4.,J))*smoothstep(1.95,1.45,xi);
  D=mix(D,.62+.3*n2,outer*.9);
  float dt=vJ.z+(n2-.5)*1.3,edge=(dt>0.?smoothstep(1.5,.1,dt):smoothstep(-2.6,-.2,dt))*smoothstep(2.0,1.6,xi)*smoothstep(J_WALL,J_ROOT,J)*(1.-smoothstep(J_CREST-8.,J_CREST,J));D+=edge*(.55+.75*n2);ao=max(ao,.75*edge);path*=1.-.7*edge;   // the thrown edge shreds into white
  D=clamp(D+ww*1.4,0.,1.);
  // rider's track
  float tr=0.;vec2 td=vec2(x,W)-uTrailM.xy,tu=td*uTrailM.zw;
  if(max(abs(tu.x),abs(tu.y))<.5&&J<J_CREST+2.){tr=textureLod(uTrail,vec2(x,W)*uTrailM.zw,0.).r;vec2 e=smoothstep(vec2(.5),vec2(.45),abs(tu));tr*=e.x*e.y;}
  // ---- lace
  vec2 fw=fwidth(uv);float px=max(fw.x,fw.y);
  vec3 f1=texture(uFoam,uv/15.7).rgb,f2=texture(uFoam,rot(uv,1.1)/5.3+.2).rgb,f3=texture(uFoam,rot(uv,.52)/1.9+.6).rgb;
  float sFace=texture(uFoam,vec2(x/8.7+.3,W/25.)).r;                                 // lace drawn out along the flow
  float field=mix(mix(f1.r,f2.r,.30),sFace*.82+f2.r*.18,face*(1.-ww));
  field=clamp(.5+(mix(field,f3.r,.16)-.5)*1.16,0.,1.);
  if(outer>.01){float so=texture(uFoam,vec2(x/11.,(J/38.)*.55+T*.35)).b;field=mix(field,so*.8+f2.r*.2,outer);}
  float w=mix(.13,.30,smoothstep(.02,.35,px));
  float cov=cover(field,D*1.06,w);
  cov=mix(cov,D,smoothstep(.25,1.6,px));
  cov=max(cov,smoothstep(.75,1.,D));
  // the board's track: dense and bubbly at the tail, opening into fine lace as it ages
  float ft=clamp(.5+(f2.r*.50+f3.r*.50-.5)*1.25,0.,1.),ct=tr>.002?mix(cover(ft,tr*1.10,.20),tr,smoothstep(.10,.7,px)):0.;ct=max(ct,smoothstep(.78,1.05,tr));
  cov=max(cov,ct);D=max(D,tr*.8);
  float rimw=smoothstep(.08,.55,edge*(.6+.7*f2.g));cov=max(cov,rimw);
  float body0=smoothstep(.10,.62,max(D,edge));                                       // old foam is a film, fresh foam is a pile
  float thin=cov*mix(.42,1.,body0)*mix(mix(.45,.80,body0),1.,f3.g*.6+f2.g*.4);
  // ---- shading
  float rough=clamp(.0016+var*.55,0.,.12);
  float a2=rough;                                  // GGX alpha^2 ~ slope variance
  float NoV=max(dot(N,V),.03);
  float F=.02+.98*p5(1.-NoV)*(1.-.45*smoothstep(.0,.08,rough));
  vec3 R=reflect(-V,N);float up=dot(R,N0);if(up<.02)R=normalize(R+N0*(.04-up));
  float lod=clamp(log2(sqrt(a2)*190.),0.,6.5);
  vec3 Rs=R;Rs.y=abs(Rs.y)+.01;
  vec3 refl=dome(normalize(Rs),lod);
  vec3 skyUp=irr(vec3(0.,1.,0.));
  vec3 deep=uDeep*skyUp/PI;
  if(R.y<0.)refl=mix(refl,deep*1.4,min(1.,-R.y*5.));
  // the wall of water ahead is mirrored in the flat
  float mir=smoothstep(.12,.42,zn)*smoothstep(.95,.45,q)*(1.-back);
  if(R.z<-.01&&mir>0.){float t=(vP.z-.22*H)/-R.z,xr=vP.x+R.x*t,yr=vP.y+R.y*t,hr=crestAt(xr),k=yr/max(hr,.1);
    float hit=smoothstep(1.04,.92,k)*smoothstep(-.5,.0,k);float xr2=xiOf(xr);
    vec3 wall=mix(deep*1.2,uGlow*uSunE*.20*exp(-uAbs*H*.35)+deep*1.6,k*k);wall+=.10*dome(vec3(R.x,.45,abs(R.z)),5.);
    wall=mix(wall,skyUp*.26,smoothstep(.3,-.5,xr2)*.8);refl=mix(refl,wall,hit*mir*(1.-ww));}
  refl*=mix(.25,1.,ao);
  // light coming up from inside the water
  float cosT=dot(-uSunDir,V);float ph=.30+.70*pow(clamp(.5+.5*cosT,0.,1.),2.5);
  float sunIn=max(.12,mix(max(uSunDir.y,0.),1.,smoothstep(0.,.5,face)));
  vec3 body=uDeep*irr(normalize(N0+vec3(0.,.4,0.)))/PI*mix(.45,1.,ao);
  body+=uGlow*uSunE*exp(-uAbs*path*1.25)*exp(-path*.03)*ph*sunIn*.32;
  body+=uGlow*uSunE*max(0.,dot(N0,uSunDir))*(1.-smoothstep(0.,2.,path))*.045;
  float bub=clamp(D*1.05-.30,0.,1.)*(.6+.4*f1.r);                                           // milky aerated water around foam
  vec3 milk=uAir*(irr(N0)*mix(.35,1.,ao)+uSunE*max(0.,dot(N0,uSunDir)*.7+.3)*sunV)/PI;
  body=mix(body,milk,bub*.62);
  if(uWh.w>.01&&J<J_CREST+1.){vec2 d=vec2(x-uWh.x,q*H-uWh.y);if(dot(d,d)<170.){float c=cos(uWh.z),s=sin(uWh.z);body*=1.-.84*uWh.w*whale(vec2(c*d.x+s*d.y,c*d.y-s*d.x)/9.1+g*.045);}}
  if(uFi.w>.01&&J<J_CREST+1.){vec2 d=vec2(x-uFi.x,q*H-uFi.y);if(dot(d,d)<90.){float c=cos(uFi.z),s=sin(uFi.z);vec2 f=school(vec2(c*d.x+s*d.y,c*d.y-s*d.x)+g*.10,T);body=mix(body,body*.20,uFi.w*f.x)+uFi.w*f.y*(skyUp*.11+uSunE*sunV*.02);}}
  // ---- sun glitter
  vec3 Hh=normalize(V+uSunDir);float nh=max(dot(N,Hh),0.),vh=max(dot(V,Hh),0.);
  float al2=max(a2*1.6,.00035);float dg=nh*nh*(al2-1.)+1.;float Dg=al2/(PI*dg*dg);
  float Fs=.02+.98*p5(1.-vh);
  float nl=max(dot(N,uSunDir),0.);
  vec3 spec=uSunE*sunV*min(Dg*Fs*nl/(4.*max(NoV*nl,.02)+.02),60.);
  vec3 col=mix(body,refl,F)+spec*(1.-cov*.9);
  // ---- foam
  vec3 Nf=normalize(N0-(g.x*Tx-g.y*Ta)*.8);
  if(ww>.02||outer>.3){float s=ww;vec3 p=vec3(vP.x,vP.y*1.1+T*1.7,vP.z-T*2.6);float hh=uCurl.y;float e=.035;
    vec3 a=p/(.52*hh)+.37,b=p/(.17*hh)+.11;float c0=texture(uN3,a).r*1.+texture(uN3,b).r*.45;
    vec3 gr=vec3(texture(uN3,a+vec3(e,0,0)).r+texture(uN3,b+vec3(e*1.6,0,0)).r*.45,texture(uN3,a+vec3(0,e,0)).r+texture(uN3,b+vec3(0,e*1.6,0)).r*.45,texture(uN3,a+vec3(0,0,e)).r+texture(uN3,b+vec3(0,0,e*1.6)).r*.45)-c0;
    Nf=normalize(Nf-gr*4.2*s);thin=mix(thin,mix(.80,1.,smoothstep(.45,1.0,c0)),s);ao*=mix(1.,mix(.55,1.,smoothstep(.45,1.05,c0)),s);cov=max(cov,smoothstep(.1,.5,s));}
  else{vec2 e=vec2(.022,0.);vec2 u3=uv/3.3+.17;float f0=texture(uFoam,u3).g;vec2 fg=vec2(texture(uFoam,u3+e.xy/3.3).g-f0,texture(uFoam,u3+e.yx/3.3).g-f0);Nf=normalize(Nf-(fg.x*Tx-fg.y*Ta)*.62*smoothstep(.12,.02,px)*(1.-.5*rimw));}
  float nlF=dot(Nf,uSunDir),wrap=clamp(nlF*.75+.25,0.,1.);
  float trans=sq(.5+.5*cosT)*mix(.34,.75,lip)*(1.-clamp(nlF,0.,1.));
  vec3 E=uSunE*sunV*(wrap+trans)+irr(Nf)*mix(.30,1.,ao);
  vec3 foam=vec3(.83,.86,.885)*E/PI;
  foam+=rimw*(uSunE*.055*exp(-uAbs*1.2)+irr(vec3(0.,1.,0.))*.10);thin=mix(thin,.72+.28*f3.g*f2.g*1.6,rimw);      // thin, lit from behind
  col=mix(col,foam*mix(.84,1.,thin),cov*mix(.30,1.,smoothstep(.10,.85,thin)));
  // ---- rider's shadow
  if(uRider[0].w>0.&&dist<90.){float s=1.,a=1.;float lit=clamp(dot(sunV,vec3(.33))*1.3,0.,1.);for(int i=0;i<4;i++){vec3 c=uRider[i].xyz-vP;float r=uRider[i].w,t=dot(c,uSunDir);if(t>0.)s*=1.-smoothstep(r*1.4+t*.03,r*.4,length(c-uSunDir*t));a*=1.-.55*smoothstep(r*2.4,r*.5,length(c));}col*=mix(1.,.45+.55*s,lit)*a;}
  // ---- air
  float fog=1.-exp(-dist*uFogK);
  col=mix(col,dome(normalize(vec3(-V.x,.03,-V.z)),4.5),fog);
  o=vec4(finite(min(col,vec3(90.))),1.);
}`;
