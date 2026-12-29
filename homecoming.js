// The lantern at the end of the storm. All times are in seconds.
function plate(src) {
  const image=new Image();
  image.src=src;
  return image;
}
const rooms=plate("cottage.jpg"), hug=plate("embrace.jpg");
const family=plate("reunion.png"), child=plate("bunny.png");
export const ready=Promise.all([rooms,hug,family,child].map(image=>image.decode()));
ready.catch(()=>{});
const steps=[
 [8,14,302,275],[326,30,295,262],[638,19,304,273],[953,3,298,247],
 [34,320,244,302],[344,321,244,300],[638,323,265,303],
 [346,935,247,316],[664,940,250,310]
];
const poses=[
 [96,2,240,411],[443,8,340,405],[839,44,391,362],
 [42,490,322,311],[443,470,335,287],[833,421,419,402],
 [24,829,389,421],[421,829,396,421],[837,828,410,421]
];
const limit=x=>Math.min(1,Math.max(0,x));
const smooth=x=>(x=limit(x),x*x*(3-2*x));
const jump=x=>4*limit(x)*(1-limit(x));
const random=i=>Math.abs(Math.sin(i*42.51+67)*2928.123)%1;
export function paint(c,t,lang){
  const sin=Math.sin;
  function light(x,y,r,a,color="#ffcc74"){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,"rgba(255,162,65,0)");
    c.save();c.globalCompositeOperation="screen";c.globalAlpha*=a;
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
  }
  function sprite(sheet,index,x,y,h,angle=0){
    const box=(sheet===child?steps:poses)[index],w=h*box[2]/box[3];
    c.save();c.translate(x,y);c.rotate(angle);
    c.drawImage(sheet,...box,-w/2,-h,w,h);c.restore();
  }
  function shadow(x,y,r){
    c.save();c.translate(x,y);c.scale(1,.15);
    const g=c.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,"#38142ca6");g.addColorStop(1,"#43143500");
    c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore();
  }
  function rain(strength){
    c.strokeStyle="rgba(189,218,255,"+strength+")";c.lineWidth=1.2;c.beginPath();
    for(let n=0;n<158;n++){
      const v=random(n),y=(random(n+30)*560+t*(370+v*478))%560-30;
      const x=random(n+68)*1140-y*.19;
      c.moveTo(x,y);c.lineTo(x-4*v,y+22*v);
    }
    c.stroke();
  }
  function sparkles(a){
    for(let i=0;i<55;i++){
      const x=(random(i)*1024+14*sin(t+i)),y=550-(random(i+12)*600+t*(12+i%11))%600;
      const r=1+random(i+123)*2;
      c.fillStyle="rgba(255,232,173,"+(a*(.44+.37*sin(t*2+i)))+")";
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
    }
  }
  function push(z,x,y){c.translate(x*(1-z),y*(1-z));c.scale(z,z)}
  c.save();
  if(t<5.15){
    push(1+.25*smooth((t-1.6)/2.65),610,320);
    c.drawImage(rooms,0,1,1254,624,0,0,1024,512);
    const opening=smooth((t-4.24)/.86);
    if(opening){
      // Recessed circular doorway, hinged on the right.
      c.save();c.beginPath();c.ellipse(691,275,130,132,0,0,Math.PI*2);c.clip();
      c.fillStyle="#ffda8f";c.fillRect(539,135,300,270);
      light(648,289,150,.96,"#fffad9");
      c.translate(821,0);c.scale(Math.cos(opening*1.51),1);c.translate(-821,0);
      c.drawImage(rooms,0,1,1254,624,0,0,1024,512);c.restore();
      light(653,302,260,opening);
    }
    const run=limit(t/2.65),stride=run*5%1;
    const hit=[3,3.48,3.69].reduce((a,k)=>a+Math.max(0,1-Math.abs(t-k)/.105),0);
    const x=-41+582*(1-(1-run)**1.45)+10*hit-34*opening;
    const ground=478-28*smooth(t/1.5)-53*smooth((t-1.75)/.77);
    const pose=t<2.65?[1,2,3,0][Math.floor(stride*4)]:t<2.88?7:t<3.92?(hit>.38?6:5):8;
    const height=[169,149,161,148,178,183,188,185,186][pose];
    shadow(x,ground,105);
    sprite(child,pose,x,ground+3-35*jump(stride)-6*hit,height,.035*sin(12*t)*Number(t<2.65));
    if(hit)light(606,291,34,hit*.78);
    rain(.33*(1-opening));
    light(696,225,104,.26+.06*sin(t*5));
    light(492,225,64,.46+.08*sin(t*4));
  }else if(t<11.08){
    const run=limit((t-6.48)/2.4),lift=jump((t-8.29)/.6);
    push(1+.15*smooth((t-7)/3.9),536,258);
    c.drawImage(rooms,0,629,1254,623,0,0,1024,512);
    c.save();c.beginPath();c.arc(188,160,93,0,Math.PI*2);c.clip();rain(.31*(1-smooth((t-7)/4)));c.restore();
    light(763,261,224,.48+.06*sin(9*t)+.04*sin(26*t));
    light(542,68,54,.4+.2*sin(3*t));
    if(t<8.9){
      const kneel=smooth((t-5.95)/1.33);
      const mx=715-kneel*40;
      shadow(mx,446,205);
      sprite(family,t<6.07?0:t<6.97?1:2,mx,449,382-89*kneel+2*sin(t*5),-.018*sin(t*4));
      const x=119+386*(run**1.25);
      const stride=run*4%1;
      shadow(x,447,94);
      if(t<6.48) sprite(child,4,x,449,182+2*sin(t*5));
      else sprite(family,t>8.29?4:3,x,450-(t<8.29?32*jump(stride):95*lift+48*smooth((t-8.29)/.6)),t>8.29?158:177,.055*sin(t*11));
    }else{
      const catchTime=t-8.9;
      const rock=.035*sin(catchTime*4)*Math.exp(-catchTime*.8);
      const x=601+22*jump(catchTime/.67)-20*smooth(catchTime/.95);
      shadow(x,446,231);
      sprite(family,catchTime<.53?5:catchTime<1.48?6:8,x,449,322+21*jump(catchTime/.53)+3*sin(t*5),rock);
      light(551,317,105,.28*jump(catchTime/1.6));
    }
    sparkles(.62);
  }else{
    const u=t-11.08;
    push(1+.073*smooth(u/4.7),455,246);
    const panel=u<1.38?0:u<2.61?1:2;
    c.drawImage(hug,0,512*panel+2,1024,507,0,0,1024,512);
    light(984,281,276,.35+.06*sin(11*t)+.025*sin(19*t));
    if(panel===2)light(575,111,17,.89*jump((u-2.72)/1.64),"#fffce8");
    sparkles(.56);
  }
  c.restore();
  const fade=1-smooth(t/.32)+smooth((t-15.4)/.6);
  c.fillStyle="rgba(255,232,175,"+(1-smooth(Math.abs(t-5.15)/.53)+.35*(1-smooth(Math.abs(t-11.08)/.28)))+")";
  c.fillRect(0,0,1024,512);
  c.fillStyle="rgba(29,18,44,"+fade+")";c.fillRect(0,0,1024,512);
}
