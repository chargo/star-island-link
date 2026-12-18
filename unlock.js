const $ = id => document.getElementById(id);
const field = $('password');
const guide = $('instructions');
let audio, pauseGame;
const isOn = id => $(id).getAttribute('aria-pressed')==='true';
function tone(notes) {
  if (!isOn("sound") || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    notes.forEach((freq,i)=>{
      const osc=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime+i*.085;
      osc.type='square'; osc.frequency.value=freq;
      gain.gain.setValueAtTime(.035,t);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.16);
      osc.connect(gain).connect(audio.destination);
      osc.start(t); osc.stop(t+.17);
    });
  } catch { /* Sound is optional on restricted devices. */ }
}
function label(button,text) {
  button.title=text;
  button.setAttribute('aria-label',text);
}
for(const [id,name] of [['music','音樂'],['sound','音效']]) {
  const button=$(id);
  button.onclick=()=>{
    const enabled=!isOn(id);
    button.setAttribute('aria-pressed',String(enabled));
    label(button,(enabled?'關閉':'開啟')+name);
    if(id==='sound' && enabled) tone([659,880]);
    button.dispatchEvent(new Event('audiochange'));
  };
}
$('help').onclick=()=>{
  tone([523,659]);
  pauseGame?.();
  guide.showModal();
};
guide.querySelector('button').onclick=()=>guide.close();
function reveal(show) {
  field.type=show?'text':'password';
  $('reveal').classList.toggle('visible',show);
  label($('reveal'),show?'隱藏密碼':'顯示密碼');
}
$('reveal').onclick=()=>{ reveal(field.type==='password'); field.focus(); };
field.oninput=()=>{ $('error').textContent=''; };
for(let i=0;i<38;i++) {
  const star=document.createElement('i');
  star.style.cssText='left:'+Math.random()*99+'%;top:'+Math.random()*84+'%;animation-delay:-'+Math.random()*3+'s';
  document.querySelector('.lights').append(star);
}

async function unlock(password) {
  const response=await fetch('./island.bin',{cache:'no-store'});
  if(!response.ok) throw Error('download');
  const data=new Uint8Array(await response.arrayBuffer());
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({
    name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:data.slice(0,16)
  },base,{name:'AES-GCM',length:256},false,['decrypt']);
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(16,28)},key,data.subarray(28));
  return JSON.parse(new TextDecoder().decode(plain));
}
const startLabel=location.hash.startsWith('#duo=')?'加入雙人合作':'開始遊戲';
$('start').querySelector('span').textContent=startLabel;
$('gate').onsubmit=async event=>{
  event.preventDefault();
  const submit=$('start'), caption=submit.querySelector('span');
  if(submit.disabled) return;
  submit.disabled=true;
  caption.textContent='開啟中…';
  $('error').textContent='';
  tone([523]);
  try {
    const pack=await unlock(field.value.trim());
    field.value='';
    reveal(false);
    const url=URL.createObjectURL(new Blob([pack.code],{type:'text/javascript'}));
    try {
      const {launch}=await import(url);
      const sheet=document.createElement('style');
      sheet.textContent=pack.css;
      document.head.append(sheet);
      pauseGame=await launch($('game'),pack.art,tone);
      $('home').hidden=true;
      $('game').hidden=false;
      document.body.classList.add('playing');
      tone([523,659,784,1047]);
    } finally { URL.revokeObjectURL(url); }
  } catch(err) {
    $('error').textContent=err.name==='OperationError'?'密碼錯誤，請再試一次':'無法開啟遊戲，請檢查連線並重新整理';
    field.focus(); field.select();
    tone([330,247]);
  } finally {
    submit.disabled=false;
    caption.textContent=startLabel;
  }
};
