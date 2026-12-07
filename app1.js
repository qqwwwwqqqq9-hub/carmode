const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const LS={get(k,f){try{const v=localStorage.getItem('cm_'+k);return v?JSON.parse(v):f}catch(e){return f}},set(k,v){try{localStorage.setItem('cm_'+k,JSON.stringify(v))}catch(e){}}};
let S=Object.assign({car:'تويوتا كامري 2025',speedLimit:120,tempMax:105,voltMin:11.8,fuelMin:12,oilMax:130,scanHours:5,voice:1,method:'uae',lat:25.2048,lng:55.2708,lock:1},LS.get('s',{}));
const save=()=>LS.set('s',S);
const d={speed:null,rpm:null,temp:null,volt:null,fuel:null,oil:null,intake:null,throttle:null,load:null,ambient:null,dist:null,runtime:null};
let mode='none',gpsSpeed=null;
const curSpeed=()=>d.speed??gpsSpeed;
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2500)}
function locked(){if(S.lock&&(curSpeed()||0)>5){toast('🔒 مقفل أثناء القيادة');return true}return false}

/* ---------- صوت وتنبيهات ---------- */
let AC;function beep(n=3,f=880){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();let t=AC.currentTime;for(let i=0;i<n;i++){const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;o.connect(g);g.connect(AC.destination);g.gain.setValueAtTime(.35,t);o.start(t);o.stop(t+.25);t+=.4}}catch(e){}}
function speak(t){if(!S.voice)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='ar-SA';u.rate=.95;speechSynthesis.speak(u)}catch(e){}}
const cool={};
function fire(key,title,sub,speakIt=true,ms=45000,color){const n=Date.now();if(cool[key]&&n-cool[key]<ms)return;cool[key]=n;
  $('#aT').textContent=title;$('#aS').textContent=sub||'';const a=$('#alert');a.style.background=color||'#b91c1c';a.classList.add('on');beep();if(speakIt)speak(title);
  clearTimeout(fire.t);fire.t=setTimeout(()=>a.classList.remove('on'),9000)}
$('#alert').onclick=()=>$('#alert').classList.remove('on');
function checkAlerts(){
  if(d.temp!=null&&d.temp>S.tempMax)fire('temp','حرارة المحرك مرتفعة جداً',`${Math.round(d.temp)} درجة. توقف في مكان آمن وأطفئ المحرك`);
  if(d.oil!=null&&d.oil>S.oilMax)fire('oil','حرارة الزيت مرتفعة',`${Math.round(d.oil)} درجة`);
  if(d.volt!=null&&d.volt<S.voltMin&&d.volt>0)fire('volt','البطارية ضعيفة',`${d.volt.toFixed(1)} فولت`);
  if(d.fuel!=null&&d.fuel<S.fuelMin)fire('fuel','الوقود قارب على النفاد',`المتبقي ${Math.round(d.fuel)}%`,true,300000,'#b45309');
  const sp=curSpeed();if(sp!=null&&sp>S.speedLimit)fire('spd','تجاوزت السرعة المحددة',`${Math.round(sp)} كم/س`,true,30000,'#b45309');
}

/* ---------- عداد السرعة ---------- */
(function(){let h='';for(let v=0;v<=240;v+=10){const a=(135+v/240*270)*Math.PI/180,big=v%20===0,r1=big?100:106,r2=114;
  h+=`<line x1="${150+r1*Math.cos(a)}" y1="${150+r1*Math.sin(a)}" x2="${150+r2*Math.cos(a)}" y2="${150+r2*Math.sin(a)}" stroke="${big?'#9fb0d6':'#3a4768'}" stroke-width="${big?2:1}"/>`;
  if(big&&v%40===0){const rl=86;h+=`<text x="${150+rl*Math.cos(a)}" y="${150+rl*Math.sin(a)+4}" fill="#9fb0d6" font-size="11" text-anchor="middle">${v}</text>`}}
  $('#ticks').innerHTML=h})();
function drawSpeed(){const v=curSpeed(),p=Math.min(1,(v||0)/240),over=v!=null&&v>S.speedLimit;
  $('#spdArc').setAttribute('stroke-dasharray',`${p*565.5} 754`);$('#spdArc').setAttribute('stroke',over?'#ef4444':'url(#gr)');
  $('#needle').style.transform=`rotate(${135+p*270}deg)`;
  const n=$('#spdNum');n.textContent=v==null?'--':Math.round(v);n.classList.toggle('over',over);
  $('#limV').textContent=S.speedLimit;$('#limit').classList.toggle('over',over)}
$('#limit').onclick=()=>{if(locked())return;const v=prompt('حد السرعة (كم/س):',S.speedLimit);if(v&&+v>0){S.speedLimit=+v;save();drawSpeed();buildSettings()}};

/* ---------- الرحلة ---------- */
let trip=LS.get('trip',{km:0,sec:0,max:0,sum:0});
function tripTick(){const v=curSpeed();if(v!=null&&v>1){trip.km+=v/3600;trip.sec++;trip.max=Math.max(trip.max,v)}
  const h=Math.floor(trip.sec/3600),m=Math.floor(trip.sec%3600/60);
  $('#tKm').textContent=trip.km.toFixed(1);$('#tTime').textContent=h+':'+String(m).padStart(2,'0');
  $('#tAvg').textContent=trip.sec?Math.round(trip.km/(trip.sec/3600)):0;$('#tMax').textContent=Math.round(trip.max);
  if(trip.sec%10===0)LS.set('trip',trip)}
$('#tReset').onclick=()=>{if(locked())return;if(confirm('تصفير الرحلة؟')){trip={km:0,sec:0,max:0,sum:0};LS.set('trip',trip);tripTick()}};

/* ---------- عرض القراءات ---------- */
const LIVE=[['speed','السرعة','كم/س'],['rpm','دورات المحرك','rpm'],['temp','حرارة المحرك','°م'],['volt','جهد البطارية','فولت'],['fuel','الوقود','%'],['oil','حرارة الزيت','°م'],['intake','حرارة الهواء الداخل','°م'],['throttle','الخانق','%'],['load','حمل المحرك','%'],['ambient','حرارة الجو','°م'],['dist','المسافة منذ مسح الأعطال','كم'],['runtime','منذ تشغيل المحرك','دقيقة']];
$('#live').innerHTML=LIVE.map(([k,l,u])=>`<div class="gauge" data-g="${k}"><div class="l">${l}</div><div class="v"><span data-k="${k}">--</span><span class="u">${u}</span></div></div>`).join('');
function isBad(k,v){return v!=null&&((k==='temp'&&v>S.tempMax)||(k==='volt'&&v<S.voltMin&&v>0)||(k==='fuel'&&v<S.fuelMin)||(k==='oil'&&v>S.oilMax)||(k==='speed'&&v>S.speedLimit)||(k==='rpm'&&v>6500))}
function render(){
  for(const k in d){const v=k==='speed'?curSpeed():d[k];const t=v==null?'--':(k==='volt'?v.toFixed(1):Math.round(v));$$(`[data-k="${k}"]`).forEach(e=>e.textContent=t);
    $$(`[data-g="${k}"]`).forEach(g=>{g.classList.remove('warn','bad');if(v==null)return;
      if(isBad(k,v))g.classList.add('bad');else if(k==='temp'&&v>S.tempMax-10)g.classList.add('warn');
      const b=g.dataset.bar;if(b){const [lo,hi]=b.split(',').map(Number);g.querySelector('.bar i').style.width=Math.max(0,Math.min(100,(v-lo)/(hi-lo)*100))+'%'}})}
  drawSpeed();
  const c=$('#chip');c.className='chip'+(mode==='obd'?' ok':mode==='sim'?' sim':'');
  c.textContent=mode==='obd'?'متصل بالسيارة':mode==='sim'?'وضع تجريبي':'غير متصل';
  $('#connBar').hidden=mode!=='none';
  $('#connTxt').textContent=connecting?'جاري الاتصال بالسيارة...':'غير متصل بالسيارة';
  $('#gpsNote').textContent=(d.speed==null&&gpsSpeed!=null)?'السرعة من GPS الجهاز (بدون OBD)':'';
}

/* ---------- OBD عبر Web Bluetooth ---------- */
const SERVICES=[0xfff0,0xffe0,0x18f0,0xfff1,0xffe1,'e7810a71-73ae-499d-8c15-faa9aef0c3f2','0000fff0-0000-1000-8000-00805f9b34fb','0000ffe0-0000-1000-8000-00805f9b34fb','49535343-fe7d-4ae5-8fa9-9fafd205e455'];
let dev,server,wch,nch,buf='',pending=null,run=false,loopN=0,connecting=false,wantScan=false,welcomed=false;
const PIDS={'0C':['rpm',b=>(b[0]*256+b[1])/4],'0D':['speed',b=>b[0]],'05':['temp',b=>b[0]-40],'42':['volt',b=>(b[0]*256+b[1])/1000],'2F':['fuel',b=>b[0]*100/255],'5C':['oil',b=>b[0]-40],'0F':['intake',b=>b[0]-40],'11':['throttle',b=>b[0]*100/255],'04':['load',b=>b[0]*100/255],'46':['ambient',b=>b[0]-40],'31':['dist',b=>b[0]*256+b[1]],'1F':['runtime',b=>(b[0]*256+b[1])/60]};
const FAST=['0C','0D','05','42'],SLOW=['2F','5C','0F','11','04','46','31','1F'];
const log=t=>$('#connLog').textContent=t;
const dec=new TextDecoder(),enc=new TextEncoder();
function onText(s){buf+=s;if(buf.includes('>')&&pending){clearTimeout(pending.t);const p=pending;pending=null;p.res(buf)}}
function onData(e){onText(dec.decode(e.target.value))}
let serPort=null,serWriter=null,serReader=null;
function send(cmd,to=3500){return new Promise(res=>{buf='';pending={res,t:setTimeout(()=>{pending=null;res(buf)},to)};const data=enc.encode(cmd+'\r');
  if(serWriter){serWriter.write(data).catch(()=>{});return}
  const p=wch.properties.writeWithoutResponse?wch.writeValueWithoutResponse(data):wch.writeValue(data);p.catch(()=>{})})}
function bytesOf(resp,pid){const c=resp.replace(/[\r\n>\s]/g,'').toUpperCase();const i=c.indexOf('41'+pid);if(i<0)return null;const h=c.slice(i+4).match(/../g);return h?h.map(x=>parseInt(x,16)):null}

async function pickDevice(){
  if(!navigator.bluetooth){toast('المتصفح لا يدعم البلوتوث. استخدم كروم على أندرويد');return}
  try{stopSim();log('اختر القطعة من القائمة...');const x=await navigator.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:SERVICES});await openDevice(x)}
  catch(e){log('فشل الاتصال: '+(e.message||e));render()}
}
