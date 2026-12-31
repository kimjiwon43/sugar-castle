// Original painted plates and character exposure sheet. Coordinates in 1024×512.
const sky=new Image(), actor=new Image();
sky.src="dream.jpg";
actor.src="bunny.png";
export const ready=Promise.all([sky.decode(),actor.decode()]);
ready.catch(()=>{}); // playback can fall back to captions
const poses=[
 [8,14,302,275],[326,30,295,262],[638,19,304,273],[953,3,298,247],
 [34,320,244,302],[344,321,244,300],[638,323,265,303],[946,305,273,285],
 [25,636,264,291],[317,632,273,275],[626,679,303,248],[942,679,301,245],
 [28,936,238,315],[346,935,247,316],[664,940,250,310],[990,938,241,306]
];
const clamp=x=>Math.max(0,Math.min(1,x));
function ease(x){x=clamp(x);return x*x*(3-2*x)}
const rand=i=>Math.abs(Math.sin(i*328.31+7.1)*4563.53)%1;
const arc=t=>4*clamp(t)*(1-clamp(t));
export function paint(c,t,lang){
 const scene=t<5.1?0:t<10.4?1:2;
 c.save();
 c.imageSmoothingQuality="high";
 function glow(x,y,r,col,a=1){
   const g=c.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,col);g.addColorStop(1,"rgba(255,173,86,0)");
   c.save();c.globalAlpha*=a;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
 }
 function star(x,y,r,a,angle=0){
   c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=a;
   c.beginPath();
   for(let j=0;j<10;j++){
     const v=j*Math.PI/5-Math.PI/2, d=j%2?r*.48:r;
     c.lineTo(d*Math.cos(v),d*Math.sin(v));
   }
   c.closePath();c.fillStyle="#ffc15e";c.fill();c.strokeStyle="#fff8c0";c.lineWidth=r*.09;c.stroke();
   c.scale(.63,.63);c.fillStyle="#fffde2";c.fill();c.restore();
 }
 function bunny(id,x,y,h,ground){
   const frame=poses[id],w=h*frame[2]/frame[3];
   c.save();c.fillStyle="rgba(73,36,89,.3)";c.beginPath();c.ellipse(x,ground,w*.28,10,0,0,Math.PI*2);c.fill();
   c.drawImage(actor,...frame,x-w/2,y-h,w,h);c.restore();
 }
 const shake=arc((t-6.82)/.62);
 const z=scene===0?1+.095*ease(t/4):scene===1?1.05-.045*ease((t-5.1)/3):1+.06*ease((t-10.4)/5);
 c.translate((1-z)*425+shake*Math.sin(89*t)*5,(1-z)*275+shake*Math.sin(57*t)*4);c.scale(z,z);
 c.drawImage(sky,0,scene*512+2,1024,507,0,0,1024,512);
 if(!scene){
   const run=clamp(t/1.9),stride=(run*3)%1,jump=arc((t-3.12)/.87);
   const id=t<1.9?[1,2,3,0][Math.floor(stride*4)]:t<2.46?4:t<2.83?5:t<3.12?6:t<3.91?7:t<4.12?1:t<4.62?4:8;
   const x=-82+350*ease(run)+jump*44;
   bunny(id,x,481-54*arc(stride)-jump*110,[233,205,236,222,273,275,281,270,262][id],474);
   const sx=690-262*ease(t/2.7)+120*ease((t-3.55)/1.2),sy=77+108*ease(t/2.4)+14*Math.sin(t*4)-97*ease((t-3.5)/1.2);
   glow(sx,sy,104,"#fffdb8");star(sx,sy,38+5*Math.cos(t*5),1,.27*Math.sin(t*3));
   for(let i=0;i<62;i++)star((rand(i)*1024+t*14)%1024,(rand(i+66)*520+520-t*22)%520,1+rand(i+97)*4,.5+.48*Math.sin(t*3+i));
   c.fillStyle="rgba(25,28,85,"+ease((t-4.25)/.85)*.7+")";c.fillRect(0,0,1024,512);
 }else if(scene===1){
   const u=t-5.1;
   for(let i=0;i<19;i++){
     const k=i/18,fall=Math.max(0,u-1.7-Math.abs(i-9)*.086-rand(i)*.2);
     const x=388+k*370+fall*(i-9)*10,y=365-k*143-32*Math.sin(Math.PI*k)+fall*fall*675;
     c.save();c.translate(x,y);c.rotate(-.29+fall*(i%2?3:-3));
     c.fillStyle="#a9628b";c.fillRect(-13,0,27,32);
     c.fillStyle="#f59caf";c.fillRect(-13,0,26,20);
     c.fillStyle="#ffe8e3";c.beginPath();c.roundRect(-14,-6,29,16,6);c.fill();
     c.fillRect(-8,5,5,4+13*rand(i));c.restore();
   }
   for(let i=0;i<52;i++){
     const d=u-1.74-rand(i)*.9;if(d<0)continue;
     const x=574+(rand(i+11)-.5)*(210+360*d),y=260-160*rand(i+45)*d+440*d*d;
     c.fillStyle=i%2?"#ffe4da":"#eb8caa";c.fillRect(x,y,4+i%8,6+i%6);
   }
   const hop=arc((u-1.65)/.68);
   const id=u<.52?4:u<1.65?8:u<2.31?9:u<3.36?10:u<4.25?11:12;
   bunny(id,285-94*ease((u-1.65)/.68),390-80*hop, [252,252,240,219,216,262][[4,8,9,10,11,12].indexOf(id)],388);
 }else{
   const u=t-10.4;
   const h=ease((u-2.77)/2.7);
   for(let j=16;j>=0;j--){
     const k=j/16,a=ease((u-1.38-(16-j)*.13)/.51);
     if(!a)continue;
     const x=448+368*k+28*Math.sin(k*6),y=443-85*k+43*Math.sin(k*3.5)+(1-a)*34;
     c.save();c.globalAlpha=a;
     glow(x,y,55,"#ffd677",.7);
     c.fillStyle="#de8c56";c.fillRect(x-20,y,42,11);
     c.fillStyle="#fff4be";c.fillRect(x-20,y-2,42,5);
     star(x,y-6-50*a,5,1-a*.74);c.restore();
   }
   glow(888,297,128,"#ffd993",.4+.25*Math.sin(4*u));
   const id=u<.56?12:u<1.18?13:u<2.77?14:Math.floor((u-2.77)*6)%2?14:15;
   bunny(id,217+h*268,463-11*Math.abs(Math.sin(h*24))-h*16,268-69*h,453-h*12);
   for(let i=0;i<37;i++)star(468+rand(i)*500,430-rand(i+40)*280-u*12,2+rand(i+6)*3,ease((u-1)/2)*(.5+.48*Math.sin(i+u*3)));
 }
 const rain=ease((t-4.55)/1.04)*(1-ease((t-10.48)/3.1));
 if(rain){
   c.strokeStyle="rgba(211,232,255,"+(.48*rain)+")";
   c.beginPath();
   for(let i=0;i<340;i++){
     const v=rand(i+482),y=((t*(580+v*680)+rand(i)*590)%590)-55,x=((rand(i+8)*1260+1260-y*.35)%1260)-76;
     c.moveTo(x,y);c.lineTo(x-3-9*v,y+8+26*v);
   }c.lineWidth=1.5;c.stroke();
 }
 c.restore();
 const flash=Math.max(arc((t-5.01)/.25),arc((t-6.7)/.27));
 const fade=1-ease(t/.32)+ease((t-15.53)/.47)+.86*(1-ease(Math.abs(t-10.4)/.36));
 c.fillStyle="rgba(248,239,255,"+flash*.62+")";c.fillRect(0,0,1024,512);
 c.fillStyle="rgba(22,17,51,"+fade+")";c.fillRect(0,0,1024,512);
}
