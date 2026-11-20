/* Multi-experiment catalog. Chemical content is data; UI adapters may reuse art/fx IDs. */
(function (root) {
  'use strict';

  function cfg(key, label, defaultValue, options, issues) {
    return { key: key, label: label, default: defaultValue, options: options, issues: issues || {} };
  }
  function device(defId, category, name, role, verdict, ports, extra) {
    var d = {
      defId: defId, category: category, name: name, role: role,
      verdict: verdict || 'correct', ports: ports || { in: true, out: true }
    };
    Object.keys(extra || {}).forEach(function (k) { d[k] = extra[k]; });
    return d;
  }
  function gasPack(id, title, shortTitle, brief, color, categories, devices, standard, steps, criteria, textbook) {
    return {
      taskId: id, id: id, title: title, shortTitle: shortTitle, brief: brief,
      medium: 'gas', effect: { color: color, opacity: 0.42, disclaimer: '教学示意，不代表真实速率、产率或吸收完全。' },
      devicesData: { schemaVersion: 1, taskId: id, categories: categories, devices: devices },
      phenomena: { schemaVersion: 1, taskId: id, title: title + ' · 现象演示', disclaimer: '教学示意，不是实际实验操作规程。', steps: steps },
      standard: standard, specialCriteria: criteria, textbook: textbook
    };
  }
  var gen = { key: 'generate', label: '发生', order: 1 };
  var pur = { key: 'purify', label: '净化/干燥', order: 2 };
  var col = { key: 'collect', label: '收集', order: 3 };
  var tail = { key: 'tail', label: '尾气处理', order: 4 };
  var rx = { key: 'reaction', label: '反应', order: 1 };
  var recv = { key: 'receiver', label: '接收/分离', order: 2 };
  var washIn = cfg('tube', '导管接口', 'long-in', [
    { value: 'long-in', label: '长管进、短管出' },
    { value: 'short-in', label: '短管进、长管出' }
  ], {
    'short-in': { code: 'E-PORT-REVERSE', reason: '洗气瓶应长管进、短管出，短进长出不能正常鼓泡且可能带液。' }
  });
  var downCollect = cfg('tube', '导管位置', 'long-top', [
    { value: 'long-top', label: '进气管伸到瓶口上部' },
    { value: 'short-bottom', label: '进气管停在瓶底' }
  ], {
    'short-bottom': { code: 'E-PORT-SHORT', reason: '向下排空气收集轻气体时，进气端应在集气瓶上部，气体自上而下充满。' }
  });
  var upCollect = cfg('tube', '导管位置', 'long-bottom', [
    { value: 'long-bottom', label: '进气管伸至瓶底' },
    { value: 'short-top', label: '导管停在瓶口' }
  ], {
    'short-top': { code: 'E-PORT-SHORT', reason: '向上排空气收集重气体时，进气端应伸至瓶底，置换才充分。' }
  });
  var co2Collect = upCollect;
  var esterAdd = cfg('addition', '加液次序', 'ethanol-first', [
    { value: 'ethanol-first', label: '先乙醇，再缓慢加入浓硫酸和乙酸' },
    { value: 'acid-first', label: '先加浓硫酸再加乙醇' }
  ], {
    'acid-first': { code: 'E-ADD-ORDER', reason: '应控制加液和混合顺序，浓硫酸不能作为先加入的底液。' }
  });
  var esterTube = cfg('tube', '接收导管', 'above-liquid', [
    { value: 'above-liquid', label: '导管口悬在液面上方' },
    { value: 'below-liquid', label: '导管口插入液面下' }
  ], {
    'below-liquid': { code: 'E-RECEIVER-SUBMERGED', reason: '乙酸乙酯接收导管应悬在液面上方，避免倒吸和液体回流。' }
  });

  var cl2 = {
    taskId: 'cl2-lab-prep', id: 'cl2-lab-prep', title: '氯气的实验室制备', shortTitle: '氯气',
    brief: '固液加热制备氯气，洗去氯化氢并干燥后收集，尾气用碱液处理。', medium: 'gas',
    devicesData: root.CL2_DEVICES, phenomena: root.CL2_PHENOMENA,
    standard: ['g-heat-flask', 'p-nacl', 'p-h2so4', 'c-up-air', 't-naoh-funnel'],
    specialCriteria: ['洗涤先于干燥', '氯气比空气重且不能用排水法有效收集', '尾气必须用碱液吸收并防倒吸'],
    textbook: { verified: false, stand: '人教版必修第一册相关正文' }
  };

  var nh3Devices = [
    device('nh3-g-heat-tube', 'generate', '硬质试管·铵盐与强碱固体加热', 'generate', 'correct', { out: true }, { art: 'solid-heat', fx: 'solid-heat', summary: '固体铵盐与强碱受热产生氨气。' }),
    device('nh3-g-no-heat', 'generate', '锥形瓶·不加热', 'generate', 'fatal', { out: true }, { art: 'g-no-heat', fx: 'g-heat-tube', code: 'F-NO-HEAT', reason: '本方案采用固体铵盐与强碱加热制氨，不加热不能形成规定发生条件。' }),
    device('nh3-p-quicklime', 'purify', '干燥管·碱石灰', 'dry', 'correct', { in: true, out: true }, { art: 'p-cacl2', fx: 'p-cacl2', summary: '碱石灰除去氨气中的水蒸气。' }),
    device('nh3-p-h2so4', 'purify', '洗气瓶·浓硫酸', 'dry-wrong', 'fatal', { in: true, out: true }, { art: 'p-h2so4', fx: 'p-h2so4', code: 'F-DRY-REACT', reason: '浓硫酸会吸收并与氨反应，不能用于干燥氨气。', config: washIn }),
    device('nh3-p-cacl2', 'purify', '干燥管·无水氯化钙', 'dry-wrong', 'fatal', { in: true, out: true }, { art: 'p-cacl2', fx: 'p-cacl2', code: 'F-DRY-REACT', reason: '无水氯化钙不作为本任务的氨气干燥剂，不能替代碱石灰。' }),
    device('nh3-c-down-air', 'collect', '集气瓶·向下排空气', 'collect', 'correct', { in: true, out: true }, { art: 'c-down-air', fx: 'c-up-air', config: downCollect, summary: '氨气密度比空气小，采用向下排空气法。' }),
    device('nh3-c-water', 'collect', '集气瓶·排水法', 'collect-wrong', 'fatal', { in: true }, { art: 'c-water', fx: 'c-up-air', code: 'F-COLLECT-WRONG', reason: '氨气极易溶于水，不能用排水法收集。' }),
    device('nh3-t-water-funnel', 'tail', '水吸收·倒扣漏斗', 'tail', 'correct', { in: true }, { art: 't-water-funnel', fx: 't-naoh-funnel', summary: '水吸收氨气，倒扣漏斗降低倒吸风险。' }),
    device('nh3-t-acid', 'tail', '稀酸吸收·防倒吸', 'tail-acid', 'correct', { in: true }, { art: 't-naoh-funnel', fx: 't-naoh-funnel', summary: '稀酸可吸收氨气；需设置防倒吸结构。' })
  ];
  var nh3 = gasPack('nh3-lab-prep', '氨的实验室制备', '氨', '固体加热制氨，碱石灰干燥，向下排空气收集，末端用水或稀酸吸收。', '#c8d6dc', [gen, pur, col, tail], nh3Devices, ['nh3-g-heat-tube', 'nh3-p-quicklime', 'nh3-c-down-air', 'nh3-t-water-funnel'], [
    { id: 'nh3-1', role: 'generate', category: 'generate', label: '产生氨气', narration: '固体反应物受热产生无色氨气，沿导管进入干燥装置。', ms: 3200, animation: { type: 'gasEmit' } },
    { id: 'nh3-2', role: 'dry', category: 'purify', label: '碱石灰干燥', narration: '氨气通过碱石灰，水蒸气被吸收；这里不使用浓硫酸。', ms: 3000, animation: { type: 'dry' } },
    { id: 'nh3-3', role: 'collect', category: 'collect', label: '向下排空气收集', narration: '氨气较轻，从集气瓶上部进入并向下充满，空气从下部排出。', ms: 3400, animation: { type: 'gasFill' } },
    { id: 'nh3-4', role: 'tail', category: 'tail', label: '吸收尾气', narration: '多余氨气进入水或稀酸吸收装置，倒扣漏斗用于降低倒吸风险。', ms: 3000, animation: { type: 'absorb' } }
  ], ['固体加热', '碱石灰干燥', '向下排空气', '水或稀酸吸收并防倒吸'], { verified: false, stand: '人教版必修第二册图5-13相关内容' });

  var esterDevices = [
    device('eth-reaction-tube', 'reaction', '反应试管·乙醇/乙酸/浓硫酸', 'reaction', 'correct', { out: true }, { art: 'ester-reaction', fx: 'ester-reaction', config: esterAdd, summary: '反应试管直接小火加热；不得密闭，需控制加液和防暴沸。' }),
    device('eth-reaction-sealed', 'reaction', '密闭反应试管', 'reaction', 'fatal', { out: true }, { art: 'ester-reaction', fx: 'ester-reaction', code: 'F-SEALED', reason: '酯化反应装置不能密闭加热，需有导出通路并防止压力积聚。', config: esterAdd }),
    device('eth-receiver-na2co3', 'receiver', '饱和碳酸钠接收试管', 'receiver', 'correct', { in: true }, { art: 'ester-receiver', fx: 'ester-receiver', config: esterTube, summary: '接收并洗涤乙酸乙酯，导管悬在液面上方。' }),
    device('eth-receiver-naoh', 'receiver', '氢氧化钠接收液', 'receiver-wrong', 'fatal', { in: true }, { art: 'ester-receiver', fx: 'ester-receiver', config: esterTube, code: 'F-ESTER-HYDROLYSIS', reason: '强碱会使乙酸乙酯发生水解，不能作为本题接收洗涤液。' })
  ];
  var ester = {
    taskId: 'ethyl-acetate-prep', id: 'ethyl-acetate-prep', title: '乙酸乙酯的制备', shortTitle: '乙酸乙酯',
    brief: '反应试管中酯化并导出到饱和碳酸钠接收液；直接小火加热但不可密闭，导管悬液面上方。', medium: 'liquid',
    effect: { color: '#d8b37b', opacity: 0.34, disclaimer: '教学示意，不代表真实反应速率或产率。' },
    devicesData: { schemaVersion: 1, taskId: 'ethyl-acetate-prep', categories: [rx, recv], devices: esterDevices },
    phenomena: { schemaVersion: 1, taskId: 'ethyl-acetate-prep', title: '乙酸乙酯的制备 · 现象演示', disclaimer: '教学示意，不是实际实验操作规程。', steps: [
      { id: 'eth-1', role: 'reaction', category: 'reaction', label: '反应与导出', narration: '反应试管直接小火加热，酯化蒸气沿导管导出；装置不密闭并注意防暴沸。', ms: 3800, animation: { type: 'reaction' } },
      { id: 'eth-2', role: 'receiver', category: 'receiver', label: '碳酸钠接收', narration: '蒸气进入饱和碳酸钠接收液，形成有机液层示意；导管口悬在液面上方。', ms: 3600, animation: { type: 'receiver' } }
    ] },
    standard: ['eth-reaction-tube', 'eth-receiver-na2co3'],
    specialCriteria: ['直接小火加热可用，但不得密闭', '加液次序必须满足任务配置', '接收导管悬液面上方', '饱和碳酸钠用于接收洗涤，不能换成强碱'],
    textbook: { verified: false, stand: '人教版必修第二册图7-22/实验活动9相关内容' }
  };

  var so2Devices = [
    device('so2-g-heat-copper', 'generate', '硬质试管·铜与浓硫酸加热', 'generate', 'correct', { out: true }, { art: 'g-heat-tube', fx: 'g-heat-tube', summary: '铜与浓硫酸加热产生二氧化硫。' }),
    device('so2-g-no-heat', 'generate', '铜与浓硫酸·不加热', 'generate', 'fatal', { out: true }, { art: 'g-no-heat', fx: 'g-heat-tube', code: 'F-NO-HEAT', reason: '铜与浓硫酸制取二氧化硫需要加热，不能选不加热发生装置。' }),
    device('so2-p-h2so4', 'purify', '洗气瓶·浓硫酸干燥', 'dry', 'correct', { in: true, out: true }, { art: 'p-h2so4', fx: 'p-h2so4', config: washIn }),
    device('so2-p-water', 'purify', '洗气瓶·水', 'wash-wrong', 'fatal', { in: true, out: true }, { art: 'p-water', fx: 'p-water', code: 'F-WATER-LOSS', reason: '二氧化硫易溶于水，水洗会损失目标气体。', config: washIn }),
    device('so2-c-up-air', 'collect', '集气瓶·向上排空气', 'collect', 'correct', { in: true, out: true }, { art: 'c-up-air', fx: 'c-up-air', config: upCollect }),
    device('so2-c-water', 'collect', '集气瓶·排水法', 'collect-wrong', 'fatal', { in: true }, { art: 'c-water', fx: 'c-up-air', code: 'F-COLLECT-WRONG', reason: '二氧化硫易溶于水，不能用排水法收集。' }),
    device('so2-t-naoh-funnel', 'tail', '碱液吸收·倒扣漏斗', 'tail', 'correct', { in: true }, { art: 't-naoh-funnel', fx: 't-naoh-funnel' })
  ];
  var so2 = gasPack('so2-lab-prep', '二氧化硫的实验室制备', '二氧化硫', '铜与浓硫酸加热制取二氧化硫，浓硫酸干燥后向上排空气收集，尾气用碱液吸收。', '#c9cfd2', [gen, pur, col, tail], so2Devices, ['so2-g-heat-copper', 'so2-p-h2so4', 'so2-c-up-air', 'so2-t-naoh-funnel'], [
    { id: 'so2-1', role: 'generate', category: 'generate', label: '产生二氧化硫', narration: '铜与浓硫酸受热产生无色二氧化硫，气体沿导管进入后续装置。', ms: 3200, animation: { type: 'gasEmit' } },
    { id: 'so2-2', role: 'dry', category: 'purify', label: '浓硫酸干燥', narration: '气体通过浓硫酸洗气瓶除去水蒸气，洗气瓶长管进、短管出。', ms: 3000, animation: { type: 'bubble' } },
    { id: 'so2-3', role: 'collect', category: 'collect', label: '向上排空气收集', narration: '二氧化硫密度较大且易溶于水，从瓶底进入并置换空气。', ms: 3400, animation: { type: 'gasFill' } },
    { id: 'so2-4', role: 'tail', category: 'tail', label: '碱液吸收尾气', narration: '多余二氧化硫进入碱液吸收，避免直接逸散。', ms: 3000, animation: { type: 'absorb' } }
  ], ['铜与浓硫酸加热', '浓硫酸干燥', '向上排空气', '碱液吸收尾气'], { verified: false, stand: '人教版必修第二册实验5-3/活动5相关内容' });

  var co2Devices = [
    device('co2-g-marble-hcl', 'generate', '锥形瓶·大理石与稀盐酸', 'generate', 'correct', { out: true }, { art: 'controlled-conical', fx: 'controlled-conical', summary: '大理石与稀盐酸常温反应产生二氧化碳。' }),
    device('co2-g-heat', 'generate', '加热发生装置', 'generate', 'fatal', { out: true }, { art: 'g-heat-tube', fx: 'g-heat-tube', code: 'F-CO2-HEAT', reason: '本任务采用大理石与稀盐酸常温制取二氧化碳，不需加热。' }),
    device('co2-p-nahco3', 'purify', '洗气瓶·饱和碳酸氢钠', 'wash', 'correct', { in: true, out: true }, { art: 'p-nacl', fx: 'p-nacl', config: washIn, summary: '饱和碳酸氢钠洗去氯化氢，减少二氧化碳损失。' }),
    device('co2-p-h2so4', 'purify', '洗气瓶·浓硫酸干燥', 'dry', 'correct', { in: true, out: true }, { art: 'p-h2so4', fx: 'p-h2so4', config: washIn }),
    device('co2-p-naoh', 'purify', '洗气瓶·碱液', 'purify-wrong', 'fatal', { in: true, out: true }, { art: 'p-naoh', fx: 'p-naoh', code: 'F-ABSORB-TARGET', reason: '碱液会吸收二氧化碳，不能作为净化装置。', config: washIn }),
    device('co2-c-jar', 'collect', '集气瓶·向上排空气', 'collect', 'correct', { in: true, out: false }, { art: 'c-up-air', fx: 'c-up-air', config: co2Collect, summary: '为获得较干燥较纯二氧化碳，采用向上排空气；末端出口非必需。' })
  ];
  var co2 = gasPack('co2-lab-prep', '二氧化碳的实验室制备', '二氧化碳', '大理石与稀盐酸常温制取二氧化碳，饱和碳酸氢钠洗去氯化氢，浓硫酸干燥后收集。', '#cfd6d9', [gen, pur, col], co2Devices, ['co2-g-marble-hcl', 'co2-p-nahco3', 'co2-p-h2so4', 'co2-c-jar'], [
    { id: 'co2-1', role: 'generate', category: 'generate', label: '产生二氧化碳', narration: '大理石与稀盐酸在常温下反应，产生无色二氧化碳气泡。', ms: 3000, animation: { type: 'gasEmit' } },
    { id: 'co2-2', role: 'wash', category: 'purify', label: '碳酸氢钠洗涤', narration: '饱和碳酸氢钠洗去氯化氢，同时尽量减少二氧化碳损失。', ms: 2800, animation: { type: 'bubble' } },
    { id: 'co2-3', role: 'dry', category: 'purify', label: '浓硫酸干燥', narration: '浓硫酸吸收水蒸气，获得较干燥的二氧化碳。', ms: 2800, animation: { type: 'bubble' } },
    { id: 'co2-4', role: 'collect', category: 'collect', label: '收集二氧化碳', narration: '为获得较干燥较纯的气体，二氧化碳从瓶底进入并向上排出空气；末端无需另接尾气装置。', ms: 3400, animation: { type: 'gasFill' } }
  ], ['常温发生，不加热', '饱和碳酸氢钠洗去氯化氢', '先洗涤后浓硫酸干燥', '向上排空气保留干燥目标', '不要求尾气装置'], { verified: false, stand: '人教版必修第二册p51制取与检验设计题' });

  /* 初中化学（人教版九年级上册）：氧气的实验室制备。 */
  var o2Tube = cfg('tube', '试管口方向', 'down', [
    { value: 'down', label: '试管口略向下倾斜' },
    { value: 'up', label: '试管口向上倾斜' }
  ], {
    up: { code: 'F-TUBE-UP', reason: '加热固体药品时试管口应略向下倾斜，防止冷凝水倒流使试管炸裂。' }
  });
  var o2Start = cfg('start', '收集时机', 'steady', [
    { value: 'steady', label: '气泡连续均匀后收集' },
    { value: 'first-bubble', label: '一有气泡就收集' }
  ], {
    'first-bubble': { code: 'E-COLLECT-EARLY', reason: '刚开始逸出的气体主要是装置内的空气，应待气泡连续均匀后再收集。' }
  });
  var o2Devices = [
    device('o2-g-kmno4', 'generate', '大试管·加热高锰酸钾', 'generate', 'correct', { out: true }, { art: 'g-heat-tube', fx: 'g-heat-tube', config: o2Tube, summary: '高锰酸钾受热分解产生氧气；试管口塞一团棉花并略向下倾斜。' }),
    device('o2-g-kclo3', 'generate', '大试管·氯酸钾与二氧化锰共热', 'generate', 'correct', { out: true }, { art: 'g-heat-tube', fx: 'g-heat-tube', config: o2Tube, summary: '氯酸钾在二氧化锰催化下受热分解产生氧气。' }),
    device('o2-g-h2o2', 'generate', '锥形瓶＋长颈漏斗·过氧化氢与二氧化锰', 'generate', 'correct', { out: true }, { art: 'controlled-conical', fx: 'controlled-conical', summary: '常温下过氧化氢在二氧化锰催化下分解产生氧气，不需要加热。' }),
    device('o2-g-no-heat', 'generate', '不加热发生装置·固体药品', 'generate', 'fatal', { out: true }, { art: 'g-no-heat', fx: 'g-heat-tube', code: 'F-NO-HEAT', reason: '加热高锰酸钾或氯酸钾制取氧气必须加热，不加热的发生装置不能完成这一反应。' }),
    device('o2-g-sealed', 'generate', '密闭加热装置', 'generate', 'fatal', { out: true }, { art: 'g-heat-tube', fx: 'g-heat-tube', code: 'F-SEALED', reason: '加热产生气体必须保留导出通路，密闭加热会使装置内压强过大。' }),
    device('o2-c-water', 'collect', '集气瓶·排水法', 'collect', 'correct', { in: true }, { art: 'c-water', fx: 'c-water', config: o2Start, summary: '氧气不易溶于水，排水法收集到的气体较纯净。' }),
    device('o2-c-up-air', 'collect', '集气瓶·向上排空气', 'collect', 'correct', { in: true }, { art: 'c-up-air', fx: 'c-up-air', config: upCollect, summary: '氧气密度略大于空气，可用向上排空气法收集。' }),
    device('o2-c-down-air', 'collect', '集气瓶·向下排空气', 'collect', 'fatal', { in: true }, { art: 'c-down-air', fx: 'c-down-air', code: 'F-COLLECT-WRONG', reason: '氧气密度比空气大，向下排空气法会把氧气从瓶口散失，收集不到较纯氧气。' })
  ];
  var o2 = gasPack('o2-lab-prep', '氧气的实验室制备', '氧气', '加热高锰酸钾制取氧气，排水法收集；也可用氯酸钾与二氧化锰共热，或常温分解过氧化氢。', '#dbe8ee', [gen, col], o2Devices, ['o2-g-kmno4', 'o2-c-water'], [
    { id: 'o2-1', role: 'generate', category: 'generate', label: '产生氧气', narration: '高锰酸钾受热分解，产生无色氧气沿导管导出；试管口略向下倾斜并塞棉花。', ms: 3200, animation: { type: 'gasEmit' } },
    { id: 'o2-2', role: 'collect', category: 'collect', label: '排水法收集', narration: '气泡连续均匀后开始收集，集气瓶内的水被逐渐排出，收集满后在水下盖好玻璃片。', ms: 3400, animation: { type: 'gasFill' } }
  ], ['加热固体时试管口略向下倾斜并塞棉花', '氧气可用排水法或向上排空气法收集', '气泡连续均匀后再开始收集', '用带火星木条检验，木条复燃说明是氧气'], { verified: false, book: '初中 九年级上册', stand: '第二单元 课题3 制取氧气；实验活动1 氧气的实验室制取与性质' });

  /* 高中化学选择性必修3（人教版）：乙烯的实验室制备。
     教材实验3-2 正文只有「发生（170 ℃）→ 氢氧化钠溶液除杂 → 分别通入酸性高锰酸钾/溴的四氯化碳」；
     本项目的「收集」与「尾气处理」是教学扩展，不属教材原文，已在 textbook.stand 与文档中声明。 */
  var etheneHeat = cfg('heat', '加热温度', '170', [
    { value: '170', label: '迅速升温到 170 ℃' },
    { value: '140', label: '控制在 140 ℃' }
  ], {
    '140': { code: 'E-TEMP-LOW', reason: '140 ℃ 时乙醇主要发生分子间脱水生成乙醚；制乙烯需要迅速升温到 170 ℃ 使乙醇发生消去反应。' }
  });
  var etheneDevices = [
    device('ethene-g-flask', 'generate', '圆底烧瓶＋分液漏斗·乙醇与浓硫酸', 'generate', 'correct', { out: true }, { art: 'g-heat-flask', fx: 'g-heat-flask', config: etheneHeat, summary: '乙醇与浓硫酸体积比约 1∶3，加碎瓷片防暴沸，迅速升温到 170 ℃ 发生消去反应。' }),
    device('ethene-g-no-heat', 'generate', '不加热发生装置·乙醇与浓硫酸', 'generate', 'fatal', { out: true }, { art: 'g-no-heat', fx: 'g-heat-tube', code: 'F-NO-HEAT', reason: '乙醇在浓硫酸中脱水生成乙烯需要加热到 170 ℃，常温下不发生这一消去反应。' }),
    device('ethene-p-naoh', 'purify', '洗气瓶·氢氧化钠溶液', 'wash', 'correct', { in: true, out: true }, { art: 'p-naoh', fx: 'p-naoh', config: washIn, summary: '除去随乙烯逸出的二氧化硫、二氧化碳等酸性杂质。' }),
    device('ethene-p-water', 'purify', '洗气瓶·水', 'wash-wrong', 'deduct', { in: true, out: true }, { art: 'p-water', fx: 'p-water', code: 'E-WATER-WASH', reason: '水对二氧化硫等酸性杂质的吸收能力远弱于氢氧化钠溶液，教材指定用氢氧化钠溶液除杂。', config: washIn }),
    device('ethene-c-water', 'collect', '集气瓶·排水法', 'collect', 'correct', { in: true }, { art: 'c-water', fx: 'c-water', summary: '乙烯难溶于水，排水法可得到较纯净的气体。' }),
    device('ethene-c-up-air', 'collect', '集气瓶·向上排空气', 'collect-wrong', 'deduct', { in: true, out: true }, { art: 'c-up-air', fx: 'c-up-air', code: 'E-COLLECT-AIR', reason: '乙烯相对分子质量 28，与空气（约 29）非常接近，排空气法难以排净空气，教材采用排水法。', config: upCollect }),
    device('ethene-c-down-air', 'collect', '集气瓶·向下排空气', 'collect-wrong', 'fatal', { in: true, out: true }, { art: 'c-down-air', fx: 'c-down-air', code: 'F-COLLECT-WRONG', reason: '乙烯密度与空气接近且难溶于水，向下排空气既排不净空气又容易扩散逸出。' })
  ];
  var ethene = gasPack('ethene-lab-prep', '乙烯的实验室制备', '乙烯', '乙醇与浓硫酸迅速升温到 170 ℃ 制取乙烯，氢氧化钠溶液除去酸性杂质后用排水法收集；收集为本项目教学扩展，教材正文止于通入酸性高锰酸钾与溴的四氯化碳溶液检验。', '#d8dee2', [gen, pur, col], etheneDevices, ['ethene-g-flask', 'ethene-p-naoh', 'ethene-c-water'], [
    { id: 'ethene-1', role: 'generate', category: 'generate', label: '生成乙烯', narration: '乙醇与浓硫酸混合液迅速升温到 170 ℃，发生消去反应，生成无色乙烯并沿导管导出。', ms: 3400, animation: { type: 'gasEmit' } },
    { id: 'ethene-2', role: 'wash', category: 'purify', label: '氢氧化钠除杂', narration: '气体通过氢氧化钠溶液，除去二氧化硫、二氧化碳等酸性杂质。', ms: 3000, animation: { type: 'bubble' } },
    { id: 'ethene-3', role: 'collect', category: 'collect', label: '排水法收集', narration: '乙烯难溶于水，用排水法收集可减少空气混入（本项目教学扩展；教材此步为通入酸性高锰酸钾与溴的四氯化碳溶液检验）。', ms: 3200, animation: { type: 'gasFill' } }
  ], ['乙醇与浓硫酸体积比约 1∶3，加碎瓷片防暴沸', '迅速升温到 170 ℃，140 ℃ 主要生成乙醚', '氢氧化钠溶液除去酸性杂质', '排水法收集，不用排空气法', '教材正文止于通入酸性高锰酸钾与溴的四氯化碳溶液检验，收集为教学扩展'], { verified: false, book: '选择性必修3 有机化学基础', stand: '实验3-2 乙醇的消去反应；收集为本项目教学扩展' });

  root.LAB_EXPERIMENTS = [cl2, nh3, ester, so2, co2, o2, ethene];
  root.LAB_EXPERIMENTS.forEach(function (pack) {
    if (pack.id === 'cl2-lab-prep') return; // Keep legacy data objects untouched.
    pack.devicesData.devices.forEach(function (d) {
      d.phase = d.role;
      d.effect = { color: pack.effect.color, opacity: pack.effect.opacity, colorless: pack.medium === 'gas' };
      if (d.art === 'c-down-air') d.effect.fillDirection = 'down';
      if (d.art === 'ester-reaction') d.effect.type = 'reaction';
      if (d.art === 'ester-receiver') d.effect.type = 'receiver';
    });
    pack.phenomena.steps.forEach(function (step) { step.phase = step.role; });
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
