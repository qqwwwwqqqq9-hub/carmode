/* ---------- GPS ---------- */
function startGPS(){if(!navigator.geolocation)return;navigator.geolocation.watchPosition(p=>{gpsSpeed=p.coords.speed!=null?p.coords.speed*3.6:null;render()},()=>{},{enableHighAccuracy:true,maximumAge:2000})}

/* ---------- الصلاة ---------- */
const METHODS={uae:['الإمارات (18.2° / 18.2°)',18.2,18.2],umm:['أم القرى (18.5° / 90 دقيقة)',18.5,'90'],mwl:['رابطة العالم الإسلامي (18° / 17°)',18,17],egypt:['الهيئة المصرية (19.5° / 17.5°)',19.5,17.5],kuwait:['الكويت (18° / 17.5°)',18,17.5]};
const PN={fajr:'الفجر',sunrise:'الشروق',dhuhr:'الظهر',asr:'العصر',maghrib:'المغرب',isha:'العشاء'};
function prayerTimes(date){
  const [,fa,ia]=METHODS[S.method]||METHODS.uae,R=Math.PI/180,G=180/Math.PI,lat=S.lat,lng=S.lng;
  const y=date.getFullYear(),m=date.getMonth(),dd=date.getDate();
  const jd=Date.UTC(y,m,dd,12)/86400000+2440587.5,D=jd-2451545.0;
  const g=(357.529+.98560028*D)%360,q=(280.459+.98564736*D)%360;
  const L=(q+1.915*Math.sin(g*R)+.02*Math.sin(2*g*R))%360,e=23.439-3.6e-7*D;
  let RA=Math.atan2(Math.cos(e*R)*Math.sin(L*R),Math.cos(L*R))*G/15;RA=((RA%24)+24)%24;
  const dec=Math.asin(Math.sin(e*R)*Math.sin(L*R))*G;
  let eq=q/15-RA;eq=(((eq+12)%24)+24)%24-12;
  const tz=-date.getTimezoneOffset()/60,noon=12+tz-lng/15-eq;
  const T=a=>{const c=(-Math.sin(a*R)-Math.sin(dec*R)*Math.sin(lat*R))/(Math.cos(dec*R)*Math.cos(lat*R));return(c>1||c<-1)?NaN:Math.acos(c)*G/15};
  const asrA=-Math.atan(1/(1+Math.tan(Math.abs(lat-dec)*R)))*G,mag=noon+T(.833);
  const h={fajr:noon-T(fa),sunrise:noon-T(.833),dhuhr:noon+1/60,asr:noon+T(asrA),maghrib:mag,isha:ia==='90'?mag+1.5:noon+T(ia)};
  const base=new Date(y,m,dd).getTime(),o={};for(const k in h)o[k]=new Date(base+Math.round(h[k]*60)*60000);return o}
const f2=n=>String(n).padStart(2,'0'),hm=t=>f2(t.getHours())+':'+f2(t.getMinutes());
function nextPrayer(){const now=new Date(),t=prayerTimes(now);for(const k of['fajr','dhuhr','asr','maghrib','isha'])if(t[k]>now)return[k,t[k]];const tm=prayerTimes(new Date(now.getTime()+864e5));return['fajr',tm.fajr]}
function renderPrayer(){const t=prayerTimes(new Date()),[nk]=nextPrayer();
  $('#plist').innerHTML=Object.keys(PN).map(k=>`<div class="pt ${k===nk?'next':''}"><span>${PN[k]}</span><span>${hm(t[k])}</span></div>`).join('');
  $('#locTxt').textContent=`الموقع: ${(+S.lat).toFixed(3)}, ${(+S.lng).toFixed(3)}`}
$('#method').innerHTML=Object.entries(METHODS).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('');
$('#method').value=S.method;$('#method').onchange=e=>{S.method=e.target.value;save();renderPrayer()};
$('#bLoc').onclick=()=>{if(!navigator.geolocation)return toast('الموقع غير مدعوم');navigator.geolocation.getCurrentPosition(p=>{S.lat=p.coords.latitude;S.lng=p.coords.longitude;save();renderPrayer();toast('تم تحديد الموقع')},()=>toast('تعذر تحديد الموقع، فعّل الإذن'),{enableHighAccuracy:true,timeout:15000})};
const fired=new Set();
function prayerTick(){const now=new Date(),t=prayerTimes(now),[nk,nt]=nextPrayer();
  const diff=Math.max(0,nt-now),h=Math.floor(diff/36e5),m=Math.floor(diff%36e5/6e4);
  $('#nextp').textContent=`${PN[nk]} ${hm(nt)} · بعد ${h?h+'س ':''}${m}د`;
  for(const k of['fajr','dhuhr','asr','maghrib','isha']){const key=now.toDateString()+k;if(now>=t[k]&&now-t[k]<60000&&!fired.has(key)){fired.add(key);fire('p'+k,`حان الآن موعد صلاة ${PN[k]}`,'',true,1000,'#0f766e')}}}

/* ---------- الوجهات ---------- */
let dests=LS.get('dests',[{n:'البيت',q:''},{n:'العمل',q:''}]);const enc2=encodeURIComponent;
function renderDests(){$('#dests').innerHTML=dests.map((x,i)=>`<div class="item"><span class="ico">${i===0?'🏠':i===1?'🏢':'📍'}</span><div class="t"><b>${x.n}</b><span class="mut">${x.q||'اضغط ✏️ لتحديد العنوان'}</span></div>${x.q?`<button onclick="go('g',${i})">🗺️</button><button onclick="go('w',${i})">🚙</button>`:''}<button onclick="editDest(${i})">✏️</button>${i>1?`<button onclick="delDest(${i})">✕</button>`:''}</div>`).join('')}
window.go=(t,i)=>{const q=enc2(dests[i].q);window.open(t==='g'?`https://www.google.com/maps/dir/?api=1&destination=${q}&travelmode=driving`:`https://waze.com/ul?q=${q}&navigate=yes`,'_blank')};
window.editDest=i=>{if(locked())return;const q=prompt('اكتب العنوان أو اسم المكان لـ '+dests[i].n,dests[i].q||'');if(q!==null){dests[i].q=q.trim();LS.set('dests',dests);renderDests()}};
window.delDest=i=>{if(locked())return;dests.splice(i,1);LS.set('dests',dests);renderDests()};
$('#addDest').onclick=()=>{if(locked())return;const n=prompt('اسم الوجهة؟');if(!n)return;const q=prompt('العنوان أو اسم المكان؟');if(!q)return;dests.push({n,q});LS.set('dests',dests);renderDests()};
$('#qgo').onclick=()=>{const v=$('#q').value.trim();if(v)window.open('https://www.google.com/maps/search/?api=1&query='+enc2(v),'_blank')};
$('#q').onkeydown=e=>{if(e.key==='Enter')$('#qgo').click()};

/* ---------- التذكيرات ---------- */
let rems=LS.get('rems',[]);
function renderRems(){const today=new Date();today.setHours(0,0,0,0);
  const arr=rems.map((r,i)=>({...r,i,days:Math.ceil((new Date(r.date)-today)/864e5)})).sort((a,b)=>a.days-b.days);
  const cls=x=>x.days<0?'bad':x.days<=30?'warn':'ok',txt=x=>x.days<0?`منتهي منذ ${-x.days} يوم`:x.days===0?'اليوم':`باقي ${x.days} يوم`;
  $('#rlist').innerHTML=arr.length?arr.map(x=>`<div class="item"><div class="t"><b>${x.name}</b><span class="mut">${x.date}</span></div><span class="badge ${cls(x)}">${txt(x)}</span><button onclick="delRem(${x.i})">✕</button></div>`).join(''):'<div class="mut">لا توجد تذكيرات.</div>';
  const soon=arr.filter(x=>x.days<=30);
  $('#remHome').innerHTML=soon.map(x=>`<div class="item"><span class="ico">🔔</span><div class="t"><b>${x.name}</b></div><span class="badge ${cls(x)}">${txt(x)}</span></div>`).join('');
  soon.filter(x=>x.days<=7).forEach(x=>fire('r'+x.i,`تذكير: ${x.name}`,txt(x),true,6*36e5,'#b45309'))}
window.delRem=i=>{if(locked())return;rems.splice(i,1);LS.set('rems',rems);renderRems()};
$('#rAdd').onclick=()=>{if(locked())return;const date=$('#rdate').value;if(!date)return toast('اختر التاريخ');let name=$('#rname').value;if(name==='أخرى')name=prompt('اسم التذكير؟')||'تذكير';rems.push({name,date});LS.set('rems',rems);renderRems()};

/* ---------- الإعدادات ---------- */
const FORM=[['car','اسم السيارة','text'],['speedLimit','حد السرعة (كم/س)','number'],['tempMax','تنبيه حرارة المحرك (°م)','number'],['oilMax','تنبيه حرارة الزيت (°م)','number'],['voltMin','تنبيه البطارية أقل من (فولت)','number'],['fuelMin','تنبيه الوقود أقل من (%)','number'],['scanHours','الفحص التلقائي للأعطال كل (ساعة)','number'],['voice','التنبيه الصوتي (نطق)','checkbox'],['lock','قفل التعديل أثناء القيادة','checkbox']];
function buildSettings(){$('#sform').innerHTML=FORM.map(([k,l,t])=>`<label class="s">${l}<input data-s="${k}" type="${t}" ${t==='checkbox'?(S[k]?'checked':''):`value="${S[k]}"`}></label>`).join('');
  $$('[data-s]').forEach(i=>i.onchange=()=>{if(locked()){buildSettings();return}const k=i.dataset.s;S[k]=i.type==='checkbox'?(i.checked?1:0):i.type==='number'?+i.value:i.value;save();$('#carName').textContent='🚗 '+S.car;render()})}
buildSettings();$('#carName').textContent='🚗 '+S.car;

/* ---------- التنقل والوقت ---------- */
$$('nav button').forEach(b=>b.onclick=()=>{$$('nav button').forEach(x=>x.classList.toggle('on',x===b));$$('.view').forEach(v=>v.classList.toggle('on',v.id==='v-'+b.dataset.v));if(b.dataset.v==='prayer')renderPrayer();if(b.dataset.v==='rem')renderRems()});
function tick(){const n=new Date();$('#clock').textContent=n.toLocaleTimeString('ar-AE-u-nu-latn',{hour:'2-digit',minute:'2-digit',hour12:false});
  $('#gdate').textContent=n.toLocaleDateString('ar-AE-u-nu-latn',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  try{$('#hdate').textContent=n.toLocaleDateString('ar-SA-u-ca-islamic-umalqura-nu-latn',{day:'numeric',month:'long',year:'numeric'})}catch(e){}
  prayerTick();tripTick()}
setInterval(tick,1000);tick();

/* ---------- موسيقى محلية ---------- */
let pl=[],pi=0;$('#mf').onchange=e=>{pl=[...e.target.files];pi=0;if(pl.length){$('#au').src=URL.createObjectURL(pl[0]);$('#au').play().catch(()=>{})}};
$('#au').onended=()=>{if(pl.length){pi=(pi+1)%pl.length;$('#au').src=URL.createObjectURL(pl[pi]);$('#au').play().catch(()=>{})}};

/* ---------- ملء الشاشة وإبقاء الشاشة شغالة ---------- */
$('#fs').onclick=()=>{const e=document.documentElement;document.fullscreenElement?document.exitFullscreen():(e.requestFullscreen&&e.requestFullscreen())};
let wl;async function keepAwake(){try{wl=await navigator.wakeLock.request('screen')}catch(e){}}
document.addEventListener('click',()=>{keepAwake();beep(0)},{once:true});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')keepAwake()});

renderDests();renderRems();renderPrayer();updateLastScan();render();startGPS();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
