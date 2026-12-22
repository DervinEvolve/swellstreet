import { HEAD, SAFE, LIGHT } from './common.js';
export const fullVS = `#version 300 es
out vec2 vU;void main(){vU=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(vU*2.-1.,.99999,1.);}`;
export const skyFS = HEAD + LIGHT + `
in vec2 vU;layout(location=0) out vec4 o;uniform mat4 uIVP;uniform vec3 uCam,uSunDir,uSunE;uniform sampler2D uSky;uniform float uSunVis;
void main(){vec4 p=uIVP*vec4(vU*2.-1.,1.,1.);vec3 d=normalize(p.xyz/p.w-uCam);
  float az=degrees(atan(d.x,-d.z)),el=degrees(asin(clamp(d.y,-1.,1.)));
  vec3 c=dome(d,0.);float w=smoothstep(-80.,-76.,az)*smoothstep(150.,146.,az)*smoothstep(55.,51.,el);
  if(w>0.){vec2 uv=vec2((az+80.)/230.,1.-max(el,.03)/55.);c=mix(c,dec(textureLod(uSky,uv,0.).rgb),w);}
  float s=dot(d,uSunDir);
  c+=uSunE*uSunVis*(smoothstep(.99994,.99998,s)*60.+.35*exp((s-1.)*2600.)+.05*exp((s-1.)*180.));
  o=vec4(finite(min(c,vec3(90.))),1.);}`;
export const postFS = {
  down: `#version 300 es
precision highp float;precision highp sampler2D;${SAFE}in vec2 vU;out vec4 o;uniform sampler2D uSrc;uniform vec2 uPx;uniform float uFirst;
vec3 s(vec2 d){vec3 c=finite(texture(uSrc,vU+d*uPx).rgb);if(uFirst>0.)c=c/(1.+max(c.r,max(c.g,c.b))*.10);return c;}
void main(){vec3 a=s(vec2(0))*.25+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;o=vec4(a,1.);}`,
  up: `#version 300 es
precision highp float;precision highp sampler2D;${SAFE}in vec2 vU;out vec4 o;uniform sampler2D uSrc;uniform vec2 uPx;uniform float uK;
void main(){vec3 a=texture(uSrc,vU).rgb*4.;a+=(texture(uSrc,vU+uPx*vec2(-1,0)).rgb+texture(uSrc,vU+uPx*vec2(1,0)).rgb+texture(uSrc,vU+uPx*vec2(0,-1)).rgb+texture(uSrc,vU+uPx*vec2(0,1)).rgb)*2.;a+=texture(uSrc,vU+uPx*vec2(-1,-1)).rgb+texture(uSrc,vU+uPx*vec2(1,-1)).rgb+texture(uSrc,vU+uPx*vec2(-1,1)).rgb+texture(uSrc,vU+uPx*vec2(1,1)).rgb;o=vec4(a/16.*uK,1.);}`,
  final: `#version 300 es
precision highp float;precision highp sampler2D;${SAFE}in vec2 vU;out vec4 o;uniform sampler2D uSrc,uBloom,uFoam;uniform vec2 uPx;uniform float uExp,uTime,uBloomK,uSat,uFade,uWhite,uLens,uAsp;uniform vec3 uTint,uFoamC;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 film(vec3 x){ // ACES-style fit (Hill) with hue-preserving matrices
  const mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);
  const mat3 O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
  x=I*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);x=clamp(O*x,0.,1.);
  return mix(1.055*pow(x,vec3(1./2.4))-.055,x*12.92,step(x,vec3(.0031308)));}
vec3 tap(vec2 p){vec3 c=finite(texture(uSrc,p).rgb)*uExp;return c/(1.+max(c.r,max(c.g,c.b)));}      // edges are blended in display-like range
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 fxaa(vec2 p){ // compact FXAA on tone-compressed luma
  vec3 m=tap(p);float M=lum(m),a=lum(tap(p+uPx*vec2(-1,-1))),b=lum(tap(p+uPx*vec2(1,-1))),c=lum(tap(p+uPx*vec2(-1,1))),d=lum(tap(p+uPx*vec2(1,1)));
  float mn=min(M,min(min(a,b),min(c,d))),mx=max(M,max(max(a,b),max(c,d)));if(mx-mn<max(.03,mx*.12))return m;
  vec2 dir=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float rd=max((a+b+c+d)*.03125,.0078),rc=1./(min(abs(dir.x),abs(dir.y))+rd);dir=clamp(dir*rc,-8.,8.)*uPx;
  vec3 A=.5*(tap(p+dir*(1./3.-.5))+tap(p+dir*(2./3.-.5))),B=A*.5+.25*(tap(p-dir*.5)+tap(p+dir*.5));float lb=lum(B);return lb<mn||lb>mx?A:B;}
// sea water on the lens: beads that bend the picture and slide away
vec3 beads(vec2 u,float n,float s){vec2 p=u*vec2(uAsp,1.)*n;p.y+=s*3.1;float col=floor(p.x);p.y+=h(vec2(col,s))*7.+uTime*(.05+.22*h(vec2(col+3.,s)))*(1.-uLens*.4);vec2 id=floor(p),f=fract(p)-.5;float r0=h(id+s*17.),r=(.10+.30*h(id+4.7+s))*step(r0,uLens*.15);if(r<.12)return vec3(0.);
  vec2 d=f-(vec2(h(id+1.3),h(id+8.1))-.5)*(1.-2.*r);d.y*=.82;d.x*=1.+.5*smoothstep(0.,r,d.y);float l=length(d)/r;float k=smoothstep(1.,.86,l);return vec3(-d/n*k*(1.6-.9*l),k*smoothstep(.55,1.,l));}
void main(){vec2 q=vU-.5;vec2 u=vU;float rim=0.;
  if(uLens>.004){vec3 a=beads(vU,15.,1.),b=beads(vU,27.,2.);vec3 z=length(a.xy)>0.?a:b;u=clamp(vU+z.xy*2.6,vec2(.002),vec2(.998));rim=z.z;}
  vec3 c=fxaa(u);c=c/max(1.-max(c.r,max(c.g,c.b)),.004)/uExp;c*=1.-.28*rim;
  c+=texture(uBloom,vU).rgb*uBloomK;
  if(uWhite>.002){vec2 w=q*vec2(uAsp,1.);float n=texture(uFoam,w*.42+vec2(.1,uTime*.33)).r*.55+texture(uFoam,w.yx*1.05+vec2(uTime*.47,.3)).r*.45;    // broken water washing over the glass
    float k=smoothstep(1.12-uWhite*1.30,1.52-uWhite*1.30,n+.30*length(q));k=max(k,smoothstep(.72,1.,uWhite));c=mix(c,uFoamC*(.80+.34*n),k);}
  c*=uExp*uTint;float v=1.-dot(q,q)*.55;c*=v;
  c=film(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSat);
  c+=(h(vU*vec2(913.,517.)+fract(uTime)*7.)-.5)*.022*(1.-l*.6);
  o=vec4(c*uFade,1.);}`,
};
