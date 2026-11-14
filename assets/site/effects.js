/* 与240×240器材共用SVG坐标；由播放器时间驱动，无独立CSS计时器。 */
(function(root){'use strict';
var NS='http://www.w3.org/2000/svg',serial=0;
var shapes={
'g-heat-flask':{kind:'source',body:'M109 95 H131 V112 C156 124 165 150 150 169 C137 185 109 185 94 169 C77 149 88 124 109 112Z',top:95,bottom:148,bubbleX:124,liquid:148,depth:171},
'g-heat-tube':{kind:'source',body:'M111 94 H141 V164 C141 184 111 184 111 164Z',top:94,bottom:146,bubbleX:126,liquid:146,depth:170},
'p-nacl':{kind:'wash'},'p-h2so4':{kind:'wash'},'p-cacl2':{kind:'dry',body:'M54 113 H76 C89 90 151 90 164 113 H186 V125 H164 C150 148 90 148 76 125 H54Z',top:96,bottom:144},
'c-up-air':{kind:'collect',body:'M88 104 H156 V190 Q156 197 149 197 H95 Q88 197 88 190Z',top:104,bottom:197},
't-naoh-funnel':{kind:'tail',body:'M118 132 H122 V137 L148 158 H92 L118 137Z',top:132,bottom:159,liquid:160,depth:177,bubbleX:120}
};
function profile(id){var p=shapes[id];if(!p)return null;p=Object.assign({},p);if(p.kind==='wash')Object.assign(p,{body:'M100 99 H142 V112 C142 119 161 122 161 134 V191 Q161 201 151 201 H91 Q81 201 81 191 V134 C81 122 100 119 100 112Z',top:99,bottom:144,liquid:144,depth:184,bubbleX:109});return p;}
function el(name,attrs,parent){var n=document.createElementNS(NS,name);Object.keys(attrs||{}).forEach(function(k){n.setAttribute(k,attrs[k]);});if(parent)parent.appendChild(n);return n;}
function clamp(v){return Math.max(0,Math.min(1,v));}
function sample(id,progress){var p=profile(id);if(!p)return null;var r=clamp(progress),arrival=p.kind==='source'?0:.24,fill=clamp((r-arrival)/(p.kind==='collect'?.66:.48));return {kind:p.kind,inlet:clamp(r/.24),fill:fill,frontY:p.bottom-(p.bottom-p.top)*fill,outlet:p.kind==='tail'?0:r===1?1:clamp((r-(p.kind==='collect'?.9:.74))/(p.kind==='collect'?.1:.26)),bubbles:p.kind==='wash'||p.kind==='source'||p.kind==='tail',air:p.kind==='collect'?1-fill:0};}
function mount(svg,id){var p=profile(id);if(!p)return;var uid='fx-'+(++serial),defs=el('defs',{},svg),clip=el('clipPath',{id:uid},defs);el('path',{d:p.body},clip);
var grad=el('linearGradient',{id:uid+'-gas',x1:0,y1:0,x2:0,y2:1},defs);el('stop',{offset:0,'stop-color':'#bdce55','stop-opacity':.08},grad);el('stop',{offset:.23,'stop-color':'#bdce55','stop-opacity':.46},grad);el('stop',{offset:1,'stop-color':'#adbd39','stop-opacity':.58},grad);
var g=el('g',{'class':'apparatus-effects','pointer-events':'none'},svg),body=el('g',{'clip-path':'url(#'+uid+')'},g),fill=el('rect',{x:40,y:240,width:165,height:0,fill:'url(#'+uid+'-gas)'},body);
var tubes={};['in','out'].forEach(function(side){var original=svg.querySelector('.glass-tube[data-port="'+side+'"] path');if(!original)return;var path=el('path',{d:original.getAttribute('d'),fill:'none',stroke:'#9cac31','stroke-width':2.3,'stroke-linecap':'butt',opacity:0},g);tubes[side]={path:path,length:path.getTotalLength()};});
var bubbles=[];if(p.liquid){var lc=el('clipPath',{id:uid+'-liquid'},defs);el('rect',{x:p.kind==='tail'?83:81,y:p.liquid+.5,width:p.kind==='tail'?79:80,height:p.depth-p.liquid+8},lc);var bg=el('g',{'clip-path':'url(#'+uid+'-liquid)'},g);for(var i=0;i<6;i++)bubbles.push(el('circle',{cx:p.bubbleX,cy:p.depth,r:3.6,fill:'#d9e79b','fill-opacity':.55,stroke:'#8b9b36','stroke-width':1.15,opacity:0},bg));}
var jet=null;if(p.kind==='collect')jet=el('path',{d:'M105 187 C105 193 99 194 96 196 H121 C115 192 108 193 105 187Z',fill:'#bdce55',opacity:0},body);
var air=null;if(p.kind==='collect'){air=el('g',{'class':'displaced-air',fill:'none',stroke:'#6c9da9','stroke-width':1.1},g);[117,129].forEach(function(x){el('path',{d:'M'+x+' 137 V111 m-3 5 3 -5 3 5'},air);});var out=svg.querySelector('.glass-tube[data-port="out"] path');if(out)el('path',{d:out.getAttribute('d'),'stroke-width':1.8,'stroke-dasharray':'4 5'},air);}
svg._gasFX={id:id,p:p,g:g,fill:fill,tubes:tubes,bubbles:bubbles,air:air,jet:jet};g.style.display='none';}
function frame(svg,progress,time,flow){var f=svg._gasFX;if(!f)return;var s=sample(f.id,progress),p=f.p;f.g.style.display=progress<0?'none':'';if(progress<0)return;
var top=s.frontY;f.fill.setAttribute('y',top);f.fill.setAttribute('height',Math.max(0,p.bottom-top));
Object.keys(f.tubes).forEach(function(side){var t=f.tubes[side],v=side==='in'?s.inlet:s.outlet;t.path.setAttribute('opacity',v>0?.9:0);t.path.setAttribute('stroke-dasharray',t.length+' '+t.length);t.path.setAttribute('stroke-dashoffset',t.length*(1-v));});
f.bubbles.forEach(function(b,i){var phase=((time/1150+i/6)%1+1)%1,active=s.fill>0&&flow!==false,x=p.bubbleX+Math.sin(phase*7+i)*2.5,y=p.kind==='tail'?p.liquid+2+phase*14:p.depth-phase*(p.depth-p.liquid-3);b.setAttribute('cx',x+(p.kind==='tail'?(i%3-1)*12:0));b.setAttribute('cy',y);b.setAttribute('r',p.kind==='tail'?3.8*(1-phase*.7):3.3+phase*1.2);b.setAttribute('opacity',active?(p.kind==='tail'?(1-phase)*.8:.85*Math.min(1,phase*8)):0);});
if(f.jet)f.jet.setAttribute('opacity',s.fill>0&&flow!==false?.5:0);
if(f.air){f.air.setAttribute('opacity',s.fill>0&&s.fill<.99?.8:0);f.air.setAttribute('stroke-dashoffset',-time/100);}
}
root.GAS_EFFECTS={profile:profile,sample:sample,mount:mount,frame:frame};
})(typeof globalThis!=='undefined'?globalThis:this);
