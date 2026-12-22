/* ---------- Geometry helpers ---------- */
const geo=(P,Nn,Cc,I,x)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(Nn,3));g.setAttribute('col',new T.Float32BufferAttribute(Cc,4));if(x)for(const k in x)g.setAttribute(k,new T.Float32BufferAttribute(x[k][0],x[k][1]));g.setIndex(I);return g};
const _c=new T.Color(),_v=new T.Vector3(),_n3=new T.Matrix3();
class Bag{constructor(){this.p=[];this.n=[];this.c=[];this.i=[]}
 add(g,m,col,id){const o=this.p.length/3,P=g.attributes.position,Q=g.attributes.normal;_n3.getNormalMatrix(m);_c.set(col);
  for(let i=0;i<P.count;i++){_v.fromBufferAttribute(P,i).applyMatrix4(m);this.p.push(_v.x,_v.y,_v.z);_v.fromBufferAttribute(Q,i).applyMatrix3(_n3).normalize();this.n.push(_v.x,_v.y,_v.z);this.c.push(_c.r,_c.g,_c.b,id)}
  if(g.index)for(const k of g.index.array)this.i.push(k+o);else for(let i=0;i<P.count;i++)this.i.push(i+o);return this}
 geo(){return geo(this.p,this.n,this.c,this.i)}}
const M4=(x,y,z,sx=1,sy=sx,sz=sx,rx=0,ry=0,rz=0)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz));
const sq=(e1=1,e2=1,a=20,b=14)=>{const g=new T.SphereGeometry(1,a,b),P=g.attributes.position,s=(x,e)=>Math.sign(x)*abs(x)**e;for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),r=sqrt(x*x+z*z)||1;P.setXYZ(i,s(x/r,e2)*r**e1,s(y,e1),s(z/r,e2)*r**e1)}g.computeVertexNormals();return g};
const SPH=sq(),LOW=new T.IcosahedronGeometry(1,1),BOX=sq(.3,.3),CYL=new T.CylinderGeometry(1,1,1,14),CONE=new T.ConeGeometry(1,1,12),ROCK=new T.DodecahedronGeometry(1,0),QB=new T.BoxGeometry(1,1,1);
{const P=LOW.attributes.position;LOW.computeVertexNormals();for(let i=0;i<P.count;i++)_v.fromBufferAttribute(P,i).normalize(),LOW.attributes.normal.setXYZ(i,_v.x,_v.y,_v.z)}

/* shared low-poly shapes for scenery, and two small matrix helpers */
const TUFT=new T.ConeGeometry(1,1,5),PINE=new T.ConeGeometry(1,1,7),TRUNK=new T.CylinderGeometry(1,1,1,6),TAP=new T.CylinderGeometry(.4,1,1,9),FROND=new T.SphereGeometry(1,7,4);
const ROOF=(()=>{const v=[[-.5,0,-.5],[.5,0,-.5],[.5,0,.5],[-.5,0,.5],[-.5,1,0],[.5,1,0]],f=[[0,4,5],[0,5,1],[3,2,5],[3,5,4],[0,3,4],[1,5,2],[0,1,2],[0,2,3]],p=[];for(const t of f)for(const i of t)p.push(...v[i]);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return g})();
const UPY=new T.Vector3(0,1,0),_q=new T.Quaternion(),_a=new T.Vector3(),_b=new T.Vector3(),_s=new T.Vector3(),_e=new T.Euler();
/* a unit-height shape stretched between two points */
const segM=(x0,y0,z0,x1,y1,z1,rad)=>{_a.set(x1-x0,y1-y0,z1-z0);const l=_a.length();_q.setFromUnitVectors(UPY,_a.divideScalar(l));return new T.Matrix4().compose(_b.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),_q,_s.set(rad,l,rad))};
/* placed with a compass heading first, then a downward tilt */
const ypM=(x,y,z,sx,sy,sz,yaw,pitch)=>new T.Matrix4().compose(_b.set(x,y,z),_q.setFromEuler(_e.set(pitch,yaw,0,'YXZ')),_s.set(sx,sy,sz));
/* a little building frame: local offsets turned by heading a around (x,y,z) */
const frameM=(x,y,z,a)=>{const base=M4(x,y,z,1,1,1,0,a);return(ox,oy,oz,sx=1,sy=sx,sz=sx,rx=0,ry=0,rz=0)=>new T.Matrix4().multiplyMatrices(base,M4(ox,oy,oz,sx,sy,sz,rx,ry,rz))};
