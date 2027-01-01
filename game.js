import {Runner,checks,D,DURATION} from './state.js';
import {createRenderer} from './render.js';
import {createUI,trackURL} from './ui.js?v=6';

const $=s=>document.querySelector(s);
const storage={
 get(key,def){try{return localStorage.getItem('semerik.1.'+key)??def}catch{return def}},
 set(key,x){try{localStorage.setItem('semerik.1.'+key,String(x))}catch{}}
};
async function download(path){
 const r=await fetch('./'+path);
 if(!r.ok)throw Error('Не загружен файл '+path+' ('+r.status+'). Проверь подключение.');
 const data=await r.arrayBuffer();
 const p=$('#loading progress');p.value+=path==='course.bin'?38:path==='hero.bin'?17:32;
 return data;
}
async function loadBin(path){
 const data=await download(path);
 if(new Uint8Array(data)[0]!==31)return data;
 if(typeof DecompressionStream==='undefined')throw Error('Обнови браузер или Telegram. Требуется поддержка распаковки gzip.');
 const pipe=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
 return new Response(pipe).arrayBuffer();
}

// Schedule playback in the same time domain as simulation. A new source on
// resume seeks to the exact saved position and never overlaps the old one.
class Song {
 constructor(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  this.ctx=new Audio({latencyHint:'interactive'});
  this.bus=this.ctx.createGain();this.bus.connect(this.ctx.destination);
  this.sound=storage.get('sound','1')==='1';this.volume();
 }
 volume(){this.bus.gain.value=this.sound ? 0.688 : 0}
 async load(){
  const mp3=await download('track.mp3');
  this.data=await this.ctx.decodeAudioData(mp3);
  if(Math.abs(this.data.duration-DURATION)>.15)throw Error('Длина трека не совпадает с трассой.');
 }
 play(b){
  this.stop();this.ctx.resume().catch(()=>{});
  const s=this.ctx.createBufferSource();s.buffer=this.data;
  s.connect(this.bus);this.sync=this.ctx.currentTime+3*D;this.offset=b*D;
  s.start(this.sync,this.offset);this.source=s;
 }
 stop(){
  if(!this.source)return;
  this.source.stop();this.source.disconnect();this.source=null;
 }
 elapsed(){return this.ctx.currentTime-this.sync}
}

export async function start(problem){
 let screen=storage.get('presaveOpened','0')==='1'?'menu':'presave';
 let mode=storage.get('mode','normal')==='hard'?'hard':'normal';
 let r=new Runner(mode), count=3, touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
 let tg=null,ptr=null,stopped=false,pausedTime=0,painted=0;
 const canvas=$('#game'),hud=$('#hud');
 const best={normal:+storage.get('normal',0)||0,hard:+storage.get('hard',0)||0};
 const song=new Song();
 const full=()=>Boolean(tg?.isFullscreen||document.fullscreenElement);
 function insets(){
  for(const s of ['top','right','bottom','left']){
   const px=(tg?.safeAreaInset?.[s]||0)+(tg?.contentSafeAreaInset?.[s]||0);
   document.documentElement.style.setProperty('--safe-'+s,'max(env(safe-area-inset-'+s+', 0px), '+px+'px)');
  }
  painted=0;
 }
 function initTelegram(){
  const app=window.Telegram?.WebApp;
  if(!app||tg)return;
  tg=app;
  try{
   app.ready();app.expand();
   if(app.isVersionAtLeast('6.9'))app.setHeaderColor('#110d30');
   if(app.isVersionAtLeast('7.7'))app.disableVerticalSwipes();
   for(const event of ['safeAreaChanged','contentSafeAreaChanged','viewportChanged','fullscreenChanged'])app.onEvent(event,insets);
   if(app.isVersionAtLeast('6.1'))app.BackButton.onClick(back);
   app.onEvent('deactivated',pause);
  }catch{}
  insets();
 }
 initTelegram();window.addEventListener('telegram-ready',initTelegram);
 insets();window.addEventListener('resize',insets);
 const [draw]=await Promise.all([createRenderer(canvas,loadBin),song.load()]);
 const ui=createUI(hud,action);
 function openTrack(event){
  if(screen==='play'||screen==='count')pause();
  // Keep the user gesture synchronous for Telegram and mobile browsers.
  if(tg?.openLink){
   try{tg.openLink(trackURL);event?.preventDefault();return}catch{}
  }
  // Both track links already have target="_blank". Mute is a button.
  if(!event)window.open(trackURL,'_blank','noopener,noreferrer');
 }
 hud.addEventListener('click',e=>{
  if(e.target.closest('a.sr-presave-link')){
   if(screen!=='presave'){e.preventDefault();return}
   // Remember the visit before Telegram can suspend the Mini App.
   storage.set('presaveOpened',1);
   change('menu');
   openTrack(e);
   return;
  }
  if(screen==='presave')return;
  if(e.target.closest('a.sr-listen'))openTrack(e);
 });
 function change(next){
  screen=next;ptr=null;painted=0;
  try{
   if(tg?.isVersionAtLeast('6.1'))next==='menu'?tg.BackButton.hide():tg.BackButton.show();
  }catch{}
 }
 function countdown(){
  count=3;song.play(r.b);change('count');
  const next=song.source;
  setTimeout(()=>{
   if(screen==='count'&&song.source===next&&song.ctx.state!=='running')pause();
  },1800);
 }
 function sync(){
  if(screen==='count'){
   const t=song.elapsed();
   count=Math.min(3,Math.max(1,Math.ceil(-t/D)));
   if(t>=0)change('play');
  }
  if(screen!=='play')return;
  const time=song.offset+song.elapsed();
  r.update(time/D);
  if(r.failed){song.stop();change('fail')}
  else if(time>=DURATION){
   song.stop();best[mode]=Math.max(r.score,best[mode]);storage.set(mode,best[mode]);change('results');
  }
 }
 function pause(){
  sync();
  if(screen!=='play'&&screen!=='count')return;
  song.stop();change('pause');
 }
 function back(){
  if(screen==='play'||screen==='count')pause();
  else if(screen!=='menu')action('menu');
 }
 function action(cmd){
  if(stopped||screen==='presave')return;
  switch(cmd){
   case 'mode':
    if(screen==='menu'){mode=mode==='normal'?'hard':'normal';storage.set('mode',mode);r=new Runner(mode)}
    break;
   case 'start':case 'restart':r=new Runner(mode);countdown();break;
   case 'resume':if(screen==='pause')countdown();break;
   case 'retry':if(screen==='fail'){r.rewind();countdown()}break;
   case 'pause':pause();break;
   case 'menu':song.stop();r=new Runner(mode);change('menu');break;
   case 'sound':
    song.sound=!song.sound;
    song.volume();
    storage.set('sound',Number(song.sound));
    if(!song.sound)openTrack();
    break;
   case 'full':
    try{
     if(tg?.isVersionAtLeast('8.0'))full()?tg.exitFullscreen():tg.requestFullscreen();
     else if(document.fullscreenEnabled)(full()?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{});
    }catch{}
    break;
   default:sync();if(screen==='play')r.tap(cmd);
  }
 }
 const keys={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',ArrowUp:'jump',KeyW:'jump',Space:'jump',KeyS:'slide',ArrowDown:'slide',KeyR:'restart',KeyM:'sound',KeyF:'full'};
 window.addEventListener('keydown',e=>{
  if(screen==='presave'||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.target.closest?.('a.sr-listen')&&(e.code==='Enter'||e.code==='NumpadEnter'))return;
  if(e.target.closest?.('button')&&(e.code==='Enter'||e.code==='Space')&&screen!=='play')return;
  let cmd=keys[e.code];
  if(e.code==='Escape'){e.preventDefault();if(!e.repeat)back();return}
  if(e.code==='Enter'||e.code==='NumpadEnter')cmd=({menu:'start',results:'restart',pause:'resume',fail:'retry'})[screen];
  if(!cmd)return;
  e.preventDefault();if(!e.repeat)action(cmd);
 });
 const gesture=(e,up)=>{
  if(!ptr||ptr.id!==e.pointerId)return;
  const dx=e.clientX-ptr.x,dy=e.clientY-ptr.y;
  if(Math.max(Math.abs(dx),Math.abs(dy))>=ptr.threshold){
   ptr=null;action(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'slide':'jump'));
  }else if(up){ptr=null;action('jump')}
 };
 canvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||screen!=='play')return;
  e.preventDefault();canvas.setPointerCapture(e.pointerId);
  if(e.pointerType==='touch')touch=true;
  ptr={x:e.clientX,y:e.clientY,id:e.pointerId,threshold:Math.min(32,Math.max(15,innerWidth*.044))};
 });
 canvas.addEventListener('pointermove',e=>gesture(e,false));
 canvas.addEventListener('pointerup',e=>gesture(e,true));
 canvas.addEventListener('pointercancel',()=>{ptr=null});
 window.addEventListener('contextmenu',e=>e.preventDefault());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 window.addEventListener('blur',pause);window.addEventListener('pagehide',pause);
 song.ctx.addEventListener('statechange',()=>{if(song.ctx.state==='interrupted'||(screen==='play'&&song.ctx.state!=='running'))pause()});
 function fail(err){song.stop();stopped=true;problem(err)}
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(Error('Система остановила 3D. Перезагрузи игру. Рекорд сохранён.'))});
 function frame(ms){
  if(stopped)return;
  try{
   sync();
   const freeze=screen==='pause'||screen==='fail';
   if(!freeze)pausedTime=ms*.001;
   if(!painted||(!freeze&&(screen==='play'||screen==='count'||ms-painted>=31))){
    draw(r,screen==='presave'?'menu':screen,pausedTime);painted=ms;
   }
   ui(screen,r.status(),{best:best[mode],count,sound:song.sound,touch,full:full(),
    fullscreenAvailable:Boolean(tg?.isVersionAtLeast('8.0')||document.fullscreenEnabled),checkpoint:checks[r.checkpoint]*D});
   requestAnimationFrame(frame);
  }catch(e){fail(e)}
 }
 $('#loading progress').value=100;
 $('#loading').hidden=true;
 frame(performance.now());
}
