/* 确定性装置判定，输入视为不可信数据；不访问DOM。 */
(function(root){
'use strict';
var own=function(o,k){return Object.prototype.hasOwnProperty.call(o,k);};
function issue(code,reason,id){return {code:code,severity:'error',reason:reason,instanceId:id||null};}
function result(passed,reason,errors,fatal){return {passed:passed,reason:reason,errors:errors||[],fatal:fatal||[]};}
function fatalFor(ds){return ds.map(function(d){return {code:d.def.code,instanceId:d.instanceId,reason:d.def.reason};});}
function indexDevices(data,build,issues){
var defs=Object.create(null),byId=Object.create(null);data.devices.forEach(function(d){defs[d.defId]=d;});
var list=Array.isArray(build.devices)?build.devices:[];
if(!Array.isArray(build.devices))issues.push(issue('E-BUILD-INVALID','装置列表必须是数组。'));
list.forEach(function(inst){
if(!inst||typeof inst!=='object'||typeof inst.instanceId!=='string'||! /^[^\s.]+$/.test(inst.instanceId)){issues.push(issue('E-DEVICE-INVALID','装置实例缺少合法且唯一的编号。'));return;}
var id=inst.instanceId;if(own(byId,id)){issues.push(issue('E-DEVICE-DUPLICATE','装置编号重复，请移除重复实例。',id));return;}
if(typeof inst.defId!=='string'||!own(defs,inst.defId)){issues.push(issue('E-DEVICE-UNKNOWN','存在未收录的装置，无法评价。',id));return;}
var def=defs[inst.defId],config=inst.config==null?{}:inst.config;
if(inst.category!=null&&inst.category!==def.category)issues.push(issue('E-DEVICE-CATEGORY','装置类别与题库定义不符，评价只采用题库类别。',id));
if(typeof config!=='object'||Array.isArray(config)){issues.push(issue('E-DEVICE-CONFIG','装置配置必须是对象。',id));config={};}
var cfg=def.config;Object.keys(config).forEach(function(key){if(!cfg||key!==cfg.key)issues.push(issue('E-DEVICE-CONFIG','存在未提供的装置配置项。',id));});
if(cfg){var chosen=own(config,cfg.key)?config[cfg.key]:cfg.default;if(!cfg.options.some(function(o){return o.value===chosen;}))issues.push(issue('E-DEVICE-CONFIG','请选择装置提供的合法配置。',id));else if(cfg.issues&&own(cfg.issues,chosen)){var e=cfg.issues[chosen];issues.push(issue(e.code,e.reason,id));}}
byId[id]={instanceId:id,defId:def.defId,category:def.category,def:def,config:config};});return byId;}
function parseConnections(build,byId,issues){var edges=[],seen=Object.create(null);
if(!Array.isArray(build.connections))issues.push(issue('E-BUILD-INVALID','连线列表必须是数组。'));
(Array.isArray(build.connections)?build.connections:[]).forEach(function(c){
var a=c&&typeof c.from==='string'&&/^(.+)\.(in|out)$/.exec(c.from),b=c&&typeof c.to==='string'&&/^(.+)\.(in|out)$/.exec(c.to);
if(!a||!b||a[2]!=='out'||b[2]!=='in'){issues.push(issue('E-PORT-INVALID','连线必须由合法出气口指向进气口。'));return;}
if(!own(byId,a[1])||!own(byId,b[1])){issues.push(issue('E-PORT-UNKNOWN','连线指向不存在或未收录的装置。'));return;}
if(!byId[a[1]].def.ports.out||!byId[b[1]].def.ports.in){issues.push(issue('E-PORT-INVALID','该装置没有所指定的进气口或出气口。',!byId[a[1]].def.ports.out?a[1]:b[1]));return;}
if(a[1]===b[1]){issues.push(issue('E-PORT-LOOP','不能将同一装置的出气口接回进气口。',a[1]));return;}
var key=JSON.stringify([a[1],b[1]]);if(own(seen,key)){issues.push(issue('E-PORT-DUPLICATE','同一对接口重复连线。',a[1]));return;}
seen[key]=true;edges.push({from:a[1],to:b[1]});});return edges;}
function tracePath(byId,edges,issues){var ids=Object.keys(byId),outgoing=Object.create(null),incoming=Object.create(null),degree=Object.create(null);
ids.forEach(function(id){outgoing[id]=[];incoming[id]=[];degree[id]=0;});edges.forEach(function(e){outgoing[e.from].push(e.to);incoming[e.to].push(e.from);degree[e.to]++;});
ids.forEach(function(id){var d=byId[id];if(d.def.ports.in&&!incoming[id].length)issues.push(issue('E-PORT-DISCONNECTED','「'+d.def.name+'」的进气口未连接。',id));if(d.def.ports.out&&!outgoing[id].length)issues.push(issue('E-PORT-DISCONNECTED','「'+d.def.name+'」的出气口未连接，气路在此中断。',id));if(incoming[id].length>1||outgoing[id].length>1)issues.push(issue('E-PORT-BRANCH','本任务要求单链，接口不能合流或分叉。',id));});
var queue=ids.filter(function(id){return degree[id]===0;}),count=0;for(var q=0;q<queue.length;q++){count++;outgoing[queue[q]].forEach(function(id){if(--degree[id]===0)queue.push(id);});}if(count<ids.length)issues.push(issue('E-PORT-LOOP','气流路径含闭环，不能形成连续单链。'));
var gens=ids.filter(function(id){return byId[id].category==='generate';}),order=[],reached=Object.create(null),current=gens[0];
while(current&&!own(reached,current)){reached[current]=true;order.push(current);current=outgoing[current][0];}
ids.forEach(function(id){if(!own(reached,id))issues.push(issue('E-PATH-UNREACHABLE','「'+byId[id].def.name+'」不在从发生装置出发的气路上。',id));});
function stage(d){return d.category==='generate'?0:d.category==='collect'?3:d.category==='tail'?4:d.def.role==='dry'?2:1;}
var previous=-1;order.forEach(function(id){var next=stage(byId[id]);if(next<previous)issues.push(issue('E-PATH-ORDER','气路顺序应为发生→洗涤→干燥→收集→尾气处理。',id));previous=next;});return {order:order,reached:reached};}
function judgeGenerate(ds){var gens=ds.filter(function(d){return d.category==='generate';}),fatal=gens.filter(function(d){return d.def.verdict==='fatal';});if(fatal.length)return result(false,fatal[0].def.reason,[],fatalFor(fatal));if(gens.length!==1)return result(false,'请只放置一台发生装置。',gens.length?[issue('E-DEVICE-COUNT','发生装置应为一台。',gens[0].instanceId)]:[]);return result(true,'发生装置适合本题的固液加热反应。');}
function judgePurify(ds,seq){var destroys=ds.filter(function(d){return d.category==='purify'&&d.def.verdict==='fatal';});if(destroys.length)return result(false,destroys[0].def.reason,[],fatalFor(destroys));var errors=[],washes=seq.filter(function(d){return d.def.role==='wash'||d.def.role==='wash-wrong';}),drys=seq.filter(function(d){return d.def.role==='dry';}),counts=Object.create(null);seq.filter(function(d){return d.category==='purify';}).forEach(function(d){counts[d.defId]=(counts[d.defId]||0)+1;if(counts[d.defId]>1)errors.push(issue('E-DEVICE-COUNT','同一种净化/干燥装置不能重复放置。',d.instanceId));});
if(!washes.length)errors.push(issue('E-MISS-WASH','气路缺少洗涤环节，氯化氢杂质没有被除去。'));if(!drys.length)errors.push(issue('E-MISS-DRY','气路缺少干燥环节，气体仍带有水蒸气。'));washes.filter(function(d){return d.def.verdict!=='correct';}).forEach(function(d){errors.push(issue(d.def.code,d.def.reason,d.instanceId));});if(washes.length&&drys.length&&seq.indexOf(drys[0])<seq.indexOf(washes[washes.length-1]))errors.push(issue('E-DRY-FIRST','干燥之后又洗涤会重新带入水蒸气，必须先洗涤再干燥。',washes[washes.length-1].instanceId));return result(!errors.length,errors.length?errors[0].reason:'先洗去氯化氢，再除去水蒸气，净化顺序正确。',errors);}
function judgeCollect(ds){var cols=ds.filter(function(d){return d.category==='collect';}),fatal=cols.filter(function(d){return d.def.verdict==='fatal';});if(fatal.length)return result(false,fatal[0].def.reason,[],fatalFor(fatal));if(cols.length!==1)return result(false,'请只放置一台收集装置。',cols.length?[issue('E-DEVICE-COUNT','收集装置应为一台。',cols[0].instanceId)]:[]);return result(true,'向上排空气法适用；长管位置与出口连通性另由接口维度检查。');}
function judgeTail(ds,trace){var tails=ds.filter(function(d){return d.category==='tail';});if(!tails.length)return result(false,'没有尾气处理装置。',[],[{code:'F-NO-TAIL',instanceId:null,reason:'缺少尾气处理，有毒气体可能逸出。'}]);if(tails.length!==1)return result(false,'本任务请设置一台末端尾气处理装置。',[issue('E-DEVICE-COUNT','尾气处理装置应为一台。',tails[0].instanceId)]);var tail=tails[0];if(!own(trace.reached,tail.instanceId)||trace.order[trace.order.length-1]!==tail.instanceId)return result(false,'尾气处理装置未有效连接在气路末端。',[],[{code:'F-NO-TAIL',instanceId:tail.instanceId,reason:'尾气吸收装置必须接在收集装置之后的气路末端。'}]);if(tail.def.verdict!=='correct')return result(false,tail.def.reason,[issue(tail.def.code,tail.def.reason,tail.instanceId)]);return result(true,'末端用碱液吸收尾气，并设置防倒吸结构。');}
function evaluate(input){if(!root.CL2_DEVICES)throw new Error('缺少 CL2_DEVICES：请先加载 data/cl2-devices.js');var data=root.CL2_DEVICES,build=input&&typeof input==='object'&&!Array.isArray(input)?input:{},portIssues=[];
if(build!==input)portIssues.push(issue('E-BUILD-INVALID','方案必须是包含装置与连线的对象。'));if(build.schemaVersion!==1)portIssues.push(issue('E-SCHEMA-VERSION','方案版本不受支持，应为 schemaVersion:1。'));if(build.taskId!==data.taskId)portIssues.push(issue('E-TASK-UNKNOWN','方案的实验任务与当前题库不一致。'));
var byId=indexDevices(data,build,portIssues),edges=parseConnections(build,byId,portIssues),trace=tracePath(byId,edges,portIssues),ds=Object.keys(byId).map(function(id){return byId[id];}),seq=trace.order.map(function(id){return byId[id];});
var judged=[{key:'generate',label:'发生装置',weight:20,r:judgeGenerate(ds)},{key:'purify',label:'除杂装置',weight:25,r:judgePurify(ds,seq)},{key:'collect',label:'收集装置',weight:20,r:judgeCollect(ds)},{key:'tail',label:'尾气处理',weight:15,r:judgeTail(ds,trace)},{key:'ports',label:'接口连接',weight:20,r:result(ds.length>0&&!portIssues.length,portIssues.length?portIssues[0].reason:ds.length?'全部装置在同一单链中，接口和气流顺序正确。':'请先放置并连接装置。',portIssues)}];
var fatalErrors=[],errors=[],dimensions=[],total=0;judged.forEach(function(item){var r=item.r;r.fatal.forEach(function(f){if(!fatalErrors.some(function(e){return e.code===f.code&&e.instanceId===f.instanceId;}))fatalErrors.push(f);});errors=errors.concat(r.errors);var score=r.passed?item.weight:r.fatal.length?0:r.errors.length?Math.round(item.weight*.5):0;total+=score;dimensions.push({key:item.key,label:item.label,passed:r.passed,reason:r.reason,score:score,weight:item.weight,issueInstanceIds:r.errors.concat(r.fatal).map(function(e){return e.instanceId;}).filter(Boolean)});});if(fatalErrors.length)total=Math.min(total,84);return {schemaVersion:1,taskId:data.taskId,dimensions:dimensions,fatalErrors:fatalErrors,errors:errors,order:trace.order,totalScore:total,passed:dimensions.every(function(d){return d.passed;})&&!fatalErrors.length&&total>=85};}
root.CL2_RULES={schemaVersion:1,evaluate:evaluate,highlight:function(evaluation){var map=Object.create(null);(evaluation.fatalErrors||[]).concat(evaluation.errors||[]).forEach(function(e){if(e.instanceId)(map[e.instanceId]=map[e.instanceId]||[]).push(e);});return map;}};
})(typeof globalThis!=='undefined'?globalThis:this);
