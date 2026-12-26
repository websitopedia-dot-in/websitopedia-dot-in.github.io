# writes index.html from one list of words, so each line exists once
def t(en, od): return f'<span lang="en">{en}</span><span lang="or">{od}</span>'
P = [
 ('field','h1','Rua','ରୁଆ','The day we plant, the water already shows the harvest.','ରୋଇବା ଦିନ ହିଁ ପାଣିରେ ଅମଳ ଦିଶେ।',
  '<button type="button" class="btn" data-flip>'+t('Turn the field over','କିଆରି ଓଲଟାନ୍ତୁ')+'</button><button type="button" class="btn line" data-go="6">'+t('Order rice','ଚାଉଳ ମଗାନ୍ତୁ')+'</button>'),
 ('land','h2','High, middle or low land','ଢିପ, ମଧ୍ୟମ ନା ଖାଲ ଜମି','Each height holds water differently, so each gets its own rice.','ପ୍ରତି ଜମିରେ ପାଣି ଅଲଗା ରହେ, ତେଣୁ ଧାନ ବି ଅଲଗା।',
  ('Land','land',[('high','High','ଢିପ'),('mid','Middle','ମଧ୍ୟମ'),('low','Low','ଖାଲ'),('scent','Scented','ବାସନା')])),
 ('days','h2','Wait until the two match','ଦୁହେଁ ସମାନ ହେବା ଯାଏ','Slide the days. When the field looks like the water, cut it.','ଦିନ ଆଗକୁ ନିଅନ୍ତୁ। କିଆରି ଓ ପାଣି ସମାନ ଦିଶିଲେ ଧାନ କାଟନ୍ତୁ।','DAYS'),
 ('grain','h2','One paddy grain, four forms','ଗୋଟିଏ ଧାନ, ଚାରି ରୂପ','Above, the grain in its husk. In the water, what you eat.','ଉପରେ ଚୋପା ସହ ଧାନ। ପାଣିରେ, ଯାହା ଆପଣ ଖାଆନ୍ତି।',
  ('Form','form',[('arua','Arua','ଅରୁଆ'),('usuna','Usuna','ଉଷୁନା'),('chuda','Chuda','ଚୁଡ଼ା'),('mudhi','Mudhi','ମୁଢ଼ି')])),
 ('plate','h2','Then rice goes back to water','ଭାତ ପୁଣି ପାଣିକୁ ଫେରେ','Cook it, add water, and it is pakhala. Pick yours.','ଭାତ ରାନ୍ଧି ପାଣି ଦେଲେ ପଖାଳ। ଆପଣଙ୍କ ପସନ୍ଦର ବାଛନ୍ତୁ।',
  ('Pakhala','dish',[('saja','Saja','ସଜ'),('basi','Basi','ବାସି'),('dahi','Dahi','ଦହି'),('jeera','Jeera','ଜୀରା')])),
 ('again','h2','Cut, and already green again','କଟା ସରିଲା, ପୁଣି ସବୁଜ','Straw above. In the water, the next monsoon’s field.','ଉପରେ ନଡ଼ା। ପାଣିରେ ଆସନ୍ତା ବର୍ଷାର କିଆରି।',
  '<button type="button" class="btn line" data-go="0">'+t('Plant again','ପୁଣି ରୋଇବା')+'</button><button type="button" class="btn" data-go="6">'+t('Order rice','ଚାଉଳ ମଗାନ୍ତୁ')+'</button>'),
 ('order','h2','Your sacks, and their land','ଆପଣଙ୍କ ବସ୍ତା ଓ ତା’ର ଜମି','One tile above is one acre. One sack below is 50 kg.','ଉପରେ ଗୋଟିଏ ଖଣ୍ଡ ଏକ ଏକର। ତଳେ ଗୋଟିଏ ବସ୍ତା ୫୦ କିଲୋ।','ORDER'),
]
def seg(label, key, opts, cls=''):
  return f'<div class="seg {cls}" role="group" aria-label="{label}" data-key="{key}">'+''.join(f'<button type="button" data-v="{v}">{t(a,b)}</button>' for v,a,b in opts)+'</div>'
def ctl(c):
  if c=='DAYS': return '<div class="feed"><label for="r-day">'+t('Naveen rice, days since sowing','ନବୀନ ଧାନ, ବୁଣିବା ପରର ଦିନ')+'</label><output for="r-day" id="o-day"></output><input type="range" id="r-day" min="23" max="120" step="1" value="23"></div>'
  if c=='ORDER': return seg('Rice','rice',[('usuna','Usuna','ଉଷୁନା'),('arua','Arua','ଅରୁଆ'),('paddy','Paddy','ଧାନ')])+seg('Tonnes','tonnes',[('1','1 t','୧ ଟନ୍'),('5','5 t','୫ ଟନ୍'),('10','10 t','୧୦ ଟନ୍'),('20','20 t','୨୦ ଟନ୍')])+'<button type="button" class="btn" id="copy"></button>'
  if isinstance(c,tuple): return seg(*c)
  return c
panels=''
for i,(id,h,en,od,pe,po,c) in enumerate(P):
  panels+=f'''    <section class="panel" id="{id}" aria-labelledby="h-{id}">
      <div class="sky"><{h} id="h-{id}">{t(en,od)}</{h}><p>{t(pe,po)}</p></div>
      <div class="wat"><div class="under" lang="or"><p class="uh">{od}</p><p>{po}</p></div><p class="say" role="status"></p><div class="ctl">{ctl(c)}</div></div>
    </section>
'''
N=len(P)
facts=[
('Rua, its members and its stock are made up for this sample. No licence or certificate is claimed.','ରୁଆ, ତା’ର ସଭ୍ୟ ଓ ଚାଉଳ ଏହି ନମୁନା ପାଇଁ କାଳ୍ପନିକ। କୌଣସି ଲାଇସେନ୍ସ ବା ପ୍ରମାଣପତ୍ର ଦାବି କରାଯାଇନାହିଁ।'),
('Days and yields of the four rices: variety lists of the rice research institute at Cuttack (ICAR-CRRI). They are the institute’s figures, not a promise.','ଚାରି କିସମର ଦିନ ଓ ଅମଳ: କଟକ ଧାନ ଗବେଷଣା ପ୍ରତିଷ୍ଠାନ (ICAR-CRRI)ର ତାଲିକା। ଏହା ପ୍ରତିଷ୍ଠାନର ତଥ୍ୟ, ଗ୍ୟାରେଣ୍ଟି ନୁହେଁ।'),
('Sowing in mid June: the ICAR-CRIDA crop plan for Kendujhar. Planting at 21 to 25 days: OUAT farm advice, July 2025. Flowers about 30 days before harvest: Assam Agricultural University. Dates on the slider are an example year.','ଜୁନ୍ ମଝିରେ ବୁଣା: କେନ୍ଦୁଝର ପାଇଁ ICAR-CRIDA ଯୋଜନା। ୨୧ ରୁ ୨୫ ଦିନର ତଳି ରୋଇବା: OUAT ପରାମର୍ଶ, ଜୁଲାଇ ୨୦୨୫। ଅମଳର ପ୍ରାୟ ୩୦ ଦିନ ଆଗରୁ ଫୁଲ: ଆସାମ କୃଷି ବିଶ୍ୱବିଦ୍ୟାଳୟ। ସ୍ଲାଇଡର୍‌ର ତାରିଖ ଏକ ଉଦାହରଣ ବର୍ଷର।'),
('67 kg of rice from 100 kg of paddy: the ratio the Government of India uses for milling, as given by the national auditor, 2015.','୧୦୦ କିଲୋ ଧାନରୁ ୬୭ କିଲୋ ଚାଉଳ: ଭାରତ ସରକାରଙ୍କ କୁଟା ହିସାବ, CAG ରିପୋର୍ଟ ୨୦୧୫।'),
('Acres for an order: Kendujhar’s average of 1,996 kg of rice a hectare, 2005 to 2010 (ICAR-CRIDA). Newer yields may be higher.','ବରାଦ ପାଇଁ ଏକର: କେନ୍ଦୁଝରର ହାରାହାରି, ହେକ୍ଟର ପିଛା ୧,୯୯୬ କିଲୋ ଚାଉଳ, ୨୦୦୫ ରୁ ୨୦୧୦ (ICAR-CRIDA)। ଏବେ ଅମଳ ଅଧିକ ହୋଇପାରେ।'),
('Pakhala, its kinds and hours: Wikipedia, and “My Beloved Pakhala”, Lost Recipes of Odisha.','ପଖାଳର ପ୍ରକାର ଓ ସମୟ: ୱିକିପିଡ଼ିଆ ଏବଂ “My Beloved Pakhala”, Lost Recipes of Odisha।'),
]
co=[('Farmer members','ଚାଷୀ ସଭ୍ୟ','Your number here','ଆପଣଙ୍କ ସଂଖ୍ୟା'),('Rice we sell','ଆମ ଚାଉଳ','Your varieties and prices','ଆପଣଙ୍କ କିସମ ଓ ଦାମ୍'),('Directors','ନିର୍ଦ୍ଦେଶକ','Names and photos, with their consent','ନାଁ ଓ ଫଟୋ, ସେମାନଙ୍କ ସମ୍ମତିରେ'),('Office and phone','ଅଫିସ୍ ଓ ଫୋନ୍','Place, number and hours','ଠିକଣା, ନମ୍ବର ଓ ସମୟ')]
TITLE='Rua · Kendujhar rice 3D website | Websitopedia sample'
DESC='Sample 3D website by Websitopedia for a made-up rice farmers’ company in Kendujhar, Odisha: the field above the water, its harvest in the reflection. English, Odia or both.'
html=f'''<!DOCTYPE html>
<html lang="en" data-l="en">
<head>
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-CTXTHWFW3K"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){{dataLayer.push(arguments);}}
  gtag('js', new Date());
  gtag('config', 'G-CTXTHWFW3K');
</script>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{TITLE}</title>
<meta name="description" content="{DESC}">
<link rel="canonical" href="https://websitopedia.in/rua/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Websitopedia">
<meta property="og:locale" content="en_IN">
<meta property="og:url" content="https://websitopedia.in/rua/">
<meta property="og:title" content="{TITLE}">
<meta property="og:description" content="Sample 3D website for a made-up rice farmers’ company in Odisha. The field stands above the water, and the water shows its harvest. English and Odia.">
<meta property="og:image" content="https://websitopedia.in/rua/assets/img/og.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Rua: rice farmers of Kendujhar, a 3D website by Websitopedia">
<meta name="theme-color" content="#a9cdc3">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alkatra:wght@500;600&family=Baloo+Bhaina+2:wght@400;500;700&display=swap">
<link rel="stylesheet" href="assets/css/site.css?v=1">
<script>document.documentElement.classList.add('js')</script>
</head>
<body>
<a class="skip" href="#visit">{t('Skip to contact','ଯୋଗାଯୋଗକୁ ଯାଆନ୍ତୁ')}</a>
<main>
<div class="walk" id="top">
  <div class="stops" aria-hidden="true">{'<i></i>'*N}</div>
  <div id="stage">
    <svg id="flat" aria-hidden="true"></svg>
    <canvas id="gl" role="img" aria-label="A still paddy field. Above the water stands the field now; in the water stands what it will become."></canvas>
    <div class="fit">
    <header class="nav">
      <a class="back" href="https://websitopedia.in/">&larr; Websitopedia</a>
      <a class="logo" href="#field" data-go="0">{t('Rua','ରୁଆ')}</a>
      <div class="langs" role="group" aria-label="Language"><button type="button" data-lang="en" aria-pressed="true">English</button><button type="button" data-lang="both" aria-pressed="false" aria-label="English and Odia">EN + ଓଡ଼ିଆ</button><button type="button" data-lang="or" lang="or" aria-pressed="false">ଓଡ଼ିଆ</button></div>
    </header>
    <div class="panels">
{panels}    </div>
    <button type="button" class="flip" data-flip aria-pressed="false" aria-label="Turn the world over"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v13m0 0-4-4m4 4 4-4M17 20V7m0 0-4 4m4-4 4 4"/></svg></button>
    <nav class="bar" aria-label="Parts of the page"><button type="button" class="step" id="prev">&larr;</button><ol id="dots"></ol><button type="button" class="step" id="next"></button></nav>
    </div>
  </div>
</div>

<section class="visit" id="visit">
  <div class="in">
    <div>
      <h2>{t('Come when the field is full of water','କିଆରିରେ ପାଣି ଥିବାବେଳେ ଆସନ୍ତୁ')}</h2>
      <p class="big">{t('See the rice standing, talk to the family that planted it, then talk about the price.','ଛିଡ଼ା ଧାନ ଦେଖନ୍ତୁ, ଯେଉଁ ପରିବାର ରୋଇଛନ୍ତି ସେମାନଙ୍କ ସହ କଥା ହୁଅନ୍ତୁ, ତା’ପରେ ଦାମ୍ କଥା।')}</p>
      <p class="big">{t('Rua is the Odia word for planting out young rice.','ଧାନ ତଳିକୁ ଆଣି କିଆରିରେ ଲଗାଇବାକୁ ରୁଆ କୁହନ୍ତି।')}</p>
    </div>
    <dl class="co">
{''.join(f'      <div><dt>{t(a,b)}</dt><dd>{t(c,d)}</dd></div>' + chr(10) for a,b,c,d in co)}    </dl>
  </div>
</section>
<footer class="foot"><div class="in">
  <p>{t('Rua is a made-up company. This is a sample website by','ରୁଆ ଏକ କାଳ୍ପନିକ କମ୍ପାନୀ। ଏହି ନମୁନା ୱେବସାଇଟ୍ ତିଆରି କରିଛି')} <a href="https://websitopedia.in/">Websitopedia</a>.</p>
  <details><summary>{t('Where the facts come from','ତଥ୍ୟ କେଉଁଠୁ ଆସିଛି')}</summary><ul>
{''.join(f'    <li>{t(a,b)}</li>'+chr(10) for a,b in facts)}  </ul></details>
</div></footer>
</main>
<script src="assets/js/ui.js?v=1"></script>
<script type="module" src="assets/js/scene.min.js?v=1"></script>
</body>
</html>
'''
open('index.html','w').write(html)
