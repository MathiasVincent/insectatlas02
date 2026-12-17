(() => {
'use strict';
const data=window.ATLAS_DATA,$=id=>document.getElementById(id),atlas=$('atlas'),world=$('world'),sources=$('sources'),panel=$('detail'),content=$('detail-content');
const assessments=window.ATLAS_ENTRY_ASSESSMENTS,effortLabels=['Low','Light','Moderate','Substantial','High','Very high'];
const entry=['NO PRIOR KNOWLEDGE REQUIRED','LITTLE PRIOR KNOWLEDGE','SUBJECT KNOWLEDGE','SPECIALIST'],participation=['Watch, read or listen','Choose, navigate or compare','Create, build or record','Sustained or organised participation'];
const buttons=new Map(),byId=new Map(data.map(d=>[d.id,d])),chosen={media:new Set(),insect:new Set(),mood:new Set(),rhetoric:new Set(),audience:new Set(),level:new Set()},fields={media:'media',insect:'insects',mood:'feelings',rhetoric:'rhetoric',audience:'audience'};
const audienceCopies=new Map();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=v=>Array.isArray(v)?v.join(' · '):String(v??'Not stated');
const normalize=s=>String(s).toLocaleLowerCase('en-GB').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\b(butterflies|flies|bees|beetles|mosquitoes|ants|wasps|cicadas|fleas|mantises|leaf insects)\b/g,w=>({butterflies:'butterfly',flies:'fly',bees:'bee',beetles:'beetle',mosquitoes:'mosquito',ants:'ant',wasps:'wasp',cicadas:'cicada',fleas:'flea',mantises:'mantis','leaf insects':'leaf insect'}[w]));
let zoom=1,fitZoom=1,zoomMode='fit',layoutMode='x';
let axisFraction=.82,active=null,pinned=false,showTimer,openMenu=null,suppressFocus=false,gesture=null,moved=false,layoutFrame=0;
const levelDefinitions=['Looking, watching or listening without needing to produce a response.', 'Short reading, guided viewing or a straightforward action requiring some attention.', 'Directed searching, comparison, planning or sustained explanatory reading.', 'Making, recording, playing or close interpretive reading through a sequence of actions.', 'Organised, repeated or practical participation involving preparation or follow-through.', 'Working with specialist specimens, technical terminology, research methods or detailed scientific comparisons.'];
const pointers=new Map();
let hoveredEntry=null,hoveredAudienceGroup=null,hoverLeaveTimer;
const levelValue=d=>assessments[d.id].effort+' — '+effortLabels[assessments[d.id].effort-1]+' effort';
const filterValues=(d,kind)=>kind==='level'?[levelValue(d)]:d[fields[kind]];
function setEntryHover(id,group=null){clearTimeout(hoverLeaveTimer);if(hoveredEntry===id&&hoveredAudienceGroup===group)return;hoveredEntry=id;hoveredAudienceGroup=group;layout();}
function endEntryHover(){clearTimeout(hoverLeaveTimer);if(hoveredEntry){hoveredEntry=null;hoveredAudienceGroup=null;layout();}}

const findings=window.ATLAS_FINDINGS;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let effectsEnabled=!reducedMotion.matches,openingAnimations=[];
try{const saved=localStorage.getItem('insect-atlas-effects');if(saved!==null)effectsEnabled=saved==='on';}catch{}
function stopOpening(){openingAnimations.forEach(a=>a.cancel());openingAnimations=[];}
function syncEffects(){document.body.classList.toggle('effects-enabled',effectsEnabled);$('effects-toggle').textContent=effectsEnabled?'EFFECTS ON':'EFFECTS OFF';$('effects-toggle').setAttribute('aria-pressed',String(effectsEnabled));}
syncEffects();
$('effects-toggle').addEventListener('click',()=>{effectsEnabled=!effectsEnabled;stopOpening();syncEffects();try{localStorage.setItem('insect-atlas-effects',effectsEnabled?'on':'off');}catch{}});
reducedMotion.addEventListener('change',()=>{if(reducedMotion.matches)stopOpening();});
function animateOpening(){
 stopOpening();if(!effectsEnabled||reducedMotion.matches)return;
 const elements=content.querySelectorAll('.detail-image,.detail-title-row>*,.analysis-column,.metadata>.tag-row,.detail-notes');
 elements.forEach((element,i)=>{const hero=element.classList.contains('detail-image'),direction=i%2?1:-1;
 openingAnimations.push(element.animate([
 {opacity:0,transform:`translate3d(${hero?0:direction*7}px,${hero?16:9}px,0) scale(${hero?.975:.985})`},
 {opacity:1,transform:`translate3d(0,-1px,0) scale(${hero?1.008:1.004})`,offset:.72},
 {opacity:1,transform:'translate3d(0,0,0) scale(1)'}
 ],{duration:hero?560:460,delay:Math.min(i*18,250),easing:'cubic-bezier(.18,.75,.25,1)',fill:'backwards'}));
 });
}
try{const saved=Number(localStorage.getItem('insect-atlas-axis-v3'));if(saved>=.4&&saved<=.9)axisFraction=saved;}catch{}
function saveLines(){try{localStorage.setItem('insect-atlas-axis-v3',String(axisFraction));}catch{}}
function scheduleLayout(){if(!layoutFrame)layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;layout();});}
function resetView(){close();zoomMode='fit';axisFraction=.82;saveLines();layout();atlas.scrollTo({left:0,behavior:reducedMotion.matches?'instant':'smooth'});}
for(const kind of Object.keys(chosen)){
 const values=[...new Set(data.flatMap(d=>filterValues(d,kind)))].sort((a,b)=>a.localeCompare(b,'en'));
 for(const value of values){const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=value;input.dataset.filter=kind;input.addEventListener('change',()=>{input.checked?chosen[kind].add(value):chosen[kind].delete(value);filter();});label.append(input,document.createTextNode(value+(['audience','level'].includes(kind)?' · '+data.filter(d=>filterValues(d,kind).includes(value)).length:'')));$(kind+'-options').append(label);}

}
const menuKinds=['search',...Object.keys(chosen)];for(const kind of menuKinds)$(kind+'-toggle').addEventListener('click',()=>toggleMenu(kind));
function toggleMenu(kind){const old=openMenu;closeMenus();if(old!==kind){$(kind+'-menu').hidden=false;$(kind+'-toggle').setAttribute('aria-expanded','true');openMenu=kind;close();if(kind==='search')$('search').focus();}}
function closeMenus(){for(const kind of menuKinds){$(kind+'-menu').hidden=true;$(kind+'-toggle').setAttribute('aria-expanded','false');}openMenu=null;}
function clearFilter(kind){if(kind==='search')$('search').value='';else{chosen[kind].clear();document.querySelectorAll(`input[data-filter="${kind}"]`).forEach(e=>e.checked=false);}filter();}
document.querySelectorAll('[data-clear]').forEach(b=>b.addEventListener('click',()=>clearFilter(b.dataset.clear)));
$('search').addEventListener('input',filter);
$('clear-all').addEventListener('click',()=>{$('search').value='';for(const kind of Object.keys(chosen)){chosen[kind].clear();document.querySelectorAll(`input[data-filter="${kind}"]`).forEach(e=>e.checked=false);}filter();});
function matchesSearch(d,query){const hay=normalize([d.id,d.title,d.original_title,d.actor,...d.media,...d.insects,...d.insects_detail,...d.categories,...d.devices,...d.rhetoric,...d.audience].join(' '));return ['bee','beetle','butterfly','fly','ant','wasp','mosquito','cicada','flea','mantis','silverfish','leaf insect'].includes(query)?new RegExp('\\b'+query+'\\b').test(hay):hay.includes(query);}
function filter(){endEntryHover();close();const query=normalize($('search').value.trim());let n=0;for(const d of data){const visible=Object.keys(chosen).every(k=>!chosen[k].size||filterValues(d,k).some(v=>chosen[k].has(v)))&&(!query||matchesSearch(d,query));buttons.get(d.id).hidden=!visible;if(visible)n++;}syncAudienceCopies();for(const kind of Object.keys(chosen))$(kind+'-toggle').classList.toggle('is-selected',chosen[kind].size>0);$('search-toggle').classList.toggle('is-selected',Boolean(query));$('source-count').textContent=n+' of '+data.length+' sources';$('no-results').hidden=n>0;layout();}
for(const d of data){
 const b=document.createElement('button');b.type='button';b.className='source-thumb';b.dataset.id=d.id;b.setAttribute('aria-describedby','entry-hover-tooltip');b.dataset.effort=assessments[d.id].effort;b.setAttribute('aria-label',d.id+' · '+d.title);b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-expanded','false');
 const img=document.createElement('img');img.src=d.images[0].thumb;img.alt='';img.draggable=false;img.width=144;img.height=176;b.append(img);sources.append(b);buttons.set(d.id,b);
 b.addEventListener('pointerenter',e=>{if(e.pointerType==='touch'||active)return;img.src=d.images[0].large;setEntryHover(d.id,layoutMode==='audience'?audienceGroup(d)[0]:null);});
 b.addEventListener('pointerleave',()=>{hoverLeaveTimer=setTimeout(()=>setEntryHover(null),100);});
 b.addEventListener('focus',()=>{if(!active){img.src=d.images[0].large;setEntryHover(d.id,layoutMode==='audience'?audienceGroup(d)[0]:null);}});
 b.addEventListener('blur',()=>{hoverLeaveTimer=setTimeout(()=>setEntryHover(null),100);});
 b.addEventListener('click',e=>{if(!moved){closeMenus();show(d.id,true);if(e.detail===0)panel.focus({preventScroll:true});}});
}
atlas.addEventListener('scroll',()=>{if(hoveredEntry)endEntryHover();},{passive:true});
const axis=$('axis-x');
const audienceGroups=['Children','Families','Nature enthusiasts','General public','Other audiences'];
const audienceGroup=d=>{const groups=audienceGroups.slice(0,-1).filter(group=>d.audience.includes(group));return groups.length?groups:['Other audiences'];};
for(const d of data){for(const group of audienceGroup(d).slice(1)){
 const b=buttons.get(d.id).cloneNode(true);b.dataset.audienceGroup=group;b.setAttribute('aria-label',d.id+' · '+d.title+' · '+group);b.hidden=true;sources.append(b);audienceCopies.set(d.id+'|'+group,b);
 b.addEventListener('pointerenter',e=>{if(e.pointerType==='touch'||active)return;b.querySelector('img').src=d.images[0].large;setEntryHover(d.id,group);});
 b.addEventListener('pointerleave',()=>{hoverLeaveTimer=setTimeout(()=>setEntryHover(null),100);});
 b.addEventListener('focus',()=>{if(!active){b.querySelector('img').src=d.images[0].large;setEntryHover(d.id,group);}});
 b.addEventListener('blur',()=>{hoverLeaveTimer=setTimeout(()=>setEntryHover(null),100);});
 b.addEventListener('click',e=>{if(!moved){closeMenus();show(d.id,true);if(e.detail===0)panel.focus({preventScroll:true});}});
}}
function syncAudienceCopies(){for(const [key,b] of audienceCopies){const id=key.split('|')[0];b.hidden=layoutMode!=='audience'||buttons.get(id).hidden;}}
$('audience-guides').innerHTML=audienceGroups.map((group,i)=>`<div class="audience-band" style="top:${i*20}%;height:20%"><span>${group.toUpperCase()} · ${data.filter(d=>audienceGroup(d).includes(group)).length}</span></div>`).join('');
$('xy-guides').innerHTML=[3,2,1,0].map((level,i)=>`<div class="xy-guide" style="top:${10+i*22}%"><span>${entry[level]}</span></div>`).join('');
function setLayoutMode(mode){endEntryHover();close();closeMenus();layoutMode=mode;zoomMode='fit';zoom=1;atlas.scrollLeft=0;document.body.classList.toggle('layout-xy',mode==='xy');document.body.classList.toggle('layout-audience',mode==='audience');$('axis-y').hidden=mode!=='xy';$('xy-guides').hidden=mode!=='xy';$('audience-guides').hidden=mode!=='audience';axis.hidden=mode==='audience';for(const name of ['x','xy','audience'])$('layout-'+name).setAttribute('aria-pressed',String(mode===name));atlas.setAttribute('aria-label',mode==='audience'?'Insect atlas grouped into horizontal audience bands. Entries can appear in more than one band when audience tags overlap. Horizontal position has no meaning.':mode==='xy'?'Insect atlas. Horizontal: interpreted primary intention. Vertical: prior biological knowledge required.':'Insect atlas. One horizontal axis ordered by interpreted primary intention.');syncAudienceCopies();layout();}
$('layout-x').addEventListener('click',()=>setLayoutMode('x'));
$('layout-xy').addEventListener('click',()=>setLayoutMode('xy'));
$('layout-audience').addEventListener('click',()=>setLayoutMode('audience'));

function changeZoom(factor){
 endEntryHover();close();const viewport=atlas.clientWidth||innerWidth*.9444444,anchor=((atlas.scrollLeft||0)+viewport/2)/zoom;
 const next=Math.max(fitZoom,Math.min(3,zoom*factor));zoomMode=next<=fitZoom*1.001?'fit':'manual';zoom=next;layout();
 atlas.scrollLeft=Math.max(0,Math.min(Math.max(0,parseFloat(world.style.width)-viewport),anchor*zoom-viewport/2));
}
$('zoom-in').addEventListener('click',()=>changeZoom(1.4));
$('zoom-out').addEventListener('click',()=>changeZoom(1/1.4));
$('zoom-fit').addEventListener('click',()=>{endEntryHover();close();zoomMode='fit';layout();atlas.scrollLeft=0;});
axis.addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown','Home'].includes(e.key))return;e.preventDefault();axisFraction=e.key==='Home'?.82:Math.max(.4,Math.min(.9,axisFraction+(e.key==='ArrowUp'?-.025:.025)));close();layout();saveLines();});
axis.addEventListener('dblclick',resetView);
function layout(){
 const height=atlas.clientHeight||innerHeight*.65,baseline=height*(layoutMode==='xy'?.5:axisFraction);
 const maximum=Math.max(90,Math.min(260,(baseline-30)*.68));
 const viewport=atlas.clientWidth||innerWidth*.9444444;
 const positions=layoutMode==='xy'?window.ATLAS_AXIS_LAYOUT.computeXYLayout(data,assessments,Math.max(viewport,1000),height):layoutMode==='audience'?window.ATLAS_AXIS_LAYOUT.computeAudienceLayout(data,assessments,Math.max(viewport,1000),height,audienceGroup):window.ATLAS_AXIS_LAYOUT.computeAxisLayout(data,assessments,maximum);
 fitZoom=Math.min(1,(viewport-2)/positions.width);
 if(zoomMode==='fit')zoom=fitZoom;else zoom=Math.max(fitZoom,Math.min(3,zoom));
 let displayEntries=positions.entries.map(p=>({...p,x:p.x*zoom,height:p.height*zoom,width:p.width*zoom}));
 const isHovered=p=>p.id===hoveredEntry&&(layoutMode!=='audience'||p.audienceGroup===hoveredAudienceGroup);
 const expansion=layoutMode!=='x'?{entries:displayEntries.map(p=>isHovered(p)?{...p,width:p.width*Math.max(1,Math.min(180,height*.3)/p.height),height:Math.max(p.height,Math.min(180,height*.3))}:p),extraWidth:0}:window.ATLAS_AXIS_LAYOUT.expandHoveredEntry(displayEntries,hoveredEntry,180,Math.max(70,baseline-16));displayEntries=expansion.entries;
 world.style.width=Math.max(viewport,positions.width*zoom+expansion.extraWidth)+'px';
 buttons.forEach((b,id)=>b.classList.toggle('is-expanded',id===hoveredEntry&&(layoutMode!=='audience'||audienceGroup(byId.get(id))[0]===hoveredAudienceGroup)));audienceCopies.forEach((b,key)=>b.classList.toggle('is-expanded',layoutMode==='audience'&&key===hoveredEntry+'|'+hoveredAudienceGroup));
 $('zoom-level').textContent=(zoomMode==='fit'?'FIT · ':'')+Math.round(zoom*100)+'%';$('zoom-fit').setAttribute('aria-pressed',String(zoomMode==='fit'));$('zoom-out').disabled=zoom<=fitZoom*1.001;$('zoom-in').disabled=zoom>=3;
 $('axis-y').style.left=Math.max(viewport,positions.width*zoom)/2+'px';axis.style.top=baseline+'px';axis.setAttribute('aria-valuenow',Math.round(axisFraction*100));
 for(const p of displayEntries){const b=layoutMode==='audience'&&p.audienceGroup!==audienceGroup(byId.get(p.id))[0]?audienceCopies.get(p.id+'|'+p.audienceGroup):buttons.get(p.id);Object.assign(b.style,{left:p.x+'px',top:(layoutMode!=='x'?Math.max(12,Math.min(height-p.height-8,p.y)):baseline-p.height)+'px',width:p.width+'px',height:p.height+'px'});}
 $('axis-visible-count').textContent=[...buttons.values()].filter(b=>!b.hidden).length+' / '+data.length+' entries';
 const tooltip=$('entry-hover-tooltip'),hoverPosition=displayEntries.find(isHovered);
 tooltip.hidden=!hoverPosition;
 if(hoverPosition){const d=byId.get(hoveredEntry),level=assessments[hoveredEntry].effort,bounds=atlas.getBoundingClientRect();
 tooltip.innerHTML=`<span class="entry-tooltip-label">ENTRY LEVEL ${level}/6 — ${esc(effortLabels[level-1])}</span><p>${esc(d.id)} · ${esc(d.title)}</p><p>${esc(levelDefinitions[level-1])}</p>`;
 tooltip.style.left=Math.max(16,Math.min(innerWidth-296,bounds.left+hoverPosition.x-(atlas.scrollLeft||0)+hoverPosition.width/2-140))+'px';
 tooltip.style.top=Math.max(110,Math.min(innerHeight-140,bounds.top+(layoutMode!=='x'?hoverPosition.y:baseline-hoverPosition.height)-105))+'px';
 }
 if(active)placePanel();
}
function row(label,value,index=0){const offsets=[0,16,26,0,7.3,21.2,0,11.4,23.6,0,14.2];return `<div class="tag-row" style="--indent:${offsets[index%offsets.length]}%"><dt>${esc(label)}</dt><dd>${esc(text(value))}</dd></div>`;}
function show(id,pin){
 endEntryHover();clearTimeout(showTimer);const d=byId.get(id);if(!d)return;const opening=id!==active;
 if(id!==active){
  const im=d.images[0],area=d.x_zone<2?'Knowledge & systematics':d.x_zone>2?'Sensory & storytelling':'Mixed intention',assessment=assessments[id];
  const markers=[...(layoutMode==='xy'?[['Prior biological knowledge required',entry[d.knowledge]]]:[]),['Insect role',d.roles],['Insects',d.insects_detail],['Representation',d.forms],['Devices',d.devices],['Suggested feeling',d.feelings],['Audience',d.audience],['Invitation',d.actions],['Participation',participation[d.participation]],['Encounter',d.meeting],['Time pattern',d.time],['Categories',d.categories],['Rhetoric',d.rhetoric]];
  content.innerHTML=`<a class="detail-image" href="${esc(im.large)}" target="_blank" rel="noopener" aria-label="Open larger image of ${esc(d.title)}"><img src="${esc(im.large)}" alt="${esc(im.description)}"></a><div class="detail-title-row"><span class="case-id">${esc(d.id)}</span><h2 class="title-tag" title="${esc(d.title)}">${esc(d.title)}</h2><span class="actor-tag" title="${esc(d.actor)}">${esc(d.actor)}</span><a class="source-tag" href="${esc(d.source)}" target="_blank" rel="noopener noreferrer">SOURCE ↗</a></div><div class="analysis-columns"><div class="analysis-column"><div class="analysis-head"><span>PRIMARY INTENTION</span><b>${area}</b></div><p>${esc(d.basis)}</p></div><div class="analysis-column"><div class="analysis-head"><span>ENTRY EFFORT</span><b>${effortLabels[assessment.effort-1]} · ${assessment.effort}/6</b></div><p>${esc(assessment.reason)}</p></div></div>${findings.relevance[id]?`<section class="project-relevance"><h3>WHY THIS CASE MATTERS TO MY PROJECT</h3><p>${esc(findings.relevance[id])}</p></section>`:''}<dl class="metadata">${markers.map(([label,value],i)=>row(label,value,i)).join('')}${d.image_status!=='Direct source material'?row('Image status',d.image_status,0):''}</dl><details class="detail-notes"><summary>Image, source and credits</summary><p>${esc(d.id)} · ${esc(text(d.media))} · ${esc(im.type)} · ${esc(im.date)}</p><p>${esc(im.description)}</p><p>${esc(im.credit)}</p><p>${esc(im.rights)}</p><p><a href="${esc(im.source)}" target="_blank" rel="noopener noreferrer">Image source ↗</a> · <a href="${esc(im.original)}" target="_blank" rel="noopener noreferrer">Original image URL ↗</a></p>${d.images.length>1?d.images.map(m=>`<p><a href="${esc(m.large)}" target="_blank" rel="noopener">${esc(m.description)}</a></p>`).join(''):''}</details><details class="detail-notes"><summary>Placement and qualifications</summary><p>${esc(assessment.intention_basis)} Entries are ordered from sensory and storytelling intentions to knowledge and systematics. Spacing accommodates image widths and is not a measured distance.</p><p>Image size does not encode entry effort. The entry-level label is a provisional reading of the registered activity, not popularity, quality, measured readability or observed difficulty.</p><details><summary>Earlier two-axis assessment</summary><p>${esc(d.axis_reason)}</p><p>${entry[d.knowledge]} · ${esc(d.note)}</p></details><p>${esc(d.taxonomic_note)}</p><p>${esc(d.work_reviewed?'The work has been reviewed in the register.':'The complete original work has not necessarily been reviewed.')}</p><dl class="metadata">${[['Life stages',d.life_stages],['Other animals',d.other_animals],['Geography',d.geography],['Publication year',d.year??'Not clearly recorded'],['Price',d.access.pris],['Account / ticket',d.access.konto_eller_billet],['Equipment',d.access.udstyr],['Work family',d.family]].map(([k,v],i)=>row(k,v,i)).join('')}</dl><p>Roles, feelings and positions are editorial readings. Neighbouring distances are not precise measurements.</p></details>`;
  const hero=content.querySelector('.detail-image img');hero.addEventListener('load',()=>{if(active===id)placePanel(buttons.get(id));},{once:true});
  prepareWaveBoxes();panel.scrollTop=0;
 }
 if(active&&active!==id)buttons.get(active).setAttribute('aria-expanded','false');active=id;pinned=pin;
 buttons.forEach((b,key)=>{b.classList.toggle('is-active',key===id);b.classList.toggle('is-selected',key===id&&pin);});buttons.get(id).setAttribute('aria-expanded','true');
 panel.classList.add('is-visible');panel.classList.toggle('is-pinned',pin);panel.setAttribute('aria-hidden','false');panel.inert=!pin;atlas.classList.add('is-previewing');document.body.classList.add('source-open');placePanel(buttons.get(id));if(opening)animateOpening();
}
function placePanel(){if(!active)return;panel.style.left='';panel.style.top='';}
function close(returnFocus=false){clearTimeout(showTimer);if(!active)return;stopOpening();document.body.classList.remove('source-open');const old=active;active=null;pinned=false;panel.classList.remove('is-visible','is-pinned');panel.setAttribute('aria-hidden','true');panel.inert=true;atlas.classList.remove('is-previewing');buttons.forEach(b=>{b.classList.remove('is-active','is-selected');b.setAttribute('aria-expanded','false');});if(returnFocus&&old){suppressFocus=true;buttons.get(old).focus({preventScroll:true});suppressFocus=false;}}
$('close-detail').addEventListener('click',()=>close(true));
$('home').addEventListener('click',()=>{closeMenus();resetView(true);});
$('help-open').addEventListener('click',()=>{close();closeMenus();$('help').showModal();});$('help-close').addEventListener('click',()=>$('help').close());
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.filter'))closeMenus();if(e.target.closest('.zoom-controls'))return;if(active&&!panel.contains(e.target)&&!e.target.closest('.source-thumb')&&!e.target.closest('#effects-toggle'))close();});
document.addEventListener('focusin',e=>{if(active&&!pinned&&!panel.contains(e.target)&&!e.target.closest('.source-thumb'))close();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(active){e.preventDefault();close(true);}if(openMenu){const kind=openMenu;closeMenus();$(kind+'-toggle').focus();}}});
// The page stays fixed. Only the single-axis strip scrolls horizontally.
atlas.addEventListener('wheel',e=>{if(e.ctrlKey)return;if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();atlas.scrollLeft+=e.deltaY;}},{passive:false});
atlas.addEventListener('keydown',e=>{if(e.target!==atlas||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();if(e.key==='Home')atlas.scrollLeft=0;else if(e.key==='End')atlas.scrollLeft=atlas.scrollWidth;else atlas.scrollLeft+=(e.key==='ArrowRight'?1:-1)*120;});
axis.addEventListener('pointerdown',e=>{if(e.button!==0||layoutMode==='xy')return;gesture={id:e.pointerId};axis.setPointerCapture(e.pointerId);axis.classList.add('is-dragging');atlas.classList.add('is-resizing');close();});
axis.addEventListener('pointermove',e=>{if(!gesture||gesture.id!==e.pointerId)return;const bounds=atlas.getBoundingClientRect();axisFraction=Math.max(.4,Math.min(.9,(e.clientY-bounds.top)/bounds.height));scheduleLayout();moved=true;});
function endGesture(){if(gesture)saveLines();gesture=null;axis.classList.remove('is-dragging');atlas.classList.remove('is-resizing');setTimeout(()=>moved=false,0);}
axis.addEventListener('pointerup',endGesture);axis.addEventListener('pointercancel',endGesture);
let waveBox=null,waveTimer;
function clearWave(){if(waveBox){waveBox.classList.remove('is-wave');waveBox=null;}content.querySelectorAll('.wave-row,.wave-near,.wave-far').forEach(e=>e.classList.remove('wave-row','wave-near','wave-far'));content.style.removeProperty('--column-push');}
function prepareWaveBoxes(){
 clearTimeout(waveTimer);clearWave();
 for(const box of content.querySelectorAll('.detail-title-row > *, .analysis-head > *, .analysis-column > p, .tag-row dt, .tag-row dd, .detail-notes summary')){
  box.classList.add('wave-box');box.addEventListener('pointerenter',e=>{if(e.pointerType==='touch'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;clearTimeout(waveTimer);if(waveBox===box)return;clearWave();const r=box.getBoundingClientRect(),style=getComputedStyle(box);box.style.setProperty('--base-x',parseFloat(style.paddingLeft)+'px');box.style.setProperty('--base-y',parseFloat(style.paddingTop)+'px');box.style.setProperty('--wave-x',r.width*.025+'px');box.style.setProperty('--wave-y',r.height*.025+'px');box.style.setProperty('--wave-height',r.height*.05+'px');waveBox=box;box.classList.add('is-wave');const row=box.closest('.tag-row');if(row){row.style.setProperty('--wave-height',r.height*.05+'px');row.classList.add('wave-row');for(const sibling of [row.previousElementSibling,row.nextElementSibling]){sibling?.classList.add('wave-near');}row.previousElementSibling?.previousElementSibling?.classList.add('wave-far');row.nextElementSibling?.nextElementSibling?.classList.add('wave-far');}if(box.closest('.analysis-column')===content.querySelector('.analysis-column'))content.style.setProperty('--column-push',r.width*.05+'px');});
  box.addEventListener('pointerleave',()=>{waveTimer=setTimeout(clearWave,90);});
 }
}
new ResizeObserver(()=>{if(active)placePanel(buttons.get(active));}).observe(panel);
window.addEventListener('resize',()=>{close();layout();});
[...data].sort((a,b)=>assessments[a.id].intention-assessments[b.id].intention||a.number-b.number).forEach(d=>sources.append(buttons.get(d.id)));
layout();

window.ATLAS_READY=true;
})();
