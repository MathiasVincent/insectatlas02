(function(root){
const heightFactors=[1,1,1,1,1,1];
function computeAxisLayout(data,assessments,maximumHeight=180){
 let cursor=32,previous=0;const entries=[];
 const sorted=data.slice().sort((a,b)=>assessments[a.id].intention-assessments[b.id].intention||a.number-b.number);
 for(const d of sorted){const a=assessments[d.id],height=maximumHeight*heightFactors[a.effort-1],width=height*a.aspect;
 cursor+=Math.max(0,a.intention-previous)*5;
 entries.push({id:d.id,x:cursor,width,height,intention:a.intention,effort:a.effort});cursor+=width+10;previous=a.intention;}
 return {entries,width:cursor+32};
}
function expandHoveredEntry(entries,id,minimumHeight=180,maximumHeight=360){
 const index=entries.findIndex(p=>p.id===id);if(index<0)return {entries,extraWidth:0};
 const target=entries[index],height=Math.max(target.height,Math.min(maximumHeight,Math.max(minimumHeight,target.height*3.2))),width=target.width*height/target.height;
 const increase=width-target.width,half=increase/2,padding=Math.max(0,half-entries[0].x);
 return {entries:entries.map((p,i)=>({...p,x:p.x+padding+(i<=index?-half:half),...(i===index?{width,height}:{})})),extraWidth:padding+half};
}
function computeXYLayout(data,assessments,width,height){
 const pad=24,columns=Math.max(4,Math.floor((width-pad*2)/62)),bandHeight=height*.21;
 const maxRows=Math.max(...[0,1,2,3].map(level=>Math.ceil(data.filter(d=>d.knowledge===level).length/columns)));
 const tileH=Math.max(1,Math.min(48,(bandHeight-18)/maxRows-3)),entries=[];
 for(let level=3;level>=0;level--){const group=data.filter(d=>d.knowledge===level).sort((a,b)=>assessments[a.id].intention-assessments[b.id].intention||a.number-b.number),rows=Math.max(1,Math.ceil(group.length/columns)),slots=[];
 for(let row=0;row<rows;row++)for(let col=0;col<columns;col++)slots.push({row,col,free:true});
 for(const d of group){const a=assessments[d.id],desired=a.intention/100*(columns-1);let best=null,cost=Infinity;for(const slot of slots){if(!slot.free)continue;const c=Math.abs(slot.col-desired)+slot.row*.001;if(c<cost){cost=c;best=slot;}}best.free=false;
 const cellW=(width-pad*2)/columns,w=Math.min(tileH*a.aspect,cellW-5),h=w/a.aspect;
 entries.push({id:d.id,x:pad+(best.col+.5)*cellW-w/2,y:height*(.10+(3-level)*.22)+best.row*(tileH+3),width:w,height:h,intention:a.intention,effort:a.effort});}
 }
 return {entries,width};
}
function computeAudienceLayout(data,assessments,width,height,groupFor){
 const groups=['Children','Families','Nature enthusiasts','General public','Other audiences'],pad=26,columns=Math.max(4,Math.floor((width-pad*2)/66)),entries=[];
 groups.forEach((group,index)=>{const members=data.filter(d=>groupFor(d).includes(group)).sort((a,b)=>a.number-b.number),rows=Math.max(1,Math.ceil(members.length/columns)),bandH=height/groups.length,tileH=Math.max(8,Math.min(50,(bandH-30)/rows-3));
 members.forEach((d,i)=>{const a=assessments[d.id],cellW=(width-pad*2)/columns,w=Math.min(tileH*a.aspect,cellW-8),h=w/a.aspect;entries.push({id:d.id,x:pad+(i%columns+.5)*cellW-w/2,y:index*bandH+25+Math.floor(i/columns)*(tileH+3),width:w,height:h,effort:a.effort,audienceGroup:group});});
 });return {entries,width};
}
const api={computeXYLayout,computeAudienceLayout,computeAxisLayout,expandHoveredEntry,heightFactors};if(typeof module==='object'&&module.exports)module.exports=api;else root.ATLAS_AXIS_LAYOUT=api;
})(typeof window==='undefined'?this:window);
