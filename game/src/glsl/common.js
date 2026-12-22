import { NU, NR, IDX } from '../wave.js';
// GLSL leaves smoothstep undefined when its edges fall, and pow undefined below zero; phones and desktops differ, so both are spelled out here
export const SAFE = `
float ss_(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
vec2 ss_(vec2 a,vec2 b,vec2 x){vec2 t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
float sq(float x){return x*x;}
float p5(float x){x=clamp(x,0.,1.);float y=x*x;return y*y*x;}
vec3 finite(vec3 c){uvec3 b=floatBitsToUint(c)&0x7f800000u;return any(equal(b,uvec3(0x7f800000u)))?vec3(0.):max(c,vec3(0.));}
#define smoothstep ss_
`;
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
${SAFE}const float PI=3.14159265;
const int NU=${NU}, NR=${NR};
const float J_TROUGH=${IDX.trough}.,J_WALL=${IDX.wall}.,J_ROOT=${IDX.root}.,J_TIPIN=${IDX.tipIn}.,J_TIP=${IDX.tipOut}.,J_CREST=${IDX.crest}.;
`;
// Everything that knows the shape of the wave, shared by water, spray and surfer
export const WAVE = `
uniform sampler2D uTabA,uTabB,uTabC,uHgt;
uniform vec4 uCurl;            // curl x, reference height, time, peel speed
uniform vec4 uSea;             // flow offset, chop, x of first height sample, wind
uniform vec3 uSunDir,uSunE;    // toward the sun; irradiance
uniform vec3 uAbs;             // water extinction per metre
vec2 Hs(float x){float s=clamp(x-uSea.z,1.,8188.);int i=int(s);float f=s-float(i);return mix(texelFetch(uHgt,ivec2(i&2047,i>>11),0).xy,texelFetch(uHgt,ivec2((i+1)&2047,(i+1)>>11),0).xy,f);}
float rag(float x){return .075*sin(x*.21+1.3)+.05*sin(x*.47+4.1)+.03*sin(x*.93+.7);}
float dRag(float x){return .01575*cos(x*.21+1.3)+.0235*cos(x*.47+4.1)+.0279*cos(x*.93+.7);}
float xiOf(float x){return (x-uCurl.x)/uCurl.y+rag(x);}
float rowOf(float xi){return clamp((xi/(3.+abs(xi))*.5+.5)*float(NR-1),0.,float(NR)-1.001);}
vec4 tab(sampler2D t,int j,float r){int a=int(r);return mix(texelFetch(t,ivec2(j,a),0),texelFetch(t,ivec2(j,a+1),0),r-float(a));}
float crestAt(float x){return Hs(x).x*tab(uTabA,int(J_CREST),rowOf(xiOf(x))).y;}
// colour of sunlight reaching a point in the air after crossing the crest of the wave
vec3 sunThrough(vec3 P){
  if(uSunDir.z>-.02||P.z<0.)return vec3(1.);
  float t=P.z/-uSunDir.z,x=P.x+uSunDir.x*t,y=P.y+uSunDir.y*t,d=max(0.,crestAt(x)-y);
  float foam=smoothstep(1.2,-.4,xiOf(x));
  return exp(-uAbs*d*2.1-d*.10*(1.+3.*foam));
}
`;
// height of the water envelope at any point (metres), from the linear-filtered table
export const ENV = `
uniform sampler2D uEnv;
float envRow(float xi){return ((xi/(3.+abs(xi))*.5+.5)*float(NR-1)+.5)/float(NR);}
float envAt(float zn,float xi){return texture(uEnv,vec2((clamp((zn+4.)/8.,0.,1.)*159.+.5)/160.,envRow(xi))).r;}
`;
export const LIGHT = `
uniform vec3 uSH[9];
uniform sampler2D uDome;
uniform float uFill;
vec3 irr(vec3 n){return uFill*max(vec3(0.),uSH[0]+uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x+uSH[4]*(n.x*n.y)+uSH[5]*(n.y*n.z)+uSH[6]*(3.*n.z*n.z-1.)+uSH[7]*(n.x*n.z)+uSH[8]*(n.x*n.x-n.y*n.y));}
vec3 dec(vec3 v){v=pow(v,vec3(2.2));return v/(1.004-v);}
vec3 dome(vec3 d,float lod){float el=asin(clamp(d.y,-1.,1.));vec2 uv=vec2(atan(d.x,-d.z)/(2.*PI)+.5,1.-max(el,.004)/(PI*.5));return dec(textureLod(uDome,uv,lod).rgb);}
`;
