# Writes index.html. Every fixed line is here, English then Telugu. Run: python3 src/build.py
import os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
U='https://websitopedia.in/jeedikomma/'; V='1'
def t(e,m): return f'<span lang="en">{e}</span><span lang="te">{m}</span>'
def head(i,e,m,p,pm,tag='h2'): return f'<div class="lead"><{tag} id="h-{i}">{t(e,m)}</{tag}><p>{t(p,pm)}</p></div>'
def seg(k,label,opts): return f'<div class="seg" role="group" aria-label="{label}" data-key="{k}">'+''.join(f'<button type="button" data-v="{v}">{t(e,m)}</button>' for v,e,m in opts)+'</div>'
def dl(rows): return '<dl>'+''.join(f'<div><dt>{t(a,b)}</dt><dd>{t(c,d)}</dd></div>' for a,b,c,d in rows)+'</dl>'
NAV=[('tree','Tree','చెట్టు'),('nut','Nut','గింజ'),('year','Year','ఏడాది'),('land','Land','నేల'),('grades','Grades','గ్రేడ్లు'),('order','Order','ఆర్డర్'),('visit','Visit','రండి')]
MON=[('J','జ'),('F','ఫి'),('M','మా'),('A','ఏ'),('M','మే'),('J','జూ'),('J','జు'),('A','ఆ'),('S','సె'),('O','అ'),('N','న'),('D','డి')]
FACTS=[
('Jeedikomma, its members and its stock are made up for this sample. No licence, certificate or grant is claimed.','జీడికొమ్మ, దాని సభ్యులు, సరుకు ఈ నమూనా కోసం ఊహించినవి. లైసెన్స్, సర్టిఫికెట్ లేదా గ్రాంట్ ఉన్నట్టు చెప్పడం లేదు.'),
('Tree, nut and months: the BPP-8 variety from the Bapatla research station. Flowers February to April; 14.5 kg of raw nuts a tree; 29% of the nut is kernel (Indian Farming, ICAR). A young or dry tree gives less.','చెట్టు, గింజ, నెలలు: బాపట్ల పరిశోధన కేంద్రం వారి BPP-8 రకం. ఫిబ్రవరి నుంచి ఏప్రిల్ వరకు పూత; చెట్టుకు 14.5 కిలోల పచ్చి గింజలు; అందులో 29% పప్పు (Indian Farming, ICAR). లేత చెట్టు, నీళ్లు అందని చెట్టు తక్కువ ఇస్తాయి.'),
('Other months of work are a common pattern, not a district record.','మిగతా నెలల పనులు సాధారణ పద్ధతి, జిల్లా రికార్డు కాదు.'),
('Soil and spacing: NABARD cashew model on the TNAU site. 7.5 m by 7.5 m is 175 trees a hectare, about 70 an acre.','నేల, దూరం: TNAU సైట్‌లోని NABARD జీడి నమూనా. 7.5 మీ × 7.5 మీ అంటే హెక్టారుకు 175 చెట్లు, ఎకరానికి సుమారు 70.'),
('Black soil in 57.6% of villages: Krishna district website.','57.6% గ్రామాల్లో నల్ల నేల: కృష్ణా జిల్లా వెబ్‌సైట్.'),
('Kernel counts: the trade counts kernels in a pound (454 g). We show the highest count for each grade in 100 g.','పప్పుల లెక్క: వ్యాపారంలో ఒక పౌండులో (454 గ్రా) ఎన్ని పప్పులో లెక్కిస్తారు. ఇక్కడ 100 గ్రాములకు ఒక్కో గ్రేడ్ గరిష్ఠ లెక్క చూపించాం.'),
('Shell oil: NOAA CAMEO Chemicals data sheet and Deccan Herald, 10 July 2026.','పెంకు నూనె: NOAA CAMEO Chemicals డేటా షీట్, Deccan Herald, 10 జూలై 2026.'),
('Kalamkari of Machilipatnam and Pedana has a Geographical Indication. These drawings only borrow its colours and its order of work; they are not Kalamkari.','మచిలీపట్నం, పెడన కలంకారీకి భౌగోళిక గుర్తింపు (GI) ఉంది. ఈ బొమ్మలు దాని రంగులు, పని వరుస మాత్రమే తీసుకున్నాయి; ఇవి కలంకారీ కావు.')]
D='Sample animated 2D website by Websitopedia for a made-up cashew growers’ company in Krishna district, Andhra Pradesh. A cashew tree draws itself line by line, in English, Telugu or both.'
T='Jeedikomma · Krishna cashew 2D website | Websitopedia sample'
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
<title>{T}</title>
<meta name="description" content="{D}">
<link rel="canonical" href="{U}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Websitopedia">
<meta property="og:locale" content="en_IN">
<meta property="og:url" content="{U}">
<meta property="og:title" content="{T}">
<meta property="og:description" content="{D}">
<meta property="og:image" content="{U}assets/img/og.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A cashew tree drawn in the colours of printed cloth on madder red, with the words The nut that hangs outside the fruit">
<meta name="theme-color" content="#9e1f22">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alegreya+Sans:wght@400;500;700&family=Noto+Sans+Telugu:wght@400;500;700&family=Ramaraja&display=swap">
<link rel="stylesheet" href="assets/css/site.css?v={V}">
<script>try{{const l=new URLSearchParams(location.search).get('l')||localStorage.getItem('jk-l');if(l==='both'||l==='te')document.documentElement.dataset.l=l}}catch(e){{}}</script>
</head>
<body>
<a class="skip" href="#nut">{t('Skip to content','విషయానికి వెళ్ళండి')}</a>
<header id="bar">
  <a class="back" href="https://websitopedia.in/">&larr; Websitopedia</a>
  <a class="logo" href="#tree">{t('Jeedikomma','జీడికొమ్మ')}</a>
  <nav aria-label="Menu">{''.join(f'<a href="#{i}">{t(e,m)}</a>' for i,e,m in NAV)}</nav>
  <div class="langs" role="group" aria-label="Language"><button type="button" data-lang="en" aria-label="English">EN</button><button type="button" data-lang="both" aria-label="English and Telugu">EN + తె</button><button type="button" data-lang="te" lang="te">తెలుగు</button></div>
  <svg id="vine" aria-hidden="true"></svg>
</header>
<main>
<section id="tree" class="red" aria-labelledby="h-tree"><div class="wrap hero">
  <div class="words">{head('tree','The nut that hangs outside the fruit','పండు బయట వేలాడే గింజ','We grow cashew near the mouth of the Krishna. Watch our tree being made the way Machilipatnam makes its cloth: the line first, then the colour.','కృష్ణా నది సముద్రంలో కలిసే చోట మేం జీడి పండిస్తాం. మచిలీపట్నంలో బట్ట మీద బొమ్మ వేసినట్టే మా చెట్టు తయారవుతుంది, చూడండి: ముందు గీత, తర్వాత రంగు.','h1')}
  <p class="say" id="s-tree" role="status"></p><div class="acts"><button type="button" class="btn" id="shake">{t('Shake the tree','చెట్టు ఊపండి')}</button><button type="button" class="btn line" id="redraw">{t('Draw it again','మళ్ళీ గీయండి')}</button></div></div>
  <svg id="big" class="draw" viewBox="0 0 900 860" role="img" aria-label="A cashew tree with flowers, fruit and two parrots"></svg></div></section>
<div class="edge"></div>
<section id="nut" class="cloth" aria-labelledby="h-nut"><div class="wrap two"><svg id="open" class="draw" viewBox="0 0 620 620" role="img" aria-label="A cashew fruit opened layer by layer"></svg><div>{head('nut','Four doors to one kernel','ఒక పప్పుకు నాలుగు తలుపులు','Every other fruit hides its seed inside. The cashew hangs it out in the open, and then locks it.','మిగతా పండ్లు గింజను లోపల దాచుకుంటాయి. జీడి మాత్రం బయటే వేలాడదీసి, తాళం వేస్తుంది.')}
{seg('layer','Layer',[('0','Fruit','పండు'),('1','Shell','పెంకు'),('2','Skin','పొర'),('3','Kernel','పప్పు')])}<p class="say" id="s-nut" role="status"></p></div></div></section>
<div class="edge flip"></div>
<section id="year" class="blue" aria-labelledby="h-year"><div class="wrap two"><div>{head('year','Flowers in February, nuts in the heat','ఫిబ్రవరిలో పూత, ఎండల్లో కాయ','Turn the wheel. The whole year’s money falls to the ground between April and June.','చక్రం తిప్పండి. ఏడాది డబ్బంతా ఏప్రిల్ నుంచి జూన్ లోపు నేల మీద రాలుతుంది.')}
<div class="months" role="group" aria-label="Month">{''.join(f'<button type="button" data-m="{n}">{t(a,b)}</button>' for n,(a,b) in enumerate(MON))}</div><p class="say" id="s-year" role="status"></p></div><svg id="wheel" class="draw" viewBox="0 0 620 620" role="img" aria-label="A wheel of twelve petals, one for each month"></svg></div></section>
<div class="edge"></div>
<section id="land" class="gold" aria-labelledby="h-land"><div class="wrap">{head('land','Is your land right for cashew?','మీ నేల జీడికి సరిపోతుందా?','Tap your soil. Cashew can live on poor land, but it cannot stand with its feet in water.','మీ నేల ఏదో తాకండి. జీడి బీద నేలలో బతుకుతుంది, కానీ కాళ్ళు నీళ్ళలో పెట్టుకుని నిలబడలేదు.')}
{seg('soil','Soil',[('red','Red loam','ఎర్ర నేల'),('sand','Coastal sand','సముద్రపు ఇసుక'),('clay','Black clay','నల్ల రేగడి')])}<p class="say" id="s-land" role="status"></p><svg id="soil" viewBox="0 -90 1100 520" role="img" aria-label="A young cashew tree in the chosen soil"></svg></div></section>
<div class="edge flip"></div>
<section id="grades" class="cloth" aria-labelledby="h-grades"><div class="wrap two"><div>{head('grades','A smaller number means a bigger nut','సంఖ్య తగ్గితే పప్పు పెరుగుతుంది','W240 means up to 240 whole white kernels in a pound. Here is what 100 grams of each looks like.','W240 అంటే ఒక పౌండులో 240 వరకు తెల్లని గుండు పప్పులు. ఒక్కో గ్రేడ్ 100 గ్రాములు ఇలా ఉంటాయి.')}
{seg('grade','Grade',[('180','W180','W180'),('240','W240','W240'),('320','W320','W320'),('450','W450','W450')])}<p class="say" id="s-grades" role="status"></p></div><svg id="plate" viewBox="0 0 620 620" role="img" aria-label="Cashew kernels on a plate"></svg></div></section>
<div class="edge"></div>
<section id="order" class="green" aria-labelledby="h-order"><div class="wrap two"><div>{head('order','How many trees is your order?','మీ ఆర్డర్‌కు ఎన్ని చెట్లు కావాలి?','Slide to the kernels you need. We count back to the raw nuts and the trees.','మీకు కావలసిన పప్పు ఎంతో జరపండి. పచ్చి గింజలు, చెట్లు మేం లెక్కిస్తాం.')}
<label for="r-kg">{t('Kernels','పప్పు')} <output id="o-kg" for="r-kg"></output></label><input type="range" id="r-kg" min="10" max="300" step="10" value="50"><p class="sum" id="s-sum" role="status"></p><button type="button" class="btn" id="copy">{t('Copy this order','ఈ ఆర్డర్ కాపీ చేయండి')}</button><p class="say small" id="s-copy" role="status"></p></div><svg id="grove" viewBox="0 0 620 520" role="img" aria-label="The trees that this order needs"></svg></div></section>
<div class="edge flip"></div>
<section id="visit" class="red" aria-labelledby="h-visit"><div class="wrap two top"><div>{head('visit','Come in May, when the nuts are falling','మే నెలలో రండి, గింజలు రాలుతుంటాయి','Ghantasala side, Krishna district, Andhra Pradesh. Machilipatnam is about 21 km east.','ఘంటసాల వైపు, కృష్ణా జిల్లా, ఆంధ్రప్రదేశ్. మచిలీపట్నం తూర్పున సుమారు 21 కి.మీ.')}
<h3>{t('What your real site would show','మీ అసలు వెబ్‌సైట్‌లో ఇవి ఉంటాయి')}</h3>{dl([('Registration','నమోదు','Company number and date','కంపెనీ నంబర్, తేదీ'),('Directors','డైరెక్టర్లు','Names and photos, with their consent','పేర్లు, ఫొటోలు, వారి అనుమతితో'),('Food licence','ఆహార లైసెన్స్','Number, if you shell and pack','మీరే పప్పు తీసి ప్యాక్ చేస్తే, దాని నంబర్'),('Phone, email','ఫోన్, ఈమెయిల్','Your number and company email','మీ నంబర్, కంపెనీ ఈమెయిల్'),('Members','సభ్యులు','How to join; one member, one vote','ఎలా చేరాలి; ఒక సభ్యుడికి ఒక ఓటు')])}</div>
<div class="src"><h3>{t('Where the facts come from','ఈ విషయాలు ఎక్కడివి')}</h3><ul>{''.join(f'<li>{t(a,b)}</li>' for a,b in FACTS)}</ul></div></div></section>
</main>
<footer><div class="wrap"><p>{t('Jeedikomma is a made-up company.','జీడికొమ్మ ఊహించిన కంపెనీ.')}</p><a href="https://websitopedia.in/">{t('Designed by Websitopedia','రూపకల్పన: Websitopedia')}</a></div></footer>
<script src="assets/js/art.js?v={V}"></script>
<script src="assets/js/site.js?v={V}"></script>
</body>
</html>
'''
open('index.html','w',encoding='utf-8').write(html)
