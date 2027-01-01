import * as shader from './glsl.js';
import {D} from './state.js';
import {createHero,heroVertex} from './hero.js';
import {geometry} from './geometry.js';
import {camera} from './camera.js';

function program(gl,vert,frag){
 const id=gl.createProgram();
 function attach(type,src){
  const s=gl.createShader(type);
  gl.shaderSource(s,src);gl.compileShader(s);gl.attachShader(id,s);gl.deleteShader(s);
  return s;
 }
 const a=attach(gl.VERTEX_SHADER,vert),b=attach(gl.FRAGMENT_SHADER,frag);
 gl.linkProgram(id);
 if(!gl.getProgramParameter(id,gl.LINK_STATUS)){
  throw Error('WebGL · '+[gl.getShaderInfoLog(a),gl.getShaderInfoLog(b),gl.getProgramInfoLog(id)].filter(Boolean).join('\n'));
 }
 const uniforms={};
 gl.useProgram(id);
 const samplers={moon:1,cat:2,face:3,nv:4,frm:5,bloom:6};
 for(let i=0;i<gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i++){
  const u=gl.getActiveUniform(id,i),k=u.name.replace('[0]',''),loc=gl.getUniformLocation(id,u.name);
  if(k in samplers)gl.uniform1i(loc,samplers[k]);
  else uniforms[k]=loc;
 }
 return {id,u:uniforms};
}
function loadImage(src){return new Promise((ok,fail)=>{
 const img=new Image();img.onload=()=>ok(img);img.onerror=()=>fail(Error('Нет файла '+src));img.src=src;
})}
export async function createRenderer(canvas,loadBin){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
 if(!gl)throw Error('Для 3D нужен WebGL 2. Включи аппаратное ускорение или открой ссылку в современном браузере.');
 const worldData=loadBin('course.bin'),moon=loadImage('./moon.webp'),cat=loadImage('./jester.webp');
 const P={};
 for(const k of ['sky','blur_f','post'])P[k]=program(gl,shader.screen,shader[k]);
 for(const k of ['world','gem','point','snow','tail'])P[k]=program(gl,shader[k+'_v'],shader[k+'_f']);
 P.hero=program(gl,heroVertex(shader.shared),shader.hero_f);
 const [hero,buf,m,j]=await Promise.all([createHero(gl,P.hero.id,loadBin),worldData,moon,cat]);
 const geo=geometry(gl,P,buf);
 const Tex=gl.TEXTURE_2D,FB=gl.FRAMEBUFFER;
 function texture(unit,mips=true,repeat=false){
  const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(Tex,tex);
  gl.texParameteri(Tex,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
  gl.texParameteri(Tex,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  if(!repeat){for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(Tex,k,gl.CLAMP_TO_EDGE)}
  return tex;
 }
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 for(const [unit,img] of [[1,m],[2,j]]){
  texture(unit);gl.texImage2D(Tex,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(Tex);
 }
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
 texture(4,true,true);
 const noise=new Uint8Array(65536);
 for(let i=0;i<noise.length;i++)noise[i]=Math.random()*256;
 gl.texImage2D(Tex,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noise);gl.generateMipmap(Tex);
 const scene=texture(5,false),bloom=texture(6),screen=gl.createFramebuffer(),blur=gl.createFramebuffer(),depth=gl.createRenderbuffer();
 const handheld=matchMedia('(pointer:coarse)').matches;
 let width=0,height=0,gw=0,gh=0,quality=1;
 function resize(){
  const cw=canvas.clientWidth||1,ch=canvas.clientHeight||1;
  const scale=Math.min(devicePixelRatio||1,Math.sqrt((handheld?860000:1800000)/(cw*ch)),2200/Math.max(cw,ch))*quality;
  const w=Math.max(2,Math.round(cw*scale)),h=Math.max(2,Math.round(ch*scale));
  if(width===w&&height===h)return;
  width=canvas.width=w;height=canvas.height=h;
  gw=Math.max(1,w>>2);gh=Math.max(1,h>>2);
  for(const [fb,unit,tex,x,y] of [[screen,5,scene,w,h],[blur,6,bloom,gw,gh]]){
   gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(Tex,tex);
   gl.texImage2D(Tex,0,gl.RGBA8,x,y,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.bindFramebuffer(FB,fb);gl.framebufferTexture2D(FB,gl.COLOR_ATTACHMENT0,Tex,tex,0);
   if(fb===screen){
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
    gl.framebufferRenderbuffer(FB,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
   }
   if(gl.checkFramebufferStatus(FB)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Ошибка буфера WebGL');
  }
 }
 let lastScreen='',slowTime=0,frames=0,stamp=0;
 function draw(r,page,t){
  if(page!==lastScreen){geo.reset();lastScreen=page;stamp=0;slowTime=frames=0}
  if(page==='play'){
   const diff=t-stamp;stamp=t;
   if(diff>0&&diff<.16){slowTime+=diff;frames++}
   if(frames>=60){
    if(slowTime>1.92&&quality>.61)quality*=.8;
    frames=slowTime=0;
   }
  }
  resize();
  const cam=camera(r,page,t,width/height);
  const {E,V,F,foot,R,pose,land,impact,title}=cam;
  const b=r.b,time=title?t:b*D,beat=Math.exp(-5.4*((title?t/D:b)%1)),near=geo.nearby(foot);
  function use(p){
   gl.useProgram(p.id);const u=p.u;
   if(u.F)gl.uniform1f(u.F,F);
   if(u.E)gl.uniform3fv(u.E,E);
   if(u.V)gl.uniformMatrix3fv(u.V,false,V);
   if(u.R)gl.uniformMatrix3fv(u.R,false,R);
   if(u.lights)gl.uniform4fv(u.lights,near);
   if(u.foot)gl.uniform3fv(u.foot,foot);
   if(u.res)gl.uniform2f(u.res,width,height);
   if(u.time)gl.uniform1f(u.time,time);
   if(u.beat)gl.uniform1f(u.beat,beat);
   return u;
  }
  gl.bindVertexArray(null);gl.bindFramebuffer(FB,screen);gl.viewport(0,0,width,height);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const sky=use(P.sky);
  gl.uniform2f(sky.cel,-.384+.164*Math.sin(.26*time)+.09*Math.sin(.15*time+1.6),.364+.172*Math.cos(.28*time));
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.enable(gl.DEPTH_TEST);
  use(P.world);geo.world(E[1],quality<.85);
  if(!title){use(P.gem);geo.gems(r.ice)}
  const visible=(!r.fall||!(r.impact+.68<b&&b<r.recover-.38))&&!(b<r.recover&&(b*13)%1>.84);
  use(P.hero);
  const boots=visible||title?hero(pose):null;
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);
  use(P.point);geo.lights();
  use(P.snow);geo.snow(E[1]);
  if(!title&&boots&&b<239.9){use(P.tail);geo.tail(r,cam,boots)}
  gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
  gl.bindVertexArray(null);gl.bindFramebuffer(FB,blur);gl.viewport(0,0,gw,gh);
  use(P.blur_f);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(FB,null);gl.activeTexture(gl.TEXTURE6);gl.generateMipmap(Tex);
  gl.viewport(0,0,width,height);
  const post=use(P.post);
  gl.uniform1f(post.run,title?0:(r.jump?.94:.72));gl.uniform1f(post.tick,land);gl.uniform1f(post.damage,impact);
  gl.drawArrays(gl.TRIANGLES,0,3);
 }
 return draw;
}
