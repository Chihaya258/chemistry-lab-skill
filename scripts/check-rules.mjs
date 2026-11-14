#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { lookupTask } from './lookup-task.mjs';
import { evaluateBuild } from './evaluate-build.mjs';
const site=join(dirname(fileURLToPath(import.meta.url)),'..','assets','site');
for(const rel of ['data/cl2-devices.js','data/tasks.js','data/cl2-phenomena.js','rules.js','svg.js','demo.js','snap.js','effects.js']) new Function(readFileSync(join(site,rel),'utf8')).call(globalThis);
const {evaluate,highlight}=globalThis.CL2_RULES, data=globalThis.CL2_DEVICES;
const def=id=>data.devices.find(d=>d.defId===id);
const chain=(...ids)=>ids.slice(1).map((to,i)=>({from:ids[i]+'.out',to:to+'.in'}));
const clean=()=>({schemaVersion:1,taskId:data.taskId,devices:['g-heat-flask','p-nacl','p-h2so4','c-up-air','t-naoh-funnel'].map((defId,i)=>({instanceId:'d'+(i+1),defId,category:def(defId).category,config:{}})),connections:chain('d1','d2','d3','d4','d5')});
let checked=0,failed=0;
function check(name,cond,detail=''){checked++;if(!cond){failed++;console.error('FAIL '+name+' '+detail);}}
const has=(r,code)=>r.errors.concat(r.fatalErrors).some(e=>e.code===code);
const dim=(r,key)=>r.dimensions.find(d=>d.key===key);
function reject(name,mutate,code){const b=clean();mutate(b);try{const r=evaluate(b);check(name+'拒绝',!r.passed);if(code)check(name+'错误码',has(r,code),JSON.stringify(r));}catch(e){check(name+'不崩溃',false,e.stack);}}
{const r=evaluate(clean());check('标准满分',r.passed&&r.totalScore===100);check('五维',r.dimensions.map(d=>d.weight).join('/')==='20/25/20/15/20');check('无错误',!r.errors.length&&!r.fatalErrors.length);}
for(const [index,id,code,key] of [[3,'c-down-air','F-COLLECT-WRONG','collect'],[3,'c-water','F-COLLECT-WRONG','collect'],[2,'p-sodalime','F-ABSORB-TARGET','purify'],[1,'p-naoh','F-ABSORB-TARGET','purify'],[0,'g-no-heat','F-NO-HEAT','generate']]){const b=clean();b.devices[index].defId=id;const r=evaluate(b);check(id+'致命码',r.fatalErrors.some(e=>e.code===code));check(id+'零分维度',dim(r,key).score===0);check(id+'否决',!r.passed&&r.totalScore<=84);}
const cases=[
['未知目标',b=>b.connections.push({from:'d1.out',to:'ghost.in'}),'E-PORT-UNKNOWN'],
['未知来源',b=>b.connections.push({from:'ghost.out',to:'d2.in'}),'E-PORT-UNKNOWN'],
['空连接',b=>b.connections.push(null),'E-PORT-INVALID'],
['字符串连接',b=>b.connections.push('bad'),'E-PORT-INVALID'],
['反向连接',b=>b.connections.push({from:'d1.in',to:'d2.out'}),'E-PORT-INVALID'],
['虚构接口',b=>b.connections.push({from:'d1.fake',to:'d2.in'}),'E-PORT-INVALID'],
['无入口',b=>b.connections.push({from:'d4.out',to:'d1.in'}),'E-PORT-INVALID'],
['无出口',b=>b.connections.push({from:'d5.out',to:'d2.in'}),'E-PORT-INVALID'],
['未知装置',b=>b.devices.push({instanceId:'ghost',defId:'unknown'}),'E-DEVICE-UNKNOWN'],
['空装置',b=>b.devices.push(null),'E-DEVICE-INVALID'],
['重复编号',b=>b.devices.push({...b.devices[0]}),'E-DEVICE-DUPLICATE'],
['空编号',b=>b.devices[0].instanceId='','E-DEVICE-INVALID'],
['点编号',b=>b.devices[0].instanceId='x.y','E-DEVICE-INVALID'],
['空格编号',b=>b.devices[0].instanceId='x y','E-DEVICE-INVALID'],
['伪造类别',b=>b.devices[1].category='tail','E-DEVICE-CATEGORY'],
['未知配置',b=>b.devices[1].config={tube:'unknown'},'E-DEVICE-CONFIG'],
['未知配置键',b=>b.devices[1].config={bad:true},'E-DEVICE-CONFIG'],
['数组配置',b=>b.devices[1].config=[],'E-DEVICE-CONFIG'],
['字符串配置',b=>b.devices[1].config='short-in','E-DEVICE-CONFIG'],
['空配置值',b=>b.devices[1].config={tube:null},'E-DEVICE-CONFIG'],
['重复连接',b=>b.connections.push({...b.connections[0]}),'E-PORT-DUPLICATE'],
['自环',b=>b.connections.push({from:'d2.out',to:'d2.in'}),'E-PORT-LOOP'],
['分叉',b=>b.connections.push({from:'d1.out',to:'d3.in'}),'E-PORT-BRANCH'],
['闭环',b=>b.connections.push({from:'d3.out',to:'d2.in'}),'E-PORT-LOOP'],
['孤立',b=>b.devices.push({instanceId:'extra',defId:'p-cacl2'}),'E-PATH-UNREACHABLE'],
['先收集',b=>b.connections=chain('d1','d4','d2','d3','d5'),'E-PATH-ORDER'],
['先尾气',b=>b.connections=chain('d1','d2','d3','d5','d4'),'E-PORT-INVALID'],
['多发生',b=>b.devices.push({instanceId:'extra',defId:'g-heat-flask'}),'E-DEVICE-COUNT'],
['多收集',b=>{b.devices.push({instanceId:'extra',defId:'c-up-air'});b.connections=chain('d1','d2','d3','d4','extra','d5');},'E-DEVICE-COUNT'],
['多尾气',b=>b.devices.push({instanceId:'extra',defId:'t-naoh-funnel'}),'E-DEVICE-COUNT'],
['尾气未接',b=>b.connections.pop(),'F-NO-TAIL'],
['无尾气',b=>{b.devices.pop();b.connections.pop();},'F-NO-TAIL'],
['水洗',b=>b.devices[1].defId='p-water','E-WATER-WASH'],
['先干后洗',b=>b.connections=chain('d1','d3','d2','d4','d5'),'E-DRY-FIRST'],
['洗干后洗',b=>{b.devices.push({instanceId:'extra',defId:'p-nacl'});b.connections=chain('d1','d2','d3','extra','d4','d5');},'E-DRY-FIRST'],
['短进长出',b=>b.devices[1].config={tube:'short-in'},'E-PORT-REVERSE'],
['短收集管',b=>b.devices[3].config={tube:'short-top'},'E-PORT-SHORT'],
['未连接',b=>b.connections=[],'E-PORT-DISCONNECTED'],
['装置非数组',b=>b.devices={},'E-BUILD-INVALID'],
['连线非数组',b=>b.connections={},'E-BUILD-INVALID'],
['错误版本',b=>b.schemaVersion=2,'E-SCHEMA-VERSION'],
['字符串版本',b=>b.schemaVersion='1','E-SCHEMA-VERSION'],
['错误任务',b=>b.taskId='oxygen','E-TASK-UNKNOWN'],
['缺任务',b=>delete b.taskId,'E-TASK-UNKNOWN'],
['数组defId',b=>b.devices[0].defId=['g-heat-flask'],'E-DEVICE-UNKNOWN'],
['对象defId',b=>b.devices[0].defId={toString:null,valueOf:null},'E-DEVICE-UNKNOWN'],
['对象defId2',b=>b.devices[0].defId={toString:'g-heat-flask'},'E-DEVICE-UNKNOWN']];
for(const c of cases)reject(...c);
for(const input of [undefined,null,[],1,'bad',{}, {schemaVersion:1,taskId:data.taskId,devices:[],connections:[]}])try{check('畸形输入',!evaluate(input).passed);}catch(e){check('畸形输入不崩溃',false,e.stack);}
for(const [index,id] of [[0,'g-heat-tube'],[2,'p-cacl2']]){const b=clean();b.devices[index].defId=id;check('替代方案 '+id,evaluate(b).passed);}
for(const id of ['__proto__','constructor','toString']){const b=clean();b.devices[0].instanceId=id;b.connections[0].from=id+'.out';check('原型安全 '+id,evaluate(b).passed);}
{const b=clean();b.devices.reverse();check('坐标数组不决定顺序',evaluate(b).order.join('>')==='d1>d2>d3>d4>d5');}
{const b=clean();b.connections.pop();check('不可达不混入顺序',!evaluate(b).order.includes('d5'));}
{const b=clean();b.devices[1].config={tube:'short-in'};check('错误高亮',highlight(evaluate(b)).d2.some(e=>e.code==='E-PORT-REVERSE'));}
function permutations(xs){return xs.length?xs.flatMap((x,i)=>permutations(xs.filter((_,j)=>i!==j)).map(p=>[x,...p])):[[]];}
const accepted=[];for(const ids of permutations(['d1','d2','d3','d4','d5'])){const b=clean();b.connections=chain(...ids);const n=ids.join('>'),r=evaluate(b);if(r.passed)accepted.push(n);check('链排列 '+n,r.passed===(n==='d1>d2>d3>d4>d5'));}check('仅正确排列通过',JSON.stringify(accepted)==='["d1>d2>d3>d4>d5"]');
for(const d of data.devices){check('完整SVG '+d.defId,/^<svg\b[^>]*>[\s\S]*<\/svg>$/.test(globalThis.GAS_SVG.draw(d,{})));if(d.config)check('配置图示不同 '+d.defId,new Set(d.config.options.map(o=>globalThis.GAS_SVG.draw(d,{[d.config.key]:o.value}))).size===d.config.options.length);}
check('收集有出入口',data.devices.filter(d=>d.category==='collect').every(d=>d.ports.in&&d.ports.out));
{const svg=globalThis.GAS_SVG.draw(def('p-nacl'),{});const n=k=>Number(svg.match(new RegExp(k+'="(\\d+)"'))[1]);check('洗气长入口浸液且短出口在气相',n('data-in-depth')>n('data-liquid-y')&&n('data-out-depth')<n('data-liquid-y')&&svg.includes('V184')&&svg.includes('M133 112'));}
{const svg=globalThis.GAS_SVG.draw(def('c-up-air'),{});check('收集长管接近瓶底',svg.includes('data-bottom-y="199"')&&svg.includes('data-in-depth="187"')&&svg.includes('V187'));}
check('水洗说明准确',/氯化氢/.test(def('p-water').reason)&&!def('p-water').reason.includes('还除不掉'));
check('短进解释压液',def('p-nacl').config.issues['short-in'].reason.includes('压'));
for(const [q,status] of [['想演示氯气的实验室制备','matched'],['Cl₂','matched'],['Cl2','matched'],['想演示制氧气','not-found'],['制二氧化碳','not-found'],['NaCl2','not-found']])check('检索 '+q,lookupTask(q).status===status);
check('教材未核实',globalThis.GAS_TASKS.tasks.every(t=>t.verified===false));
{const b=clean();b.evaluation={passed:false,totalScore:0};const r=evaluateBuild(b);check('不信任旧评价',r.evaluation.passed&&r.storedEvaluationMatches===false);b.connections=[];b.evaluation={passed:true,totalScore:100};check('伪造满分被拒',!evaluateBuild(b).evaluation.passed);}
{const b=clean();b.devices[2].defId='p-cacl2';const byId=Object.fromEntries(b.devices.map(d=>[d.instanceId,{category:d.category,def:def(d.defId)}]));const plan=globalThis.GAS_DEMO.buildPlan(evaluate(b).order,byId,globalThis.CL2_PHENOMENA.steps);check('固体干燥无鼓泡',plan[2].step.animation.type==='dry');check('演示映射全链',plan.map(p=>p.instanceId).join('>')==='d1>d2>d3>d4>d5');}
const snap=globalThis.GAS_SNAP;
function spatial(){return {devices:['a','b','c','d'].map((instanceId,i)=>({instanceId,x:40+i*300,y:40+i*60})),connections:[]};}
function aligned(s){return s.connections.every(c=>{const a=s.devices.find(d=>d.instanceId===c.from.split('.')[0]),b=s.devices.find(d=>d.instanceId===c.to.split('.')[0]);return a.x+228===b.x+12&&a.y===b.y;});}
{const s=spatial();check('吸附两管口',snap.join(s,'a','b').ok&&aligned(s));snap.join(s,'b','c');check('吸附下游段',snap.join(s,'d','b').ok&&aligned(s)&&s.connections.length===2);const before=JSON.stringify(s);check('拒绝环且不改状态',!snap.join(s,'c','d').ok&&JSON.stringify(s)===before);snap.moveGroup(s,'b',-9999,-9999);check('整段移动及边界',aligned(s)&&Math.min(...s.devices.map(d=>d.x))>=12&&Math.min(...s.devices.map(d=>d.y))>=12);check('自连拒绝',!snap.join(s,'a','a').ok);check('未知节点拒绝',!snap.join(s,'a','missing').ok);}
{const s=spatial();s.connections=chain('a','b','c','d');snap.normalize(s);check('旧存档对齐',aligned(s));check('重接出口',snap.join(s,'a','c').ok&&s.connections.length===2&&aligned(s));}
for(const d of data.devices){const svg=globalThis.GAS_SVG.draw(d,{});check('240画布 '+d.defId,svg.includes('viewBox="0 0 240 240"'));if(d.ports.in)check('入口路径 '+d.defId,svg.includes('data-port="in"><path d="M12 70'));if(d.ports.out)check('出口路径 '+d.defId,svg.includes('H228"'));}
const fx=globalThis.GAS_EFFECTS;
for(const id of ['g-heat-flask','g-heat-tube','p-nacl','p-h2so4','p-cacl2','c-up-air','t-naoh-funnel']){const p=fx.profile(id);check('动画器内几何 '+id,p&&p.top<p.bottom);check('动画初始无色 '+id,fx.sample(id,0).fill===0);}
{const samples=[0,.1,.25,.4,.6,.8,1].map(r=>fx.sample('c-up-air',r));check('收集底部前沿逐渐上升',samples.every((s,i)=>!i||s.frontY<=samples[i-1].frontY));check('先走导管后入瓶',samples[1].inlet>0&&samples[1].fill===0);check('未充满先排空气不排氯气',fx.sample('c-up-air',.6).air>0&&fx.sample('c-up-air',.6).outlet===0);check('充满后氯气进入尾气管',fx.sample('c-up-air',1).outlet===1);check('尾气无出口动画',[0,.3,.6,1].every(r=>fx.sample('t-naoh-funnel',r).outlet===0));check('固体干燥无气泡',!fx.sample('p-cacl2',.7).bubbles);check('洗气入口实际末端',fx.profile('p-nacl').bubbleX===109&&fx.profile('p-nacl').depth===184);check('尾气局限漏斗内部',fx.profile('t-naoh-funnel').bottom<fx.profile('t-naoh-funnel').liquid);}
console.log(`${checked-failed}/${checked} 项通过${failed?'，'+failed+'项失败':'，全部通过'}（含120种气路排列）`);process.exitCode=failed?1:0;
