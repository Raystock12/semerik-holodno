// Семёрик — the original 19-joint rig. Object positions in meters, angles in degrees.
export function heroVertex(shared) {
  return shared + `
uniform mat3 R;
uniform mat4x3 joints[19];
in vec3 pos,nor,c;
in vec2 q;
in vec3 blendData;
out vec3 P,N,C;
out vec2 tex;
void main(){
    mat4x3 a=joints[int(blendData.x)];
    mat4x3 b=joints[int(blendData.y)];
    float w=blendData.z*(1.0/255.0);
    mat4x3 m=a*w+b*(1.0-w);
    const vec3 pivot=vec3(0.,.10,.92);
    P=foot+pivot+R*(m*vec4(pos*(1.0/16384.0),1.)-pivot);
    N=R*(m*vec4(nor,0.));
    C=c;
    tex=q;
    gl_Position=proj(P);
}
`;
}

const {sin,cos,PI,abs,max,min}=Math;
const TAU=2*PI, RAD=PI/180;
const thigh=[33,16,-7,-31,-40,-29,-3,27,51,65,58,43];
const knee=[2,-21,-32,-46,-78,-107,-124,-105,-66,-27,-3,14];
const ankle=[2,0,-4,-27,-57,-79,-90,-74,-61,-39,-9,10];
function spline(u,keys) {
  let t=(u%1)*keys.length;
  const i=Math.floor(t), n=keys.length;
  t-=i;
  const a=keys[(i+n-1)%n],b=keys[i],c=keys[(i+1)%n],d=keys[(i+2)%n];
  return b+.5*t*(c-a+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)));
}
function ease(v) {
  v=max(0,min(1,v));
  return v*v*(3-2*v);
}
// Matrices live in column-major order, ready to upload with transpose=false.
function rot(x,y=0,z=0) {
  x*=RAD; y*=RAD; z*=RAD;
  const a=cos(x),b=sin(x),c=cos(y),d=sin(y),g=cos(z),h=sin(z);
  return [g*c,h*c,-d, g*d*b-h*a,h*d*b+g*a,c*b, g*d*a+h*b,h*d*a-g*b,c*a];
}
function mul(A,B) {
  const C=[];
  for(let col=0;col<9;col+=3) {
    for(let i=0;i<3;i++) C.push(A[i]*B[col]+A[3+i]*B[col+1]+A[6+i]*B[col+2]);
  }
  return C;
}
function makeRig(pivots,soles,centers) {
  const joints=new Float32Array(19*12);
  for(let i=0;i<19;i++) joints[i*12]=joints[i*12+4]=joints[i*12+8]=1;
  function place(id,parent,M) {
    const k=12*id,r=12*parent;
    const x=pivots[3*id], y=pivots[3*id+1], z=pivots[3*id+2];
    joints.set(M,k);
    for(let j=0;j<3;j++) {
      joints[k+9+j]=(joints[r+j]-M[j])*x+(joints[r+j+3]-M[j+3])*y+
        (joints[r+j+6]-M[j+6])*z+joints[r+9+j];
    }
  }
  // Compute shoe contact in the unshifted pose, keeping the original sole profile.
  function lowest(k) {
    let v=Infinity;
    const sole=soles[k],o=(15+k*3)*12;
    const a=joints[o+2],b=joints[o+5],c=joints[o+8];
    for(let i=0;i<sole.length;i+=3) v=min(v,a*sole[i]+b*sole[i+1]+c*sole[i+2]);
    return v+joints[o+11];
  }
  function shoe(k) {
    const o=(15+k*3)*12,x=centers[3*k],y=centers[3*k+1],z=centers[3*k+2];
    const out=[];
    for(let i=o;i<o+3;i++) out.push(x*joints[i]+y*joints[i+3]+z*joints[i+6]+joints[i+9]);
    return out;
  }

  function pose([phase,air,crouch,twist=0,slide=0,finish=0,now=0]) {
    const p=phase-Math.floor(phase), f=p*TAU;
    const r=cos(f+1.06);
    const j=air>=0 ? ease(air/.205)*ease((1-air)/.205) : 0;
    const t=max(0,air), c=crouch*(1-j), run=1-c-j;
    const spin=abs(twist)<=1 ? twist : 0;
    const tuck=ease(abs(twist)-1)*j, hand=twist>=0 ? 1 : -1;
    const body=run*r+j*hand*(.84-.38*t)-tuck*hand*.62;
    const swing=sin(2*f-.85);
    const layer=(x,a,b=0)=>x*(1-slide-finish)+a*slide+b*finish;
    // Reset unused joints, including root translation from the previous frame.
    for(const i of [9,153]) joints[i]=joints[i+1]=joints[i+2]=0;
    place(1,0,rot(layer(-4,1),layer(-2.5*body,1),layer(-10*body,10)));
    place(2,1,rot(layer(-16-3.5*swing*run-19*c+4*j-16*tuck,42,-5),
      layer(4*body+8*spin+hand*(j-tuck)*(4-11*t),-8,3),layer(13*body-7*spin,14,-4)));
    const head=rot(layer(-4+3*swing*run-8*c+8*j*(1-2*t)-19*tuck,15,2+4*sin(now*7)),
      layer(2*body+9*spin+hand*(j-tuck)*(1-6*t),-9,7+4*cos(now*4)),layer(4*body-18*spin,-7,-6));
    place(3,2,head);
    for(let k=0;k<2;k++) {
      const s=k*2-1;
      place(4+k,3,mul(head,rot(7+7*run*sin(2*f-.14+s*.2)+11*j*(1-2*t)-9*c,
        s*(3*run*cos(f*2-.5)+9*j+6*c))));
      const ph=(p+.5*k)%1, side=hand*s, u=cos(ph*TAU+1);
      const arm=6+3*k;
      const ax=layer(run*(-35-51*u)+(j-tuck)*(side<0 ? 37-68*t : -78+28*t)-55*c-11*tuck,
        -43,s<0 ? -18 : -6);
      const ay=layer(-s*((10+4*u)*run+43*c+(side<0 ? 37+24*sin(t*PI) : 18+50*t)*(j-tuck)+10*tuck),
        -s*34,s<0 ? 103+12*sin(now*14) : -5);
      const az=layer(s*((-5+u*7)*run+(side>0 ? -11 : 21)*(j-tuck)-6*tuck),0,s<0 ? -43 : 0);
      const elbow=layer(run*(73-6*u)+(j-tuck)*(side<0 ? 47-25*t : 42-29*t)+c*38+41*tuck,
        39,s<0 ? -6 : 19);
      const armY=rot(0,ay);
      place(arm,2,mul(rot(ax,0,az),armY));
      const fore=mul(rot(ax+elbow,0,az),armY);
      place(arm+1,arm,fore);
      place(arm+2,arm+1,mul(fore,rot(-4+6*sin(TAU*ph))));

      const a=side>0 ? 85-54*t : -38+58*t;
      const b=side>0 ? -34+20*t : -103+61*t;
      const d=side>0 ? -23+15*t : -66+31*t;
      const th=layer(spline(ph,thigh)*run+c*67+a*j+(86-a)*tuck,94+s*9,8-s*5);
      const kn=layer(spline(ph,knee)*run-c*45+b*j+(-36-b)*tuck,68-s*12,-8-s*5);
      const ft=layer(spline(ph,ankle)*run-4*c+d*j+(-33-d)*tuck,47,0);
      const roll=-s*(2+10*j+5*c-7*tuck), yaw=-10*body-3*s;
      const leg=13+k*3;
      const base=rot(0,layer(roll,-s*6,0),layer(yaw,-s*5,-s*6));
      place(leg,1,mul(base,rot(th)));
      place(leg+1,leg,mul(base,rot(kn)));
      place(leg+2,leg+1,mul(base,rot(ft)));
    }
    const zmin=min(lowest(0),lowest(1));
    const flight=ease(((p%.5)-.215)/.113)*ease((.49-(p%.5))/.125)*(1-slide-finish);
    const dz=-zmin*(1-flight*run-j)+run*flight*.042;
    const dy=-.034-.058*c+.015*slide, dx=.032*run*sin(f-.95);
    for(let i=9;i<joints.length;i+=12) {
      joints[i]+=dx; joints[i+1]+=dy; joints[i+2]+=dz;
    }
    return [shoe(0),shoe(1)];
  }
  return {pose,joints};
}

async function faceImage(bytes) {
  const file=new Blob([bytes],{type:'image/webp'});
  const src=URL.createObjectURL(file);
  try {
    const img=new Image();
    await new Promise((ok,fail)=>{
      img.onload=ok;
      img.onerror=()=>fail(new Error('Не удалось загрузить текстуру Семёрика'));
      img.src=src;
    });
    return img;
  } finally { URL.revokeObjectURL(src); }
}

export async function createHero(gl,program,loadBin) {
  const data=await loadBin('hero.bin');
  const [signature,nv,ni,nl,nr,imageLength,w,h]=new Uint32Array(data,0,8);
  const bytes=32+4*(57+6+3*nl+3*nr)+nv*20+2*ni+imageLength;
  if(signature!==0x314d4553 || bytes!==data.byteLength || nv>=65536 || ni%3)
    throw new Error('Файл модели повреждён');
  let offset=32;
  function read(Type,n) {
    const arr=new Type(data,offset,n);
    offset+=n*Type.BYTES_PER_ELEMENT;
    return arr;
  }
  const pivots=read(Float32Array,57), centers=read(Float32Array,6);
  const soles=[read(Float32Array,nl*3),read(Float32Array,nr*3)];
  const rig=makeRig(pivots,soles,centers);
  const vertices=read(Uint8Array,nv*20), triangles=read(Uint16Array,ni);
  const face=await faceImage(read(Uint8Array,imageLength));
  if(face.naturalWidth!==w || face.naturalHeight!==h) throw new Error('Ошибка текстуры Семёрика');
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,triangles,gl.STATIC_DRAW);
  function attrib(name,n,type,norm,offset) {
    const a=gl.getAttribLocation(program,name);
    if(a<0) throw new Error('Missing hero attribute '+name);
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a,n,type,norm,20,offset);
  }
  attrib('pos',3,gl.SHORT,false,0);
  attrib('nor',3,gl.BYTE,true,6);
  attrib('c',3,gl.UNSIGNED_BYTE,true,9);
  attrib('q',2,gl.SHORT,true,12);
  attrib('blendData',3,gl.UNSIGNED_BYTE,false,16);
  gl.bindVertexArray(null);

  // The face atlas is already bottom-up in the exported Blender UV convention.
  const texture=gl.createTexture();
  const flipped=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
  const active=gl.getParameter(gl.ACTIVE_TEXTURE);
  const previous=gl.getParameter(gl.CURRENT_PROGRAM);
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,face);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flipped);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.activeTexture(active);
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program,'face'),3);
  const jointLoc=gl.getUniformLocation(program,'joints[0]');
  gl.useProgram(previous);
  return function draw(pose) {
    const boots=rig.pose(pose);
    gl.uniformMatrix4x3fv(jointLoc,false,rig.joints);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES,ni,gl.UNSIGNED_SHORT,0);
    return boots;
  };
}
