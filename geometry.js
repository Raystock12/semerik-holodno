import {shards,at_shard,D} from './state.js';
import {sub,add,mul,transform,norm,cross} from './camera.js';
const {cos,sin,PI}=Math;

function lowerBound(a,y) {
 let l=0,r=a.length;
 while(l<r){const i=(l+r)>>>1;if(a[i]<y)l=i+1;else r=i}
 return l;
}

// Four corners, one shared material per quad. Undo parallelogram prediction
// in 16-bit integers. All static level data is uploaded just once.
function unpack(buf){
 const [n,nl]=new Uint32Array(buf,0,2);
 if(n!==204858||buf.byteLength!==8+28*nl+48*n)throw Error('Повреждены данные трассы');
 const lights=new Float32Array(buf,8,nl*7).slice();
 const src=new Uint8Array(buf,8+28*nl), y=new Float32Array(n);
 const bytes=new Uint8Array(72*n), shorts=new Int16Array(bytes.buffer);
 const indices=new Uint32Array(n*6);
 for(let i=0;i<n;i++){
   for(let j=0;j<4;j++){
     let o=i*72+j*18;
     for(let k=0;k<10;k++)bytes[o+k]=src[(10*j+k)*n+i];
     for(let k=0;k<8;k++)bytes[o+10+k]=src[(40+k)*n+i];
   }
   const o=i*36;
   for(let k=o;k<o+5;k++){
     shorts[k+9]+=shorts[k];
     shorts[k+27]+=shorts[k];
     shorts[k+18]+=shorts[k+9]+shorts[k+27]-shorts[k];
   }
   y[i]=((bytes[i*72+17]<<24)>>24)*32+(shorts[o+1]+shorts[o+10]+shorts[o+19]+shorts[o+28])/4096;
   const a=6*i,k=4*i;
   indices[a]=k;indices[a+1]=k+1;indices[a+2]=indices[a+3]=k+2;indices[a+4]=k+3;indices[a+5]=k;
 }
 return {lights,y,bytes,indices};
}

function gemMesh(){
 const gem=[];
 for(let j=0;j<6;j++){
   const a=j*PI/3,b=a+PI/3;
   for(const s of [-1,1])for(const p of [[cos(a)*.23,sin(a)*.23,0],[cos(b)*.23,sin(b)*.23,0],[0,0,s*.386]])
     gem.push(...p,.83*cos(a+.523),.83*sin(a+.523),.54*s);
 }
 return new Float32Array(gem);
}
export function geometry(gl,P,buf){
 const {lights,y,bytes,indices}=unpack(buf);
 const vaos={};
 function start(key){gl.bindVertexArray(vaos[key]=gl.createVertexArray());return P[key].id}
 function upload(data,usage=gl.STATIC_DRAW,target=gl.ARRAY_BUFFER){
  const v=gl.createBuffer();gl.bindBuffer(target,v);gl.bufferData(target,data,usage);return v;
 }
 function attr(p,name,size,stride,offset,type=gl.FLOAT,normalized=false,instance=0){
  const i=gl.getAttribLocation(p,name);
  if(i<0)return;
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,type,normalized,stride,offset);gl.vertexAttribDivisor(i,instance);
 }
 const w=start('world');
 upload(bytes);
 attr(w,'pos',3,18,0,gl.SHORT);attr(w,'q',2,18,6,gl.SHORT);
 attr(w,'nor',3,18,10,gl.BYTE,true);attr(w,'c',3,18,13,gl.UNSIGNED_BYTE,true);
 attr(w,'mat',1,18,16,gl.UNSIGNED_BYTE);attr(w,'blockY',1,18,17,gl.BYTE);
 upload(indices,gl.STATIC_DRAW,gl.ELEMENT_ARRAY_BUFFER);
 const g=start('gem');
 upload(gemMesh());attr(g,'q',3,24,0);attr(g,'normal',3,24,12);
 upload(new Float32Array(shards.map(s=>at_shard(...s)).flat()));
 const gemSlot=gl.getAttribLocation(g,'center'), gemBuf=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
 attr(g,'center',3,12,0,gl.FLOAT,false,1);
 function sprites(key,data,props){
   const p=start(key);upload(new Float32Array([-1,-1,1,-1,1,1,-1,1]));
   attr(p,'uv',2,8,0);
   const v=upload(data);const set=(start)=>{gl.bindBuffer(gl.ARRAY_BUFFER,v);let o=28*start;
     for(let [name,n] of props){attr(p,name,n,28,o,gl.FLOAT,false,1);o+=n*4}
   };set(0);return set;
 }
 sprites('point',lights,[['p',3],['radius',1],['tint',3]]);
 // Fixed spatial sequence, only nearby particles are rendered.
 let seed=763;
 function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const ns=36500,parts=new Float32Array(ns*7);
 for(let i=0;i<ns;i++){
  const rgb=i%12===0?[.13,1.1,1.36]:i%8===0?[1.4,.44,.17]:[.79+rnd()*.21,.79+rnd()*.21,.93+rnd()*.47];
  parts.set([-27+rnd()*54,i/ns*1025-43,rnd()*26,...rgb,.018+rnd()*.091],7*i);
 }
 const setSnow=sprites('snow',parts,[['pos',3],['c',3],['sz',1]]);
 const tail=start('tail'),tb=upload(65536,gl.DYNAMIC_DRAW);
 attr(tail,'p',3,28,0);attr(tail,'c',3,28,12);attr(tail,'k',1,28,24);
 gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
 const near=new Float32Array(36),ds=new Float32Array(9);
 const history=[];
 return {
  nearby(p){
   ds.fill(Infinity);
   for(let k=0;k<lights.length;k+=7){
    const d=(lights[k]-p[0])**2+(lights[k+1]-p[1])**2+(lights[k+2]-p[2])**2;
    if(d>=ds[8])continue;
    let j=8;while(j>0&&ds[j-1]>d){ds[j]=ds[j-1];j--}
    ds[j]=d;near.copyWithin(j*4+4,j*4,32);
    near[j*4]=lights[k];near[j*4+1]=lights[k+1];near[j*4+2]=lights[k+2];near[j*4+3]=lights[k+4];
   }
   return near;
  },
  world(ey,low){
   gl.bindVertexArray(vaos.world);
   const i=lowerBound(y,ey-23),end=lowerBound(y,ey+(low?92:126));
   gl.drawElements(gl.TRIANGLES,(end-i)*6,gl.UNSIGNED_INT,i*24);
  },
  gems(j){
   if(j>=shards.length)return;
   gl.bindVertexArray(vaos.gem);gl.bindBuffer(gl.ARRAY_BUFFER,gemBuf);
   gl.vertexAttribPointer(gemSlot,3,gl.FLOAT,false,12,j*12);
   gl.drawArraysInstanced(gl.TRIANGLES,0,36,Math.min(shards.length-j,23));
  },
  lights(){gl.bindVertexArray(vaos.point);gl.drawArraysInstanced(gl.TRIANGLE_FAN,0,4,lights.length/7)},
  snow(ey){
   const i=Math.max(0,Math.floor((ey-4)/1025*ns));
   gl.bindVertexArray(vaos.snow);setSnow(i);gl.drawArraysInstanced(gl.TRIANGLE_FAN,0,4,Math.min(3500,ns-i));
  },
  reset(){history.length=0},
  tail(r,cam,boots){
   const data=streaks(history,r,cam,boots);
   if(!data.length)return;
   gl.bindVertexArray(vaos.tail);gl.bindBuffer(gl.ARRAY_BUFFER,tb);gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array(data));
   gl.drawArrays(gl.TRIANGLES,0,data.length/7);
  }
 };
}
function streaks(history,r,{foot,R,E},boots){
 const b=r.b,pivot=[0,.10,.92],lines=[];
 if(history.length&&(b-history[0][0]>.25||b<history[0][0]))history.length=0;
 if(!history.length||b-history[0][0]>.022){
  history.unshift([b,boots.map(pt=>add(add(transform(R,sub(pt,pivot)),pivot),foot))]);
  if(history.length>32)history.pop();
 }
 for(let s=0;s<2;s++){
  let prev;
  for(const [t,pos] of history){
   const u=(b-t)*1.8;if(u>1)break;
   const p=pos[s],n=norm(cross(sub(p,E),[0,1,.04]));
   const c=mul(s?[.99,.21,.65]:[.15,.85,1.15],(r.jump?.84:.35)*(1-u)**1.4);
   const v=[-1,0,1].map(x=>[...add(p,mul(n,x*(.081+.032*u))),...c,x]);
   if(prev)for(let k=0;k<2;k++)lines.push(...v[k],...v[k+1],...prev[k],...prev[k],...prev[k+1],...v[k+1]);
   prev=v;
  }
 }
 for(const [start,origin,num] of [[r.landed,r.last_pos,24],[r.pick,r.gem_pos,12]]){
  const age=(b-start)*D;if(!origin||age<0||age>=.32)continue;
  for(let i=0;i<num;i++){
   const a=i*2.4,speed=1.1+3.8*(i*.319%1),vz=1.6+2.35*(i*.261%1);
   const vec=[sin(a)*speed,cos(a)*speed,vz-7.1*age],pt=add(origin,mul(vec,age));
   const v=mul(norm(vec),.076+.055*cos(a)),n=mul(norm(cross(vec,sub(pt,E))),.038);
   const color=mul(i%2?[.28,.97,1.3]:[1,.51,.34],(1-age/.32)*1.6);
   const corners=[add(pt,v),add(pt,n),sub(pt,v),sub(pt,n)];
   for(let j=0;j<4;j++)lines.push(...corners[j],...color,.64,...corners[(j+1)%4],...color,.64,...pt,...color,0);
  }
 }
 return lines;
}
