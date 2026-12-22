/* ---------- Shaders. Every material writes an id into alpha; the ink pass draws lines where ids or depth jump ---------- */
const G=`precision highp float;uniform float uT,uNight,uDisc;uniform vec3 uTop,uMid,uHor,uCl,uCs,uLit,uShd,uHaze,uSea,uSun,uCan,uPil;uniform mat3 uCanM;uniform sampler2D uNoise;
vec4 N(vec2 p){return texture2D(uNoise,p);}
float st(float e,float x){float w=max(fwidth(x)*.8,.004);return smoothstep(e-w,e+w,x);}
vec3 lightUp(vec3 a,float l){return a*mix(uShd,uLit,l);}
vec3 fog(vec3 c,vec3 p){float d=distance(p,cameraPosition);float f=1.-exp(-pow(d/2600.,1.25));
 float pd=-p.z;if(pd>2250.){float bd=abs(mod(pd+2250.,4500.)-2250.);f=max(f,(1.-smoothstep(60.,175.,bd))*smoothstep(8.,70.,d)*.9);} /* a bank of mist hides each region border */
 return mix(c,uHaze,f);}
float shdw(vec3 p){float s=0.;vec3 o=transpose(uCanM)*(p-uCan),l=transpose(uCanM)*uSun;float t=-o.y/l.y;vec3 q=o+l*t;if(t>0.)s=1.-smoothstep(.9,1.05,length(vec2(q.x/3.,(q.z-q.x*q.x*.04)/1.05)));
 vec3 w=uPil-p;float k=dot(w,uSun);if(k>0.)s=max(s,1.-smoothstep(.3,.42,length(w-uSun*k)*.72));return s;}`;
const vHead=`varying vec3 vP;varying vec3 vN;`;
const mat=(vs,fs,o={})=>new T.ShaderMaterial({uniforms:{...U,...(o.u||{})},vertexShader:'uniform float uT;'+vs,fragmentShader:G+fs,extensions:{derivatives:true},side:o.side||T.FrontSide,...(o.m||{})});
const KEEP={transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor};

/* Land, cliff, beach and sea in one material. P(n) is colour n of the region, blended across a region border. */
const landMat=mat(`${vHead}attribute vec2 uv2;attribute float bio;varying vec2 vU;varying float vB;void main(){vP=position;vN=normal;vU=uv2;vB=bio;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
`${vHead}varying vec2 vU;varying float vB;uniform vec3 uBP[128];uniform vec4 uBQ[4];uniform vec4 uStop[2];uniform float uR0;
int i0,i1;float bf;
vec3 P(int s){return mix(uBP[s*4+i0],uBP[s*4+i1],bf);}
void main(){float bb=mod(vB+uR0,4.);i0=int(min(floor(bb),3.));i1=i0==3?0:i0+1;bf=fract(bb);vec4 Q=mix(uBQ[i0],uBQ[i1],bf);
 float u=vU.x,v=vU.y,d=-vP.z,dist=distance(vP,cameraPosition),near=1.-smoothstep(60.,420.,dist);vec3 n=normalize(vN),c;float id,l;
 vec2 w=vP.xz;float cloud=st(.66,N(w/2300.+vec2(uT*.0012,0.)).r+N(w/420.).g*.12);
 float nl=dot(n,uSun);
 if(u>0.){ id=.3; vec4 a=N(w/170.),b=N(vec2(w.x/9.+w.y/40.,w.y/60.)),e=N(w/31.);
  float t=a.r*.65+e.g*.35; c=mix(P(0),P(1),st(.46,t)); c=mix(c,P(2),st(.66,t+b.r*.12)*.8);
  c=mix(c,P(3),st(.69,b.g*.6+e.r*.4)*.75*near);
  float fl=smoothstep(110.,170.,u)*Q.z; if(fl>0.){ vec2 q=vec2(u+30.*sin(d/210.),d+26.*sin(u/150.))/vec2(150.,110.);q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),f=fract(q);float r=fract(sin(dot(i,vec2(12.9,78.2)))*4375.5);
   vec3 k=r<.3?P(6):r<.55?P(7):r<.75?P(8):P(9);
   k*=1.-.10*st(.5,fract((r>.5?f.x:f.y)*16.))*(1.-smoothstep(300.,900.,dist));
   float hd=min(min(f.x,1.-f.x)*150.,min(f.y,1.-f.y)*110.)+N(w/40.).r*7.-3.5; k=mix(P(10),k,st(3.2,hd)); c=mix(c,k,st(.5,fl+a.g*.3-.15)); }
  c=mix(c,P(5),st(.5,(1.-n.y)*2.6+(e.r-.5)*.5)*.85);
  float pth=abs(u-24.-9.*sin(d/47.)-5.*sin(d/19.))+N(w/16.).g*1.6; c=mix(P(4),c,st(1.9,pth));
  c=mix(P(5),c,st(1.1,u+e.g*2.4-.6));
  for(int i=0;i<2;i++){vec2 q=w-uStop[i].xy;float r=length(q),R=uStop[i].z,k=uStop[i].w;if(k>0.&&r<R+3.){float da=st(.5,fract(atan(q.y,q.x)*3.82));c=mix(c,vec3(1.,.96,.86),.13*(1.-st(R,r))*k);c=mix(c,vec3(.11,.16,.23),(1.-st(1.05,abs(r-R)))*da*k);c=mix(c,vec3(1.,.96,.86),(1.-st(.6,abs(r-R)))*da*k);}} /* landing ring: cream dashes with an ink edge */
  l=st(.30,nl+a.g*.22-.06); l*=1.-.8*cloud; l=min(l,1.-shdw(vP)*.95);
 } else if(u>-5.){ id=.4; float y=vP.y; vec4 a=N(vec2(d/52.,y/420.)),b=N(vec2(d/19.,y/170.)),k=N(vec2(d/75.+y/230.,y/60.));
  float top=(1.-v)*vP.y/max(v,.05);
  c=mix(P(11),P(12),st(.5,b.r));
  c=mix(c,P(13),st(.56,fract(y/15.+a.r*1.2)*.62+b.g*.42)*Q.w);
  float sh=(a.g-.5)*1.5+(b.g-.5)*.8; l=st(.30,nl*.75+.3+sh);
  float cr=abs(k.r-.5)*2.,cr2=abs(b.g-.52)*2.; float ink=(1.-st(min(.035,fwidth(cr)*1.1),cr))*.55+(1.-st(min(.03,fwidth(cr2)*1.1),cr2))*.45; c*=1.-ink*(1.-smoothstep(250.,900.,dist))*.75;
  float str=abs(fract(y/7.5+a.r*.7)-.5); c*=1.-.14*st(.455,str)*near;
  c=mix(c,P(14),st(.5,1.-top/3.6+(b.r-.5)*1.5)); c=mix(c,P(15),st(.62,1.-top/2.4+(b.g-.5)*1.4));
  c=mix(c,P(16),st(.7,1.-y/9.+(b.r-.5))*.75);
  l*=1.-.45*cloud; l=min(l,1.-shdw(vP)*.9);
 } else if(u>-44.+3.*N(vec2(d/60.,.3)).r){ id=.5; vec4 a=N(w/70.),b=N(w/14.),e=N(vec2(u/22.,d/190.));
  c=mix(P(17),P(18),st(.5,e.r)); c=mix(c,P(19),st(.62,e.g));
  c*=1.-.35*(1.-st(min(.03,fwidth(e.r)*1.2),abs(e.r-.5)))*near;
  float pb=N(w/7.).b; float zone=smoothstep(-22.,-5.,u)*.32+smoothstep(-30.,-44.,u)*.4; float st0=1.-st(zone*.8+.02,pb+.08); vec3 pc=u<-28.?P(21):P(20);
  c=mix(c,pc*(.82+.3*b.r),st0*(1.-smoothstep(150.,500.,dist)));
  c=mix(c,P(22),st(.55,smoothstep(-30.,-44.,u)*.8+a.g*.35-.05)*.8);
  l=st(.3,b.g*.2+.35); l*=1.-.5*cloud; l=min(l,1.-shdw(vP)*.95);
 } else { id=.6; float s=-u-43.,dry=Q.y,ls=1.,lv=1.; vec3 cs=vec3(0.),cv=vec3(0.);
  if(dry<.995){ vec2 q=vec2(w.x/90.,w.y/34.);
   float a=N(q*.5+vec2(uT*.004,0.)).r,b=N(q+vec2(-uT*.01,uT*.006)).g,e=N(vec2(w.x/300.,w.y/900.)).r;
   cs=mix(P(23),P(24),st(.48,a*.6+e*.4)); cs=mix(cs,P(25),st(.63,b*.5+e*.5)*.8);
   cs=mix(cs,P(26),(1.-smoothstep(0.,42.,s+b*22.))*.8);
   float da=N(vec2(w.x/26.+uT*.012,w.y/7.)).g; float fade=1.-smoothstep(500.,1500.,dist);
   cs=mix(cs,P(27),st(.77,da)*fade*.85);
   float ph=s*.2+b*2.6-uT*.45; float fo=st(.86-.5*exp(-s/7.),fract(ph/3.)*exp(-s/34.)+da*.12); cs=mix(cs,vec3(.98,.97,.92),fo*(1.-smoothstep(22.,46.,s)));
   cs=mix(cs,vec3(.98,.97,.92),1.-st(1.6+1.4*sin(uT*.8+d*.03),s+b*2.));
   ls=1.-.45*cloud; cs*=mix(vec3(1.),uSea,.65);cs*=mix(vec3(1.),vec3(1.)/max(uLit,vec3(.55)),.6*(1.-uNight));
   vec3 vd=normalize(vP-cameraPosition),hv=normalize(uSun-vd); float gl=pow(max(hv.y,0.),90.)*uDisc; cs+=uLit*st(.55,gl*.8+da*.45)*.5*uDisc*fade;
  }
  if(dry>.005){ vec4 a=N(w/260.),b=N(w/45.),e=N(vec2(w.x/80.,w.y/210.)); /* dry valley floor: pale tuff, orchards, a winding stream bed */
   cv=mix(P(28),P(29),st(.5,a.r*.6+b.g*.4));
   cv*=1.-.3*(1.-st(min(.03,fwidth(e.r)*1.2),abs(e.r-.5)))*(1.-smoothstep(300.,1200.,dist));
   float pt=st(.56,a.g+b.r*.15); vec2 g=fract(w/11.+b.rg*.2)-.5; float tr=1.-st(.1,dot(g,g));
   cv=mix(cv,P(30),pt*(.35+.65*tr*(1.-smoothstep(150.,800.,dist))));
   float rv=abs(s-170.-70.*sin(d/260.)-25.*sin(d/90.))+b.r*10.; cv=mix(P(31),cv,st(11.,rv));
   lv=st(.3,b.g*.2+.35)*(1.-.6*cloud);
  }
  c=mix(cs,cv,dry); l=mix(ls,lv,dry); l=min(l,1.-shdw(vP)*.8);
 }
 gl_FragColor=vec4(fog(lightUp(c,clamp(l,0.,1.)),vP),id);}`);
const farMat=mat('varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
 'uniform vec3 uFar;uniform float uDry;varying vec3 vP;void main(){vec3 c=mix(uFar*mix(vec3(1.),uSea,.65)*mix(uLit,vec3(1.),.6*(1.-uNight)),uFar*mix(uShd,uLit,.85),uDry);gl_FragColor=vec4(fog(c,vP),.6);}');

const skyMat=u=>mat(`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(position*5000.+cameraPosition,1.);gl_Position=p.xyww;}`,
`uniform sampler2D uSky;uniform float uAur;varying vec3 vD;
void main(){vec3 v=normalize(vD);float el=degrees(asin(v.y)),az=degrees(atan(v.x,-v.z));
 vec3 c=mix(uHor,uMid,smoothstep(-1.,15.,el));c=mix(c,uTop,smoothstep(12.,46.,el));
 float sd=dot(v,uSun);
 vec2 g=v.xz/(v.y+.35)*42.;vec2 gi=floor(g),gf=fract(g)-.5;float sr=fract(sin(dot(gi,vec2(41.3,289.1)))*43758.5);
 c+=uNight*step(.93,sr)*(1.-smoothstep(.02,.13,length(gf+vec2(sr*7.-6.75,0.))))*vec3(1.,.95,.8)*(.6+.4*sin(uT*2.+sr*90.))*smoothstep(3.,14.,el);
 if(uAur*uNight>.01){float h=el-20.-11.*sin(az/21.+uT*.03)-9.*N(vec2(az/55.,uT*.006)).g; /* northern lights over the fjords */
  float ray=.35+.65*N(vec2(az/7.+uT*.01,.4)).r;c+=uAur*uNight*mix(vec3(.2,.95,.55),vec3(.55,.3,.9),smoothstep(0.,26.,h))*smoothstep(-3.,2.,h)*exp(-max(h,0.)/15.)*ray*.9;}
 c+=uLit*uDisc*(1.-uNight*.7)*pow(max(sd,0.),14.)*.35; c=mix(c,vec3(1.,.97,.86),uDisc*st(.9984,sd));
 vec2 q=vec2(az/180.+.5+uT*.00004,(el+2.)/64.);vec4 s=texture2D(uSky,q);
 float con=(1.-st(.12,abs(el-26.-(az-2.)*.27+sin(az*.7)*.12)))*st(-24.,az)*(1.-st(26.,az));
 c=mix(c,uCl,max(s.b*.6,con*.7));
 float cov=st(.5,s.g)*step(-1.9,el)*step(el,61.5); float t=s.r; vec3 k=mix(uCs*.86,uCs,st(.3,t));k=mix(k,mix(uCs,uCl,.55),st(.46,t));k=mix(k,uCl,st(.6,t));k=mix(k,uCl*1.06,st(.8,t));
 k=mix(k,uHor,.5*(1.-smoothstep(0.,9.,el))); c=mix(c,k,cov);
 float hill=.35+.5*N(vec2(az/50.,.2)).r; if(v.x>0.)c=mix(c,mix(uHaze,vec3(.35,.45,.4)*uLit,.22),1.-st(hill*smoothstep(0.,.15,v.x),el));else c=mix(c,uHaze,1.-st(-.15,el));
 gl_FragColor=vec4(c,0.);}`,{side:T.BackSide,u:{uSky:{value:u}},m:{depthWrite:false}});

/* Painted toon material for props, pilots, canopies, gulls. Vertex colour in rgb, id in a. */
const toonV=(pre,mid)=>`${vHead}attribute vec4 col;varying vec4 vC;varying vec3 vO;${pre}void main(){vec3 p=position,n=normal;vO=position;vC=col;${mid}}`;
const toonF=(x,pre='')=>`${vHead}varying vec4 vC;varying vec3 vO;${pre}void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 c=vC.rgb;float l;${x}gl_FragColor=vec4(fog(lightUp(c,l),vP),vC.a);}`;
const STD='vec4 wp=modelMatrix*vec4(p,1.);vP=wp.xyz;vN=mat3(modelMatrix)*n;gl_Position=projectionMatrix*viewMatrix*wp;';
const INST='vec4 wp=instanceMatrix*vec4(p,1.);vP=wp.xyz;vN=mat3(instanceMatrix)*n;gl_Position=projectionMatrix*viewMatrix*wp;';
const propMat=mat(toonV('','vP=p;vN=n;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);'),toonF(`float w=N(vP.xz/9.+vP.y/7.).r-.5;l=st(.12,dot(n,uSun)+w*.7);float g=step(.985,c.r)*step(c.b,.6);l=min(l,1.-shdw(vP)*.7);c=mix(c,c*vec3(1.6,1.5,1.5)/max(uShd,vec3(.3)),g*uNight);`),{side:T.DoubleSide});
const pilMat=mat(toonV('uniform float uFl;','p+=uFl*max(0.,-(p.y))*vec3(sin(uT*9.+p.x*8.)*.2,sin(uT*7.+p.x*14.)*.12,.32+.2*sin(uT*11.+p.x*18.));'+STD),
 toonF(`float f=N(vO.xy*vec2(.55,.32)+vO.z*.3).g-.5,h=N(vO.xy*vec2(1.3,.7)+vO.zx*.6).r-.5;float q=dot(n,normalize(uSun+vec3(0.,.25,.35)));l=st(.3,q+f*uFo*1.3+h*uFo*.6)*.8+.2*st(.72,q+h*uFo);c*=1.-.4*uFo*(1.-st(.035,abs(f+.03)))*.8;`,'uniform float uFo;'),{side:T.DoubleSide,u:{uFl:{value:0},uFo:{value:0}}});
const pm=(fo,fl=0)=>{const m=pilMat.clone();for(const k in U)m.uniforms[k]=U[k];m.uniforms.uFo={value:fo};m.uniforms.uFl={value:fl};return m};
const canMat=mat(toonV('attribute float rip;','p+=n*rip*(sin(uT*13.+p.x*5.)*.016+sin(uT*21.-p.x*9.)*.008);'+STD),
 toonF(`float f=N(vO.xz*vec2(.8,.25)).g-.5;float q=dot(n,uSun);l=max(st(.18,q+f*.5),.72*st(-.75,q+f*.35));c*=1.-.12*st(.5,f+.55)*step(n.y,0.);`),{side:T.DoubleSide});
const gullMat=mat(toonV('attribute vec2 fl;','float a=sin(uT*fl.y*7.+fl.x*6.3)*.75+.15,x=abs(p.x);p.y+=a*pow(x,1.25)*.7;p.y-=max(0.,x-.42)*a*.35;p.z+=max(0.,x-.4)*.35;n=normalize(n+vec3(-sign(p.x)*a*.5,0.,0.));'+INST),
 toonF(`l=max(.35,st(.0,dot(n,uSun)));`),{side:T.DoubleSide});
const puffMat=mat(toonV('',INST+'vC=vec4(instanceColor,col.a);'),toonF('l=max(.55,st(.0,dot(n,uSun)));'));
/* balloons: col.r marks the gores that take the balloon's own colour, col.g the basket */
const balMat=mat(toonV('varying vec3 vI;',INST+'vI=instanceColor;'),toonF('c=mix(mix(vec3(.97,.93,.84),vI,vC.r),vec3(.45,.31,.2),vC.g);l=st(.1,dot(n,uSun)+.15);','varying vec3 vI;'));
