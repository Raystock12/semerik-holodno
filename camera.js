import {B,D,X,yaw,ramp,bell,clamp,wall,ground,lane_width,slides} from './state.js';
const {sin,cos,abs,exp,PI,max,min,atan}=Math;
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const norm=a=>mul(a,1/max(1e-8,Math.hypot(...a)));
export const transform=(m,a)=>[0,1,2].map(i=>m[i]*a[0]+m[i+3]*a[1]+m[i+6]*a[2]);
const product=(a,b)=>[...transform(a,b.slice(0,3)),...transform(a,b.slice(3,6)),...transform(a,b.slice(6,9))];
const rx=a=>[1,0,0,0,cos(a),sin(a),0,-sin(a),cos(a)];
const ry=a=>[cos(a),0,-sin(a),0,1,0,sin(a),0,cos(a)];
const rz=a=>[cos(a),sin(a),0,-sin(a),cos(a),0,0,0,1];
const axes=(r,u,f)=>[r[0],u[0],f[0],r[1],u[1],f[1],r[2],u[2],f[2]];
export function camera(run,screen,clock,aspect) {
 let b=run.b;
 const portrait=aspect<=1;
 if(screen==='menu'||screen==='results'){
   const y=screen==='menu'?-2.3:B*239.22,z=screen==='menu'?0:4.58;
   const foot=[0,y,z], F=portrait?min(1.16,aspect*2.35):1.64;
   const dist=portrait?3.12:2.56;
   const E=[(portrait?.07:.22)*sin(clock*.32),y-dist,z+.96+.034*sin(clock*.86)];
   const angle=portrait?.025*cos(clock*.32):atan(.52*min(aspect,2.4)/F)+.034*cos(.35*clock);
   const pitch=portrait?.062:.01;
   const rt=[cos(angle),sin(angle),0],front=[-sin(angle)*cos(pitch),cos(angle)*cos(pitch),-sin(pitch)];
   return {foot,E,F,V:axes(rt,cross(rt,front),front),R:rz(PI+.16*sin(.7*clock)+.09),
     pose:[0,-1,0,0,0,1,clock*.48],land:0,impact:0,title:true};
 }
 const raw=b;
 if(b>238.4){let x=min(1,(b-238.4)/2.4);b=238.4+2.4*(x-x**3+.5*x**4)}
 const z=ground(b), jump=run.jump,wv=wall(b),a=jump?jump.u(b):-1;
 const spin=jump?.trick==='spin', flip=jump?.trick==='flip';
 const height=max(0,run.z-z),slide=run.slide(),atk=ramp(.047,.953,a);
 const alpha=yaw(b,.76),delta=clamp((yaw(b+1.44,.78)-alpha)*2.34,-1,1);
 const shift=run.x*lane_width(b), lean=(run.x-run.from_x)*bell(b-run.lane_at-.17,.178)*(1-abs(wv));
 const foot=[X(b)+shift,b*B,run.z];
 const impact=exp(-max(0,raw-run.impact)*3), land=bell(b-run.landed-.09,.147);
 const crouch=clamp(.83*land+.71*impact),twist=flip?2:jump?.41:-.48*lean-.22*delta;
 let end=ramp(238.52,240.56,raw);
 if(screen==='count'&&b<.01)end=.98;
 const R=product(product(rz(alpha+PI*2*atk*spin+.025*wv-.18*lean+PI*end*(screen!=='count')),
     ry(-.15*delta+.14*lean-1.29*wv+.21*flip*sin(max(0,a)*PI))),rx(-2*PI*atk*flip));
 const pose=[b*1.23,a,crouch,twist,slide,end,clock*.62];
 const narrow=ramp(1.25,.48,aspect);
 let under=0;
 for(const g of slides)under=max(under,ramp(g-.91,g-.07,b)*ramp(g+2.16,g+1.54,b));
 const dd=4.78+.22*sin(b*.13)+height*.29+.28*abs(wv)+narrow*.42*(1-under);
 const E=[X(b-dd/B)+(.42+.23*narrow)*shift-1.08*wv,b*B-dd,z+2.82+.41*height+.5*narrow];
 E[2]+=(z+1.125-E[2])*under-.09*land+.025*sin(b*14);
 const aim=[X(b+1.59)+.22*shift,b*B+6.01,z+.93+.13*height+.09*wv+.34*(ground(b+2.25)-z)-.13*under];
 const f=norm(sub(aim,E)),rt=norm(cross(f,[0,0,1])),up=cross(rt,f);
 const roll=-.062*delta+.189*wv+.029*lean+.051*under+.053*impact*sin(b*19);
 const V=axes(add(mul(rt,cos(roll)),mul(up,sin(roll))),sub(mul(up,cos(roll)),mul(rt,sin(roll))),f);
 const F=min(1.53-.045*height+.04*under, max(.97,aspect*2.24));
 return {foot,E,F,V,R,pose,land,impact,title:false};
}
