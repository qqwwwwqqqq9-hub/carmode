/* ---------- بلوتوث كلاسيك (Web Serial / SPP) ---------- */
const SPP='00001101-0000-1000-8000-00805f9b34fb';
async function pickSerial(){
  if(!navigator.serial){log('هذا المتصفح لا يدعم الاتصال ببلوتوث كلاسيك. استخدم تطبيق Car Scanner أو بدّل القطعة بنوع BLE');toast('غير مدعوم في هذا المتصفح');return}
  try{stopSim();log('اختر القطعة (يجب أن تكون مقترنة من إعدادات الأندرويد أولاً)...');
    const p=await navigator.serial.requestPort({allowedBluetoothServiceClassIds:[SPP],filters:[{bluetoothServiceClassId:SPP}]});
    await openSerial(p)}catch(e){log('فشل الاتصال: '+(e.message||e));render()}
}
async function openSerial(port){
  if(connecting)return;connecting=true;render();
  try{
    if(!port.readable)await port.open({baudRate:38400});
    serPort=port;serWriter=port.writable.getWriter();serReader=port.readable.getReader();
    (async()=>{try{for(;;){const {value,done}=await serReader.read();if(done)break;onText(dec.decode(value))}}catch(e){}if(serPort===port)onDisc()})();
    log('تهيئة القطعة...');
    for(const c of ['ATZ','ATE0','ATL0','ATS0','ATH0','ATSP0'])await send(c,c==='ATZ'?5000:2500);
    await send('0100',8000);
    LS.set('useSerial',1);mode='obd';run=true;welcomed=false;loopN=0;
    log('تم الاتصال (بلوتوث كلاسيك)');toast('✅ تم الاتصال بالسيارة');
    setTimeout(()=>{wantScan=true},20000);
    connecting=false;render();pollLoop();
  }catch(e){log('فشل الاتصال: '+(e.message||e));try{await closeSerial()}catch(_){}mode='none';connecting=false;render()}
}
async function closeSerial(){const p=serPort;serPort=null;try{serReader&&await serReader.cancel()}catch(e){}try{serReader&&serReader.releaseLock()}catch(e){}try{serWriter&&serWriter.releaseLock()}catch(e){}serReader=serWriter=null;try{p&&await p.close()}catch(e){}}

async function openDevice(device){
  if(connecting)return;connecting=true;render();
  try{
    dev=device;dev.removeEventListener('gattserverdisconnected',onDisc);dev.addEventListener('gattserverdisconnected',onDisc);
    log('جاري الاتصال...');server=await dev.gatt.connect();
    const svcs=await server.getPrimaryServices();nch=wch=null;
    for(const s of svcs){let n=null,w=null;const cs=await s.getCharacteristics();
      for(const c of cs){if(!n&&(c.properties.notify||c.properties.indicate))n=c;if(!w&&(c.properties.write||c.properties.writeWithoutResponse))w=c}
      if(n&&w){nch=n;wch=w;break}}
    if(!nch||!wch)throw new Error('لم أجد قناة OBD. غالباً القطعة بلوتوث كلاسيك وليست BLE');
    await nch.startNotifications();nch.addEventListener('characteristicvaluechanged',onData);
    log('تهيئة القطعة...');
    for(const c of ['ATZ','ATE0','ATL0','ATS0','ATH0','ATSP0'])await send(c,c==='ATZ'?5000:2500);
    await send('0100',8000);
    LS.set('devId',dev.id);mode='obd';run=true;welcomed=false;loopN=0;
    log('تم الاتصال بـ '+(dev.name||'القطعة'));toast('✅ تم الاتصال بالسيارة');
    setTimeout(()=>{wantScan=true},20000);
    connecting=false;render();pollLoop();
  }catch(e){log('فشل الاتصال: '+(e.message||e));try{dev.gatt.disconnect()}catch(_){}mode='none';connecting=false;render()}
}
function onDisc(){run=false;if(serPort)closeSerial();if(mode==='obd'){mode='none';for(const k in d)d[k]=null;log('انقطع الاتصال. سأحاول الاتصال تلقائياً...');render()}}
function disconnectOBD(){run=false;LS.set('useSerial',0);closeSerial();try{dev&&dev.gatt&&dev.gatt.connected&&dev.gatt.disconnect()}catch(e){}stopSim();mode='none';for(const k in d)d[k]=null;render()}
async function autoConnect(){
  if(mode==='none'&&!connecting&&LS.get('useSerial',0)&&navigator.serial){try{const ps=await navigator.serial.getPorts();const p=ps.find(x=>{const i=x.getInfo();return i&&i.bluetoothServiceClassId});if(p)return openSerial(p)}catch(e){}}
  if(mode!=='none'||connecting||!navigator.bluetooth||!navigator.bluetooth.getDevices)return;
  const id=LS.get('devId',null);if(!id)return;
  try{const ds=await navigator.bluetooth.getDevices();const x=ds.find(v=>v.id===id);if(x)await openDevice(x)}catch(e){}
}
setInterval(autoConnect,8000);setTimeout(autoConnect,1500);

async function pollLoop(){
  while(run&&mode==='obd'){
    const list=loopN%5===0?FAST.concat(SLOW):FAST;loopN++;
    for(const pid of list){if(!run)break;const r=await send('01'+pid,2500);const b=bytesOf(r,pid);if(b){const [k,f]=PIDS[pid];d[k]=f(b)}}
    if(!welcomed&&d.rpm>300){welcomed=true;speak('تم الاتصال بالسيارة. رحلة سعيدة')}
    render();checkAlerts();
    if(wantScan||Date.now()-LS.get('lastScan',0)>S.scanHours*3600e3){wantScan=false;await scanAll()}
    await new Promise(r=>setTimeout(r,80));
  }
}

/* ---------- الأعطال ---------- */
const DTC={P0300:'فشل إشعال عشوائي في الأسطوانات',P0301:'فشل إشعال في الأسطوانة 1',P0302:'فشل إشعال في الأسطوانة 2',P0303:'فشل إشعال في الأسطوانة 3',P0304:'فشل إشعال في الأسطوانة 4',P0420:'كفاءة الكتاليزر (محول العادم) أقل من المطلوب',P0430:'كفاءة الكتاليزر (الصف الثاني) أقل من المطلوب',P0171:'خليط الهواء والوقود فقير',P0172:'خليط الهواء والوقود غني',P0174:'خليط الهواء والوقود فقير (الصف الثاني)',P0113:'حساس حرارة الهواء الداخل: إشارة عالية',P0128:'حرارة سائل التبريد أقل من المطلوب (الثرموستات)',P0440:'عطل في نظام تبخر الوقود EVAP',P0441:'تدفق غير صحيح في نظام التطهير EVAP',P0442:'تسريب صغير في نظام EVAP، افحص غطاء خزان الوقود',P0455:'تسريب كبير في نظام EVAP، افحص غطاء الوقود',P0456:'تسريب صغير جداً في نظام EVAP',P0101:'حساس تدفق الهواء MAF خارج النطاق',P0102:'حساس تدفق الهواء MAF: إشارة منخفضة',P0335:'حساس عمود الكرنك',P0340:'حساس عمود الكامات',P0011:'توقيت عمود الكامات متقدم',P0012:'توقيت عمود الكامات متأخر',P0016:'عدم توافق عمود الكرنك مع الكامات',P0505:'نظام التحكم بالسرعة الخاملة',P0562:'جهد النظام منخفض',P0563:'جهد النظام مرتفع',P0700:'عطل في نظام ناقل الحركة',P0125:'حرارة المحرك لا تصل للمطلوب بسرعة كافية',P0133:'حساس الأكسجين بطيء الاستجابة',P0141:'عطل في سخان حساس الأكسجين',P0031:'عطل في سخان حساس الأكسجين (قبل الكتاليزر)',P0037:'عطل في سخان حساس الأكسجين (بعد الكتاليزر)',P0401:'تدفق غير كافٍ في نظام إعادة تدوير العادم EGR',P0507:'السرعة الخاملة أعلى من المطلوب',P0606:'عطل في معالج وحدة التحكم'};
function dtcText(c){if(DTC[c])return DTC[c];const m={P0:'عطل عام في المحرك أو ناقل الحركة',P1:'عطل خاص بالشركة المصنّعة',P2:'عطل في المحرك أو ناقل الحركة',P3:'عطل في المحرك أو ناقل الحركة',B:'عطل في الجسم',C:'عطل في الهيكل',U:'عطل في اتصال الوحدات'};return (m[c.slice(0,2)]||m[c[0]]||'عطل غير معروف')+'، ابحث عن الرمز أو اسأل الفني'}
function decodeDTC(h){const v=parseInt(h,16);return 'PCBU'[v>>14]+((v>>12)&3)+(v&0xfff).toString(16).toUpperCase().padStart(3,'0')}
function parseDTC(r,hdr){
  const lines=r.split(/[\r\n]+/).map(l=>l.trim()).filter(l=>l&&l!=='>'&&!/^[0-9A-F]{3}$/i.test(l)&&!/SEARCHING|NO DATA|UNABLE|ERROR|\?/i.test(l)).map(l=>l.replace(/^[0-9A-F]:/i,'').replace(/>/g,''));
  const c=lines.join('').replace(/\s/g,'').toUpperCase(),i=c.indexOf(hdr),out=[];
  if(i>=0){let h=c.slice(i+2);if(h.length%4===2)h=h.slice(2);for(let j=0;j+4<=h.length;j+=4){const x=h.slice(j,j+4);if(x!=='0000')out.push(decodeDTC(x))}}
  return [...new Set(out)]}
let lastRes=null;
async function scanAll(){
  if(mode==='sim'){return handleScan({stored:['P0420'],pending:['P0171'],perm:[],mil:true},true)}
  if(mode!=='obd'){toast('اتصل بالسيارة أولاً');return}
  const m=await send('0101',3000),b=bytesOf(m,'01');
  const res={mil:b?!!(b[0]&0x80):null,stored:parseDTC(await send('03',5000),'43'),pending:parseDTC(await send('07',5000),'47'),perm:parseDTC(await send('0A',5000),'4A')};
  handleScan(res,true)
}
function handleScan(res,auto){
  lastRes=res;LS.set('lastScan',Date.now());updateLastScan();
  const all=[...new Set([...res.stored,...res.pending,...res.perm])];
  const mb=$('#milB');mb.textContent=res.mil?'لمبة فحص المحرك: مضاءة':'لمبة فحص المحرك: مطفأة';mb.className='badge '+(res.mil?'bad':'ok');
  const sec=(t,a,cls)=>a.length?`<div class="mut" style="margin:8px 0 2px">${t}</div>`+a.map(c=>`<div class="item"><span class="badge ${cls}">${c}</span><div class="t">${dtcText(c)}</div></div>`).join(''):'';
  $('#dtcs').innerHTML=all.length?sec('أعطال مخزنة',res.stored,'bad')+sec('أعطال معلّقة (قيد المراقبة)',res.pending,'warn')+sec('أعطال دائمة',res.perm,'bad'):'<div class="badge ok">✅ لا توجد أعطال</div>';
  const fb=$('#faultBar');
  if(all.length||res.mil){fb.hidden=false;fb.textContent=`⚠️ يوجد ${all.length||'عطل'} ${all.length?'عطل':''} في السيارة، اضغط للتفاصيل`;showFault(all,true)}
  else{fb.hidden=true;if(auto)toast('✅ الفحص التلقائي: لا توجد أعطال')}
}
function updateLastScan(){const t=LS.get('lastScan',0);$('#lastScan').textContent='آخر فحص: '+(t?new Date(t).toLocaleTimeString('ar-AE-u-nu-latn',{hour:'2-digit',minute:'2-digit',hour12:false}):'--')}
let faultText='';
function showFault(all,sound){
  $('#faultList').innerHTML=all.length?all.map(c=>`<div class="item"><span class="badge bad">${c}</span><div class="t" style="font-size:17px">${dtcText(c)}</div></div>`).join(''):'<div>لمبة فحص المحرك مضاءة بدون رموز محددة.</div>';
  faultText=`تنبيه. يوجد ${all.length||''} عطل في السيارة. `+all.slice(0,4).map(c=>dtcText(c)).join('. ');
  $('#fault').hidden=false;if(sound){beep(4,660);setTimeout(()=>speak(faultText),1800)}
}
$('#fOk').onclick=()=>{$('#fault').hidden=true;speechSynthesis.cancel()};$('#fSpeak').onclick=()=>speak(faultText);
$('#faultBar').onclick=()=>{if(lastRes)showFault([...new Set([...lastRes.stored,...lastRes.pending,...lastRes.perm])],false)};
$('#bScan').onclick=()=>{if(mode==='sim')scanAll();else if(mode==='obd'){wantScan=true;toast('جاري الفحص الشامل...')}else toast('اتصل بالسيارة أولاً')};
$('#bClear').onclick=async()=>{if(locked())return;if(!confirm('مسح رموز الأعطال؟ ستنطفئ اللمبة وترجع إذا العطل موجود.'))return;
  if(mode==='obd'){await send('04',4000);wantScan=true;toast('تم المسح')}else if(mode==='sim'){handleScan({stored:[],pending:[],perm:[],mil:false},false);toast('تم المسح (تجريبي)')}else toast('اتصل بالسيارة أولاً')};

/* ---------- الوضع التجريبي ---------- */
let simT=null,simV=0;
function startSim(){disconnectOBD();mode='sim';simV=0;let t=0;
  Object.assign(d,{speed:0,rpm:800,temp:82,volt:14.1,fuel:64,oil:96,intake:31,throttle:18,load:34,ambient:34,dist:18240,runtime:0});
  simT=setInterval(()=>{t++;simV=Math.max(0,Math.min(180,simV+(Math.random()-.42)*9));d.speed=simV;d.rpm=800+simV*28+Math.random()*100;d.temp=Math.min(112,82+t*.08);d.volt=14.1+(Math.random()-.5)*.2;d.fuel=Math.max(5,d.fuel-.01);d.oil=Math.min(120,96+t*.05);d.throttle=15+simV/4;d.load=30+simV/3;d.runtime=t/60;render();checkAlerts()},1000);render()}
function stopSim(){clearInterval(simT);simT=null;if(mode==='sim')mode='none'}
$('#bConn').onclick=pickDevice;$('#bConn2').onclick=pickDevice;$('#bSer').onclick=pickSerial;$('#bSer2').onclick=pickSerial;$('#bDisc').onclick=disconnectOBD;$('#bSim').onclick=startSim;
$('#bTest').onclick=()=>{delete cool.temp;fire('temp','حرارة المحرك مرتفعة جداً','112 درجة. توقف في مكان آمن')};

