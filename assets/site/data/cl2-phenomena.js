/* 教学现象脚本，非真实速率或尾气安全性模拟。 */
(function(root){root.CL2_PHENOMENA={schemaVersion:1,taskId:'cl2-lab-prep',title:'氯气的实验室制备 · 现象演示',disclaimer:'本演示为教学示意，不预测真实速率与产率。',steps:[
{id:'s1',category:'generate',role:'generate',label:'产生气体',narration:'气体从反应液中产生，经过瓶内气相空间，再沿出气导管进入后续装置。黄绿色为教学示意。',ms:4000,animation:{type:'gasEmit'}},
{id:'s2',category:'purify',role:'wash',label:'洗去杂质',narration:'气体通过饱和食盐水，长管末端在液面下鼓泡，混入的氯化氢溶于洗液；饱和食盐水可减少氯气损失。',ms:3600,animation:{type:'bubble'}},
{id:'s3',category:'purify',role:'dry',label:'干燥',narration:'水蒸气被干燥剂吸收。浓硫酸洗气瓶内可见鼓泡；无水氯化钙干燥管内没有液体鼓泡。',ms:3400,animation:{type:'bubble'},animationByDef:{'p-h2so4':{type:'bubble'},'p-cacl2':{type:'dry'}}},
{id:'s4',category:'collect',role:'collect-ok',label:'收集',narration:'氯气沿长管到达瓶底，瓶内自下而上逐渐呈黄绿色；浅蓝箭头表示空气从上部短管排出。接近充满后，多余氯气沿短管进入尾气吸收装置。',ms:4000,animation:{type:'gasFill'}},
{id:'s5',category:'tail',role:'tail-ok',label:'尾气处理',narration:'尾气沿导管进入倒扣漏斗，在漏斗口与碱液接触并被吸收。液面下的小气泡逐渐缩小消失，不向外逸出黄绿色气体。该示意不代表真实吸收效率。',ms:3600,animation:{type:'absorb'}}],flow:{color:'#8fbf2f',lightMs:700}};})(typeof globalThis!=='undefined'?globalThis:this);
