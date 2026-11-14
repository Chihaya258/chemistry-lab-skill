/* 题库：技能调用时先查这里。
 * 只有 keywords 命中才启用三段式流程；未命中必须回复"未收录"，不得虚构装置。
 * verified:false 表示教材页码与印次尚未核实，界面不得显示页码。
 * 用 globalThis 挂载，同一份文件在浏览器与 Node（规则测试）里都能加载。 */
(function (root) {
  root.GAS_TASKS = {
    schemaVersion: 1,
    tasks: [
      {
        id: 'cl2-lab-prep',
        title: '氯气的实验室制备',
        keywords: ['氯气', '氯气的实验室制备', '氯气制备', '制氯气', '制取氯气', 'cl2', 'cl₂'],
        textbook: {
          edition: '人教版',
          book: '必修 第一册',
          chapter: '第二章',
          section: '第二节',
          stand: '正文制法'
        },
        verified: false,
        devicesRef: 'cl2-devices.js',
        phenomenaRef: 'cl2-phenomena.js'
      }
    ]
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
