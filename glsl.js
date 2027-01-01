export const shared = `#version 300 es
precision highp float;
precision highp int;
uniform mat3 V;
uniform vec3 E;
uniform float time,F,beat;
uniform vec3 foot;
uniform vec2 res;
vec4 proj(vec3 v){
 vec3 p=V*(v-E);
 return vec4(p.x*F*res.y/res.x,p.y*F,p.z*1.00066-.115,p.z);
}
`;
export const screen = `#version 300 es
precision highp float;
precision highp int;
out vec2 uv;
void main(){
 uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}
`;
export const world_v = shared + `
in vec3 pos,nor,c;in vec2 q;in float mat,blockY;
out vec3 P,N,C;out vec2 st;flat out int k;
void main(){
 k=int(mat+.5);P=pos/vec3(300.,1024.,700.);P.y+=blockY*32.;N=nor;C=c*1.7;st=q/vec2(1024.,64.)+vec2(0.,480.);
 if(k==12)P.y+=.16*sin(P.x*5.+time*3.)*st.x;
 gl_Position=proj(P);
}
`;
export const world_f = shared + `
uniform sampler2D nv;
float h(vec2 p){return fract(sin(dot(mod(p,4096.),vec2(57.34,131.73)))*4375.135);}
float nn(vec2 p){return texture(nv,p/256.).r;}
float fb(vec2 p){
 mat2 r=mat2(1.59,1.29,-1.29,1.59);
 float a=.5*nn(p);p=r*p;
 a+=.25*nn(p);p=r*p;
 a+=.125*nn(p);p=r*p;
 a+=.0625*nn(p);p=r*p;
 return a+.032*nn(p);
}
vec3 fogc(vec3 dir){
 return mix(vec3(.33,.22,.71),vec3(.10,.093,.37),smoothstep(-.125,.22,dir.z));
}

in vec3 P,N,C;in vec2 st;flat in int k;
out vec4 outC;
uniform vec4 lights[9];
vec3 ptlight(vec3 p){
 vec3 val=vec3(0.);
 for(int i=0;i<9;i++){
  vec3 d=lights[i].xyz-p;
  float m=clamp(1.-dot(d,d)*.05,0.,1.);
  val+=mix(vec3(.09,.55,.93),vec3(.99,.31,.069),step(.46,lights[i].w))*m*m*max(0.,dot(N,normalize(d))+.27);
 }
 return val;
}
void main(){
 vec3 D=P-E;float dist=length(D);
 vec3 dir=D/dist;
 vec3 n=normalize(N);
 if(dot(n,dir)>.0)n=-n;
 vec3 base=C;
 vec3 emiss=vec3(0.);
 float spec=0.;
 vec2 fuv=vec2(dot(P,vec3(.61,.71,.22)),dot(P,vec3(.6,-.49,.62)));
 float g=nn(fuv*33.);float g2=nn(fuv*3.);
 if(k==1||k==4||k==3){
  vec2 q=st;
  if(k==1){q=vec2(P.x*abs(n.y)+P.y*abs(n.x),P.z);if(abs(n.z)>.65)q=P.xy;}
  q*=k==3?vec2(2.15,3.8):(k==1?vec2(1.04,2.19):vec2(1.42,2.65));
  q.x+=mod(floor(q.y),2.)*.5;
  vec2 i=floor(q);vec2 f=fract(q);
  vec2 a=(.5-abs(f-.5))*vec2(1.9,1.);
  float m=min(a.x,a.y)-max(0.,.12-max(a.x,a.y))*.3;
  float w=min(.35,.65*max(fwidth(q.x),fwidth(q.y)));
  float mask=smoothstep(.023-w,.032+w,m);
  float id=h(i);
  float hs=nn(fuv*.81);
  float value=.75+.21*id+.15*g2+.085*g+.13*(hs-.5);
  vec3 c=vec3(.79+.24*id,.82+.18*h(i+4.),.87+.22*h(i+3.1));
  if(k==4)c+=vec3(.19,.035,.15)*sin(i.x*2.+hs*3.4);
  base*=value*c*mix(k==3?.48:.29,1.,mask);
  float edge=(1.-smoothstep(.042+w,.084+w,m))*mask*(1.-smoothstep(.05,.4,w));
  base+=C*edge*(a.x<a.y?(.31-.64*f.x):(-.29+.69*f.y));
  spec=.15*mask*(.3+hs*.96);
  if(k==3)base*=.74+.28*smoothstep(0.,.27,f.y);
 }else if(k==2){
  float l=nn(st*vec2(1.5,35.)+.89*g2);
  base*=.61+.22*g+.35*l+.14*g2;
 }else if(k==6){
  vec2 p=st-vec2(.5,.56);
  float d=max(abs(p.x)-.48,st.y-.97+1.23*p.x*p.x);
  float mask=(1.-smoothstep(-.065,-.00,d))*smoothstep(.02,.07,st.y);
  if(d>.018)discard;
  float lead=abs(p.x)<.026||abs(p.y)<.017?.34:1.;
  vec2 l=abs(fract(vec2(p.x+p.y*1.92,p.x-p.y*1.92)*3.)-.5);
  lead*=.56+.44*smoothstep(.018,.099,min(l.x,l.y));
  base=vec3(.10,.042,.125);emiss=C*mask*lead*(1.07+.13*g2+(.47-st.y)*.45);
 }else if(k==5){emiss=C*(1.01+.13*beat);base=vec3(0.);}
 else if(k==7){base*=.78+.1*g+.24*g2;base+=vec3(.16,.075,.014)*g2;}
 else if(k==8){base*=.9+.15*sin(st.x*19.)+.11*g2;}
 else if(k==9){base*=.89+.14*g2+.07*g;}
 else if(k==10){base*=1.13+.14*g2+.06*g;spec=.42;}
 vec3 light=vec3(.375,.381,.665);
 float key=max(0.,dot(n,normalize(vec3(-.69,.2,.91))));
 light+=key*vec3(.35,.46,.58)+max(0.,n.z)*vec3(.085,.062,.14);
 light+=vec3(.54,.107,.18)*max(0.,dot(n,normalize(vec3(.97,.1,.233))));
 light+=vec3(.49,.06,.65)*clamp((1.7-P.z)*.185,0.,1.)*(.91+.2*g2);
 light+=vec3(.15,.035,.1)*sin(P.y*.381+P.x*.42);
 if(dist<22.)light+=ptlight(P)*.62;
 if(k==10)light=light*vec3(1.34,.83,.66)+vec3(.09,.02,.1);
 vec3 col=light*base;
 col+=spec*vec3(.51,.68,.99)*pow(max(0.,dot(reflect(dir,n),normalize(vec3(-.28,.91,.36)))),9.);
 col+=spec*vec3(.37,.45,.69)*pow(max(0.,1.-abs(dot(n,dir))),3.);
 col+=emiss;
 if(k==13){col=C*(.88+.34*beat);}
 if(k==14){col=C*(.9+.3*beat);}
 if(k==15){col=C*(.79+.44*key);}
 vec3 rel=P-foot;
 float dd=dot(rel.xy*vec2(1.15,.85),rel.xy*vec2(1.15,.85));
 if(abs(n.z)>.57&&rel.z<.1&&rel.z>-4.0){
  col*=1.-(.62*exp(-dd*4.1)+.26*exp(-dd*1.4))*exp(-abs(rel.z)*.6);
 }
 float fog=1.-exp(-.009*max(0.,dist-6.)-.00014*dist*dist);
 vec3 atm=mix(fogc(dir),vec3(.33,.066,.60),smoothstep(-.03,.39,-dir.z));
 outC=vec4(mix(col,atm,fog),1.);
}
`;
export const sky = shared + `
uniform sampler2D nv;
float h(vec2 p){return fract(sin(dot(mod(p,4096.),vec2(57.34,131.73)))*4375.135);}
float nn(vec2 p){return texture(nv,p/256.).r;}
float fb(vec2 p){
 mat2 r=mat2(1.59,1.29,-1.29,1.59);
 float a=.5*nn(p);p=r*p;
 a+=.25*nn(p);p=r*p;
 a+=.125*nn(p);p=r*p;
 a+=.0625*nn(p);p=r*p;
 return a+.032*nn(p);
}
vec3 fogc(vec3 dir){
 return mix(vec3(.33,.22,.71),vec3(.10,.093,.37),smoothstep(-.125,.22,dir.z));
}

in vec2 uv;
out vec4 outC;
uniform sampler2D moon,cat;
uniform vec2 cel;
vec3 stars(vec2 p){
 vec2 a=floor(p);vec2 b=fract(p)-.5;
 float i=h(a);
 float m=smoothstep(.957,1.,i)*(.72+.28*sin(time*2.5+16.*i+float(a.x)));
 float r=length(b);
 return mix(vec3(.42,.51,1.0),vec3(1.,.85,.89),i)*(exp(-84.*r*r)+.05*exp(-5.*r))*m;
}
void main(){
 vec3 rd=normalize(vec3((uv.x-.5)*2.*res.x/res.y,(uv.y-.5)*2.,F)*V);
 float sy=asin(rd.z); float sx=atan(rd.x,rd.y);
 vec2 p=vec2(sx,sy);
 float yaw=cel.x;
 vec3 col;
 if(rd.z<-.018){
  float t=(-9.5-E.z)/rd.z;
  vec2 q=E.xy+rd.xy*t;
  vec2 s=q*vec2(.115,.058);s.y+=time*.29;
  float n=fb(s*.71);
  float d=fb(s*1.53+vec2(.27*time,-time*.36)+n*3.1);
  float f=sin(d*16.+n*9.+s.x*.66+time*.57);
  float rim=pow(.5+.5*f,7.);
  col=mix(vec3(.055,.016,.15),vec3(.6,.045,.93),smoothstep(-.76,.86,f));
  col+=rim*vec3(.36,.09,.16)*(.62+.27*beat+.54*n);
  col+=vec3(.77,.37,.53)*(1.-smoothstep(.024,.15,abs(n-d)+.001))*pow(.5+.5*sin(time*2.7+n*50.),3.);
  vec2 c=q*.45;vec2 j=floor(c); c=fract(c)-.5;
  float rad=.031+.19*h(j);
  col+=vec3(.98,.28,.59)*(1.-smoothstep(.012,.036,abs(length(c)-rad)))*step(.78,h(j+2.55));
  col=mix(col,fogc(rd),smoothstep(27.,124.,t)*.93);
 }else{
  float a=fb(p*vec2(3.2,6.)+vec2(time*.013,2.1));
  float n=fb(p*vec2(5.,9.)+a*3.6+vec2(1.,-.033*time));
  float b=pow(clamp((n-.27)*2.19,0.,1.),2.);
  col=mix(vec3(.087,.054,.286),vec3(.011,.005,.056),smoothstep(-.02,.68,sy));
  col+=b*mix(vec3(.13,.135,.62),vec3(.33,.12,.58),smoothstep(.15,.9,a))*(.45+a*.94);
  col+=stars(p*85.)*.72+stars(p*42.)*.88;
  col+=vec3(.13,.5,.62)*(.1+.42*a)*exp(-9.*abs(sy-.33-.12*sin(2.4*sx+.23*time+.15*a)))*pow(n,2.);
  vec2 mm=p-vec2(cel.x,.217+.025*sin(.38*time));
  mm.x*=.953;
  float r=length(mm);
  col+=vec3(.26,.26,.88)*exp(-r*7.7)*(1.09+b+.16*beat);
  vec2 mt=mat2(.991,.13,-.13,.991)*mm/(.245+.025*cos(.29*time))+.5;
  vec4 M=texture(moon,mt);
  col=mix(col,M.rgb*1.09+.025,M.a);
  vec2 cc=p-vec2(cel.y,.168+.018*cos(1.5*time));
  float w=.166+.085*smoothstep(520.,870.,foot.y);
  vec2 jt=cc/w+.5;
  vec4 J=texture(cat,jt);
  float jj=smoothstep(-3.,12.,foot.y);
  col+=jj*vec3(.41,.084,.2)*exp(-length(cc)*10.);
  col=mix(col,J.rgb*.94+vec3(.057,.017,.106),J.a*jj);
  col=mix(fogc(rd),col,smoothstep(-.026,.127,rd.z));
 }
 outC=vec4(col,1.);
}
`;
export const hero_f = shared + `
in vec3 P,N,C;in vec2 tex;
uniform sampler2D face;
out vec4 outC;
uniform vec4 lights[9];
void main(){
 vec3 n=normalize(N);
 vec3 dir=normalize(E-P);
 float v=max(dot(n,dir),.0);
 float rim=pow(max(0.,1.-v),3.45);
 vec3 base=tex.x>=0.?texture(face,tex).rgb:C;
 vec3 diff=vec3(.56,.57,.754)+vec3(.32,.336,.36)*dot(n,normalize(vec3(-.48,-.41,.84)))+vec3(.19,.17,.12)*v;
 vec3 ambient=vec3(.035,.02,.048);
 vec3 lit=base*diff+ambient;
 lit+=vec3(.43,.055,.34)*pow(max(0.,-n.z),2.)*(.18+base*.61);
 for(int i=0;i<9;i++){
  vec3 d=lights[i].xyz-P;
  float m=clamp(1.-dot(d,d)*.074,0.,1.);
  lit+=mix(vec3(.12,.62,.9),vec3(.93,.34,.11),step(.46,lights[i].w))*m*m*max(0.,dot(n,normalize(d))+.12)*(.03+.68*base);
 }
 lit+=rim*mix(vec3(.11,.87,1.12),vec3(1.,.14,.62),smoothstep(-.43,.57,n.x))*(.68+.21*beat);
 lit+=.054*pow(max(0.,dot(reflect(-dir,n),normalize(vec3(-.26,-.41,.91)))),26.);
 outC=vec4(lit,1.);
}
`;
export const gem_v = shared + `
in vec3 q,normal,center;
out vec3 c,N,P;
void main(){
 float a=time*2.52+center.y*.44;
 mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
 vec3 v=vec3(r*q.xy,q.z);
 v*=.94+.10*beat;
 P=center+v+vec3(0.,0.,.065*sin(a*1.63));
 N=vec3(r*normal.xy,normal.z);
 c=mix(vec3(.03,.64,1.3),vec3(.39,1.24,1.3),.55+.45*N.z);
 gl_Position=proj(P);
}
`;
export const gem_f = shared + `
in vec3 c,N,P;out vec4 outC;
void main(){
 vec3 n=normalize(N);float light=max(.0,dot(n,normalize(vec3(-.6,-.6,.7))));
 vec3 col=c*(.6+.62*light)+vec3(.73,.65,.38)*pow(light,5.);
 outC=vec4(col,1.);
}
`;
export const point_v = shared + `
in vec3 p;in float radius;in vec3 tint;in vec2 uv;
out vec2 st;out vec3 col;
void main(){
 vec3 toCam=normalize(E-p);
 vec3 pp=p+toCam*min(.32,radius*.38);
 vec2 size=uv*radius;
 vec3 side=vec3(size,0.)*V;
 gl_Position=proj(pp+side);st=uv;col=tint;
}
`;
export const point_f = shared + `
in vec2 st;in vec3 col;out vec4 outC;
void main(){
 float r=dot(st,st);
 outC=vec4(col*(.81*exp(-r*36.)+.25*exp(-r*5.)+.18*exp(-abs(st.y)*48.-abs(st.x)*3.9)),1.);
}
`;
export const snow_v = shared + `
in vec3 pos;in vec3 c;in vec2 uv;in float sz;
out vec2 st;out vec3 tint;
void main(){
 vec3 q=pos;
 q.x+=1.17*sin(time*.95+q.x*.2+q.y*.54)+.55*cos(time*.7+q.z);
 q.y+=.32*cos(time+q.x*.44);
 q.z=mod(q.z-time*(.6+.73*c.r),26.)-7.;
 float d=distance(q,E);
 vec2 size=uv*sz;
 size.y*=1.+.44*abs(sin(time*2.+q.x));
 vec3 v=q+vec3(size,0.)*V;
 gl_Position=proj(v);
 st=uv;tint=c*smoothstep(.57,2.1,d)*(1.-smoothstep(17.,45.,d))*(.55+.45*sin(q.y+time*2.7));
}
`;
export const snow_f = shared + `
in vec2 st;in vec3 tint;out vec4 outC;
void main(){
 vec2 d=abs(st);
 float f=.58*exp(-4.3*dot(d,d))+.93*max(0.,1.-(d.x+d.y)*2.)+.5*exp(-16.*min(d.x,d.y)-2.5*max(d.x,d.y));
 outC=vec4(tint*f,1.);
}
`;
export const tail_v = shared + `
in vec3 p;in vec3 c;in float k;out vec3 tint;out float f;
void main(){
 gl_Position=proj(p);
 tint=c;f=k;
}
`;
export const tail_f = shared + `
in vec3 tint;in float f;out vec4 outC;
void main(){outC=vec4(tint*pow(max(0.,1.-abs(f)),1.85),1.);}
`;
export const blur_f = shared + `
uniform sampler2D frm;
in vec2 uv;out vec4 outC;
void main(){
 vec3 sum=vec3(0.);
 for(int i=-1;i<2;++i)for(int j=-1;j<2;++j){
  vec3 c=texture(frm,uv+vec2(i,j)*1.46/res).rgb;
  float b=max(c.r,max(c.g,c.b));
  sum+=c*smoothstep(.75,1.10,b);
 }
 outC=vec4(sum*.11111,1.);
}
`;
export const post = shared + `
uniform sampler2D frm,bloom;
uniform float run,tick,damage;
in vec2 uv;out vec4 outC;
void main(){
 vec2 mid=vec2(.5,.53);vec2 off=uv-mid;
 vec2 p=uv;float r=dot(off,off);
 float a=max(0.,r-.068);
 vec2 dis=off*(.0028+.0015*beat)*r*3.;
 vec3 lit=texture(frm,p).rgb;
 lit.r=texture(frm,p+dis).r;
 lit.b=texture(frm,p-dis).b;
 if(r>.068){
  vec2 stepv=off*(a*.043*run);
  vec3 sm=lit;
  for(int j=1;j<=3;j++)sm+=texture(frm,p-stepv*float(j)).rgb;
  lit=mix(lit,sm/4.,smoothstep(.068,.34,r)*.82);
 }
 vec3 glow=textureLod(bloom,p,1.25).rgb*.25+textureLod(bloom,p,2.81).rgb*.31+textureLod(bloom,p,4.52).rgb*.25;
 lit+=glow*(.86+.25*beat);
 lit=mix(vec3(dot(lit,vec3(.29,.59,.12))),lit,1.115);
 lit=(lit-.21)*1.055+.213;
 lit+=.013*beat+.032*tick;
 lit=clamp(lit,0.,4.);
 lit=min(lit,vec3(.71))+.323*(1.-exp(-3.15*max(vec3(0.),lit-.71)));
 lit*=1.-.46*r;
 lit+=damage*r*vec3(1.59,-.34,-.16);
 lit+=(fract(52.982645*fract(dot(vec2(.06711056,.00583715),gl_FragCoord.xy+time*991.)))-.5)*.021;
 outC=vec4(lit,1.);
}
`;
