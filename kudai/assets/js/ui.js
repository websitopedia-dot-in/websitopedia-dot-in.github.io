/* Kudai: pages, words and sums. Nothing typed or chosen here is sent or saved. */
(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],D=document.documentElement;
const Q=new URLSearchParams(location.search);
const pages=['home','kinds','how','order','visit'];
const S={page:'home',rain:false,kind:'milky',temp:32,step:0,picked:false,flush:1,who:'shop',okind:'milky',n:14,view:'out'};
window.KUDAI={state:S,noGL(){flat=true;D.classList.add('flat');draw();fit()},ready(){D.classList.add('gl');fit();draw()}};
let flat=false;
const t=(e,b)=>`<span lang="en" class="e">${e}</span><span lang="ta" class="b">${b}</span>`;

/* the picture: 3D where it runs, a still picture where it can't */
function still(){const s=S;return s.page==='home'?'home':s.page==='kinds'?s.kind:s.page==='how'?'how'+(s.picked?3:s.step):s.page==='order'?'order-'+s.okind:'visit-'+s.view}
function draw(){if(window.KUDAI3D)KUDAI3D.set(S);else if(flat){const i=$('#flat'),u=`assets/img/s-${still()}.webp`;i.hidden=false;if(!i.src.endsWith(u))i.src=u}}

/* words that change */
const W={
 milky:[[25,'Too cold. It stays a tight button.','குளிர் அதிகம். மொட்டாகவே இருக்கும்.'],[29,'Getting there. The cap is only half open.','இன்னும் கொஞ்சம் வெப்பம் வேண்டும். குடை பாதி விரிந்துள்ளது.'],[35,'Just right. The umbrella is wide open.','சரியான வெப்பம். குடை முழுவதும் விரிந்துள்ளது.'],[37,'Too warm now. Open the ends and let air through.','வெப்பம் அதிகமாகிறது. காற்று வர வழி செய்ய வேண்டும்.'],[99,'Too hot. It stops growing.','வெப்பம் மிக அதிகம். வளர்ச்சி நின்றுவிடும்.']],
 oyster:[[19,'Cool for it. The fans stay small.','குளிர் அதிகம். விசிறிகள் சிறியதாகவே இருக்கும்.'],[22,'Nearly there. The fans are filling out.','கிட்டத்தட்ட சரி. விசிறிகள் விரிகின்றன.'],[25,'Just right. The fans are fully open.','சரியான வெப்பம். விசிறிகள் முழுவதும் விரிந்துள்ளன.'],[29,'Too warm. The fans are getting smaller.','வெப்பம் அதிகம். விசிறிகள் சிறியதாகின்றன.'],[99,'Too hot for oyster. This is milky mushroom weather.','சிப்பிக் காளானுக்கு வெப்பம் அதிகம். இது பால் காளானுக்கு ஏற்ற காலம்.']]};
const who={home:['my home','வீட்டுக்கு',3],shop:['my shop','கடைக்கு',14],hotel:['our hotel','ஹோட்டலுக்கு',36]};
const kinds={milky:['milky mushroom','பால் காளான்'],oyster:['oyster mushroom','சிப்பிக் காளான்']};
const picks=[t('First picking.','முதல் அறுவடை.'),t('Second picking, about ten days on.','இரண்டாம் அறுவடை, சுமார் பத்து நாள் கழித்து.'),t('Third and last picking.','மூன்றாவது, கடைசி அறுவடை.')];
function words(){
 $('#temp-o').textContent=S.temp+'°C';const w=W[S.kind].find(x=>S.temp<=x[0]);$('#temp-t').innerHTML=t(w[1],w[2]);
 const kg=(S.n*.2).toFixed(1).replace('.0','');$('#n-o').innerHTML=`${S.n} <small>${kg} kg</small>`;
 const k=kinds[S.okind],h=who[S.who];$('#msg').innerHTML=t(`Hello Kudai, please keep ${S.n} ${S.n===1?'bag':'bags'} of ${k[0]} (${kg} kg) for ${h[0]} this week.`,`வணக்கம் குடை, இந்த வாரம் ${h[1]} ${S.n} பை ${k[1]} (${kg} கிலோ) வேண்டும்.`);
 $$('[data-if]').forEach(e=>{const[a,b]=e.dataset.if.split('=');e.hidden=S[a]!==b});
 $$('.seg').forEach(g=>g.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',S[g.dataset.key]===b.dataset.v)));
 $$('.steps li').forEach((l,i)=>{const on=i===S.step;l.classList.toggle('on',on);l.classList.toggle('done',i<S.step);l.firstElementChild.setAttribute('aria-expanded',on);l.children[1].hidden=!on});
 $('#pickbox').hidden=S.step<4;$('#pick').hidden=S.flush>3;$('#pick-t').innerHTML=S.flush>3?t('This bed is finished. <a href="#visit" data-view="after">See where the straw goes</a>','இந்தப் படுக்கை முடிந்தது. <a href="#visit" data-view="after">வைக்கோல் எங்கே போகிறது?</a>'):picks[S.flush-1];
 $('#rain').setAttribute('aria-pressed',S.rain);
 $$('input[type=range]').forEach(i=>i.style.setProperty('--v',(i.value-i.min)/(i.max-i.min)*100+'%'));
}
const upd=()=>{words();draw()};
let tm=0;
document.addEventListener('click',e=>{const b=e.target.closest('button,a');if(!b)return;
 if(b.dataset.lang){lang(b.dataset.lang);return}
 if(b.dataset.view)S.view=b.dataset.view;
 const g=b.closest('[data-key]');
 if(g&&b.dataset.v!=null){const k=g.dataset.key;clearTimeout(tm);S[k]=k==='step'?+b.dataset.v:b.dataset.v;if(k==='step'){S.picked=false;S.flush=1}if(k==='who'){S.n=who[S.who][2];$('#n').value=S.n}if(k==='kind'){S.temp=S.kind==='milky'?32:24;$('#temp').value=S.temp}upd()}
 if(b.id==='rain'){S.rain=!S.rain;upd()}
 if(b.id==='pick'&&!S.picked){S.picked=true;b.disabled=true;draw();clearTimeout(tm);tm=setTimeout(()=>{b.disabled=false;S.flush++;if(S.flush<=3)S.picked=false;upd()},matchMedia('(prefers-reduced-motion:reduce)').matches?300:1700)}
 if(b.id==='copy'){const s=$$('#msg span').filter(x=>getComputedStyle(x).display!=='none').map(x=>x.textContent).join('\n'),say=(a,c)=>$('#copy-t').innerHTML=t(a,c);
  (navigator.clipboard?navigator.clipboard.writeText(s):Promise.reject()).then(()=>say('Copied. Paste it into WhatsApp.','நகலெடுக்கப்பட்டது. வாட்ஸ்அப்பில் ஒட்டவும்.')).catch(()=>{const r=document.createRange();r.selectNodeContents($('#msg'));getSelection().removeAllRanges();getSelection().addRange(r);say('Selected. Press and hold to copy it.','தேர்ந்தெடுக்கப்பட்டது. அழுத்திப் பிடித்து நகலெடுக்கவும்.')})}
});
$('#temp').addEventListener('input',e=>{S.temp=+e.target.value;upd()});
$('#n').addEventListener('input',e=>{S.n=+e.target.value;upd()});

/* languages */
function lang(l){if(!['en','both','ta'].includes(l))l='en';D.dataset.l=l;D.lang=l==='ta'?'ta':'en';$$('.langs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===l));try{localStorage.setItem('kudai-l',l)}catch(e){}fit()}

/* pages: the open umbrella folds, the next one opens */
let first=true;
function go(){const p=location.hash.slice(1),n=pages.includes(p)?p:'home';S.page=n;if(n!=='home')S.rain=false;
 $$('.pg').forEach(s=>s.hidden=s.id!=='p-'+n);$$('nav a').forEach(a=>{const on=a.dataset.nav===n;on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
 upd();$('#main').scrollTop=0;fit();if(!first)$('#h-'+n).focus({preventScroll:true});first=false}
addEventListener('hashchange',go);

/* room for the picture and the words */
function fit(){const w=innerWidth,h=innerHeight,m=w>h*1.2&&w>={en:1000,ta:1340,both:1280}[D.dataset.l]&&h>={en:600,ta:660,both:930}[D.dataset.l]?'w':w>h*1.15?'s':'t';D.dataset.m=m;const s=$('#stage');if(window.KUDAI3D)KUDAI3D.size(s.clientWidth,s.clientHeight,m==='w'?'w':'t');more()}
function more(){const m=$('#main');D.classList.toggle('more',D.dataset.m!=='w'&&m.scrollHeight-m.clientHeight-m.scrollTop>24)}
addEventListener('resize',fit);$('#main').addEventListener('scroll',more,{passive:true});if(document.fonts)document.fonts.ready.then(more);

/* look around: move the mouse, or drag a finger over the picture */
if(matchMedia('(hover:hover)').matches)addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&window.KUDAI3D)KUDAI3D.look(-(e.clientX/innerWidth-.5)*.34,(e.clientY/innerHeight-.5)*-.9)},{passive:true});
let d=null;$('#stage').addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')d=[e.clientX,e.clientY]});
addEventListener('pointermove',e=>{if(d&&window.KUDAI3D)KUDAI3D.look((d[0]-e.clientX)/innerWidth*1.1,(e.clientY-d[1])/160)},{passive:true});
['pointerup','pointercancel'].forEach(n=>addEventListener(n,()=>{if(d){d=null;window.KUDAI3D&&KUDAI3D.look(0,0)}}));

for(const k of['kind','view','who','okind'])if(Q.get(k))S[k]=Q.get(k);for(const k of['temp','step','n'])if(Q.get(k))S[k]=+Q.get(k);if(Q.has('rain'))S.rain=true;$('#temp').value=S.temp;$('#n').value=S.n;
let l=Q.get('l');try{l=l||localStorage.getItem('kudai-l')}catch(e){}lang(l||'en');go();
})();
