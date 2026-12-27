# Writes the five pages. Every fixed line is here, English then Marathi. Run: python3 src/build.py
import os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
U='https://websitopedia.in/muthbhar/'; V='1'
def t(e,m): return f'<span lang="en">{e}</span><span lang="mr">{m}</span>'
PAGES=[('index','Home','मुख्यपान'),('about','About','ओळख'),('crops','Crops','पिकं'),('members','Members','सभासद'),('order','Order','मागणी')]
def head(tag,e,m,p,pm,c=''): return f'<div class="lead"><{tag} class="{c}">{t(e,m)}</{tag}><p>{t(p,pm)}</p></div>'
def li(rows): return ''.join(f'<li>{t(a,b)}</li>' for a,b in rows)
def dl(rows): return '<dl>'+''.join(f'<div><dt>{t(a,b)}</dt><dd>{t(c,d)}</dd></div>' for a,b,c,d in rows)+'</dl>'

HOME=f'''
<section class="hero"><div class="wrap">{head('h1','It starts with a handful of seed','सुरुवात मूठभर बियाण्यापासून','We are farmers near Jalna. We grow green fodder, fodder seed and beetroot. Pick a seed, then tap the soil to sow it.','आम्ही जालन्याजवळचे शेतकरी. हिरवा चारा, चाऱ्याचं बियाणं आणि बीट पिकवतो. बियाणं निवडा आणि जमिनीवर टॅप करून पेरा.')}</div>
  <svg id="field" role="img" aria-label="A field you can sow by tapping"></svg>
  <div class="seeds" role="group" aria-label="Seed"><button type="button" data-seed="lucerne">{t('Lucerne','लसूणघास')}</button><button type="button" data-seed="maize">{t('Maize','मका')}</button><button type="button" data-seed="jowar">{t('Jowar','ज्वारी')}</button><button type="button" data-seed="beet">{t('Beetroot','बीट')}</button><button type="button" id="clear">{t('Clear the field','शेत मोकळं करा')}</button></div>
</section>
<section class="blue"><div class="wrap split"><div>{head('h2','Jalna has animals to feed','जालन्यात जनावरं भरपूर, चारा हवा','5.47 lakh cattle and buffaloes were counted in the district in 2003. Rain comes on about 38 days a year. In the dry months green fodder is what every dairy looks for.','२००३ च्या गणनेत जिल्ह्यात ५.४७ लाख गाई-बैल आणि म्हशी होत्या. वर्षात पाऊस सुमारे ३८ दिवसच पडतो. उन्हाळ्यात प्रत्येक गोठ्याला हिरवा चारा हवा असतो.')}<a class="btn" href="order.html">{t('Work out your fodder','तुमचा चारा मोजा')}</a></div><div class="art" data-art="cow"></div></div></section>
<section class="white"><div class="wrap"><h2>{t('From our fist to your shed','आमच्या मुठीतून तुमच्या गोठ्यात')}</h2><ol class="steps">
<li><div class="art" data-art="fist"></div><h3>{t('We sow together','एकत्र पेरणी')}</h3><p>{t('Members agree who sows what and when, so fodder is ready every week and not all at once.','कोण काय आणि कधी पेरणार हे सभासद मिळून ठरवतात. त्यामुळे चारा दर आठवड्याला मिळतो, एकदम नाही.')}</p></li>
<li><div class="art" data-art="cut"></div><h3>{t('We cut in the morning','सकाळी कापणी')}</h3><p>{t('Green fodder loses weight and goodness in the sun. It is cut early and weighed in front of you.','उन्हात हिरवा चारा सुकतो. म्हणून पहाटे कापतो आणि तुमच्यासमोर वजन करतो.')}</p></li>
<li><div class="art" data-art="cart"></div><h3>{t('It leaves the same day','त्याच दिवशी रवाना')}</h3><p>{t('One order, one rate, one phone number. You do not have to ring ten farmers.','एक मागणी, एक भाव, एक फोन नंबर. दहा शेतकऱ्यांना फोन करायची गरज नाही.')}</p></li></ol></div></section>'''

ABOUT=f'''
<section class="white top"><div class="wrap split"><div>{head('h1','One fist is small. A village of them is a harvest.','एक मूठ छोटी. गावाच्या मुठी म्हणजे पीक.','Muthbhar means a handful. In a small farm’s hands there is never much: a little seed, a little land, a little fodder to sell. Together it is enough to fill a truck.','मूठभर म्हणजे हाताच्या मुठीत मावेल एवढं. लहान शेतकऱ्याकडे थोडं बियाणं, थोडी जमीन, विकायला थोडा चारा असतो. एकत्र आलं की ट्रक भरतो.')}</div><div class="art" data-art="hands"></div></div></section>
<section class="yellow"><div class="wrap"><h2>{t('Why seed, and why Jalna','बियाणं का, आणि जालनाच का')}</h2><div class="cols"><p>{t('Jalna is called the seed capital of India. Big seed companies have worked here for decades, and many farmers already know how to keep a seed plot clean.','जालन्याला भारताची बियाण्यांची राजधानी म्हणतात. मोठ्या बियाणे कंपन्या इथे अनेक दशकं काम करतात. बियाण्याचा प्लॉट शुद्ध कसा ठेवायचा हे इथल्या अनेक शेतकऱ्यांना माहीत आहे.')}</p><p>{t('Fodder seed gets less care than cotton or vegetable seed. That is our gap: clean seed of maize and lucerne, grown by the same people who feed it to their own animals.','कापूस किंवा भाजीपाल्याच्या बियाण्याएवढं लक्ष चाऱ्याच्या बियाण्याकडे जात नाही. तीच आमची जागा: मका आणि लसूणघासाचं शुद्ध बियाणं, जे शेतकरी स्वतःच्या जनावरांनाही तोच चारा घालतात त्यांनी पिकवलेलं.')}</p></div></div></section>
<section class="soil"><div class="wrap"><h2>{t('Our first year','आमचं पहिलं वर्ष')}</h2><ol class="year">
<li><b>{t('November','नोव्हेंबर')}</b><span class="tx">{t('Company registered. Members list their land and water.','कंपनीची नोंदणी. सभासद जमीन आणि पाण्याची यादी देतात.')}</span></li>
<li><b>{t('December to May','डिसेंबर ते मे')}</b><span class="tx">{t('First lucerne where there is a well. Buyers found before the crop is ready.','जिथे विहीर आहे तिथे पहिली लसूणघास. पीक तयार होण्याआधी ग्राहक शोधतो.')}</span></li>
<li><b>{t('June to September','जून ते सप्टेंबर')}</b><span class="tx">{t('Rain-fed maize and jowar. The first seed plots, kept apart.','पावसावर मका आणि ज्वारी. पहिले बियाणे प्लॉट, वेगळे ठेवलेले.')}</span></li>
<li><b>{t('October','ऑक्टोबर')}</b><span class="tx">{t('Beetroot goes in. Members meet and read the accounts aloud.','बीटची लागवड. सभासदांची बैठक, हिशेब मोठ्याने वाचतो.')}</span></li></ol><p class="note">{t('A sample plan. Your own plan goes here.','नमुना आराखडा. इथे तुमचा आराखडा येईल.')}</p></div></section>
<section class="white"><div class="wrap split"><div><h2>{t('What your real page would show','तुमच्या खऱ्या पानावर काय असेल')}</h2><p>{t('Buyers and banks look for these first. We leave them blank here because this company is made up.','ग्राहक आणि बँका आधी हेच बघतात. ही कंपनी काल्पनिक आहे म्हणून जागा रिकाम्या आहेत.')}</p></div>{dl([('Registration','नोंदणी','Company number and date','कंपनी क्रमांक आणि तारीख'),('Directors','संचालक','Names and photos, with their consent','नावं आणि फोटो, त्यांच्या संमतीने'),('Seed licence','बियाणे परवाना','Number, once you have it','क्रमांक, मिळाल्यावर'),('Office','कार्यालय','Village, taluka and hours','गाव, तालुका आणि वेळ')])}</div></section>'''

CR=[
('lucerne','Lucerne','लसूणघास','The one that keeps giving','पुन्हा पुन्हा देणारी','Rich in protein. Cut it and it grows back, for a year and more. It needs a well.','प्रथिनांनी भरलेली. कापली की पुन्हा वाढते, वर्षभर आणि जास्त. विहिरीचं पाणी हवं.',[('First cut','पहिली कापणी','60 to 65 days after sowing','पेरणीनंतर ६० ते ६५ दिवस'),('Then','नंतर','every 20 to 25 days','दर २० ते २५ दिवसांनी'),('Seed','बियाणं','8 kg an acre','एकरी ८ किलो'),('We sell','आम्ही विकतो','green fodder, seed','हिरवा चारा, बियाणं')]),
('maize','Fodder maize','चाऱ्याचा मका','The big filler','पोटभर चारा','Sweet, tall and heavy. Cut when the grain is milky. The best one for silage.','गोड, उंच आणि वजनदार. दाणे दुधाळ असताना कापतात. मुरघासासाठी सर्वात चांगला.',[('Cut','कापणी','once, at the milky stage','एकदाच, दाणे दुधाळ असताना'),('Seed','बियाणं','16 kg an acre','एकरी १६ किलो'),('Yield','उत्पादन','up to 24 tonnes an acre, with water','पाणी असल्यास एकरी २४ टनांपर्यंत'),('We sell','आम्ही विकतो','green fodder, seed','हिरवा चारा, बियाणं')]),
('jowar','Fodder jowar','चाऱ्याची ज्वारी','The one that waits for rain','पावसाची वाट बघणारी','Stands dry spells better than maize. Never feed it young: before it flowers, jowar can poison an animal.','मक्यापेक्षा पाण्याचा ताण जास्त सोसते. कोवळी ज्वारी कधीच घालू नका: फुलोऱ्याआधी तिने जनावराला विषबाधा होऊ शकते.',[('First cut','पहिली कापणी','about 60 days after sowing','पेरणीनंतर सुमारे ६० दिवस'),('Then','नंतर','about 40 days later, for multi-cut kinds','बहुकापणी वाणात सुमारे ४० दिवसांनी'),('Seed','बियाणं','2 kg an acre, multi-cut','एकरी २ किलो, बहुकापणी'),('We sell','आम्ही विकतो','green and dry fodder','हिरवा चारा आणि कडबा')]),
('beet','Beetroot','बीट','The red one, for people','लाल, माणसांसाठी','A cool-season root for the vegetable market. We buy its seed: beet makes seed only after a hill winter, which Jalna does not have.','थंडीतलं कंद पीक, भाजी बाजारासाठी. याचं बियाणं आम्ही विकत आणतो. बीटला बी धरायला डोंगरातली थंडी लागते, ती जालन्यात नाही.',[('Sow','लागवड','September to November','सप्टेंबर ते नोव्हेंबर'),('Yield','उत्पादन','10 to 12 tonnes an acre','एकरी १० ते १२ टन'),('We sell','आम्ही विकतो','fresh roots in crates','ताजे कंद, क्रेटमध्ये')]),
]
CAL=[('Lucerne','लसूणघास','lucerne',[(10,12,'s')],[(1,12,'c')]),('Maize','मका','maize',[(6,7,'s')],[(9,10,'c')]),('Jowar','ज्वारी','jowar',[(6,7,'s')],[(8,11,'c')]),('Beetroot','बीट','beet',[(9,11,'s')],[(1,2,'c'),(12,12,'c')])]
def bars(s,c): return ''.join(f'<i class="{k}" style="grid-column:{a}/{b+1}"></i>' for a,b,k in s+c)
MO=[('J','जा'),('F','फे'),('M','मा'),('A','ए'),('M','मे'),('J','जू'),('J','जु'),('A','ऑ'),('S','स'),('O','ऑ'),('N','नो'),('D','डि')]
CROPS=f'''
<section class="blue top"><div class="wrap">{head('h1','Three for the shed, one for the kitchen','तीन गोठ्यासाठी, एक स्वयंपाकघरासाठी','What we grow, when you can have it, and what to know before you feed it.','आम्ही काय पिकवतो, ते कधी मिळतं आणि जनावरांना घालण्याआधी काय लक्षात ठेवायचं.')}</div></section>'''+''.join(f'''
<section class="crop {'white' if n%2 else 'pale'}" id="{k}"><div class="wrap split{' flip' if n%2 else ''}"><div class="art tall" data-art="{k}"></div><div><h2>{t(e,m)}</h2><p class="big">{t(h,hm)}</p><p>{t(p,pm)}</p>{dl(rows)}</div></div></section>''' for n,(k,e,m,h,hm,p,pm,rows) in enumerate(CR))+f'''
<section class="yellow"><div class="wrap"><h2>{t('When it is sown, when it is cut','कधी पेरतो, कधी कापतो')}</h2><div class="cal" role="img" aria-label="Lucerne: sown October to December, cut all year. Maize: sown June and July, cut September and October. Jowar: sown June and July, cut August to November. Beetroot: sown September to November, lifted December to February."><div class="row mo"><b></b><div>{''.join(f'<span>{t(a,b)}</span>' for a,b in MO)}</div></div>{''.join(f'<div class="row"><b>{t(e,m)}</b><div>{bars(s,c)}</div></div>' for e,m,k,s,c in CAL)}</div><p class="key"><i class="s"></i> {t('Sowing','पेरणी')} <i class="c"></i> {t('Cutting','कापणी')}</p><p>{t('Rain-fed maize is sown here from 15 June to 30 July. With a well, maize can be sown in other months too.','इथे पावसावरचा मका १५ जून ते ३० जुलै दरम्यान पेरतात. विहीर असेल तर इतर महिन्यांतही पेरता येतो.')}</p></div></section>'''

MEMBERS=f'''
<section class="green top"><div class="wrap split"><div>{head('h1','Bring your land. Keep your land.','जमीन तुमची, तुमचीच राहील','You stay the owner of your field. You sell with us, buy seed with us, and have one vote like everyone else.','शेताचे मालक तुम्हीच. विक्री आणि बियाण्याची खरेदी आपण एकत्र करतो. प्रत्येक सभासदाला एक मत.')}</div><ul class="ticks">{li([('Fodder sold before it is cut','कापणीआधीच चारा विकला जातो'),('Seed bought together, at one price','बियाणं एकत्र खरेदी, एकच भाव'),('A seed plot pays more, if you can keep it clean','बियाणे प्लॉट शुद्ध ठेवला तर जास्त पैसे'),('Accounts open to every member','हिशेब प्रत्येक सभासदासाठी खुला')])}</ul></div></section>
<section class="white"><div class="wrap">{head('h2','How far is your neighbour’s maize?','शेजाऱ्याचा मका किती लांब आहे?','Wind carries maize pollen from field to field. Move the neighbour away and see which seed tag your plot could earn.','वारा मक्याचे परागकण एका शेतातून दुसऱ्या शेतात नेतो. शेजाऱ्याचं शेत लांब सरकवा आणि तुमच्या प्लॉटला कोणता टॅग मिळू शकतो ते बघा.')}
<div class="iso"><svg id="iso" role="img" aria-label="Two maize fields and the wind between them"></svg><label for="r-iso">{t('Distance between the fields','दोन शेतांमधलं अंतर')} <output id="o-iso"></output></label><input type="range" id="r-iso" min="20" max="500" step="10" value="120"><p class="say" id="s-iso" role="status"></p></div></div></section>
<section class="yellow"><div class="wrap split"><div>{head('h2','Ask to join','सभासद व्हायचंय?','Fill this in and copy the message. Nothing is sent or saved from this page. We never ask for Aadhaar here.','हे भरा आणि संदेश कॉपी करा. या पानावरून काहीही पाठवलं किंवा साठवलं जात नाही. इथे आधार क्रमांक कधीच मागत नाही.')}</div>
<form id="join" autocomplete="off"><label for="j-name">{t('Your name','तुमचं नाव')}<input id="j-name" maxlength="50" required></label><label for="j-village">{t('Village','गाव')}<input id="j-village" maxlength="50" required></label><label for="j-acres">{t('Land, acres','जमीन, एकर')}<input id="j-acres" type="number" inputmode="decimal" min="0.5" max="200" step="0.5" value="2" required></label><label for="j-water">{t('Water','पाणी')}<select id="j-water"><option value="rain" data-en="Rain only" data-mr="फक्त पाऊस"></option><option value="well" data-en="Well or borewell" data-mr="विहीर किंवा बोअर"></option><option value="canal" data-en="Canal" data-mr="कालवा"></option></select></label><button class="btn">{t('Copy my request','माझी विनंती कॉपी करा')}</button><p class="say" id="s-join" role="status"></p></form></div></section>'''

ORDER=f'''
<section class="beet top"><div class="wrap">{head('h1','How many mouths are in your shed?','तुमच्या गोठ्यात किती जनावरं?','Tell us the animals and the days. We work out the green fodder.','जनावरं आणि दिवस सांगा. हिरवा चारा आम्ही मोजतो.')}
<div class="calc"><div class="ctl"><label for="r-cows">{t('Grown animals','मोठी जनावरं')} <output id="o-cows"></output></label><input type="range" id="r-cows" min="1" max="30" step="1" value="6"><span class="lab">{t('For how long','किती दिवसांसाठी')}</span><div class="seg" role="group" aria-label="Days"><button type="button" data-days="7">{t('7 days','७ दिवस')}</button><button type="button" data-days="15">{t('15 days','१५ दिवस')}</button><button type="button" data-days="30">{t('30 days','३० दिवस')}</button></div>
<p class="sum" id="s-sum" role="status"></p><button type="button" class="btn" id="copy-order">{t('Copy this order','ही मागणी कॉपी करा')}</button><p class="say" id="s-order" role="status"></p></div><svg id="shed" role="img" aria-label="The animals and their fodder"></svg></div></div></section>
<section class="white"><div class="wrap split"><div><h2>{t('Other things to order','आणखी काय मागवता येईल')}</h2><p>{t('Ask for the day’s rate. Prices are left blank in this sample.','त्या दिवसाचा भाव विचारा. या नमुन्यात भाव रिकामे ठेवले आहेत.')}</p></div>{dl([('Fodder maize seed','चाऱ्याच्या मक्याचं बियाणं','by the kilo, before June','किलोने, जूनच्या आधी'),('Lucerne seed','लसूणघास बियाणं','by the kilo, before October','किलोने, ऑक्टोबरच्या आधी'),('Dry jowar fodder','ज्वारीचा कडबा','by the hundred bundles, from November','शेकड्याने, नोव्हेंबरपासून'),('Beetroot','बीट','in crates, December to February','क्रेटमध्ये, डिसेंबर ते फेब्रुवारी')])}</div></section>
<section class="yellow"><div class="wrap split"><div><h2>{t('Find us','आम्हाला भेटा')}</h2><p>{t('Jalna taluka, Jalna district, Maharashtra. Come early: fodder is cut before the sun is high.','जालना तालुका, जिल्हा जालना, महाराष्ट्र. लवकर या: ऊन चढण्याआधी चारा कापतो.')}</p></div>{dl([('Phone and WhatsApp','फोन आणि व्हॉट्सॲप','Your number here','इथे तुमचा नंबर'),('Email','ईमेल','Your company email','कंपनीचा ईमेल'),('Collection point','संकलन केंद्र','Landmark and map link','जवळची खूण आणि नकाशाची लिंक')])}</div></section>
<section class="white" id="sources"><div class="wrap"><h2>{t('Where the numbers come from','आकडे कुठून घेतले')}</h2><ul class="src">{li([
('Muthbhar, its members and its stock are made up for this sample. No licence, certificate or grant is claimed.','मूठभर, तिचे सभासद आणि माल या नमुन्यासाठी काल्पनिक आहेत. परवाना, प्रमाणपत्र किंवा अनुदान असल्याचा दावा नाही.'),
('Green fodder: 15 to 20 kg a day for a grown animal, one part legume to three parts other fodder, with 6 kg dry fodder (NDDB). We count 20 kg. A cow in full milk may need more; ask your vet.','हिरवा चारा: मोठ्या जनावराला रोज १५ ते २० किलो, एक भाग द्विदल आणि तीन भाग इतर चारा, सोबत ६ किलो सुका चारा (NDDB). आम्ही २० किलो धरतो. दुभत्या गाईला जास्त लागू शकतो, पशुवैद्यांना विचारा.'),
('Lucerne, maize and multi-cut jowar: Tamil Nadu Agricultural University pages. Second cut of jowar: Vikaspedia. Yields are for watered fields there and will differ in Jalna.','लसूणघास, मका आणि बहुकापणी ज्वारी: तामिळनाडू कृषी विद्यापीठाची पानं. ज्वारीची दुसरी कापणी: विकासपीडिया. उत्पादन तिथल्या ओलिताखालील शेतांचं आहे, जालन्यात वेगळं असेल.'),
('Rain, animals and sowing dates: ICAR-CRIDA plan for Jalna, 2011 (average 750 mm on 38 days; animals from the 2003 census).','पाऊस, जनावरं आणि पेरणीच्या तारखा: जालन्यासाठी ICAR-CRIDA आराखडा, २०११ (सरासरी ३८ दिवसांत ७५० मिमी; जनावरं २००३ ची गणना).'),
('Maize seed plots: 200 m apart for certified seed, 400 m for foundation seed, for open-pollinated kinds. Blue and white tags (Indian Minimum Seed Certification Standards). Distance is only one of the tests.','मका बियाणे प्लॉट: प्रमाणित बियाण्यासाठी २०० मीटर, पायाभूत बियाण्यासाठी ४०० मीटर अंतर, संकुल वाणांसाठी. निळा आणि पांढरा टॅग (भारतीय किमान बियाणे प्रमाणीकरण मानकं). अंतर ही फक्त एक कसोटी आहे.'),
('Beetroot season, yield and seed needing cold: horticulture lecture notes, HORT 281 (eAgri). Calendar months for cutting are our own estimate.','बीटचा हंगाम, उत्पादन आणि बियाण्याला लागणारी थंडी: HORT 281 व्याख्यानं (eAgri). कापणीचे महिने आमचा अंदाज आहे.')])}</ul></div></section>'''

BODY={'index':HOME,'about':ABOUT,'crops':CROPS,'members':MEMBERS,'order':ORDER}
TT={'index':('Muthbhar · Jalna fodder and seed 2D website | Websitopedia sample','Sample 2D website by Websitopedia for a made-up farmers’ company near Jalna, Maharashtra, that grows green fodder, fodder seed and beetroot. Five pages in English and Marathi, with a field you can sow.'),
'about':('About · Muthbhar, Jalna | Websitopedia sample','Why a made-up farmers’ company near Jalna grows fodder and seed, and its first year plan. A five-page 2D sample website in English and Marathi.'),
'crops':('Crops · Muthbhar, Jalna | Websitopedia sample','Lucerne, fodder maize, fodder jowar and beetroot: when they are sown, cut and sold. A 2D sample website in English and Marathi.'),
'members':('Members · Muthbhar, Jalna | Websitopedia sample','Joining a farmers’ company, and how far apart maize seed plots must be. A 2D sample website in English and Marathi.'),
'order':('Order · Muthbhar, Jalna | Websitopedia sample','Work out green fodder for your animals and copy the order. A 2D sample website in English and Marathi.')}
for f,_,_ in PAGES:
    title,desc=TT[f]; url=U+('' if f=='index' else f+'.html')
    nav=''.join(f'<a href="{a}.html"{" aria-current=page" if a==f else ""}>{t(e,m)}</a>' for a,e,m in PAGES)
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
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Websitopedia">
<meta property="og:locale" content="en_IN">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{U}assets/img/og.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Fodder maize, jowar, lucerne and beetroot growing from black soil under a yellow sky, with the name Muthbhar">
<meta name="theme-color" content="#f7b917">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Kadwa:wght@400;700&family=Khula:wght@400;600;700;800&display=swap">
<link rel="stylesheet" href="assets/css/site.css?v={V}">
<script>try{{const l=localStorage.getItem('mut-l');if(l==='both'||l==='mr')document.documentElement.dataset.l=l}}catch(e){{}}</script>
</head>
<body data-page="{f}">
<a class="skip" href="#main">{t('Skip to content','मजकुराकडे जा')}</a>
<header><div class="wrap"><a class="logo" href="index.html"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 38V20" stroke="#2f7d32" stroke-width="4"/><path d="M20 24C8 24 5 16 5 9c11 0 15 6 15 15zM20 20c0-10 5-15 15-15 0 9-5 15-15 15z" fill="#2f7d32"/></svg>{t('Muthbhar','मूठभर')}</a>
<div class="langs" role="group" aria-label="Language"><button type="button" data-lang="en">English</button><button type="button" data-lang="both" aria-label="English and Marathi">EN + मराठी</button><button type="button" data-lang="mr" lang="mr">मराठी</button></div></div>
<nav aria-label="Pages"><div class="wrap">{nav}</div></nav></header>
<main id="main">{BODY[f]}
</main>
<footer><div class="wrap"><p>{t('Muthbhar is a made-up company. This is a sample website by','मूठभर ही काल्पनिक कंपनी आहे. हा नमुना तयार केला आहे')} <a href="https://websitopedia.in/">Websitopedia</a>.</p><a href="order.html#sources">{t('Where the numbers come from','आकडे कुठून घेतले')}</a></div></footer>
<script src="assets/js/art.js?v={V}"></script>
<script src="assets/js/site.js?v={V}"></script>
</body>
</html>
''')
