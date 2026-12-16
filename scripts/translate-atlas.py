import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def rows(name):
 return [s.split('\t',1) if '\t' in s else s.split('|') for s in (root/'source-data'/name).read_text().splitlines() if s]
terms=dict(rows('terms.en.tsv'))
raw=json.loads((root/'source-data/cases.da.json').read_text())
cases={int(i):(t,b) for i,t,b in rows('cases.en.tsv')}
notes={raw[int(i)-1]['note']:s for i,s in rows('notes.en.tsv')}
credits={
'Feike van der Woude / Nationalpark Mols Bjerge; navn angivet i omtale og billedfil.':'Feike van der Woude / Mols Bjerge National Park; named in the announcement and image file.',
'Grafisk projekt: Made by Us for 99 arter; enkelte illustrationers ophav er ikke særskilt fastlagt.':'Visual identity: Made by Us for 99 Species; individual illustration credits are not separately established.',
'Illustration krediteres Alek Modin i episodeomtalen; visuel fil fra Nextory. SAGA / Talk Town vises på forsiden.':'The episode description credits illustrator Alek Modin; image from Nextory. SAGA / Talk Town appear on the cover.',
'Levon Biss; projekt Microsculpture. Præparat fra Oxford University Museum of Natural History ifølge projektsiden.':'Levon Biss, Microsculpture. Specimen from the Oxford University Museum of Natural History, according to the project page.',
'NFI angiver Cinemateket som fotokredit; oprindelig fotograf ikke særskilt angivet.':'NFI credits Cinemateket; the original photographer is not separately identified.',
'Omslagsgrafiker Flemming Quist Møller; udgiver Gyldendal, ifølge produktsiden.':'Cover design: Flemming Quist Moeller; publisher: Gyldendal, according to the product page.',
'Værk: Bente Hovendal. Fotograf ikke fastlagt; billede fra kunstnerens hjemmeside.':'Artwork: Bente Hovendal. Photographer not established; image from the artist\'s website.',
'Værk: Christopher Marley. Fotograf/reproduktionsrettigheder ikke fastlagt; kilde UC ANR.':'Artwork: Christopher Marley. Photographer and reproduction rights not established; source: UC ANR.'}
terms.update(credits)
valid={'App','Film','Animation','Illustration','Metal','Model','Observation','Ornament','Symbol','Podcast','Workshop','Logo'}
unknown=set()
def tr(s):
 if s in terms:return terms[s]
 if s in valid:return s
 unknown.add(s);return s
arrays=['categories','media','insects','insects_detail','other_animals','life_stages','forms','roles','feelings','devices','actions','audience']
for d in raw:
 d['original_title']=d['title'];d['title'],d['basis']=cases[d['number']]
 d['note']=notes.get(d['note'],d['note'])
 if d['note'] not in notes.values():unknown.add('NOTE: '+d['id']+' '+d['note'])
 for key in arrays:d[key]=[('Map' if key=='forms' and s=='Kort' else tr(s)) for s in d[key]]
 for key in ['category','meeting','time','geography','image_status','taxonomic_note']:d[key]=tr(d[key])
 d['access']={k:tr(v) for k,v in d['access'].items()}
 x=['Knowledge and systematics','Mostly knowledge','Both approaches','Mostly sensory','Sensory experience and storytelling'][d['x_zone']]
 knowledge=['NO PRIOR KNOWLEDGE REQUIRED','LITTLE PRIOR KNOWLEDGE','SUBJECT KNOWLEDGE','SPECIALIST'][d['knowledge']]
 d['axis_reason']=f'Editorial placement: {x}; prior biological knowledge required for the analysed activity: {knowledge.lower()}. This describes the entry requirement for the activity, not how much knowledge the source contains. The framing uses '+', '.join(d['devices']).lower()+'. Positions and suggested feelings are interpretive assessments, not measured audience responses.'
 for im in d['images']:
  im['original_description']=im['description'];im['type']=tr(im['type']);im['credit']=tr(im['credit']);im['rights']=tr(im['rights'])
  im['description']=f"{im['type']} reference for {d['title']}. "+('This is a context image, not a direct reproduction of the work.' if d['image_status']=='Context image' else 'Consult the image source for its original context.')
 r=[]
 if d['category'] in ['Species knowledge and identification','Research and documentation','Education and participation']:r.append('Knowledge and evidence')
 if any(x in d['devices'] for x in ['Aesthetics and form','Magnification and close observation']) or 'Wonder and aesthetic interest' in d['feelings']:r.append('Wonder and admiration')
 if d['category']=='Conservation and activism' or 'Care and loss' in d['devices'] or 'Care and responsibility' in d['feelings']:r.append('Care and protection')
 if any(x in d['devices'] for x in ['Personification and characters','Humour and wordplay','Play and making']):r.append('Play and personification')
 if d['category']=='Food and production' or 'Utility and production' in d['devices']:r.append('Utility and consumption')
 if 'Pest' in d['roles'] or d['category']=='Pest control and unwanted encounters':r+=['Fear and aversion','Control and elimination']
 if 'Metaphor' in d['roles'] or 'Fantasy and strangeness' in d['devices']:r.append('Metaphor and estrangement')
 if not r:r=['Curiosity and discovery']
 d['rhetoric']=list(dict.fromkeys(r));d['rhetoric_basis']='Provisional editorial reading inferred from the existing roles, devices and categories; multiple framings may coexist.'
if unknown:
 print('UNTRANSLATED:',json.dumps(sorted(unknown),ensure_ascii=False,indent=2));raise SystemExit(1)
(root/'dist/data.js').write_text('window.ATLAS_DATA = '+json.dumps(raw,ensure_ascii=False,separators=(',',':'))+';\n')
print(f'Exported {len(raw)} English cases; {len(set(s for d in raw for s in d["rhetoric"]))} rhetoric framings.')
