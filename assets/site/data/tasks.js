/* 题库：技能调用时先查这里。
 * 只有 keywords 命中才启用三段式流程；未命中必须回复"未收录"，不得虚构装置。
 * verified:false 表示教材页码与印次尚未核实，界面不得显示页码。
 * 用 globalThis 挂载，同一份文件在浏览器与 Node（规则测试）里都能加载。 */
(function (root) {
  root.GAS_TASKS = {
    schemaVersion: 1,
    tasks: [
      {
        id: 'cl2-lab-prep', title: '氯气的实验室制备',
        keywords: ['氯气', '氯气的实验室制备', '氯气制备', '制氯气', '制取氯气', 'cl2', 'cl₂'],
        textbook: { edition: '人教版', book: '必修 第一册', chapter: '第二章', section: '第二节', stand: '正文制法' }, verified: false,
        devicesRef: 'cl2-devices.js', phenomenaRef: 'cl2-phenomena.js'
      },
      { id: 'nh3-lab-prep', title: '氨的实验室制备', keywords: ['氨', '氨气', '氨的制备', '制取氨', 'nh3'], textbook: { edition: '人教版', book: '必修 第二册', chapter: '第五章', section: '第二节', stand: '实验室制取氨' }, verified: false },
      { id: 'ethyl-acetate-prep', title: '乙酸乙酯的制备', keywords: ['乙酸乙酯', '酯化', '酯化反应', '制备乙酸乙酯', 'ethyl acetate'], textbook: { edition: '人教版', book: '必修 第二册', chapter: '第七章', section: '第三节', stand: '实验7-6/实验活动9' }, verified: false },
      { id: 'so2-lab-prep', title: '二氧化硫的制备与处理', keywords: ['二氧化硫', 'so2', '制取二氧化硫', '硫的实验室制备'], textbook: { edition: '人教版', book: '必修 第二册', chapter: '第五章', section: '第一节', stand: '实验5-3/实验活动5' }, verified: false },
      { id: 'co2-lab-prep', title: '二氧化碳的实验室制备', keywords: ['二氧化碳', 'co2', '制取二氧化碳', '二氧化碳制备'], textbook: { edition: '人教版', book: '必修 第二册', chapter: '第六章', section: '练习与应用', stand: '制取方案设计' }, verified: false },
      { id: 'salt-purification', title: '粗盐提纯', keywords: ['粗盐', '粗盐提纯', '食盐提纯'], textbook: { edition: '人教版', book: '必修 第二册', stand: '实验活动4' }, verified: false, staged: true },
      { id: 'seaweed-iodine', title: '海带提取碘', keywords: ['海带', '海带提碘', '海带提取碘', '提取碘'], textbook: { edition: '人教版', book: '必修 第二册', stand: '流程题主干＋RSC环己烷补充路线' }, verified: false, staged: true }
    ]
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
