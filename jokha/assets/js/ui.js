/* Jokha: pages, words, sums. Nothing typed here is sent or saved. */
(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],D=document.documentElement;
const Q=new URLSearchParams(location.search),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const order=['home','about','products','partners','contact'];
const S={page:'home',kg:24,rate:20,dir:3,op:'leaf',pack:'loose',inp:'manure',day:7,nxt:'pack',who:'grower',docs:['id'],lot:4,tag:1,ctr:'a',sea:'rains'};
const rs=n=>'₹'+n.toLocaleString('en-IN',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2});

/* what hangs on the hook, and what the needle reads */
function load(){
 if(S.page==='home')return['sling',S.kg,{kg:S.kg}];
 if(S.page==='about')return['hats',3,{dir:S.dir}];
 if(S.page==='products'){
  if(S.op==='leaf')return S.pack==='loose'?['sling',30,{kg:30}]:['tight',30,{}];
  if(S.op==='input')return[S.inp,{manure:40,fert:45,sapling:4,shears:1}[S.inp],{}];
  if(S.op==='advice')return['shoot',5,{day:S.day}];
  return[S.nxt,{pack:1,areca:14,pepper:3,lemon:6}[S.nxt],{}];}
 if(S.page==='partners'){
  if(S.who==='grower')return['board',1+S.docs.length*.5,{docs:S.docs.slice()}];
  if(S.who==='buyer')return['lot',S.lot*9,{lot:S.lot,tag:S.tag}];
  return['file',2,{}];}
 return['slate',5,{ctr:S.ctr.toUpperCase(),sea:S.sea,lines:times()}];
}
const T={spring:['7:00 to 9:00','3:30 to 5:00'],rains:['6:30 to 9:00','3:00 to 5:30'],autumn:['7:00 to 9:00','3:00 to 4:30'],winter:null};
const shift={a:'',b:' at the second stop',c:' at the third stop'};
const times=()=>T[S.sea]?['Morning '+T[S.sea][0],'Evening '+T[S.sea][1]]:['Closed for pruning'];
let target=0,now=0,vel=0,pull=0,last=0,raf=0;
function needle(t){
 const dt=Math.min(.034,(t-last)/1000||.016);last=t;const goal=Math.min(62,target+pull);
 if(still){now=goal;vel=0}else{vel+=((goal-now)*90-vel*7.5)*dt;now+=vel*dt}
 $('#needle').setAttribute('transform',`rotate(${72-Math.max(-1,Math.min(62,now))*2.4})`);
 $('#read').textContent=(Math.abs(goal-now)<.3&&Math.abs(vel)<1?(goal%1?goal.toFixed(1):Math.round(goal)):Math.max(0,now).toFixed(1))+' kg';
 if(Math.abs(goal-now)>.02||Math.abs(vel)>.05)raf=requestAnimationFrame(needle);else raf=0;
}
const kick=()=>{if(!raf){last=performance.now();raf=requestAnimationFrame(needle)}};
let cur='';
function hang(){
 const[l,k,o]=load();target=k;kick();
 if(window.JOKHA3D)window.JOKHA3D.set(l,o);
 else if(flat){const f=$('#flat');f.hidden=false;if(cur!==l)f.src=`assets/img/load-${l}.webp`}
 cur=l;
}
let flat=false;
window.JOKHA={state:S,load,hang,setPull(p){pull=p;kick()},noGL(){flat=true;cur='';hang();fit()},ready(){hang();fit()}};

/* words that change */
const W={
 pack:{loose:'Air moves through it, so it reaches the factory still green and cool.',tight:'Pressed leaf heats up and starts to turn brown before it is weighed.'},
 inp:{manure:'Organic manure, bought by the truck and shared out by the sack.',fert:'Approved fertilizer, sold with the printed rate on the bag.',sapling:'Koroi (Albizia) saplings, the usual shade tree over tea in this region.',shears:'Shears for pruning and skiffing, to buy or to share between gardens.'},
 nxt:{pack:'Orthodox and green tea in our own packet, once a small unit can make it.',areca:'Areca palms already stand between tea rows in many gardens here.',pepper:'Black pepper climbs the shade trees, so it needs no new land.',lemon:'Organic vegetables and fruit, like Assam’s long lemons, for the weeks tea rests.'}};
function day(d){return d<6?'Early. The shoot has a leaf and a bud, and little weight.':d<9?'Two leaves and a bud. A 6 to 8 day round is the most common in the north east.':d<11?'A third leaf has opened. Pluck today, before it turns coarse.':'Coarse now. The lower leaves are hard, and a factory may turn the leaf away.'}
const roles=['Chair','Leaf and weighing','Inputs and stores','Accounts','Training'];
function words(){
 const net=S.kg-1,p=S.kg;$('#kg-o').textContent=p+' kg';$('#w-g').textContent=p+' kg';$('#w-b').textContent='1 kg';$('#w-n').textContent=net+' kg';$('#w-t').textContent=rs(Math.round(net*S.rate*100)/100);
 $('#dir-o').innerHTML=`<mark class="ph">Director ${S.dir}’s name</mark> ${roles[S.dir-1]} (sample role)`;
 $('#pack-o').textContent=W.pack[S.pack];$('#inp-o').textContent=W.inp[S.inp];$('#nxt-o').textContent=W.nxt[S.nxt];
 $('#day-o').textContent=S.day;$('#day-t').textContent=day(S.day);
 const n=S.docs.length;$('#docs-o').textContent=n===4?'That is everything. Bring the clipboard to a collection centre.':n?`${n} of 4 ready.`:'Nothing yet. A collection centre can tell you where to get each one.';
 $('#lot-o').textContent=S.lot;$$('.tags button').forEach((b,i)=>b.hidden=i>=S.lot);
 const pt=['6:40','6:55','7:10','7:05','7:30','7:20'][S.tag-1];
 $('#lot-t').textContent=`G-0${S.tag}: 9 kg, plucked this morning, weighed at ${pt} (sample). ${S.lot===1?'One bag':S.lot+' bags'}, ${S.lot*9} kg, one bill.`;
 $('#ctr-o').textContent=T[S.sea]?`Centre ${S.ctr.toUpperCase()}: ${T[S.sea][0]} in the morning, ${T[S.sea][1]} in the evening. Sample hours.`:`Centre ${S.ctr.toUpperCase()}: closed for leaf while the bushes are pruned. Come for saplings and training.`;
 $$('.pin').forEach(g=>g.classList.toggle('on',g.dataset.pin===S.ctr));
 $$('[data-op]').forEach(e=>e.hidden=e.dataset.op!==S.op);$$('[data-who]').forEach(e=>e.hidden=e.dataset.who!==S.who);$$('[data-more]').forEach(e=>e.hidden=e.dataset.more!==S.who);
 $$('.seg[data-key]').forEach(s=>s.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(S[s.dataset.key])===b.dataset.v)));
}
const upd=()=>{if(S.tag>S.lot)S.tag=S.lot;words();hang();watch()};

/* going to a page: the dial turns the short way round, a new slip feeds in */
let turn=0,first=true;
function go(){
 const[p,sub]=location.hash.slice(1).split('-'),page=order.includes(p)?p:'home',i=order.indexOf(page);
 if(sub&&page==='partners'&&['grower','buyer','bank'].includes(sub))S.who=sub;
 const same=page===S.page;S.page=page;
 let d=((i-turn)%5+5)%5;if(d>2)d-=5;turn+=d;$('#ring').style.transform=`rotate(${turn*36}deg)`;
 $$('#ring a').forEach(a=>{const on=a.dataset.nav===page;a.classList.toggle('on',on);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
 $$('.slip').forEach(s=>{s.hidden=s.dataset.page!==page;s.classList.remove('feed')});
 upd();
 if(!first||!same){scrollTo(0,0);const s=$('#p-'+page);if(!still){void s.offsetWidth;s.classList.add('feed')}if(!first)s.querySelector('h1').focus({preventScroll:true})}
 first=false;fit();
}
addEventListener('hashchange',go);

/* controls */
document.addEventListener('click',e=>{
 const b=e.target.closest('.seg button');if(b){const k=b.parentNode.dataset.key;S[k]=/^\d+$/.test(b.dataset.v)?+b.dataset.v:b.dataset.v;if(k==='who')try{history.replaceState(null,'','#partners-'+S.who)}catch(_){}upd();return}
 const l=e.target.closest('[data-lang]');if(l){lang(l.dataset.lang);return}
 const g=e.target.closest('.pin');if(g){S.ctr=g.dataset.pin;upd();return}
 const n=e.target.closest('a[href^="#"]');if(n&&n.getAttribute('href')===location.hash){e.preventDefault();scrollTo({top:0,behavior:still?'auto':'smooth'})}
});
$('#kg').oninput=e=>{S.kg=+e.target.value;upd()};$('#rate').oninput=e=>{const v=parseFloat(e.target.value);S.rate=v>0?Math.min(v,200):0;words()};
$('#day').oninput=e=>{S.day=+e.target.value;upd()};$('#lot').oninput=e=>{S.lot=+e.target.value;S.tag=S.lot;upd()};
$('#docs').onchange=()=>{S.docs=$$('#docs input:checked').map(i=>i.value);upd()};
$('#ask').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),o=$('#ask-o');o.innerHTML='';
 const box=document.createElement('div');box.className='mine';
 if(!String(f.get('name')).trim()){box.textContent='Write your name first, then we can fill the slip.'}
 else [['Name','name'],['Phone','phone'],['Type','type'],['Message','msg']].forEach(([l,k])=>{const v=String(f.get(k)||'').trim();if(v){const p=document.createElement('p'),b=document.createElement('b');b.textContent=l+': ';p.append(b,v);box.append(p)}});
 o.append(box);box.scrollIntoView({block:'nearest'})};
function lang(l){D.dataset.l=l;D.lang=l==='brx'?'brx':'en';$$('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===l));fit()}

/* sizes. On phones the panel is full height near a control, and only the dial while reading */
let H=0,want=0,small=false;
function box(){const w=innerWidth,h=innerHeight,tall=w<700||w/h<.95;
 return{w,h,tall,full:tall?Math.round(Math.max(262,Math.min(.45*h,450))):h,slim:tall?46+Math.min(116,.29*w):h}}
function fit(){
 const b=box();D.classList.toggle('tall',b.tall);D.style.setProperty('--full',b.full+'px');
 const W=b.tall?b.w:Math.round(Math.max(330,Math.min(.43*b.w,700)));D.style.setProperty('--W',W+'px');
 want=b.tall&&small?b.slim:b.full;if(!H||still||!b.tall)H=want;lay(W,b);
}
function lay(W,b){
 $('#scene').style.height=H+'px';const beam=46,top=beam;
 const Rfull=b.tall?Math.min(.47*b.w,.47*(b.full-beam)):Math.min(.45*W,.375*b.h),Rslim=Math.min(.47*b.w,b.slim-beam-4);
 const f=b.tall?Math.max(0,Math.min(1,(H-b.slim)/(b.full-b.slim||1))):1,R=Rslim+(Rfull-Rslim)*f;
 $('#dial').style.transform=`scale(${R/300})`;
 const y=top+R*.99;const im=$('#flat');im.style.height=Math.max(0,H-y-6)+'px';im.style.maxWidth=W*.94+'px';im.style.opacity=f;
 {const n=$('#hint');n.style.opacity=f<1?0:'';n.style.left=W/2+(b.tall?26:46)+'px';n.style.top=y+(b.tall?3:12)+'px'}
 if(window.JOKHA3D)window.JOKHA3D.size(W,H,W/2,y,f,b.full-(top+Rfull*.99));
}
let hr=0;function glide(){const b=box();const W=b.tall?b.w:0;if(Math.abs(want-H)<1){H=want;lay(W,b);hr=0;return}H+=(want-H)*.22;lay(W,b);hr=requestAnimationFrame(glide)}
function watch(){const b=box();if(!b.tall){return}
 const vis=$$('.slip:not([hidden]) .live').some(e=>{const r=e.getBoundingClientRect();return r.top<b.h-90&&r.bottom>b.slim});
 const s=!(vis||scrollY<60);if(s!==small){small=s;want=small?b.slim:b.full;if(still){H=want;lay(b.w,b)}else if(!hr)hr=requestAnimationFrame(glide)}}
addEventListener('scroll',watch,{passive:true});addEventListener('resize',()=>{fit();watch()});

/* pull and swing */
const sc=$('#scene');let g=null;
sc.addEventListener('pointerdown',e=>{if(e.target.closest('a'))return;g={x:e.clientX,y:e.clientY,id:e.pointerId};try{sc.setPointerCapture(e.pointerId)}catch(_){ }sc.classList.add('hold')});
sc.addEventListener('pointermove',e=>{if(!g||e.pointerId!==g.id)return;const dx=e.clientX-g.x,dy=Math.max(0,Math.min(70,e.clientY-g.y));pull=dy*.28;kick();window.JOKHA3D&&JOKHA3D.drag(dx,dy);$('#hint').classList.add('off')});
const up=()=>{if(!g)return;g=null;pull=0;kick();window.JOKHA3D&&JOKHA3D.drop();sc.classList.remove('hold')};
sc.addEventListener('pointerup',up);sc.addEventListener('pointercancel',up);

const l0=Q.get('l');if(['en','both','brx'].includes(l0))lang(l0);
fit();go();
document.fonts&&document.fonts.ready.then(fit);
if(Q.has('flat'))JOKHA.noGL();
})();
