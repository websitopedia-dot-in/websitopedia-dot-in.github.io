# Writes the six pages. Every fixed line is here, English then Hindi. Run: python3 src/build.py
import os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
U='https://websitopedia.in/akhra/'; V='1'
def t(e,h): return f'<span lang="en">{e}</span><span lang="hi">{h}</span>'
P=[('index','Home','मुख्य','5:30','sun'),('women','Women','महिलाएँ','8:00','sun'),('crops','Crops','फ़सल','12:00','sun'),('year','Year','साल','4:00','sun'),('kitchen','Kitchen','रसोई','6:30','sun'),('order','Order','ऑर्डर','8:30','moon')]
WHEN={'index':('Half past five, dawn','सुबह साढ़े पाँच'),'women':('Eight in the morning','सुबह आठ बजे'),'crops':('Noon','दोपहर बारह बजे'),'year':('Four in the afternoon','शाम चार बजे'),'kitchen':('Half past six, evening','शाम साढ़े छह'),'order':('Half past eight, night','रात साढ़े आठ')}
def hero(k,e,h,p,ph,extra=''): return f'<section class="hero {k}"><svg class="scene" data-scene="{k}" aria-hidden="true"></svg><div class="wrap"><p class="when">{t(*WHEN[k])}</p><h1>{t(e,h)}</h1><p class="sub">{t(p,ph)}</p>{extra}</div></section>'
def seg(k,label,opts): return f'<div class="seg" role="group" aria-label="{label}" data-key="{k}">'+''.join(f'<button type="button" data-v="{v}">{t(e,m)}</button>' for v,e,m in opts)+'</div>'
def dl(rows): return '<dl>'+''.join(f'<div><dt>{t(a,b)}</dt><dd>{t(c,d)}</dd></div>' for a,b,c,d in rows)+'</dl>'
def nxt(f,e,h): return f'<section class="next"><div class="wrap"><a href="{f}.html">{t(e,h)}</a></div></section>'
DAY=[('index','We walk out before the heat.','धूप चढ़ने से पहले हम निकल पड़ती हैं।'),('women','We sit in a circle and decide.','गोल घेरे में बैठकर फ़ैसला करती हैं।'),('crops','We look at the maize and the madua.','मकई और मड़ुआ को देखती हैं।'),('year','We plan the next bend in the road.','सड़क के अगले मोड़ की तैयारी करती हैं।'),('kitchen','We eat what we grow.','जो उगाती हैं, वही खाती हैं।'),('order','We answer the day’s orders.','दिन भर के ऑर्डर का जवाब देती हैं।')]
B={}
B['index']=hero('index','Where the village sits down together','जहाँ गाँव साथ बैठता है','An akhra is the open ground in a Jharkhand village where people meet and decide. Ours is run by women who grow maize and madua near Patratu.','अखड़ा गाँव की वह खुली जगह है जहाँ लोग मिलते हैं और फ़ैसला करते हैं। हमारा अखड़ा पतरातू के पास मकई और मड़ुआ उगाने वाली महिलाएँ चलाती हैं।',f'<a class="btn" href="women.html">{t("Walk the day with us","हमारे साथ दिन बिताइए")}</a>')+f'''
<section class="paper"><div class="wrap"><h2>{t('One day, six stops','एक दिन, छह पड़ाव')}</h2><ol class="day">{''.join(f'<li><a href="{f}.html"><b>{P[i][3]}</b><span class="what">{t(e,h)}</span></a></li>' for i,(f,e,h) in enumerate(DAY))}</ol></div></section>
<section class="corn"><div class="wrap two"><div><h2>{t('Two grains for the high fields','ऊँची ज़मीन के दो अनाज')}</h2><p>{t('Rice takes the low, wet land. On the slopes above it the rain runs off, and maize and madua do well there. Maize hates standing water; madua asks for very little.','नीची, गीली ज़मीन पर धान होता है। उसके ऊपर ढलान से पानी बह जाता है, वहाँ मकई और मड़ुआ अच्छे होते हैं। मकई को जमा पानी पसंद नहीं; मड़ुआ बहुत कम माँगता है।')}</p><a class="btn" href="crops.html">{t('See them grow','इन्हें बढ़ते देखिए')}</a></div><svg class="pic" data-pic="slope" viewBox="0 0 640 440" aria-hidden="true"></svg></div></section>'''
B['women']=hero('women','Everyone sits on the same ground','सब एक ही ज़मीन पर बैठती हैं','No chair is higher than another. Tap a woman to hear what she looks after.','किसी की कुर्सी ऊँची नहीं। किसी महिला को छूकर जानिए कि वह क्या सँभालती है।')+f'''
<section class="mint"><div class="wrap two"><svg id="ring" viewBox="0 0 640 600" role="group" aria-label="Eight women sitting in a circle"></svg><div><div class="card"><h2 id="who"></h2><p id="does" role="status"></p></div></div></div></section>
<section class="teal"><div class="wrap two"><div><h2>{t('How we decide','हम फ़ैसला कैसे करती हैं')}</h2><p>{t('One member, one vote, whatever the size of her field. Pick a question and call for hands.','खेत छोटा हो या बड़ा, एक सदस्य का एक वोट। सवाल चुनिए और हाथ उठवाइए।')}</p>{seg('ask','Question',[('0','Buy a maize sheller?','मकई छीलने की मशीन?'),('1','Sell green cobs?','हरे भुट्टे बेचें?'),('2','Sell on credit?','उधार बेचें?')])}<button type="button" class="btn" id="vote">{t('Raise hands','हाथ उठाइए')}</button><p class="say" id="s-vote" role="status"></p></div><svg id="hands" viewBox="0 0 640 380" role="img" aria-label="Women voting by raised hands"></svg></div></section>
<section class="paper"><div class="wrap two"><div><h2>{t('What your real page would show','आपके असली पेज पर क्या होगा')}</h2><p>{t('This company is made up, so these stay blank here.','यह कंपनी काल्पनिक है, इसलिए यहाँ जगह ख़ाली है।')}</p></div>{dl([('Registration','पंजीकरण','Company number and date','कंपनी नंबर और तारीख़'),('Directors','निदेशक','Names and photos, with their consent','नाम और फ़ोटो, उनकी सहमति से'),('Members','सदस्य','How many women, from which villages','कितनी महिलाएँ, किन गाँवों से'),('Certificates','प्रमाणपत्र','Food licence and others, once you have them','फ़ूड लाइसेंस वग़ैरह, मिलने पर')])}</div></section>'''+nxt('crops','Noon: to the fields','दोपहर: खेत की ओर')
B['crops']=hero('crops','Watch ninety days go by','नब्बे दिन गुज़रते देखिए','Pull the slider from sowing day. Maize races ahead; madua takes its time.','बुआई के दिन से आगे खींचिए। मकई दौड़ती है; मड़ुआ आराम से बढ़ता है।')+f'''
<section class="corn"><div class="wrap"><div class="feed"><label for="r-day">{t('Days after sowing','बुआई के बाद दिन')} <output id="o-day" for="r-day"></output></label><input type="range" id="r-day" min="0" max="112" step="1" value="58"></div><svg id="plot" viewBox="0 0 1200 460" role="img" aria-label="Maize on the left and madua on the right"></svg><div class="cols"><div><h2>{t('Maize','मकई')}</h2><p class="say" id="s-maize" role="status"></p></div><div><h2>{t('Madua (finger millet)','मड़ुआ (रागी)')}</h2><p class="say" id="s-madua" role="status"></p></div></div></div></section>
<section class="plum"><div class="wrap two"><div><h2>{t('Why we never gave up madua','मड़ुआ हमने क्यों नहीं छोड़ा')}</h2><p>{t('Calcium in 100 grams of dry grain. Maize fills the store; madua is the one with the calcium.','100 ग्राम सूखे अनाज में कैल्शियम। मकई से भंडार भरता है; कैल्शियम मड़ुआ में है।')}</p></div><div class="bars" id="bars">{''.join(f'<div class="bar"><span>{t(e,h)}</span><i style="--w:{w}%"></i><b>{n} mg</b></div>' for e,h,n,w in [('Madua','मड़ुआ','364',100),('Wheat','गेहूँ','39.4',10.8),('Maize','मकई','8.9',2.4),('White rice','चावल','7.5',2.1)])}</div></div></section>
<section class="paper"><div class="wrap cols"><div><h2>{t('Ground rules for maize','मकई के नियम')}</h2><p>{t('About 8 kg of seed an acre. Sow on raised beds: more than two days of standing water costs a good part of the crop. Keep weeds out from day 15 to day 45.','एकड़ में लगभग 8 किलो बीज। मेड़ बनाकर बोइए: दो दिन से ज़्यादा पानी रुके तो काफ़ी फ़सल जाती है। 15वें से 45वें दिन तक खरपतवार न रहने दें।')}</p></div><div><h2>{t('And for madua','और मड़ुआ के')}</h2><p>{t('1.5 to 2 kg of seed an acre if you transplant, with seedlings 20 to 25 days old. Jharkhand has been paying madua farmers ₹3,000 an acre; ask the block office about this year.','रोपाई करें तो एकड़ में 1.5 से 2 किलो बीज, बिचड़ा 20 से 25 दिन का। झारखंड सरकार मड़ुआ किसानों को एकड़ पर ₹3,000 देती रही है; इस साल का नियम ब्लॉक कार्यालय से पूछिए।')}</p></div></div></section>'''+nxt('year','Four o’clock: the road ahead','चार बजे: आगे की सड़क')
B['year']=hero('year','Twelve bends in the road','सड़क के बारह मोड़','The Patratu road winds down to the lake. Our year winds the same way. Pick a month and the jeep will take you.','पतरातू की सड़क मुड़ते-मुड़ते झील तक उतरती है। हमारा साल भी ऐसे ही मुड़ता है। महीना चुनिए, जीप ले चलेगी।')+f'''
<section class="sky"><div class="wrap two"><svg id="road" viewBox="0 0 600 720" role="group" aria-label="A winding road with twelve stops, one for each month"></svg><div class="stick"><svg id="field" viewBox="0 0 640 380" role="img" aria-label="The field in the chosen month"></svg><h2 id="mname"></h2><p class="say" id="s-year" role="status"></p><div class="acts"><button type="button" class="btn line" data-step="-1">{t('Back a month','पिछला महीना')}</button><button type="button" class="btn" data-step="1">{t('Next month','अगला महीना')}</button></div></div></div></section>'''+nxt('kitchen','Evening: something to eat','शाम: कुछ खाया जाए')
B['kitchen']=hero('kitchen','The fire is lit. Who is eating?','चूल्हा जल गया। कौन-कौन खाएगा?','Choose a dish and count the people. We measure the flour.','पकवान चुनिए और लोग गिनिए। आटा हम नापेंगी।')+f'''
<section class="plum"><div class="wrap two"><svg id="stove" viewBox="0 0 640 520" role="img" aria-label="The dish being cooked"></svg><div>{seg('dish','Dish',[('roti','Madua roti','मड़ुआ रोटी'),('bhutta','Roasted cob','भुना भुट्टा'),('laddu','Madua laddu','मड़ुआ लड्डू')])}<label for="r-eat">{t('People','लोग')} <output id="o-eat" for="r-eat"></output></label><input type="range" id="r-eat" min="1" max="12" step="1" value="4"><div id="need"></div><ol id="how"></ol></div></div></section>'''+nxt('order','Night: the day’s orders','रात: दिन भर के ऑर्डर')
B['order']=hero('order','The lamp is on. Tell us what you need.','दीया जल रहा है। बताइए, क्या चाहिए?','Fill the pickup, then copy the message to WhatsApp. Nothing is sent from this page.','गाड़ी भरिए, फिर संदेश कॉपी करके व्हाट्सऐप पर भेजिए। इस पेज से कुछ नहीं भेजा जाता।')+f'''
<section class="night"><div class="wrap two"><div><div id="items"></div><p class="sum" id="s-sum" role="status"></p><button type="button" class="btn" id="copy">{t('Copy this order','यह ऑर्डर कॉपी करें')}</button><p class="say small" id="s-copy" role="status"></p></div><svg id="truck" viewBox="0 0 640 420" role="img" aria-label="A pickup being loaded with sacks"></svg></div></section>
<section class="paper"><div class="wrap two"><div><h2>{t('Find us','हम तक आइए')}</h2><p>{t('Patratu block, Ramgarh district, Jharkhand. Patratu has its own railway station, and Ranchi is about 48 km away by road.','पतरातू प्रखंड, रामगढ़ ज़िला, झारखंड। पतरातू में रेलवे स्टेशन है और राँची सड़क से लगभग 48 किमी दूर है।')}</p></div>{dl([('Phone and WhatsApp','फ़ोन और व्हाट्सऐप','Your number here','यहाँ आपका नंबर'),('Email','ईमेल','Your company email','कंपनी का ईमेल'),('Meeting day','बैठक का दिन','Day, time and place','दिन, समय और जगह')])}</div></section>
<section class="mint" id="sources"><div class="wrap"><h2>{t('Where the facts come from','जानकारी कहाँ से है')}</h2><ul class="src">{''.join(f'<li>{t(a,b)}</li>' for a,b in [
('Akhra, its members and its stock are made up for this sample. No licence, certificate or grant is claimed.','अखड़ा, उसकी सदस्य और माल इस नमूने के लिए काल्पनिक हैं। किसी लाइसेंस, प्रमाणपत्र या अनुदान का दावा नहीं है।'),
('Maize stages: a field trial sown on 16 June (Madras Agricultural Journal); ready in about 88 days there. Your seed and weather will change this.','मकई की अवस्थाएँ: 16 जून को बोए गए एक परीक्षण से (Madras Agricultural Journal); वहाँ लगभग 88 दिन में तैयार। आपके बीज और मौसम से फ़र्क़ पड़ेगा।'),
('Maize seed, raised beds and weeds: ICAR-Indian Institute of Maize Research.','मकई का बीज, मेड़ और खरपतवार: ICAR-भारतीय मक्का अनुसंधान संस्थान।'),
('Madua: Birsa Marua 3 takes 110 to 112 days; seed rate (ICAR-Indian Institute of Millets Research). ₹3,000 an acre: Jharkhand Madua Kranti, as reported by Devdiscourse.','मड़ुआ: बिरसा मड़ुआ 3 को 110 से 112 दिन लगते हैं; बीज की मात्रा (ICAR-भारतीय श्रीअन्न अनुसंधान संस्थान)। एकड़ पर ₹3,000: झारखंड मड़ुआ क्रांति, Devdiscourse की ख़बर।'),
('Road distance to Ranchi: Rome2Rio.','राँची की सड़क दूरी: Rome2Rio।'),
('Calcium: Indian Farming, ICAR, from the Indian Food Composition Tables 2017.','कैल्शियम: Indian Farming, ICAR; भारतीय खाद्य संरचना तालिका 2017 से।'),
('Rain in June to October: ICAR-CRIDA plan for Ramgarh district, 2013. Other month notes are a common pattern.','जून से अक्टूबर की बारिश: रामगढ़ ज़िले की ICAR-CRIDA योजना, 2013। बाक़ी महीनों की बातें आम चलन हैं।'),
('Laddu proportions: a Jharkhand recipe blog. Roti and cob amounts are our kitchen estimate.','लड्डू का अनुपात: झारखंड का एक रेसिपी ब्लॉग। रोटी और भुट्टे की मात्रा हमारा अंदाज़ है।')])}</ul></div></section>'''
TT={'index':('Akhra · Jharkhand maize and madua 2D website | Websitopedia sample','Sample animated 2D website by Websitopedia for a made-up women farmers’ company near Patratu, Jharkhand. Six pages, one working day from dawn to night, in English, Hindi or both.'),
'women':('The women · Akhra | Websitopedia sample','Eight women, one circle and one vote each: how a made-up farmers’ company near Patratu decides. Sample 2D website in English and Hindi.'),
'crops':('Maize and madua · Akhra | Websitopedia sample','Watch maize and madua grow day by day, and compare their calcium. Sample 2D website in English and Hindi.'),
'year':('The year · Akhra | Websitopedia sample','Twelve bends in the Patratu road, one for each month of farm work. Sample 2D website in English and Hindi.'),
'kitchen':('The kitchen · Akhra | Websitopedia sample','Madua roti, roasted cobs and madua laddu, measured for the people at your table. Sample 2D website in English and Hindi.'),
'order':('Order · Akhra | Websitopedia sample','Load a pickup with maize and madua and copy the order. Sample 2D website in English and Hindi.')}
for i,(f,_,_,_,_) in enumerate(P):
    T,D=TT[f]; url=U+('' if f=='index' else f+'.html')
    nav=''.join(f'<a href="{a}.html"{" aria-current=page" if a==f else ""}>{t(e,h)}</a>' for a,e,h,_,_ in P)
    open(f+'.html','w',encoding='utf-8').write(f'''<!DOCTYPE html>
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
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Websitopedia">
<meta property="og:locale" content="en_IN">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{T}">
<meta property="og:description" content="{D}">
<meta property="og:image" content="{U}assets/img/og.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Paper-cut hills at dawn with women walking to the fields">
<meta name="theme-color" content="#0d3b3e">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Biryani:wght@400;700;800&family=Sarala:wght@400;700&display=swap">
<link rel="stylesheet" href="assets/css/site.css?v={V}">
<script>try{{const l=new URLSearchParams(location.search).get('l')||localStorage.getItem('ak-l');if(l==='both'||l==='hi')document.documentElement.dataset.l=l}}catch(e){{}}</script>
</head>
<body data-page="{f}">
<a class="skip" href="#main">{t('Skip to content','सामग्री पर जाएँ')}</a>
<header id="bar"><div class="row"><a class="back" href="https://websitopedia.in/">&larr; Websitopedia</a><a class="logo" href="index.html">{t('Akhra','अखड़ा')}</a>
<nav aria-label="Pages">{nav}</nav>
<div class="langs" role="group" aria-label="Language"><button type="button" data-lang="en" aria-label="English">EN</button><button type="button" data-lang="both" aria-label="English and Hindi">EN + हि</button><button type="button" data-lang="hi" lang="hi">हिंदी</button></div></div>
<div class="arc" aria-hidden="true"><i id="sun"></i></div></header>
<main id="main">{B[f]}
</main>
<footer><div class="wrap"><p>{t('Akhra is a made-up company.','अखड़ा एक काल्पनिक कंपनी है।')}</p><a href="order.html#sources">{t('Where the facts come from','जानकारी कहाँ से है')}</a><a href="https://websitopedia.in/">{t('Designed by Websitopedia','डिज़ाइन: Websitopedia')}</a></div></footer>
<script src="assets/js/art.js?v={V}"></script>
<script src="assets/js/site.js?v={V}"></script>
</body>
</html>
''')
