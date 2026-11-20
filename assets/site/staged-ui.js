/* Direct-operation bench. Gestures and accessible local controls share one replay model. */
(function(root){'use strict';
var task,state,practice,reference,host,active=false,mode='practice',selected=null,paletteId=null,cache={},timer=0,gesture=null,paused=false,fast=false,last=0,saveTimer=0,notice='',suppress=false;
var $=function(s){return host&&host.querySelector(s);},all=function(s){return host?Array.from(host.querySelectorAll(s)):[];},M=function(){return root.DIRECT_LAB;};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
var cachedState, cachedModel;
function model(){if(cachedState!==state){cachedState=state;cachedModel=M().replay(state);}return cachedModel;}function current(){return state.current;}function summary(){return model().stages[current()];}function flow(){return M().flow(task.id,current());}function name(id){return M().labels[id]||id;}function key(){return 'chemistry-lab:direct:'+task.id+':v2';}
function persist(){if(mode!=='practice')return;practice=state;cache[task.id]=state;try{localStorage.setItem(key(),JSON.stringify(state));}catch(e){}}
function tell(t){notice=t;var n=$('#st-notice');if(n){n.hidden=!t;n.textContent=t;}}
function safe(fn){try{return fn();}catch(e){tell(e.message);return null;}}
function clearGesture(){var g=gesture;gesture=null;if(g&&g.cleanup)g.cleanup();document.querySelectorAll('.di-gesture-ghost,.di-transfer-stream').forEach(function(n){n.remove();});all('.di-pouring').forEach(function(n){n.classList.remove('di-pouring');});}
function stop(){cancelAnimationFrame(timer);timer=0;clearGesture();last=0;}
function invalidateNotice(){tell('操作已改变；后续草稿保留，样品来源改变时须重做对应阶段。');}
function commit(a,amount,target){if(mode!=='practice')return false;try{state=M().advance(state,a.id,amount,a.source,target||a.target);practice=state;clearTimeout(saveTimer);saveTimer=setTimeout(persist,150);return true;}catch(e){tell(e.message);return false;}}
function shell(){host.classList.add('layout','staged-layout','direct-layout');host.innerHTML='<aside class="palette"><div class="palette-head"><h2>选器材</h2><p class="hint">拖入台面，或点选后落位</p></div><div id="st-palette"></div></aside><section class="bench-wrap"><nav id="st-stage-nav" class="st-stage-nav" aria-label="实验阶段"></nav><div class="st-stage-heading"><div><h2 id="st-stage-title"></h2><p id="st-goal" class="hint"></p></div><button id="st-practice" class="btn" hidden>返回练习</button></div><div id="st-input-summary" class="st-sample-summary"></div><p id="st-notice" class="st-notice" role="status" hidden></p><div class="bench-bar"><p id="st-bench-tip">拖动瓶身，把瓶口移到承接口上方并保持。把玻璃棒的下端伸入杯中，来回拖动。拖动器材名称可搬位。</p><div class="bench-actions"><button id="st-next" class="btn btn-primary">下一阶段</button><button id="st-clear" class="btn">重做本阶段</button></div></div><div id="st-scroll" class="bench-scroll"><div id="st-bench" class="bench" tabindex="0" aria-label="直接操作实验台，空白处拖动平移"><p id="st-empty" class="bench-empty">把所需器材放到实验台，再直接操作器材</p></div></div><div class="di-live"><span id="di-status" role="status"></span><progress id="di-progress" max="1" value="0"></progress><button id="di-pause" class="btn">暂停自动过程</button><button id="di-fast" class="btn">加速等待</button></div><details class="di-keyboard"><summary>键盘操作</summary><p class="hint">点选器材后，在此选择可做的操作。可随时结束持续操作。</p><div id="di-keyboard-actions"></div></details><section class="st-records"><div class="st-record-heading"><h3>操作与观察</h3><button id="st-undo" class="btn">撤销最后操作</button></div><ol id="st-events"></ol><p id="st-output-label" class="di-output"></p></section></section><aside class="panel"><section class="panel-block"><h2>阶段评价</h2><p id="st-progress" class="hint"></p><div id="st-score" class="score-box"></div><div id="st-groups"></div><p id="st-issues" class="issue"></p><details class="st-hints"><summary>查看提示</summary><div id="st-hints"></div></details><p class="hint">操作后自动检查，完成后手动进入下一阶段。</p></section><section class="panel-block"><h2>参考与记录</h2><button id="st-reference" class="btn">查看只读参考</button><p class="hint">参考不会覆盖练习。过程采用教学时间压缩，定性份量不代表真实用量。</p><button id="st-export" class="btn">导出 JSON</button><details><summary>导入 / 查看 JSON</summary><textarea id="st-import-text" aria-label="练习JSON"></textarea><button id="st-import" class="btn">导入草稿</button></details><p class="hint">恢复后暂停，明确继续才重新运行。旧版草稿保留在本地，不计作直接操作成绩。</p></section></aside>';
$('#st-next').onclick=function(){go(current()+1);};$('#st-clear').onclick=function(){if(mode!=='practice')return;stop();state.stages[current()]={equipment:[],log:[],inputId:''};state=M().replay(state).state;paused=false;persist();render();};$('#st-undo').onclick=function(){if(mode!=='practice')return;stop();state=M().undo(state);paused=true;persist();render();};$('#st-reference').onclick=standard;$('#st-practice').onclick=function(){stop();mode='practice';state=practice;paused=true;render();};$('#di-pause').onclick=function(){paused=!paused;clearGesture();last=0;persist();refresh();};$('#di-fast').onclick=function(){fast=!fast;this.textContent=fast?'恢复正常速度':'加速等待';};$('#st-export').onclick=function(){var text=JSON.stringify(practice,null,2);$('#st-import-text').value=text;var url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=task.id+'-direct.json';a.click();setTimeout(function(){URL.revokeObjectURL(url);},500);};$('#st-import').onclick=function(){safe(function(){var candidate=M().restore($('#st-import-text').value);if(candidate.taskId!==task.id)throw Error('草稿实验不匹配');stop();state=practice=candidate;mode='practice';paused=true;persist();render();tell('已恢复操作记录。自动过程已暂停，请核对进展后继续。');});};bindBench();}
function art(id){if(id==='sample'||M().sources(task.id,current()).indexOf(id)>=0)return sourceArt(id);var svg=root.STAGED_ART.draw(id);if(id==='beaker')svg=svg.replace('</svg>','<g data-di-soluble fill="#f3efe0" stroke="#8f9389" stroke-width="1">'+[98,111,124,137,148].map(function(x,n){return '<path d="M'+x+' '+(180+n%2*5)+' h6 v6 h-6Z"/>';}).join('')+'</g></svg>');if(id==='separatory')svg=svg.replace('</svg>','<g data-di-receivers fill="white" stroke="#43545d" stroke-width="1.4"><path d="M164 160v62q0 7 8 7h33q8 0 8-7v-62"/><path data-di-organic-received d="M166 194h45v27q0 6-7 6h-31q-7 0-7-6Z" fill="#a994bb" opacity="0"/><path d="M77 180v43q0 6 7 6h28q7 0 7-6v-43"/><path data-di-water-received d="M79 207h38v15q0 5-6 5H85q-6 0-6-5Z" fill="#e4f0f5" opacity="0"/></g></svg>');return svg;}
function sourceArt(id){var solid=id==='sample'&&current()===0;return '<svg viewBox="0 0 240 240" width="240" height="240" aria-hidden="true" data-di-source="'+id+'"><g stroke="#43545d" stroke-width="1.4" fill="none"><path d="M83 69h73v17l11 9v99q0 9-10 9H83q-10 0-10-9V95l10-9Z" fill="white"/><path data-di-source-fill d="M76 135h88v59q0 6-8 6H84q-8 0-8-6Z" fill="'+(solid?'#d9d0b8':'#e4f0f5')+'" stroke="none"/><path d="M81 69h77v-9H81Z" fill="#d8dddc"/><rect x="87" y="112" width="66" height="38" fill="white"/><text x="120" y="135" fill="#173c43" stroke="none" text-anchor="middle" font-size="12">'+esc(id==='sample'?(current()===0?(task.id==='salt-purification'?'粗盐':'海带灰'):'阶段输入样品'):name(id))+'</text></g></svg>';}
function positions(){var src=M().sources(task.id,current()),out=src.map(function(id,n){return {id:id,source:true,x:34+n*250,y:12};});return out.concat(state.stages[current()].equipment.map(function(d){return {id:d.id,source:false,x:d.x,y:d.y};}));}
function availableOps(id){return flow().filter(function(a){return a.source===id&&a.kind!=='auto';});}
function ready(a){var v=summary();return v.available&&!!device(a.target)&&(v.progress[a.id]||0)<1&&a.needs.every(function(id){return v.progress[id]===1;});}
function device(id){return $('[data-di-id="'+id+'"]');}
function selectDevice(id){selected=id;all('.di-device').forEach(function(n){n.classList.toggle('is-selected',n.dataset.diId===id);});refreshKeyboard();}
function refreshKeyboard(){
  var box=$('#di-keyboard-actions');
  var choices=mode==='practice'&&selected?availableOps(selected).filter(ready):[];
  var label=mode==='reference'?'只读参考':selected?name(selected)+'暂无可操作项目':'先用 Tab 聚焦台面器材，再按 Enter 选中。';
  var signature=JSON.stringify([mode,selected,choices.map(function(a){return a.id;}),gesture&&gesture.assist?gesture.a.id:null]);
  if(box.dataset.signature===signature)return;
  var hadFocus=box.contains(document.activeElement);
  box.dataset.signature=signature;
  box.replaceChildren();
  if(gesture&&gesture.assist){
    var stopButton=document.createElement('button');stopButton.className='btn';stopButton.textContent='结束'+gesture.a.label;
    stopButton.onclick=function(){clearGesture();persist();refresh();};box.appendChild(stopButton);
  }else if(choices.length){
    choices.forEach(function(a){
      var btn=document.createElement('button');btn.className='btn';btn.textContent=a.label;
      btn.onclick=function(){if(!ready(a)||mode!=='practice')return;clearGesture();paused=false;last=0;if(a.kind==='pour'||a.kind==='stir')gesture={a:a,assist:true,valid:true};else commit(a,1);refresh();};
      box.appendChild(btn);
    });
  }else box.textContent=label;
  if(hadFocus)(box.querySelector('button')||$('.di-keyboard summary')).focus({preventScroll:true});
}
function render(){if(!active)return;cachedState=null;var r=model(),i=current(),v=r.stages[i];$('#st-stage-title').textContent=(i+1)+' / 5 '+task.stages[i].title;$('#st-goal').textContent=task.stages[i].goal;$('#st-input-summary').textContent='输入：'+(v.input?v.input.label:'等待上游样品')+(mode==='reference'?' · 只读参考，不计入练习':'');$('#st-stage-nav').innerHTML=task.stages.map(function(s,n){return '<button data-stage-index="'+n+'" class="st-stage-tab'+(n===i?' is-current':'')+'"'+(n>r.open?' disabled':'')+'>'+((r.stages[n].passed?'✓ ':'')+(n+1)+' '+esc(s.title))+'</button>';}).join('');all('[data-stage-index]').forEach(function(b){b.onclick=function(){go(Number(b.dataset.stageIndex));};});$('#st-palette').innerHTML=M().palette(task.id,i).map(function(id){return '<button class="candidate" data-def-id="'+id+'" draggable="'+(mode==='practice')+'"'+(mode==='reference'?' disabled':'')+'><span class="candidate-art">'+art(id)+'</span><strong>'+name(id)+'</strong></button>';}).join('');all('#st-palette button').forEach(function(b){b.onclick=function(){paletteId=b.dataset.defId;tell('已选'+name(paletteId)+'，点台面落位。');};b.ondragstart=function(e){e.dataTransfer.setData('text/plain',b.dataset.defId);};});$('#st-practice').hidden=mode!=='reference';$('#st-clear').disabled=mode==='reference';$('#st-undo').disabled=mode==='reference';renderBench();refresh();startLoop();}
function renderBench(){
  var bench=$('#st-bench');all('.di-device').forEach(function(n){n.remove();});
  positions().forEach(function(d){
    var card=document.createElement('article');
    card.className='device-card st-device-card di-device'+(selected===d.id?' is-selected':'');
    card.dataset.diId=d.id;card.dataset.defId=d.id;card.style.left=d.x+'px';card.style.top=d.y+'px';card.tabIndex=0;
    var label=d.source&&d.id==='sample'?task.stages[current()].title+'输入样品':name(d.id);
    card.innerHTML='<div class="device-visual">'+art(d.id)+'</div><h3>'+esc(label)+'</h3>';
    card.setAttribute('aria-label',label);card.setAttribute('aria-describedby','st-bench-tip');
    card.onclick=function(e){e.stopPropagation();selectDevice(d.id);};
    card.onpointerdown=function(e){startDevicePointer(e,d,card);};
    card.onkeydown=function(e){
      if(e.target!==card||mode!=='practice')return;
      if(e.key==='Enter'||e.key===' '){e.preventDefault();selectDevice(d.id);$('.di-keyboard').open=true;$('.di-keyboard summary').focus();return;}
      var v={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[e.key];
      if(v){e.preventDefault();moveDevice(d,card,d.x+v[0],d.y+v[1]);persist();}
    };
    bench.appendChild(card);
  });
  sizeBench();$('#st-empty').hidden=!!state.stages[current()].equipment.length;
}
function sizeBench(){
  var bench=$('#st-bench'),scroll=$('#st-scroll'),maxX=Math.max(1000,scroll.clientWidth+120),maxY=Math.max(620,scroll.clientHeight+120);
  all('.di-device').forEach(function(n){maxX=Math.max(maxX,parseFloat(n.style.left)+270);maxY=Math.max(maxY,parseFloat(n.style.top)+300);});
  bench.style.minWidth=maxX+'px';bench.style.minHeight=maxY+'px';
}
function moveDevice(d,card,x,y){
  d.x=Math.max(12,x);d.y=Math.max(12,y);
  if(!d.source){var saved=state.stages[current()].equipment.find(function(e){return e.id===d.id;});saved.x=d.x;saved.y=d.y;}
  card.style.left=d.x+'px';card.style.top=d.y+'px';sizeBench();
}
function visualPoint(card,x,y){
  var r=card.querySelector('.device-visual').getBoundingClientRect();
  return [(x-r.left)*240/r.width,(y-r.top)*240/r.height];
}
function inBox(point,box){return point[0]>=box[0]&&point[0]<=box[1]&&point[1]>=box[2]&&point[1]<=box[3];}
function pickup(d,point){
  if(d.source&&inBox(point,[70,170,56,206]))return 'pour';
  if(d.id==='rod'&&inBox(point,[68,172,35,211])&&Math.abs(point[0]-(157-(point[1]-48)*.48))<21)return 'stir';
  if(d.id==='beaker'&&inBox(point,[77,167,139,194]))return 'test';
  if(d.id==='evaporator'&&inBox(point,[99,141,176,233]))return 'heat';
  if(d.id==='separatory'&&inBox(point,[86,173,25,150]))return 'shake';
  return '';
}
var receivingAreas={beaker:[52,190,38,120],filter:[68,196,14,90],evaporator:[38,202,58,154],separatory:[58,192,0,104]};
function captureOperation(ops,x,y){
  var bounds=$('#st-scroll').getBoundingClientRect();
  if(x<bounds.left||x>bounds.right||y<bounds.top||y>bounds.bottom)return null;
  return ops.find(function(a){
    var target=device(a.target),box=a.kind==='stir'?[80,165,140,198]:receivingAreas[a.target];
    return target&&box&&inBox(visualPoint(target,x,y),box)&&ready(a);
  })||null;
}
function startDevicePointer(e,d,card){
  if(mode!=='practice'||e.button!==0||!e.isPrimary||gesture&&!gesture.assist)return;
  e.stopPropagation();e.preventDefault();clearGesture();selectDevice(d.id);
  var point=visualPoint(card,e.clientX,e.clientY),part=pickup(d,point);
  var ops=availableOps(d.id).filter(function(a){return a.kind===part||a.id===part;});
  var dragKind=ops.length&&(part==='pour'||part==='stir'),scroll=$('#st-scroll');
  var x0=e.clientX,y0=e.clientY,ox=d.x,oy=d.y,sx=scroll.scrollLeft,sy=scroll.scrollTop;
  var tookDrag=false,lastHit=null,overlay=null,previous=null,shakeDistance=0,shakeDirection=0,reversed=false,done=false;
  var anchor=part==='pour'?[120,62]:[84,198];
  // Keep the grab point under the pointer, including after the bottle tips.
  var dx=point[0]-anchor[0],dy=point[1]-anchor[1],angle=part==='pour'?65*Math.PI/180:0;
  var offsetX=dx*Math.cos(angle)-dy*Math.sin(angle),offsetY=dx*Math.sin(angle)+dy*Math.cos(angle);
  var g={a:null,valid:false,id:e.pointerId,cleanup:cleanup};gesture=g;
  card.setPointerCapture(e.pointerId);
  function updateDrag(ev){
    if(!overlay){
      overlay=document.createElement('div');overlay.className='di-gesture-ghost'+(part==='pour'?' is-pour':'');
      overlay.setAttribute('aria-hidden','true');overlay.appendChild(card.querySelector('svg').cloneNode(true));
      document.body.appendChild(overlay);card.classList.add('di-pouring');
    }
    g.x=ev.clientX-offsetX;g.y=ev.clientY-offsetY;
    overlay.style.left=(g.x-anchor[0])+'px';overlay.style.top=(g.y-anchor[1])+'px';
    // Pouring follows the bottle mouth; stirring follows the rod-end ghost.
    var a=captureOperation(ops,part==='pour'?ev.clientX: g.x,part==='pour'?ev.clientY:g.y);
    g.a=a;g.valid=!!a;
    if(a){
      if(lastHit!==a){paused=false;last=0;}
      if(part==='stir'&&previous&&lastHit===a){
        var distance=Math.hypot(previous.x-g.x,previous.y-g.y);
        if(distance>1&&distance<100&&commit(a,Math.min(.2,distance/(a.distance||500)))){
          if((summary().progress[a.id]||0)>=1)done=true;
          refresh();
        }
      }
    }
    if(a||lastHit)done=done||!!(lastHit&&(summary().progress[lastHit.id]||0)>=1);
    overlay.classList.toggle('is-valid',!!a);previous={x:g.x,y:g.y};lastHit=a;refreshVisuals();
  }
  function move(ev){
    if(ev.pointerId!==g.id)return;
    var mx=ev.clientX-x0,my=ev.clientY-y0;
    if(!tookDrag&&Math.hypot(mx,my)<6)return;
    tookDrag=true;
    if(dragKind){
      var pointer={clientX:ev.clientX,clientY:ev.clientY};
      updateDrag(pointer);
      g.pan=function(){
        if(g.valid)return;
        var r=scroll.getBoundingClientRect(),x=pointer.clientX,y=pointer.clientY;
        if(x<r.left||x>r.right||y<r.top||y>r.bottom)return;
        var left=scroll.scrollLeft,top=scroll.scrollTop;
        var edge=function(pos,min,max){return pos<min+30?-12:pos>max-30?12:0;};
        scroll.scrollLeft+=edge(x,r.left,r.right);scroll.scrollTop+=edge(y,r.top,r.bottom);
        if(left!==scroll.scrollLeft||top!==scroll.scrollTop)updateDrag(pointer);
      };
      return;
    }
    if(part==='shake'&&ops.some(ready)){
      var delta=ev.clientX-(previous?previous.x:x0),direction=Math.sign(delta);
      if(Math.abs(delta)>=4){if(shakeDirection&&direction!==shakeDirection)reversed=true;shakeDirection=direction;shakeDistance+=Math.abs(delta);}
      previous={x:ev.clientX};card.style.transform='translateX('+Math.max(-24,Math.min(24,mx))+'px)';return;
    }
    moveDevice(d,card,ox+mx+scroll.scrollLeft-sx,oy+my+scroll.scrollTop-sy);
  }
  function cleanup(){
    card.removeEventListener('pointermove',move);card.removeEventListener('pointerup',end);
    card.removeEventListener('pointercancel',end);card.removeEventListener('lostpointercapture',end);
    if(card.hasPointerCapture(g.id))card.releasePointerCapture(g.id);
    card.style.transform='';card.classList.remove('di-pouring');
  }
  function end(ev){
    if(ev.pointerId!==g.id)return;
    if(ev.type==='pointerup'){
      var a=ops.find(ready);
      if(a&&((!tookDrag&&(part==='test'||part==='heat')&&pickup(d,visualPoint(card,ev.clientX,ev.clientY))===part)||(part==='shake'&&reversed&&shakeDistance>=46))){
        if(commit(a,1)){paused=false;last=0;}
      }else if(dragKind&&tookDrag&&!g.valid&&!done&&!lastHit){
        tell(ops.some(ready)?'请将瓶口或棒端对准承接处。':'当前条件尚未满足，请查看阶段提示。');
      }
    }
    clearGesture();persist();refresh();
  }
  card.addEventListener('pointermove',move);card.addEventListener('pointerup',end);
  card.addEventListener('pointercancel',end);card.addEventListener('lostpointercapture',end);
}
function refresh(){if(!active)return;var r=model(),v=r.stages[current()],f=flow(),next=f.find(function(a){return (v.progress[a.id]||0)<1&&a.needs.every(function(k){return v.progress[k]===1;});});$('#st-next').disabled=!v.passed||current()===4;$('#st-progress').textContent=r.stages.filter(function(s){return s.passed;}).length+' / 5 阶段通过';$('#st-score').className='score-box '+(v.passed?'is-pass':'is-idle');$('#st-score').innerHTML='<strong>'+(v.passed?'本阶段通过':'操作进行中')+'</strong>';$('#st-groups').textContent=v.passed?'✓ 器材、操作与样品终点均符合':'完成有效操作后自动核对';$('#st-issues').textContent=v.problems[0]||'';$('#st-hints').innerHTML=task.stages[current()].hints.map(function(t){return '<p>'+esc(t)+'</p>';}).join('');$('#st-events').innerHTML=v.history.map(function(t){return '<li>'+esc(t)+'</li>';}).join('')+(v.observations||[]).slice(-3).map(function(o){return '<li class="st-observation">'+esc(o.text)+'</li>';}).join('');$('#st-output-label').textContent=v.output?'自动交接产物：'+v.output.label:'样品随操作变化，达到终点后自动绑定产物';var running=gesture?gesture.a:next&&next.kind==='auto'?next:null;var tip=next&&next.kind==='test'?' · 点烧杯里的液面进行检验':next&&next.id==='heat'?' · 点蒸发皿下方启动加热':next&&next.id==='shake'?' · 抓住分液漏斗，左右来回晃动':'';$('#st-bench-tip').textContent='拖动瓶身，让瓶口对准承接口并保持。把玻璃棒下端伸入杯中，来回拖动。拖动器材名称可搬位'+tip+'。';$('#di-status').textContent=mode==='reference'?'只读参考，返回练习继续亲手操作':paused?'已暂停，点击继续后操作':running?running.label+'（教学时间压缩）':v.passed?'阶段完成，可手动继续':'直接操作台面上的器材';$('#di-progress').value=running?(v.progress[running.id]||0):v.passed?1:0;$('#di-pause').textContent=paused?'继续操作':'暂停自动过程';$('#di-pause').disabled=mode==='reference';$('#di-fast').disabled=mode==='reference';refreshKeyboard();refreshVisuals();}
function refreshVisuals(){var v=summary(),p=v.progress,i=current(),isSalt=task.id==='salt-purification';all('.di-device').forEach(function(n){var id=n.dataset.diId,svg=n.querySelector('svg');if(!svg)return;if(M().sources(task.id,i).indexOf(id)>=0){var transfer=flow().filter(function(a){return (a.kind==='pour'||a.kind==='auto')&&a.source===id;}).reduce(function(total,a){return total+(p[a.id]||0);},0),fill=svg.querySelector('[data-di-source-fill]');if(fill){fill.style.transformOrigin='120px 200px';var scale=1-Math.min(1,transfer);fill.setAttribute('transform','translate(0 '+(200*(1-scale))+') scale(1 '+scale+')');}return;}root.STAGED_ART.frame(svg,v.facts,'',1);var water=i===0?(p.water||0):1,stir=p.stir||0;
if(id==='beaker'){svg.querySelectorAll('[data-st-liquid]').forEach(function(x){x.setAttribute('opacity',water>0?1:0);x.setAttribute('transform','translate(0 '+(199*(1-water))+') scale(1 '+water+')');x.setAttribute('fill',!isSalt&&i===2?'rgb('+Math.round(228-43*stir)+','+Math.round(240-85*stir)+','+Math.round(245-124*stir)+')':'#e4f0f5');});svg.querySelectorAll('[data-st-crystals]').forEach(function(x){x.setAttribute('opacity',1);});var soluble=svg.querySelector('[data-di-soluble]');if(soluble){soluble.setAttribute('opacity',isSalt&&i===0?(p.solid||0)*(1-stir):0);soluble.setAttribute('transform','translate('+(Math.sin(performance.now()/160)*stir)+' 0)');}svg.querySelectorAll('[data-st-solid]').forEach(function(x){x.setAttribute('opacity',i===0?(p.solid||0):v.facts.insolublePresent?1:0);});}
if(id==='filter'){var fp=p['filter-run']||0;svg.querySelectorAll('[data-st-liquid]').forEach(function(x,k){x.setAttribute('opacity',k===0?(1-fp)*(p['filter-pour']||0):fp);});svg.querySelectorAll('[data-st-drop]').forEach(function(x){x.setAttribute('opacity',fp>0&&fp<1?1:0);});}
if(id==='evaporator'){var ep=isSalt?(p.concentrate||0)*.7+(p.residual||0)*.3:(p.evaporate||0);svg.querySelectorAll('[data-st-liquid]').forEach(function(x){x.setAttribute('opacity',Math.max(0,1-ep));});svg.querySelectorAll(isSalt?'[data-st-salt]':'[data-st-iodine]').forEach(function(x){x.setAttribute('opacity',Math.max(0,(ep-.4)/.6));});svg.querySelectorAll('[data-st-heat]').forEach(function(x){x.setAttribute('opacity',isSalt?1:0);x.lastElementChild.setAttribute('opacity',(p.heat||0)>0&&(p.stop||0)<1?1:0);});}
if(id==='separatory'){var lp=p.layers||0,sep=p.separate||0;svg.querySelectorAll('[data-st-upper]').forEach(function(x){x.setAttribute('fill','#a994bb');x.setAttribute('opacity',lp*(1-sep));});svg.querySelectorAll('[data-st-lower]').forEach(function(x){x.setAttribute('opacity',(p.load||0)*(1-sep));});svg.querySelectorAll('[data-di-organic-received],[data-di-water-received]').forEach(function(x){x.setAttribute('opacity',sep);});svg.style.transform=(p.shake===1&&(p.vent||0)<1)?'rotate('+Math.sin(performance.now()/120)*3+'deg)':'';}
});var stream=document.querySelector('.di-transfer-stream'),g=gesture;var pouring=g&&g.valid&&g.a&&!g.assist&&g.a.kind==='pour'&&(p[g.a.id]||0)<1;if(pouring){if(!stream){stream=document.createElement('span');stream.className='di-transfer-stream';stream.setAttribute('aria-hidden','true');document.body.appendChild(stream);}stream.style.left=(g.x-2)+'px';stream.style.top=(g.y-4)+'px';stream.style.background=g.a.id==='solid'?'#c9bf9e':'#a9cbd6';}else if(stream)stream.remove();}
function startLoop(){cancelAnimationFrame(timer);last=0;timer=requestAnimationFrame(tick);}
function tick(now){if(!active)return;if(last&&now-last<50){timer=requestAnimationFrame(tick);return;}var dt=last?Math.min(90,now-last):0;last=now;if(mode==='practice'&&gesture&&gesture.pan)gesture.pan();if(mode==='practice'&&!paused&&dt>0){var v=summary(),g=gesture,a=g&&g.valid?g.a:null;if(a&&(a.kind==='pour'||g.assist)&&(v.progress[a.id]||0)<1){if(commit(a,Math.min(.1,dt/(a.kind==='stir'?3500:a.duration)))){if(g.assist&&(summary().progress[a.id]||0)>=1)clearGesture();refresh();}else{clearGesture();refresh();}}else if(!g){var auto=flow().find(function(x){return x.kind==='auto'&&(v.progress[x.id]||0)<1&&x.needs.every(function(k){return v.progress[k]===1;});});if(auto){if(commit(auto,Math.min(.15,dt*(fast?4:1)/auto.duration)))refresh();}}}timer=requestAnimationFrame(tick);}
function go(i){safe(function(){var r=model();if(i<0||i>r.open||i>4)return;var returning=i<=current();stop();state.current=i;if(mode==='practice'&&task.id==='seaweed-iodine'&&i===4&&!state.stages[i].equipment.length)state=M().place(state,'evaporator',310,70);selected=null;paletteId=null;paused=returning;persist();render();$('#st-scroll').scrollLeft=0;$('#st-scroll').scrollTop=0;});}
function bindBench(){var b=$('#st-bench'),s=$('#st-scroll'),pan=null;b.ondragover=function(e){e.preventDefault();};b.ondrop=function(e){e.preventDefault();place(e.dataTransfer.getData('text/plain'),e.clientX,e.clientY);};b.onclick=function(e){if(suppress){suppress=false;return;}if(e.target.closest('.di-device'))return;if(paletteId)place(paletteId,e.clientX,e.clientY);};b.onkeydown=function(e){if(e.target===b&&(e.key==='Enter'||e.key===' ')&&paletteId){e.preventDefault();place(paletteId);}if(e.key==='Escape'){clearGesture();paletteId=null;refresh();}};b.onpointerdown=function(e){if(e.button!==0||e.target.closest('.di-device,button'))return;pan={id:e.pointerId,x:e.clientX,y:e.clientY,left:s.scrollLeft,top:s.scrollTop};b.setPointerCapture(e.pointerId);};b.onpointermove=function(e){if(!pan||pan.id!==e.pointerId)return;s.scrollLeft=pan.left-(e.clientX-pan.x);s.scrollTop=pan.top-(e.clientY-pan.y);suppress=Math.abs(e.clientX-pan.x)+Math.abs(e.clientY-pan.y)>5;};b.onpointerup=b.onpointercancel=function(){pan=null;};}
function place(id,x,y){safe(function(){if(mode!=='practice')return;var b=$('#st-bench').getBoundingClientRect();state=M().place(state,id,x==null?34+state.stages[current()].equipment.length*260:x-b.left-120,y==null?270:y-b.top-100);paletteId=null;persist();render();});}
function standard(){if(!active)return;safe(function(){stop();if(mode==='practice')practice=state;reference=M().reference(task.id);reference.current=current();state=reference;mode='reference';paused=true;render();});}
function activate(t){if(active){stop();clearTimeout(saveTimer);persist();}task=typeof t==='string'?root.STAGED_TASKS.find(function(x){return x.id===t;}):t;host=document.getElementById('staged-layout');active=true;mode='practice';state=cache[task.id]||null;var restored=false;if(!state){try{var raw=localStorage.getItem(key());if(raw){state=M().restore(raw);restored=true;}}catch(e){}if(!state)state=M().initial(task.id);}practice=state;paused=restored||!!cache[task.id];selected=null;paletteId=null;notice='';host.hidden=false;document.getElementById('gas-layout').hidden=true;shell();render();if(restored)tell('已恢复操作进展，自动过程暂停。请点击继续。');return true;}
function deactivate(){if(!active)return;stop();clearTimeout(saveTimer);persist();active=false;host.hidden=true;host.innerHTML='';document.getElementById('gas-layout').hidden=false;}
root.STAGED_UI={activate:activate,deactivate:deactivate,isActive:function(){return active;},standard:standard,inspect:function(){var r=model();return JSON.parse(JSON.stringify({practice:practice,state:state,mode:mode,current:current(),stages:r.stages,paused:paused,gesture:gesture&&gesture.a?gesture.a.id:null}));}};
document.addEventListener('visibilitychange',function(){if(active&&document.hidden){paused=true;clearGesture();persist();refresh();}});window.addEventListener('pagehide',function(){if(active){paused=true;clearGesture();persist();}});
})(typeof window!=='undefined'?window:globalThis);
