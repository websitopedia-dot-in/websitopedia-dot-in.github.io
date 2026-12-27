# Writes index.html. Every fixed line, English then Marathi.
def t(e,m): return f'<span lang="en">{e}</span><span lang="mr">{m}</span>'
def seg(key,label,opts): return f'<div class="seg" role="group" aria-label="{label}" data-key="{key}">'+''.join(f'<button type="button" data-v="{v}">{t(e,m)}</button>' for v,e,m in opts)+'</div>'
P=[
('rain','Rain','पाऊस','Full to the brim','तुडुंब भरलेलं तळं','Tudumb is what we say when the village tank fills. Our rice and guava begin here. Bring the rain.','पावसाने तळं काठोकाठ भरलं की आम्ही म्हणतो, तुडुंब! आमचा भात आणि पेरू इथूनच सुरू होतात. पाऊस पाडा.',
 f'<div class="feed"><label for="r-rain">{t("Rain since June","जूनपासूनचा पाऊस")}</label><output id="o-rain" for="r-rain"></output><input type="range" id="r-rain" min="0" max="1237" step="1" value="420"></div>'),
('rice','Rice','भात','Two ways to grow rice','भात पिकवायच्या दोन पद्धती','Our members farm both ways, and we never mix the sacks.','आमचे सभासद दोन्ही पद्धतींनी शेती करतात. पोती कधीच एकत्र करत नाही.',
 seg('farm','Way of farming',[('organic','Organic','सेंद्रिय'),('regular','Regular','रासायनिक'),('name','Is it basmati?','हा बासमती का?')])),
('guava','Guava','पेरू','Cut one open','एक पेरू कापून बघा','Slide to cut. Picked guava does not wait, so we count its hours.','कापण्यासाठी सरकवा. तोडलेला पेरू थांबत नाही, म्हणून आम्ही तास मोजतो.',
 f'<div class="feed"><label for="r-cut">{t("Cut","कापा")}</label><input type="range" id="r-cut" min="0" max="100" step="1" value="55"></div>'+seg('flesh','Flesh',[('white','White','पांढरा'),('pink','Pink','गुलाबी')])),
('year','Year','वर्ष','Two crops, one year','एक वर्ष, दोन पिकं','Rice brings money once. Guava brings it in the cold months too.','भाताचे पैसे एकदाच येतात. पेरू थंडीतही पैसे देतो.',
 f'<div class="feed"><label for="r-month">{t("Month","महिना")}</label><output id="o-month" for="r-month"></output><input type="range" id="r-month" min="1" max="12" step="1" value="8"></div>'),
('members','Members','सभासद','A lotus for every member','जितके सभासद, तितकी कमळं','Add a farmer and a lotus opens on the tank. More land, bigger flower.','शेतकऱ्याचं नाव जोडा, तळ्यात कमळ उमलेल. जमीन जास्त, तर फूल मोठं.',
 f'''<form id="join" autocomplete="off"><label for="f-name">{t("Name","नाव")}<input id="f-name" name="n" maxlength="40" required></label><label for="f-village">{t("Village","गाव")}<input id="f-village" name="v" maxlength="40" required></label><label for="f-rice">{t("Rice, acres","भात, एकर")}<input id="f-rice" name="r" type="number" inputmode="decimal" min="0" max="99" step="0.5" value="2"></label><label for="f-guava">{t("Guava, acres","पेरू, एकर")}<input id="f-guava" name="g" type="number" inputmode="decimal" min="0" max="99" step="0.5" value="0"></label><button class="btn">{t("Add member","सभासद जोडा")}</button><button type="button" class="btn line" id="copy-list">{t("Copy list","यादी कॉपी करा")}</button></form>'''),
('order','Order','मागणी','What does your order look like?','तुमची मागणी किती दिसते?','Every sack and crate is drawn, so you can see the load.','प्रत्येक पोतं आणि क्रेट इथे दिसतं, म्हणजे मालाचा अंदाज येतो.',
 seg('item','Crop',[('organic','Organic rice','सेंद्रिय तांदूळ'),('regular','Regular rice','साधा तांदूळ'),('guava','Guava','पेरू')])+seg('tonnes','Tonnes',[('1','1 t','१ टन'),('2','2 t','२ टन'),('5','5 t','५ टन'),('10','10 t','१० टन')])+f'<button type="button" class="btn" id="copy-order">{t("Copy this order","ही मागणी कॉपी करा")}</button>'),
('visit','Visit','भेट','Come before the birds wake','पाखरं जागी होण्याआधी या','See the tank, the fields and the guava trees. Then we talk about the price.','तळं, शेतं आणि पेरूची झाडं बघा. मग भावाचं बोलू.',
 f'<button type="button" class="btn" id="more">{t("Company details and sources","कंपनीची माहिती आणि संदर्भ")}</button>'),
]
ROWS=[('Registration','नोंदणी','Your company number and date','तुमचा कंपनी क्रमांक आणि तारीख'),('Directors','संचालक','Names and photos, with their consent','नावं आणि फोटो, त्यांच्या संमतीने'),('Certificates','प्रमाणपत्रं','Organic and food licence numbers, once you have them','सेंद्रिय आणि अन्न परवाना क्रमांक, मिळाल्यावर'),('Office','कार्यालय','Village, taluka and hours','गाव, तालुका आणि वेळ'),('Phone and email','फोन आणि ईमेल','Your number and company email','तुमचा नंबर आणि कंपनीचा ईमेल')]
FACTS=[
('Tudumb, its members and its stock are made up for this sample. No licence, certificate or grant is claimed.','तुडुंब, तिचे सभासद आणि माल या नमुन्यासाठी काल्पनिक आहेत. कोणताही परवाना, प्रमाणपत्र किंवा अनुदान असल्याचा दावा नाही.'),
('Rain: 1,237 mm on 51 days from June to September, Gondia district (ICAR-CRIDA plan). The filling of this tank is drawn, not measured.','पाऊस: गोंदिया जिल्ह्यात जून ते सप्टेंबर ५१ दिवसांत १,२३७ मिमी (ICAR-CRIDA आराखडा). तळं भरणं हे चित्र आहे, मोजमाप नाही.'),
('Village tanks: 7,018 in the fisheries table of the same plan.','गावतळी: त्याच आराखड्यातील मत्स्य तक्त्यात ७,०१८.'),
('Sarus crane: Gondia is the only place in Maharashtra where it still breeds (Wildlife Conservation Trust). It nests in paddy too.','सारस: महाराष्ट्रात आता फक्त गोंदियात त्याची वीण होते (Wildlife Conservation Trust). तो भातशेतातही घरटं करतो.'),
('Basmati: the protected area is Punjab, Haryana, Delhi, Himachal Pradesh, Uttarakhand and parts of Uttar Pradesh and Jammu (Rajya Sabha answer, 29 November 2024).','बासमती: संरक्षित क्षेत्र म्हणजे पंजाब, हरियाणा, दिल्ली, हिमाचल प्रदेश, उत्तराखंड आणि उत्तर प्रदेश व जम्मूचा काही भाग (राज्यसभा उत्तर, २९ नोव्हेंबर २०२४).'),
('Sowing rice with irrigation: 4 June to 2 July. Acres in an order: 1,256 kg a hectare, the district average for 2004 to 2008 (ICAR-CRIDA). Newer yields may be higher.','ओलिताखालील भाताची पेरणी: ४ जून ते २ जुलै. मागणीतील एकर: हेक्टरी १,२५६ किलो, जिल्ह्याची २००४ ते २००८ सरासरी (ICAR-CRIDA). आता उत्पादन जास्त असू शकतं.'),
('Guava, Sardar (L-49): 56 kg and about 334 fruits a tree, 168 g each, keeps about 80 hours. A trial in western Maharashtra (Electronic Journal of Plant Breeding, 2017).','पेरू, सरदार (L-49): झाडाला ५६ किलो, सुमारे ३३४ फळं, प्रत्येकी १६८ ग्रॅम, सुमारे ८० तास टिकतो. पश्चिम महाराष्ट्रातील चाचणी (Electronic Journal of Plant Breeding, 2017).'),
('Guava seasons: National Horticulture Board. Rice months after sowing are a common pattern, not a district record.','पेरूचे बहार: राष्ट्रीय बागवानी मंडळ. पेरणीनंतरचे भाताचे महिने सर्वसाधारण आहेत, जिल्ह्याची नोंद नाही.'),
]
D='Sample 3D website by Websitopedia for a made-up rice and guava farmers’ company in Gondia, Maharashtra: two sarus cranes, one for English and one for Marathi, walk you from the village tank to the order.'
T='Tudumb · Gondia rice and guava 3D website | Websitopedia sample'
nav=''.join(f'<button type="button" data-go="{i}">{t(e,m)}</button>' for i,e,m,*_ in P)
cards=''.join(f'''
  <section class="card" id="{i}" aria-labelledby="h-{i}"{' hidden' if n else ''}>
    <div class="tell"><{'h2' if n else 'h1'} id="h-{i}" tabindex="-1">{t(h,hm)}</{'h2' if n else 'h1'}><p>{t(p,pm)}</p></div>
    <div class="ctl">{c}<p class="say" role="status"></p></div>
  </section>''' for n,(i,e,m,h,hm,p,pm,c) in enumerate(P))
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
<link rel="canonical" href="https://websitopedia.in/tudumb/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Websitopedia">
<meta property="og:locale" content="en_IN">
<meta property="og:url" content="https://websitopedia.in/tudumb/">
<meta property="og:title" content="{T}">
<meta property="og:description" content="{D}">
<meta property="og:image" content="https://websitopedia.in/tudumb/assets/img/og.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Two sarus cranes dancing in a full village tank, with the name Tudumb in English and Marathi">
<meta name="theme-color" content="#f2b9ae">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Arya:wght@400;700&family=Yantramanav:wght@400;500;700&display=swap">
<link rel="stylesheet" href="assets/css/site.css?v=1">
</head>
<body>
<canvas id="gl" role="img" aria-label="Two sarus cranes standing in a village tank at dawn"></canvas>
<header>
  <a class="logo" href="#rain" data-go="rain">{t('Tudumb','तुडुंब')}</a>
  <div class="langs" role="group" aria-label="Language"><button type="button" data-lang="en">English</button><button type="button" data-lang="both" aria-label="English and Marathi">EN + मराठी</button><button type="button" data-lang="mr" lang="mr">मराठी</button></div>
</header>
<main>{cards}
</main>
<nav aria-label="Places">{nav}</nav>
<dialog id="info" aria-labelledby="h-info"><button type="button" class="btn line" id="shut">{t('Close','बंद करा')}</button>
  <h2 id="h-info">{t('What your real site would show','तुमच्या खऱ्या वेबसाइटवर काय असेल')}</h2>
  <dl>{''.join(f'<div><dt>{t(a,b)}</dt><dd>{t(c,d)}</dd></div>' for a,b,c,d in ROWS)}</dl>
  <h2>{t('Where the facts come from','माहिती कुठून घेतली')}</h2>
  <ul>{''.join(f'<li>{t(a,b)}</li>' for a,b in FACTS)}</ul>
  <p>{t('This is a sample website by','हा नमुना तयार केला आहे')} <a href="https://websitopedia.in/">Websitopedia</a>.</p>
</dialog>
<script src="assets/js/ui.js?v=1"></script>
<script type="module" src="assets/js/scene.min.js?v=1"></script>
</body>
</html>
'''
open('index.html','w',encoding='utf-8').write(html)
