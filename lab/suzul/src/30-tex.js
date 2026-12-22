/* ---------- Baked textures: tiling noise and an anime cumulus sky ---------- */
function noiseTex(){const N=512,px=new Uint8Array(N*N*4),ly=(P,s)=>{const g=new Float32Array(P*P),r=rng(s);for(let i=0;i<g.length;i++)g[i]=r();return(x,y)=>{x=x/N*P;y=y/N*P;const i=x|0,j=y|0;let f=x-i,e=y-j;f=f*f*(3-2*f);e=e*e*(3-2*e);const a=i%P,b=(i+1)%P,c=j%P*P,d=(j+1)%P*P;return lerp(lerp(g[a+c],g[b+c],f),lerp(g[a+d],g[b+d],f),e)}};
  const A=[8,16,32,64].map((p,i)=>ly(p,i+1)),B=[16,32,64,128].map((p,i)=>ly(p,i+11)),fin=ly(256,31);
  const W=[],r=rng(77),P=24;for(let i=0;i<P*P;i++)W.push([r(),r()]);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const o=(y*N+x)*4,f=L=>L[0](x,y)*.5+L[1](x,y)*.27+L[2](x,y)*.15+L[3](x,y)*.08;
    px[o]=clamp((f(A)-.5)*1.7+.5,0,1)*255;px[o+1]=clamp((f(B)-.5)*1.7+.5,0,1)*255;
    const cx=x/N*P,cy=y/N*P,ix=cx|0,iy=cy|0;let m=9;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const w=W[(iy+b+P)%P*P+(ix+a+P)%P],q=(ix+a+w[0]-cx)**2+(iy+b+w[1]-cy)**2;if(q<m)m=q}
    px[o+2]=min(1,sqrt(m))*255;px[o+3]=fin(x,y)*255}
  const t=new T.DataTexture(px,N,N);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return[t,px,N]}
const[NT,NP,NN]=noiseTex();U.uNoise.value=NT;
function skyTex(){const W=4096,Hh=1536,E0=-2,E1=62,sh=new Uint8Array(W*Hh*4),zb=new Float32Array(W*Hh).fill(-1e9),r=rng(4),ppd=W/180,ppe=Hh/(E1-E0);
  const lx=-.5,ly=.68,lz=.54;
  const puff=(cx,cy,cz,R,base,top)=>{const x0=floor(cx-R*1.15),x1=cx+R*1.15,y0=max(0,floor(cy-R*1.15)),y1=min(Hh-1,cy+R*1.15);
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const xx=(x+W)%W,nz=NP[(((y*1.7)&511)*NN+((x*1.7)&511))*4+1]/255-.5,nf=NP[(((y*5)&511)*NN+((x*5)&511))*4]/255-.5;
      const dx=(x-cx)/R,dy=(y-cy)/R,q=(dx*dx+dy*dy)*(1+nz*.55+nf*.3);if(q>=1)continue;const h=sqrt(1-q),z=cz+h*R,o=y*W+xx;if(z<zb[o])continue;zb[o]=z;
      const v=(dx*lx+dy*ly+h*lz)*.62+.2+.3*clamp((y-base)/(top-base),0,1)+nf*.12;sh[o*4]=clamp(v,0,1)*255;sh[o*4+1]=255*ss(base-4,base+10+nz*24,y)}};
  const cloud=(az,el,w,h)=>{const bx=(az+90)*ppd,by=(el-E0)*ppe,Wd=w*ppd/2,Ht=h*ppe,P=[];const n=5+floor(w*.7);
    for(let i=0;i<n;i++){const t=(i+.5)/n*2-1,e=(1-t*t)*(.55+.45*r()),R=min(Wd*.42,Ht*(.26+.24*e));P.push([bx+t*Wd*.85,by+Ht*e*.35*r()+R*.3,-r()*R*.4,R]);if(e>.35)P.push([bx+t*Wd*.6,by+Ht*e*.72-R*.3,-R*.5,R*.85])}
    for(const[a,b,L]of[[7,.5,1],[6,.46,2]]){const Q=P.slice(-(L==1?P.length:P.length-n));for(const p of Q)for(let i=0;i<a;i++){const g=r()*PI*1.25-.4,m=r()*.5+.5,R=p[3]*(b*(.6+r()*.6));if(R<2.2)continue;P.push([p[0]+cos(g)*p[3]*m*.92,p[1]+sin(g)*p[3]*m*.92,p[2]+sqrt(max(0,1-m*m))*p[3]*.7,R])}}
    for(const p of P)puff(p[0],p[1],p[2]-el*30,p[3],by,by+Ht)};
  for(let i=0;i<46;i++)cloud(r()*180-90,.2+r()*2.2,6+r()*9,1.2+r()*2);
  for(let i=0;i<17;i++)cloud(r()*180-90,3+r()*3,9+r()*10,4+r()*4);
  cloud(23,7,26,25);cloud(44,5,30,18);cloud(-36,6,24,15);cloud(-66,7,32,24);cloud(72,6,26,20);cloud(-9,8.5,9,5.5);cloud(31,30,17,13);cloud(5,5,14,5);
  for(let y=0;y<Hh;y++){const e=y/ppe+E0;for(let x=0;x<W;x++){const s=NP[((((y*1.6+x*.35)|0)&511)*NN+((x*.25)&511))*4+1]/255,k=NP[(((y*.6)&511)*NN+((x*.125)&511))*4]/255;sh[(y*W+x)*4+2]=255*ss(.6,.78,s)*ss(.5,.72,k)*ss(12,24,e)}}
  const t=new T.DataTexture(sh,W,Hh);t.wrapS=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;return t}

