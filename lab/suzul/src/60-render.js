/* ---------- Renderer and ink pass. One view, or two halves when two people fly ---------- */
let R;try{R=new T.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance'})}catch{$('err').textContent='Bu tarayıcı 3D çizemiyor.';throw 0}
R.autoClear=true;R.outputEncoding=T.LinearEncoding;const cams=[0,1].map(()=>new T.PerspectiveCamera(64,1,.15,9500));
const sky=new T.Mesh(new T.SphereGeometry(1,32,20),skyMat(skyTex()));sky.frustumCulled=false;sky.renderOrder=-1;scene.add(sky);
const RT=new T.WebGLRenderTarget(4,4,{samples:4,depthTexture:new T.DepthTexture(4,4,T.UnsignedIntType)});
const post=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,uniforms:{a:{value:RT.texture},z:{value:RT.depthTexture},px:{value:new T.Vector2()},n:{value:NT},k:{value:1},uNight:U.uNight},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
fragmentShader:`precision highp float;uniform sampler2D a,z,n;uniform vec2 px;uniform float k,uNight;varying vec2 v;float L(vec2 p){float d=texture2D(z,p).x;return .15*9500./(9500.-d*(9500.-.15));}
void main(){vec4 c=texture2D(a,v);vec2 w=(texture2D(n,v*vec2(3.1,5.)).rg-.5)*px*1.4;vec2 o=px*k;float z0=L(v),e=0.,g=0.;vec2 X=vec2(o.x,0.),Y=vec2(0.,o.y);
 vec2 p=v+w;float a1=texture2D(a,p+X).a,a2=texture2D(a,p-X).a,a3=texture2D(a,p+Y).a,a4=texture2D(a,p-Y).a;e=max(abs(a1-a2),abs(a3-a4));
 float z1=L(p+X),z2=L(p-X),z3=L(p+Y),z4=L(p-Y),zm=min(z0,min(min(z1,z2),min(z3,z4)));g=max(abs(z1+z2-2.*z0),abs(z3+z4-2.*z0))/zm;
 float ink=max(smoothstep(.015,.045,e),smoothstep(.05,.12,g));ink*=.86*(.22+.78*exp(-zm/420.))*(zm>7000.?0.:1.);
 vec3 r=mix(c.rgb,c.rgb*.16+vec3(.03,.05,.10),ink);
 float gr=texture2D(n,v/px/420.).a-.5;r+=gr*.028;vec2 q=v-.5;r*=1.-dot(q,q)*.22;r=mix(vec3(dot(r,vec3(.3,.59,.11))),r,1.1);gl_FragColor=vec4(r,1.);}`})),ps=new T.Scene();ps.add(post);const pc=new T.Camera();
let dpr=min(2,devicePixelRatio||1),VW,VH,TWO=false,views=[];
function size(){VW=innerWidth;VH=innerHeight;R.setPixelRatio(dpr);R.setSize(VW,VH,false);const wide=VW>=VH;
 views=!TWO?[{x:0,y:0,w:VW,h:VH}]:wide?[{x:0,y:0,w:VW/2,h:VH},{x:VW/2,y:0,w:VW/2,h:VH}]:[{x:0,y:0,w:VW,h:VH/2},{x:0,y:VH/2,w:VW,h:VH/2}];
 const v=views[0],w=max(2,floor(v.w*dpr)),h=max(2,floor(v.h*dpr));RT.setSize(w,h);post.material.uniforms.px.value.set(1/w,1/h);post.material.uniforms.k.value=max(.8,dpr*.62);
 for(const c of cams){c.aspect=v.w/v.h;c.updateProjectionMatrix()}
 const s=$('split');s.className=TWO?'':'hide';s.style.cssText=wide?`left:${VW/2-2}px;top:0;width:4px;height:100%`:`left:0;top:${VH/2-2}px;width:100%;height:4px`}
addEventListener('resize',size);size();
