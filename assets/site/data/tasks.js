/* 题库：技能调用时先查这里。
 * 只有 keywords 命中才启用三段式流程；未命中必须回复"未收录"，不得虚构装置。
 * verified:false 表示教材页码与印次尚未核实，界面不得显示页码。
 * 用 globalThis 挂载，同一份文件在浏览器与 Node（规则测试）里都能加载。 */
(function (root) {
  root.GAS_TASKS = {
    schemaVersion: 1,
    tasks: [
      { id: 'o2-lab-prep', title: '氧气的实验室制备', keywords: ['氧气', '制取氧气', '氧气的实验室制备', 'o2', '高锰酸钾', '氯酸钾', '过氧化氢'], textbook: { edition: '人教版', book: '初中 九年级上册', chapter: '第二单元', section: '课题3', stand: '制取氧气；实验活动1 氧气的实验室制取与性质' }, verified: false },
      { id: 'equilibrium-shift', title: '探究影响化学平衡移动的因素', keywords: ['探究影响化学平衡移动的因素', '化学平衡', '平衡移动', '勒夏特列', '浓度对平衡', '温度对平衡'], textbook: { edition: '人教版', book: '选择性必修1 化学反应原理', chapter: '第二章', stand: '实验活动1' }, verified: false },
      { id: 'precipitate-shift', title: '沉淀的转化', keywords: ['沉淀的转化', '沉淀转化', '沉淀的溶解', '溶度积', '氯化银', '碘化银', '氢氧化镁'], textbook: { edition: '人教版', book: '选择性必修1 化学反应原理', chapter: '第三章', stand: '实验3-4、实验3-5' }, verified: false },
      { id: 'salt-bridge-cell', title: '盐桥的作用', keywords: ['盐桥', '盐桥原电池', '双池原电池', '锌铜盐桥'], textbook: { edition: '人教版', book: '选择性必修1 化学反应原理', chapter: '第四章', stand: '实验4-1' }, verified: false },
      { id: 'phenol-properties', title: '苯酚的性质', keywords: ['苯酚', '石炭酸', '酚羟基', '三溴苯酚'], textbook: { edition: '人教版', book: '选择性必修3 有机化学基础', chapter: '第三章', stand: '实验3-4、实验3-5、实验3-6' }, verified: false },
      { id: 'ethene-lab-prep', title: '乙烯的实验室制备', keywords: ['乙烯', 'ethene', '制取乙烯', '乙烯的实验室制备', '乙醇消去', '浓硫酸170'], textbook: { edition: '人教版', book: '选择性必修3 有机化学基础', chapter: '第三章', stand: '实验3-2；收集与尾气为本项目教学扩展' }, verified: false },
      { id: 'crystal-preparation', title: '晶体的制备', keywords: ['晶体', '结晶', '硫黄', '碘的升华', '凝华', '同离子效应'], textbook: { edition: '人教版', book: '选择性必修2 物质结构与性质', chapter: '第三章', stand: '实验3-1' }, verified: false },
      { id: 'galvanic-cell', title: '化学能转化成电能', keywords: ['化学能转化成电能', '原电池', '简易原电池', '锌铜电池', '电极材料'], textbook: { edition: '人教版', book: '必修 第二册', stand: '实验活动6 化学能转化成电能' }, verified: false },
      { id: 'reaction-rate', title: '化学反应速率的影响因素', keywords: ['化学反应速率', '反应速率', '速率影响因素', '催化剂'], textbook: { edition: '人教版', book: '必修 第二册', stand: '实验活动7 化学反应速率的影响因素' }, verified: false },
      { id: 'glucose-tests', title: '葡萄糖的检验', keywords: ['葡萄糖', '银镜', '新制氢氧化铜', '糖的检验'], textbook: { edition: '人教版', book: '必修 第二册', stand: '实验7-7' }, verified: false },
      { id: 'thermal-change', title: '放热反应与吸热反应', keywords: ['放热反应', '吸热反应', '放热', '吸热', '镁条', '氢氧化钡', '氯化铵'], textbook: { edition: '人教版', book: '必修 第二册', chapter: '第六章', section: '第一节', stand: '实验6-1、实验6-2' }, verified: false },
      {
        id: 'cl2-lab-prep', title: '氯气的实验室制备',
        keywords: ['氯气', '氯气的实验室制备', '氯气制备', '制氯气', '制取氯气', 'cl2', 'cl₂'],
        textbook: { edition: '人教版', book: '必修 第一册', chapter: '第二章', section: '第二节', stand: '正文：氯气的实验室制法' }, verified: false,
        devicesRef: 'cl2-devices.js', phenomenaRef: 'cl2-phenomena.js'
      },
      { id: 'nh3-lab-prep', title: '氨的实验室制备', keywords: ['氨', '氨气', '氨的制取', '制取氨', 'nh3'], textbook: { edition: '人教版', book: '必修 第二册', chapter: '第五章', section: '第二节', stand: '正文：实验室制取氨（图5-13）' }, verified: false },
      { id: 'ethyl-acetate-prep', title: '乙酸乙酯的制备', keywords: ['乙酸乙酯', '酯化', '酯化反应', '制备乙酸乙酯', 'ethyl acetate'], textbook: { edition: '人教版', book: '必修 第二册', chapter: '第七章', section: '第三节', stand: '实验7-6；实验活动9' }, verified: false },
      { id: 'so2-lab-prep', title: '二氧化硫的实验室制备', keywords: ['二氧化硫', 'so2', '制取二氧化硫', '硫的实验室制备'], textbook: { edition: '人教版', book: '必修 第二册', chapter: '第五章', section: '第一节', stand: '实验5-3；实验活动5' }, verified: false },
      { id: 'co2-lab-prep', title: '二氧化碳的实验室制备', keywords: ['二氧化碳', 'co2', '制取二氧化碳', '二氧化碳制备'], textbook: { edition: '人教版', book: '必修 第二册', chapter: '第六章', section: '练习与应用', stand: '制取方案设计（第12题）' }, verified: false },
      { id: 'salt-purification', title: '用化学沉淀法去除粗盐中的杂质离子', keywords: ['粗盐', '粗盐提纯', '食盐提纯', '去除杂质离子'], textbook: { edition: '人教版', book: '必修 第二册', stand: '实验活动4' }, verified: false, staged: true },
      { id: 'seaweed-iodine', title: '海带提取碘', keywords: ['海带', '海带提碘', '海带提取碘', '提取碘'], textbook: { edition: '人教版', book: '必修 第二册', stand: '练习与应用：流程题主干（分离步骤含 RSC 补充）' }, verified: false, staged: true }
    ]
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
