/* Jaak: the board of squares, the words that change, and what is missing when one is taken away. Nothing is sent anywhere. */
(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)],root=document.documentElement,q=new URLSearchParams(location.search);
/* ?still: no moving by itself, JAAK.run(seconds) draws that much time in a few steps (for pictures and tests) */
const still=q.has('still');let fake=1000;const clock=()=>still?fake:performance.now();
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const bn=n=>String(n).replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[d]),en=n=>Number(n).toLocaleString('en-IN');
const two=(e,a)=>`<span lang="en">${e}</span><span lang="as">${a}</span>`;
const GRID=[['field','cows','compost'],['pond','goats','garden']],PH=[['field','cows'],['pond','compost'],['goats','garden']],ALL=['name','field','cows','compost','pond','goats','garden','order'];
const S={open:'',out:{cows:false,goats:false,ducks:false,compost:false},field:'sali',cows:3,day:0,ring:'near',leaf:'cabbage',tossed:0,fed:0,call:0,bigha:.5,tab:'who',cart:{rice:0,veg:0,milk:0,eggs:0,fish:0,compost:0},calm,ate:false,
  off:k=>k==='milk'&&S.out.cows||k==='eggs'&&S.out.ducks||k==='compost'&&S.out.compost};
const J=window.JAAK={S,still,W:0,H:0,draw:null,rects:{}};
const el=Object.fromEntries(ALL.map(k=>[k,$('#'+k)]));

/* ---------- where every square goes ---------- */
function plan(W,H,o){const R={},phone=W<H*1.08;root.classList.toggle('phone',phone);root.classList.toggle('side',!phone);root.classList.toggle('short',!phone&&H<520);
  if(phone){
    const strip=ks=>{const h=64,w=W/ks.length;ks.forEach((k,i)=>R[k]={x:i*w,y:H-h,w,h})};
    if(!o){const n=Math.min(H*.5,front(W)),bot=W>600?120:62,h=(H-n-bot)/3;R.name={x:0,y:0,w:W,h:n};PH.forEach((r,i)=>r.forEach((k,j)=>R[k]={x:j*W/2,y:n+i*h,w:W/2,h}));R.order={x:0,y:H-bot,w:W,h:bot}}
    else if(o==='name'){R.name={x:0,y:0,w:W,h:H-64};strip(ALL.filter(k=>k!=='name'))}
    else{R.name={x:0,y:0,w:W,h:52};R[o]={x:0,y:52,w:W,h:H-52-64};strip(ALL.filter(k=>k!=='name'&&k!==o))}
  }else{
    const low=H<520;let w0=!o?Math.max(low?300:320,Math.min(W*.29,520)):o==='name'||o==='order'?W*(W<900?.72:.66):Math.max(low?196:196,Math.min(W*.18,270)),oi=-1,oj=-1;
    GRID.forEach((r,i)=>r.forEach((k,j)=>{if(k===o){oi=i;oj=j}}));
    const big=(n,m,min,tot)=>{if(m<0)return Array(n).fill(tot/n);const s=Math.max(min,tot*.13);return Array.from({length:n},(_,i)=>i===m?tot-s*(n-1):s)};
    const cw=big(3,oj,low?72:88,W-w0),ch=big(2,oi,low?72:100,H),nh=!o?Math.min(H-(low?0:120),Math.max(H*.56,front(w0))):o==='name'?H-Math.max(72,H*.16):o==='order'?(low?52:64):Math.max(low?150:190,H*.3);
    R.name={x:0,y:0,w:w0,h:nh};R.order={x:0,y:nh,w:w0,h:Math.max(0,H-nh)};let y=0;GRID.forEach((r,i)=>{let x=w0;r.forEach((k,j)=>{R[k]={x,y,w:cw[j],h:ch[i]};x+=cw[j]});y+=ch[i]});
  }
  for(const k of ALL)R[k].k=k===o?1:0;return R}
/* the height the front page needs at this width */
let memo={};function front(w){const id=[w|0,root.dataset.l,J.H|0].join();if(memo[id])return memo[id];const n=el.name,c=n.className,st=n.style.cssText;n.className='sq';n.style.cssText=`width:${w}px;height:auto;visibility:hidden;position:absolute`;const lim=root.classList.contains('phone')?J.H*.4:J.H-110;n.classList.remove('tight');let h=n.offsetHeight;const tight=h>lim;if(tight){n.classList.add('tight');h=n.offsetHeight}n.className=c;n.style.cssText=st;memo[id]=h;memo['t'+id]=tight;return h}
let from={},to={},t0=-1e9,cur={};const DUR=calm?0:620;
function relay(jump){J.W=innerWidth;J.H=$('#farm').clientHeight;from=JSON.parse(JSON.stringify(cur));to=plan(J.W,J.H,S.open);
  // sheets are measured at their final size, so the picture knows how much room is left
  for(const k of ALL){const e=el[k],s=$('.sheet',e),on=k===S.open,r=to[k];e.classList.toggle('open',on);e.classList.toggle('bar',k==='name'&&!!S.open&&!on);e.classList.toggle('row',k==='name'&&!!S.open&&!on&&r.w>420&&J.W>=J.H*1.08);if(k==='name'){front(r.w);e.classList.toggle('tight',!S.open&&!!memo['t'+[r.w|0,root.dataset.l,J.H|0].join()])}
    e.classList.toggle('tiny',!on&&r.w<100&&J.W<J.H*1.08);e.classList.toggle('slim',!on&&k!=='name'&&!e.classList.contains('tiny')&&(r.h<104||r.w<190));
    if(s){s.hidden=!on;if(on){const top=k==='name'?52:0,wide=r.w>r.h*1.02&&r.w>430;e.classList.toggle('low',!wide);if(wide){const w=Math.round(Math.min(430,Math.max(250,r.w*(r.w<560?.5:.42))));s.style.cssText=`right:0;top:${top}px;width:${w}px;height:${r.h-top}px`;r.sh={x:0,y:top,w:r.w-w,h:r.h-top}}
        else{s.style.cssText=`left:0;bottom:0;width:100%;max-height:${Math.round(r.h*.62)}px`;const h=s.offsetHeight;r.sh={x:0,y:top,w:r.w,h:Math.max(90,r.h-h-top)}}}}
  const pad=Math.min(r.w,r.h)*.06;if(on&&r.sh)r.f={x:r.sh.x+pad*.6,y:r.sh.y+pad*.6,w:r.sh.w-pad*1.2,h:r.sh.h-pad*1.2};else{const tiny=e.classList.contains('tiny'),slim=e.classList.contains('slim'),lab=tiny?17:slim?(r.h<80&&r.w>200?4:36):J.W<J.H*1.08||J.H<520?28:Math.min(r.h*.4,root.dataset.l==='both'?66:58);const wideSlim=slim&&r.h<80&&r.w>200;r.f={x:wideSlim?r.w*.4:pad,y:pad,w:(wideSlim?r.w*.6:r.w-pad)-pad,h:Math.max(20,r.h-lab-pad*1.3)}}}
  if(jump||!Object.keys(from).length)from=JSON.parse(JSON.stringify(to));t0=jump?-1e9:clock();if(jump)J.jump=2}
const lerp=(a,b,t)=>a+(b-a)*t,ez=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
let last=0;function tick(now){if(!still){requestAnimationFrame(tick);if(document.hidden)return}const dt=Math.min(still?.6:.1,(now-last)/1000||.016);last=now;const u=DUR?ez(Math.min(1,Math.max(0,(now-t0)/DUR))):1;
  for(const k of ALL){const a=from[k]||to[k],b=to[k],r={x:lerp(a.x,b.x,u),y:lerp(a.y,b.y,u),w:lerp(a.w,b.w,u),h:lerp(a.h,b.h,u),k:lerp(a.k,b.k,u)};const g=(a.f||b.f),h=b.f;r.f={x:lerp(g.x,h.x,u),y:lerp(g.y,h.y,u),w:lerp(g.w,h.w,u),h:lerp(g.h,h.h,u)};
    // whole pixels, so no white line shows between two squares
    const x2=Math.round(r.x+r.w),y2=Math.round(r.y+r.h);r.x=Math.round(r.x);r.y=Math.round(r.y);r.w=x2-r.x;r.h=y2-r.y;cur[k]=r;const s=el[k].style;s.transform=`translate(${r.x}px,${r.y}px)`;s.width=r.w+'px';s.height=r.h+'px';if(!J.draw&&k!=='name'||!J.draw&&r.k>.5){const z=Math.min(r.f.w,r.f.h*1.2);s.backgroundSize=z+'px auto';s.backgroundPosition=`${r.f.x+(r.f.w-z)/2}px ${r.f.y+(r.f.h-z/1.2)/2}px`}}
  J.rects=cur;J.now=now/1000;if(J.draw)J.draw(cur,S,now/1000,dt);if(J.jump)J.jump--}

/* ---------- words that change ---------- */
const put=(id,h)=>{const e=$('#'+id);if(e&&e.innerHTML!==h)e.innerHTML=h};
function words(){const o=S.out,n=S.cows;
  const st={field:o.compost?[1,'No compost, thin rice','সাৰ নাই, ধান পাতল']:o.cows?[1,'Straw piles up','খেৰ দ’ম হৈ থাকে']:[0,'Straw goes to the cows','খেৰ গৰুলৈ যায়'],
    cows:o.cows?[1,'No milk, no dung','গাখীৰ নাই, গোবৰ নাই']:o.compost?[1,'Dung lies unused','গোবৰ এনেয়ে পৰি থাকে']:[0,'Dung goes to the compost','গোবৰ সাৰলৈ যায়'],
    compost:o.compost?[1,'Nothing for the soil','মাটিৰ বাবে একো নাই']:o.cows&&o.goats?[1,'Only leaves to rot','কেৱল পাত পচে']:o.cows?[1,'Only goat droppings','কেৱল ছাগলীৰ লাদ']:o.goats?[1,'Only cow dung','কেৱল গোবৰ']:[0,'Feeds field and garden','পথাৰ আৰু বাৰীলৈ যায়'],
    garden:o.compost?[1,'Small, pale plants','গছ সৰু আৰু শেঁতা']:o.goats?[1,'Spare leaves rot','ৰৈ যোৱা পাত পচি যায়']:o.cows?[1,'Less compost, less crop','সাৰ কম, পাচলি কম']:[0,'Leaves go to the goats','পাত ছাগলীলৈ যায়'],
    goats:o.goats?[1,'Nobody eats the leaves','পাত খাওঁতা নাই']:o.compost?[1,'Fewer leaves to eat','খাবলৈ পাত কম']:[0,'Droppings go to the compost','লাদ সাৰলৈ যায়'],
    pond:o.ducks?[1,'Less food for the fish','মাছৰ আহাৰ কম']:[0,'Ducks feed the fish','হাঁহৰ মলত মাছ বাঢ়ে'],
    order:o.cows||o.ducks||o.compost?[1,'Some things are missing','কিছু বস্তু নাই']:[0,'Fill the cart','গাড়ীখন ভৰাওক']};
  for(const k in st){const e=$('#s-'+k);put('s-'+k,two(st[k][1],st[k][2]));e.className=st[k][0]?'miss':''}
  const F={sali:['Winter rice stands from June to November. Kamrup grows paddy on 1,40,383 hectares.','শালি ধান জুনৰ পৰা নৱেম্বৰলৈ থাকে। কামৰূপত ধান হয় ১,৪০,৩৮৩ হেক্টৰত।'],mustard:['Mustard follows the winter rice, about November to February. Kamrup grows it on 15,820 hectares.','শালি ধানৰ পিছত সৰিয়হ, প্ৰায় নৱেম্বৰৰ পৰা ফেব্ৰুৱাৰীলৈ। কামৰূপত ইয়াৰ খেতি ১৫,৮২০ হেক্টৰত।'],boro:['Summer rice is irrigated and stands from November to May.','বৰো ধানত জলসিঞ্চন লাগে। নৱেম্বৰৰ পৰা মে’লৈ থাকে।']}[S.field];put('say-field',two(...F));
  put('o-cows',two(n,bn(n)));put('say-cows',o.cows?two('The cows are away, so there is no milk and no dung.','গৰু নাই, সেয়ে গাখীৰো নাই, গোবৰো নাই।'):two(`${n===1?'One cow gives':n+' cows give'} about ${n*10} to ${n*12} kg of dung a day, some ${en(n*330)} kg a month.`,`${bn(n)}জনী গৰুৱে দিনে প্ৰায় ${bn(n*10)}ৰ পৰা ${bn(n*12)} কেজি গোবৰ দিয়ে, মাহে প্ৰায় ${bn(en(n*330))} কেজি।`));
  const d=S.day;put('o-day',two(d,bn(d)));put('say-compost',o.compost?two('There is no heap today. Put the compost back from the first page.','আজি সাৰৰ দ’ম নাই।'):d<20?two('Three parts dung and one part farm waste start to rot.','তিনি ভাগ গোবৰ আৰু এভাগ পামৰ আৱৰ্জনা পচিবলৈ ধৰে।'):d<75?two('The worms are in. They eat the heap, and it sinks.','কেঁচু সোমাল। কেঁচুৱে খায় আৰু দ’মটো বহি যায়।'):two('Ready: dark, crumbly and packed in bags.','সাজু: ক’লা, গুড়ি গুড়ি, বস্তাত ভৰোৱা।'));
  const G={near:['Cabbage, brinjal and leafy greens. The goats get the outer leaves.','বন্ধাকবি, বেঙেনা আৰু শাক। বাহিৰৰ পাত ছাগলীয়ে পায়।'],middle:['Banana and lemon. Old banana leaves go to the goats.','কল আৰু নেমু। পুৰণি কলপাত ছাগলীলৈ যায়।'],edge:['Areca palms and a jackfruit tree. Goats love jackfruit leaves.','তামোল আৰু কঁঠাল। কঁঠালৰ পাত ছাগলীয়ে বৰ ভাল পায়।']}[S.ring];put('say-garden',two(...G));
  put('say-goats',o.goats?two('The goats are away. The leaves stay where they fall.','ছাগলী নাই। পাত য’ত পৰে, ত’তে থাকে।'):!S.tossed?two('Three goats are waiting.','তিনিটা ছাগলী ৰৈ আছে।'):S.ate?two('All gone. The droppings go to the compost.','সব শেষ। লাদ সাৰলৈ যায়।'):two('They are eating.','খাই আছে।'));
  const b=S.bigha,bl={.5:['½','আধা'],1:['1','১'],1.5:['1½','ডেৰ'],2:['2','২']}[b],lo=Math.round(b*32),hi=Math.round(b*40);put('o-pond',two(bl[0]+' bigha',bl[1]+' বিঘা'));put('say-pond',o.ducks?two('No ducks today, so the fish find less to eat.','আজি হাঁহ নাই, সেয়ে মাছে খাবলৈ কম পায়।'):two(`${bl[0]} bigha of water suits ${lo} to ${hi} ducks.`,`${bl[1]} বিঘা পানীত ${bn(lo)}ৰ পৰা ${bn(hi)}টা হাঁহ ৰাখিব পাৰি।`));
  const c=S.cart,tot=Object.keys(c).reduce((s,k)=>s+(S.off(k)?0:c[k]),0);for(const e of $$('.it')){const k=e.dataset.it;e.classList.toggle('no',S.off(k));$('output',e).textContent=S.off(k)?'0':c[k];$$('button',e).forEach(b=>b.disabled=S.off(k))}
  const miss=[o.cows&&['milk','গাখীৰ'],o.ducks&&['eggs','কণী'],o.compost&&['compost','সাৰ']].filter(Boolean);
  put('say-order',(tot?two(`${tot} ${tot===1?'load':'loads'} on the cart.`,`গাড়ীত ${bn(tot)}টা বস্তু।`):two('The cart is empty.','গাড়ীখন খালী।'))+(miss.length?' '+two(`No ${miss.map(x=>x[0]).join(', ')} today.`,`আজি ${miss.map(x=>x[1]).join(', ')} নাই।`):''));
  $$('.seg').forEach(g=>$$('button',g).forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===S[g.dataset.key]&&(g.dataset.key!=='leaf'||!!S.tossed))));$$('.tab').forEach(e=>e.hidden=e.dataset.tab!==S.tab);
  $$('[data-out]').forEach(b=>b.setAttribute('aria-pressed',o[b.dataset.out]));
}
function fresh(){words();if(S.open){const s=$('.sheet',el[S.open]);if(s&&el[S.open].classList.contains('low')&&s.offsetHeight!==fresh.h){fresh.h=s.offsetHeight;relay()}}}

/* ---------- moving about ---------- */
function go(k,push=true,jump){k=ALL.includes(k)?k:'';const was=S.open;S.open=k;if(k==='compost'&&was!==k&&!S.out.compost)S.day=S.day||0;words();relay(jump);fresh.h=0;if(k&&!jump){const h=$('.sheet h2',el[k]);$('.sheet',el[k]).scrollTop=0;h.focus({preventScroll:true})}
  if(push){const u=k?'#'+(k==='name'?'about':k):location.pathname+location.search;if(was!==k)try{history.pushState(null,'',u)}catch(e){}}}
addEventListener('popstate',()=>go(hash(),false));addEventListener('hashchange',()=>go(hash(),false));
const hash=()=>{const h=location.hash.slice(1);return h==='about'?'name':h};
function lang(l){root.dataset.l=l;root.lang=l==='as'?'as':'en';$$('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===l));memo={};try{localStorage.jaak=l}catch(e){}relay()}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
  if('go'in d)return go(d.go);if(d.lang)return lang(d.lang);
  if(d.out){S.out[d.out]=!S.out[d.out];return words()}
  const g=b.closest('.seg');if(g){S[g.dataset.key]=d.v;if(g.dataset.key==='leaf'){S.tossed=J.now||1;S.ate=false}return fresh()}
  const it=b.closest('.it');if(it){const k=it.dataset.it;S.cart[k]=Math.max(0,Math.min(6,S.cart[k]+ +d.d));return fresh()}
  if(b.id==='feed'){S.fed=J.now}if(b.id==='call')S.call=J.now;
  if(b.id==='copy')copy(b)});
document.addEventListener('input',e=>{const v=+e.target.value;if(e.target.id==='r-cows')S.cows=v;if(e.target.id==='r-day')S.day=v;if(e.target.id==='r-pond')S.bigha=v;fresh()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&S.open)go('')});
async function copy(b){const c=S.cart,U={rice:'Rice 25 kg',veg:'Vegetables 10 kg',milk:'Milk 10 litres',eggs:'Duck eggs, tray of 30',fish:'Fish 5 kg',compost:'Compost 40 kg'},l=Object.keys(c).filter(k=>c[k]&&!S.off(k)).map(k=>`${U[k]} x ${c[k]}`);
  if(!l.length){put('say-order',two('Put something on the cart first.','প্ৰথমে গাড়ীত কিবা এটা দিয়ক।'));return}
  const s='Order for Jaak (sample)\n'+l.join('\n');let ok=true;try{await navigator.clipboard.writeText(s)}catch(e){const a=document.createElement('textarea');a.value=s;a.style.cssText='position:fixed;opacity:0';document.body.append(a);a.select();ok=document.execCommand('copy');a.remove()}
  put('say-order',ok?two('Copied. A real site would open WhatsApp here.','কপি হ’ল। আচল ৱেবছাইটত ইয়াত WhatsApp খোল খাব।'):two('Your browser did not allow copying.','ব্ৰাউজাৰে কপি কৰিবলৈ নিদিলে।'))}
setInterval(()=>{if(S.open==='goats'&&S.tossed)words()},500);

let l=q.get('l');if(!l)try{l=localStorage.jaak}catch(e){}root.dataset.l=['en','both','as'].includes(l)?l:'en';root.lang=root.dataset.l==='as'?'as':'en';$$('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===root.dataset.l));
words();J.W=innerWidth;J.H=$('#farm').clientHeight;plan(J.W,J.H,'');go(hash(),false,true);requestAnimationFrame(tick);J.go=go;J.lang=lang;J.run=(sec,n=6)=>{const d=J.draw;for(let i=0;i<n;i++){fake+=sec/n*1000;J.draw=i===n-1?d:(r,S,t,dt)=>d&&d(r,S,t,dt,true);tick(fake)}J.draw=d};
let rz;addEventListener('resize',()=>{memo={};clearTimeout(rz);relay(true)});if(document.fonts)document.fonts.ready.then(()=>{memo={};relay(true)});
})();
