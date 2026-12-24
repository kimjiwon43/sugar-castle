// 모든 게임이 쓰는 익명 플레이 지표. 쓰는 법과 표준 기록은 studio/metrics/README.md.
// 토큰(key)이 비어 있으면 아무것도 보내지 않는다. 일반 <script>와 번들러(import './metrics.js') 양쪽에서 동작한다.
globalThis.createMetrics=config=>{
 'use strict';
 const {game,key='',version='',url='https://eu.i.posthog.com/batch/',native,test=false}=config;
 if(!/^[a-z0-9-]+$/.test(game||''))throw Error('metrics: game id');
 if(key.startsWith('phx_'))throw Error('metrics: phx_ is a private key, use the phc_ project token');
 const box=game+'.metrics',MOST=300,BATCH=50,session=Math.random().toString(36).slice(2,10);
 const lang=config.lang||(()=>document.documentElement.lang||navigator.language),muted=config.muted||(()=>false);
 const host=location.hostname,local=/^(localhost|127\.|\[::1\]|$)/.test(host);
 const edition=config.edition||(native?'app':/itch\.(io|zone)$/.test(host)?'itch':'web');
 const ready=!!key&&(!local||!!native||test)&&!/[?&]qa\b/.test(location.search);
 // 유럽 시간대와 추적 거부 브라우저는 이용자가 켤 때만 보낸다.
 const shy=()=>{try{return navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||/^(Europe\/|Atlantic\/(Reyk|Can|Mad|Azo|Far))/.test(Intl.DateTimeFormat().resolvedOptions().timeZone)}catch{return true}};
 const uuid=()=>{const b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;const h=[...b].map(n=>n.toString(16).padStart(2,'0')).join('');return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-')};
 let data={},sending=false,seen=Date.now(),run=null,asked=0;const answers={};
 if(ready){try{data=JSON.parse(localStorage.getItem(box))||{}}catch{}if(!Array.isArray(data.queue))data.queue=[]}
 const keep=()=>{try{localStorage.setItem(box,JSON.stringify(data))}catch{}};
 const on=()=>ready&&(data.on??!shy());
 function log(event,props={}){
   try{
     if(!on()||muted())return;
     const now=Date.now();data.id??=uuid();data.first??=now;
     data.queue.push({event,uuid:uuid(),timestamp:new Date(now).toISOString(),properties:{...props,distinct_id:data.id,$process_person_profile:false,$geoip_disable:true,game,session,edition,version,lang:lang(),day:Math.floor((now-data.first)/864e5)}});
     if(data.queue.length>MOST)data.queue.splice(0,data.queue.length-MOST);
     keep();if(data.queue.length>=20)flush()
   }catch{} // 지표 때문에 게임이 멈추면 안 된다
 }
 // 인터넷이 막힌 앱은 native.send(번호, 본문)로 대신 보내고 answer(번호, 상태)로 답한다. 0은 끊김.
 const post=body=>native?new Promise(done=>{const n=++asked;answers[n]=done;try{native.send(n,body)}catch{answer(n,0)}})
   :fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true}).then(r=>r.status,()=>0);
 function answer(n,status){const done=answers[n];delete answers[n];done?.(status)}
 async function flush(){
   if(sending||!on()||!data.queue.length)return;
   sending=true;const part=data.queue.slice(0,BATCH),ids=new Set(part.map(e=>e.uuid));let status=0;
   try{status=await post(JSON.stringify({api_key:key,batch:part}))}catch{}
   sending=false;
   // 끊겼거나 서버가 바쁘면 남겨 두고, 거절된 묶음은 다시 보내도 거절되니 버린다.
   if(status>=200&&status<500&&status!==429&&status!==408){data.queue=data.queue.filter(e=>!ids.has(e.uuid));keep()}
 }
 function choose(yes){data.on=yes;if(!yes){data.queue=[];delete data.id;delete data.first}keep();if(yes)log('app_open',{again:true})}
 // 한 판: start(단계) → end('win' | 'lose' | 'quit', {why, score}). 시간은 스스로 잰다.
 function start(level,props={}){run={level,at:Date.now()};log('run_start',{level,...props})}
 function end(result,props={}){if(!run)return;const r=run;run=null;log('run_end',{level:r.level,result,secs:Math.round((Date.now()-r.at)/1000),...props})}
 if(ready){
   setInterval(flush,30e3);
   document.addEventListener('visibilitychange',()=>{
     if(!document.hidden){seen=Date.now();return}
     log('play_time',{secs:Math.round((Date.now()-seen)/1000)});flush()
   });
   log('app_open',{fresh:!data.first})
 }
 return {log,start,end,flush,answer,choose,get ready(){return ready},get on(){return on()}};
};
