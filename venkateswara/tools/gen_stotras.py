import json, re, sys
from indic_transliteration import sanscript
from indic_transliteration.sanscript import transliterate as tr
src = sys.argv[1]; out = sys.argv[2]
NAS = {'ङ':'कखगघ','ञ':'चछजझ','ण':'टठडढ','न':'तथदध','म':'पफबभ'}
def to_te(d):
    # Telugu print convention: class nasal + virama before a consonant of its class -> anusvara
    for n, cls in NAS.items():
        d = re.sub(n+'्(?=['+cls+'])', 'ं', d)
    return tr(d, sanscript.DEVANAGARI, sanscript.TELUGU)
def to_iast(d):
    s = tr(d, sanscript.DEVANAGARI, sanscript.IAST)
    return s.replace('|','।').replace('।।','॥')
def verses(path):
    return [v.strip() for v in open(path, encoding='utf8').read().split('---') if v.strip()]
def pack(sa, en=None):
    return {'sa': sa, 'te': to_te(sa), 'iast': to_iast(sa), **({'en': en} if en else {})}
supra = verses(f'{src}/suprabhatam.txt'); supra_en = open(f'{src}/supra_en.txt',encoding='utf8').read().strip().split('\n')
stot = verses(f'{src}/stotram.txt'); stot_en = open(f'{src}/stotram_en.txt',encoding='utf8').read().strip().split('\n')
assert len(supra)==29==len(supra_en) and len(stot)==11==len(stot_en)
names = [l.split('|') for l in open(f'{src}/names108.txt',encoding='utf8').read().strip().split('\n')]
gov = open(f'{src}/govinda.txt',encoding='utf8').read().strip().split('\n')
data = {
 'suprabhatam': [pack(v,e) for v,e in zip(supra,supra_en)],
 'stotram': [pack(v,e) for v,e in zip(stot,stot_en)],
 'ashtottaram': [pack('ॐ '+n+' नमः', e) for n,e in names],
 'govinda': [pack(l) for l in gov],
}
open(out,'w',encoding='utf8').write('// Generated from Devanagari source by tools/gen_stotras.py. Edit the source text, not this file.\nexport const TEXTS = '+json.dumps(data, ensure_ascii=False, indent=0)+';\n')
print(data['suprabhatam'][0]['te']); print(data['suprabhatam'][0]['iast']); print(data['ashtottaram'][0]['te'], data['govinda'][0]['te'])
