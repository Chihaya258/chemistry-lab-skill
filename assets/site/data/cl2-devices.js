/* 题库装置属性；化学判定与配置选项的唯一来源。 */
(function(root){
var reverse='洗气瓶应长管进、短管出；短进长出会使瓶内压强升高，将液体压入长管并可能带向后续装置，不能正常鼓泡洗气。';
function washConfig(acid){return {key:'tube',label:'导管接口',default:'long-in',options:[{value:'long-in',label:'长管进、短管出'},{value:'short-in',label:'短管进、长管出'}],issues:{'short-in':{code:'E-PORT-REVERSE',severity:'error',reason:acid?'洗气瓶短进长出会将浓硫酸压入长管，可能把酸液带向后续装置，不能正常鼓泡干燥。':reverse}}};}
function device(id,category,name,hint,summary,role,verdict,config,code,reason){return {defId:id,category:category,name:name,hint:hint,summary:summary,role:role,verdict:verdict,config:config||null,ports:{in:category!=='generate',out:category!=='tail'&&id!=='c-water'},code:code,reason:reason};}
root.CL2_DEVICES={schemaVersion:1,taskId:'cl2-lab-prep',categories:[{key:'generate',label:'发生装置',order:1,weight:20},{key:'purify',label:'除杂装置',order:2,weight:25},{key:'collect',label:'收集装置',order:3,weight:20},{key:'tail',label:'尾气处理',order:4,weight:15},{key:'ports',label:'接口连接',order:5,weight:20}],devices:[
device('g-heat-flask','generate','圆底烧瓶＋分液漏斗','固液加热，可控制加液','固体与液体加热反应，分液漏斗控制加液。','generate','correct'),
device('g-heat-tube','generate','大试管＋单孔塞','固液加热（简易替代）','预先装入固液反应物后加热，不能只加热固体；标准方案采用圆底烧瓶与分液漏斗。','generate','correct'),
device('g-no-heat','generate','锥形瓶＋长颈漏斗','不加热','常温固液反应装置。','generate','fatal',null,'F-NO-HEAT','本题采用二氧化锰与浓盐酸的固液加热体系，所选装置缺少所需加热条件。'),
device('p-nacl','purify','洗气瓶·饱和食盐水','洗去氯化氢','除去混入的氯化氢，并减少氯气在洗涤液中的损失。','wash','correct',washConfig(false)),
device('p-h2so4','purify','洗气瓶·浓硫酸','干燥','吸收水蒸气，得到干燥气体。','dry','correct',washConfig(true)),
device('p-cacl2','purify','干燥管·无水氯化钙','干燥（替代项）','固体干燥剂，用于除去水蒸气。','dry','correct'),
device('p-water','purify','洗气瓶·水','除杂','用水洗气。','wash-wrong','deduct',washConfig(false),'E-WATER-WASH','水能溶解除去氯化氢，但也会溶解并消耗一部分氯气；饱和食盐水可除去氯化氢，同时减少氯气损失。'),
device('p-naoh','purify','洗气瓶·碱液','除杂','用碱液吸收酸性气体。','destroy','fatal',null,'F-ABSORB-TARGET','碱液会把目标氯气本身吸收掉，不适合作为净化试剂。'),
device('p-sodalime','purify','干燥管·碱石灰','干燥','固体碱性干燥剂。','destroy','fatal',null,'F-ABSORB-TARGET','碱石灰会与氯气反应，一边干燥一边把目标气体消耗掉。'),
device('c-up-air','collect','集气瓶·向上排空气','气体比空气重','长管进气至瓶底，空气与多余氯气经短管出口进入尾气吸收装置。','collect-ok','correct',{key:'tube',label:'长管位置',default:'long-bottom',options:[{value:'long-bottom',label:'长管伸至瓶底'},{value:'short-top',label:'导管停在瓶口'}],issues:{'short-top':{code:'E-PORT-SHORT',severity:'error',reason:'向上排空气时进气长管应伸至瓶底；停在瓶口会使置换不充分，收集气体混入较多空气。'}}}),
device('c-down-air','collect','集气瓶·向下排空气','气体比空气轻','瓶口向下，适用于密度比空气小的气体。','collect-wrong','fatal',null,'F-COLLECT-WRONG','氯气比空气重，在倒置的集气瓶中易从下方瓶口逸出，不能用向下排空气法有效收集。'),
device('c-water','collect','集气瓶·排水法','气体难溶于水','气体排出水后进入集气瓶。','collect-wrong','fatal',null,'F-COLLECT-WRONG','氯气会溶于水并与水反应，用排水法会损失氯气，不能有效收集较纯氯气。'),
device('t-naoh-funnel','tail','碱液吸收＋倒扣漏斗','降低倒吸风险','用碱液吸收尾气，倒扣漏斗口靠近液面，降低倒吸风险。','tail-ok','correct'),
device('t-limewater','tail','澄清石灰水','吸收能力有限','用石灰水吸收尾气。','tail-weak','deduct',null,'E-TAIL-WEAK','澄清石灰水有效成分浓度低，吸收容量有限，不宜作为本题的可靠尾气处理方案。'),
device('t-water','tail','水','用水吸收','把导管伸入水中。','tail-weak','deduct',null,'E-TAIL-WEAK','水能溶解并与部分氯气反应，但吸收容量和效果不足以可靠处理尾气；应使用合适的碱液吸收，并防止倒吸。')
]};
})(typeof globalThis!=='undefined'?globalThis:this);
