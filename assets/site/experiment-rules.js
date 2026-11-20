/* Task-dispatching deterministic rules. The legacy chlorine evaluator remains authoritative. */
(function (root) {
  'use strict';
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var issue = function (code, reason, id, fatal) {
    return { code: code, severity: fatal ? 'fatal' : 'error', reason: reason, instanceId: id || null };
  };
  var fail = function (reason, errors, fatal) { return { passed: false, reason: reason, errors: errors || [], fatal: fatal || [] }; };
  var ok = function (reason) { return { passed: true, reason: reason, errors: [], fatal: [] }; };

  function getPack(taskId) {
    var list = root.LAB_EXPERIMENTS || [];
    for (var i = 0; i < list.length; i++) if (list[i].taskId === taskId) return list[i];
    return null;
  }
  function defMap(pack) {
    var m = Object.create(null), ds = pack.devicesData && pack.devicesData.devices || [];
    ds.forEach(function (d) { m[d.defId] = d; });
    return m;
  }
  function dataIssue(code, reason, id) { return issue(code, reason, id, false); }
  function validateConfig(d, inst, errors, fatal) {
    var cdef = d.config, c = inst.config == null ? {} : inst.config;
    if (typeof c !== 'object' || Array.isArray(c)) {
      errors.push(dataIssue('E-DEVICE-CONFIG', '装置配置必须是对象。', inst.instanceId));
      return;
    }
    Object.keys(c).forEach(function (k) {
      if (!cdef || k !== cdef.key) errors.push(dataIssue('E-DEVICE-CONFIG', '存在未提供的装置配置项。', inst.instanceId));
    });
    if (!cdef) return;
    var v = own(c, cdef.key) ? c[cdef.key] : cdef.default;
    var valid = cdef.options && cdef.options.some(function (o) { return o.value === v; });
    if (!valid) errors.push(dataIssue('E-DEVICE-CONFIG', '请选择装置提供的合法配置。', inst.instanceId));
    else if (cdef.issues && own(cdef.issues, v)) {
      var e = cdef.issues[v];
      var target = /^F-/.test(e.code || '') ? fatal : errors;
      target.push(issue(e.code || 'E-DEVICE-CONFIG', e.reason || '装置配置不符合本题要求。', inst.instanceId, /^F-/.test(e.code || '')));
    }
  }
  function indexDevices(pack, build, errors, fatal) {
    var map = defMap(pack), byId = Object.create(null), list = Array.isArray(build.devices) ? build.devices : [];
    if (!Array.isArray(build.devices)) errors.push(dataIssue('E-BUILD-INVALID', '装置列表必须是数组。'));
    list.forEach(function (inst) {
      if (!inst || typeof inst !== 'object' || typeof inst.instanceId !== 'string' || !/^[^\s.]+$/.test(inst.instanceId)) {
        errors.push(dataIssue('E-DEVICE-INVALID', '装置实例缺少合法且唯一的编号.')); return;
      }
      if (own(byId, inst.instanceId)) { errors.push(dataIssue('E-DEVICE-DUPLICATE', '装置编号重复，请移除重复实例。', inst.instanceId)); return; }
      if (typeof inst.defId !== 'string' || !own(map, inst.defId)) { errors.push(dataIssue('E-DEVICE-UNKNOWN', '存在未收录的装置，无法评价。', inst.instanceId)); return; }
      var d = map[inst.defId];
      if (inst.category != null && inst.category !== d.category) errors.push(dataIssue('E-DEVICE-CATEGORY', '装置类别与题库定义不符。', inst.instanceId));
      validateConfig(d, inst, errors, fatal);
      byId[inst.instanceId] = { instanceId: inst.instanceId, defId: d.defId, category: d.category, def: d, config: inst.config || {} };
      if (d.verdict === 'fatal') fatal.push(issue(d.code || 'F-DEVICE-UNSUITABLE', d.reason || '该装置不适合本任务。', inst.instanceId, true));
    });
    return byId;
  }
  function parseGraph(build, byId, errors) {
    var edges = [], seen = Object.create(null), incoming = Object.create(null), outgoing = Object.create(null);
    Object.keys(byId).forEach(function (id) { incoming[id] = []; outgoing[id] = []; });
    if (!Array.isArray(build.connections)) errors.push(dataIssue('E-BUILD-INVALID', '连线列表必须是数组。'));
    (Array.isArray(build.connections) ? build.connections : []).forEach(function (c) {
      var a = c && typeof c.from === 'string' && /^(.+)\.(in|out)$/.exec(c.from);
      var b = c && typeof c.to === 'string' && /^(.+)\.(in|out)$/.exec(c.to);
      if (!a || !b || a[2] !== 'out' || b[2] !== 'in') { errors.push(dataIssue('E-PORT-INVALID', '连线必须由合法出气口指向进气口。')); return; }
      if (!own(byId, a[1]) || !own(byId, b[1])) { errors.push(dataIssue('E-PORT-UNKNOWN', '连线指向不存在或未收录的装置。')); return; }
      if (!byId[a[1]].def.ports.out || !byId[b[1]].def.ports.in) { errors.push(dataIssue('E-PORT-INVALID', '该装置没有所指定的进气口或出气口。', !byId[a[1]].def.ports.out ? a[1] : b[1])); return; }
      var key = a[1] + '>' + b[1];
      if (a[1] === b[1]) { errors.push(dataIssue('E-PORT-LOOP', '不能将同一装置的出气口接回进气口。', a[1])); return; }
      if (own(seen, key)) { errors.push(dataIssue('E-PORT-DUPLICATE', '同一对接口重复连线。', a[1])); return; }
      seen[key] = true; edges.push({ from: a[1], to: b[1] }); outgoing[a[1]].push(b[1]); incoming[b[1]].push(a[1]);
    });
    Object.keys(byId).forEach(function (id) {
      var d = byId[id].def, outRequired = d.ports.out === true;
      if (d.ports.in && !incoming[id].length) errors.push(dataIssue('E-PORT-DISCONNECTED', '装置进气口未连接。', id));
      if (outRequired && !outgoing[id].length) errors.push(dataIssue('E-PORT-DISCONNECTED', '装置出气口未连接，气路在此中断。', id));
      if (incoming[id].length > 1 || outgoing[id].length > 1) errors.push(dataIssue('E-PORT-BRANCH', '本任务要求单链，接口不能合流或分叉。', id));
    });
    var indeg = Object.create(null), queue = [], count = 0;
    Object.keys(byId).forEach(function (id) { indeg[id] = incoming[id].length; if (!indeg[id]) queue.push(id); });
    while (queue.length) { var n = queue.shift(); count++; outgoing[n].forEach(function (next) { indeg[next]--; if (!indeg[next]) queue.push(next); }); }
    if (count < Object.keys(byId).length) errors.push(dataIssue('E-PORT-LOOP', '气流路径含闭环，不能形成连续单链。'));
    var starts = Object.keys(byId).filter(function (id) { return !incoming[id].length; });
    var order = [], reached = Object.create(null), cur = starts.length === 1 ? starts[0] : null;
    while (cur && !own(reached, cur)) { reached[cur] = true; order.push(cur); cur = outgoing[cur][0]; }
    Object.keys(byId).forEach(function (id) { if (!own(reached, id)) errors.push(dataIssue('E-PATH-UNREACHABLE', '装置不在同一条从发生/反应端出发的气路上。', id)); });
    return { edges: edges, incoming: incoming, outgoing: outgoing, order: order, reached: reached };
  }
  function stageCheck(pack, byId, graph, errors) {
    var stages = Object.create(null), cats = pack.devicesData.categories || [];
    cats.forEach(function (c) { stages[c.key] = c.order; });
    var previous = -1;
    graph.order.forEach(function (id) {
      var s = stages[byId[id].category];
      if (s == null) return;
      if (s < previous) errors.push(dataIssue('E-PATH-ORDER', '气路顺序不符合本任务阶段顺序。', id));
      previous = Math.max(previous, s);
    });
    var purification = graph.order.map(function (id) { return byId[id]; }).filter(function (d) { return d.category === 'purify'; });
    var seenDry = false, counts = Object.create(null);
    purification.forEach(function (d) {
      var repeatKey = d.def.role === 'wash' || d.def.role === 'dry' ? d.def.role : d.defId;
      counts[repeatKey] = (counts[repeatKey] || 0) + 1;
      if (counts[repeatKey] > 1) errors.push(dataIssue('E-DEVICE-COUNT', '本任务的每种洗涤/干燥环节只能使用一台。', d.instanceId));
      if (d.def.role === 'dry') seenDry = true;
      if (d.def.role === 'wash' && seenDry) errors.push(dataIssue('E-DRY-FIRST', '干燥后洗涤会重新带入水蒸气，必须先洗涤后干燥。', d.instanceId));
    });
  }
  function instances(byId, pred) { return Object.keys(byId).map(function (id) { return byId[id]; }).filter(pred); }
  function one(ds, label, errors) {
    if (ds.length !== 1) { errors.push(dataIssue('E-DEVICE-COUNT', label + '应恰好一台。', ds[0] && ds[0].instanceId)); return false; }
    return true;
  }
  function hasDef(ds, id) { return ds.some(function (d) { return d.defId === id; }); }
  function dimensionsFor(pack, byId, graph, errors, fatal) {
    var ds = Object.keys(byId).map(function (id) { return byId[id]; });
    var task = pack.taskId, dims = [], rules;
    if (task === 'ethyl-acetate-prep') rules = [
      { key: 'reaction', label: '反应装置', weight: 20, run: function () { var a = instances(byId, function (d) { return d.category === 'reaction'; }); return one(a, '反应装置', errors) && hasDef(a, 'eth-reaction-tube') ? ok('反应试管配置正确。') : fail('应使用反应试管直接小火加热，且保持导出通路。', [], []); } },
      { key: 'safety', label: '加热与安全', weight: 20, run: function () { var a = instances(byId, function (d) { return d.category === 'reaction'; }); return a.length && a[0].defId === 'eth-reaction-tube' && a[0].config.addition !== 'acid-first' ? ok('直接小火加热可用，装置不密闭且加液顺序合适。') : fail('加热/加液或防密闭条件不满足。'); } },
      { key: 'receiver', label: '接收与分离', weight: 25, run: function () { var a = instances(byId, function (d) { return d.category === 'receiver'; }); return one(a, '接收装置', errors) && hasDef(a, 'eth-receiver-na2co3') && a[0].config.tube !== 'below-liquid' ? ok('饱和碳酸钠接收，导管悬液面上方。') : fail('应使用饱和碳酸钠接收，导管不得插入液面下。'); } },
      { key: 'operation', label: '操作要点', weight: 15, run: function () { return fatal.length ? fail('存在不适合乙酸乙酯制备的反应或接收装置。', [], fatal) : ok('反应、导出、接收操作角色齐全。'); } },
      { key: 'ports', label: '接口连接', weight: 20, run: function () { return errors.length ? fail(errors[0].reason, errors) : ok('反应端到接收端连接正确。'); } }
    ];
    else if (task === 'o2-lab-prep') rules = [
      { key: 'generate', label: '发生装置', weight: 25, run: function () { var a = instances(byId, function (d) { return d.category === 'generate'; }); var okgen = a.length === 1 && ['o2-g-kmno4', 'o2-g-kclo3', 'o2-g-h2o2'].indexOf(a[0].defId) >= 0; return one(a, '发生装置', errors) && okgen ? ok('发生装置属于制取氧气的三种标准方案之一。') : fail('应选择加热高锰酸钾、氯酸钾与二氧化锰共热，或过氧化氢与二氧化锰常温分解的发生装置。'); } },
      { key: 'material', label: '药品与条件', weight: 20, run: function () { var a = instances(byId, function (d) { return d.category === 'generate'; }); if (!a.length) return fail('缺少发生装置。'); if (a[0].defId === 'o2-g-h2o2') return ok('常温分解过氧化氢，不需要加热。'); if (a[0].config.tube === 'up') return fail('加热固体药品时试管口应略向下倾斜。'); return ok('加热固体药品，试管口略向下倾斜。'); } },
      { key: 'collect', label: '收集装置', weight: 25, run: function () { var c = instances(byId, function (d) { return d.category === 'collect'; }); if (!one(c, '收集装置', errors)) return fail('收集装置数量不正确。', errors); return (c[0].defId === 'o2-c-water' || c[0].defId === 'o2-c-up-air') ? ok('氧气可用排水法或向上排空气法收集。') : fail('氧气密度比空气大且不易溶于水，不能向下排空气收集。'); } },
      { key: 'operation', label: '操作要点', weight: 15, run: function () { var c = instances(byId, function (d) { return d.category === 'collect'; }); if (c.length === 1 && c[0].config && c[0].config.start === 'first-bubble') return fail('刚开始逸出的气体主要是空气，应待气泡连续均匀后再收集。'); return ok('收集时机与检验操作符合教材要求。'); } },
      { key: 'ports', label: '接口连接', weight: 15, run: function () { return errors.length ? fail(errors[0].reason, errors) : ok('发生装置到收集装置连接正确。'); } }
    ];
    else if (task === 'ethene-lab-prep') rules = [
      { key: 'generate', label: '发生装置', weight: 20, run: function () { var a = instances(byId, function (d) { return d.category === 'generate'; }); return one(a, '发生装置', errors) && a[0].defId === 'ethene-g-flask' ? ok('乙醇与浓硫酸在圆底烧瓶中加热的发生装置正确。') : fail('应使用乙醇与浓硫酸共热的圆底烧瓶发生装置。'); } },
      { key: 'purify', label: '净化', weight: 25, run: function () { var p = instances(byId, function (d) { return d.category === 'purify'; }); return one(p, '净化装置', errors) && hasDef(p, 'ethene-p-naoh') ? ok('氢氧化钠溶液除去酸性杂质。') : fail('应使用氢氧化钠溶液除去随乙烯逸出的酸性杂质。'); } },
      { key: 'collect', label: '收集装置', weight: 20, run: function () { var c = instances(byId, function (d) { return d.category === 'collect'; }); if (!one(c, '收集装置', errors)) return fail('收集装置数量不正确。', errors); return c[0].defId === 'ethene-c-water' ? ok('乙烯难溶于水，用排水法收集。') : fail('乙烯密度与空气接近，排空气法难以排净空气，应采用排水法收集。'); } },
      { key: 'condition', label: '反应条件', weight: 15, run: function () { var a = instances(byId, function (d) { return d.category === 'generate'; }); if (!a.length) return fail('缺少发生装置。'); if (a[0].config && a[0].config.heat === '140') return fail('140 ℃ 时乙醇主要发生分子间脱水生成乙醚，制乙烯需迅速升温到 170 ℃。'); return ok('乙醇与浓硫酸迅速升温到 170 ℃，碎瓷片防暴沸。'); } },
      { key: 'ports', label: '接口连接', weight: 20, run: function () { return errors.length ? fail(errors[0].reason, errors) : ok('装置在同一单链中，接口方向和阶段顺序正确。'); } }
    ];
    else rules = [
      { key: 'generate', label: '发生装置', weight: 20, run: function () { var a = instances(byId, function (d) { return d.category === 'generate'; }); return one(a, '发生装置', errors) && ((task === 'nh3-lab-prep' && a[0].defId === 'nh3-g-heat-tube') || (task === 'so2-lab-prep' && a[0].defId === 'so2-g-heat-copper') || (task === 'co2-lab-prep' && a[0].defId === 'co2-g-marble-hcl')) ? ok('发生装置与反应条件符合本任务。') : fail('发生装置或反应条件不符合本任务。'); } },
      { key: 'purify', label: '净化/干燥', weight: 25, run: function () { var p = instances(byId, function (d) { return d.category === 'purify'; }); var good = task === 'nh3-lab-prep' ? hasDef(p, 'nh3-p-quicklime') : task === 'so2-lab-prep' ? hasDef(p, 'so2-p-h2so4') : hasDef(p, 'co2-p-nahco3') && hasDef(p, 'co2-p-h2so4'); return good ? ok('净化与干燥目标明确，顺序正确。') : fail('缺少本任务规定的净化/干燥装置或顺序。'); } },
      { key: 'collect', label: '收集装置', weight: 20, run: function () { var c = instances(byId, function (d) { return d.category === 'collect'; }); if (!one(c, '收集装置', errors)) return fail('收集装置数量不正确。', errors); if (task === 'nh3-lab-prep') return c[0].defId === 'nh3-c-down-air' ? ok('氨气用向下排空气法收集。') : fail('氨气极易溶于水，应向下排空气收集。'); if (task === 'so2-lab-prep') return c[0].defId === 'so2-c-up-air' ? ok('二氧化硫用向上排空气法收集。') : fail('二氧化硫易溶于水，应向上排空气收集。'); return c[0].defId === 'co2-c-jar' ? ok('向上排空气收集较干燥较纯的二氧化碳。') : fail('收集装置不符合二氧化碳任务。'); } },
      { key: 'tail', label: '尾气处理', weight: 15, run: function () { var t = instances(byId, function (d) { return d.category === 'tail'; }); if (task === 'co2-lab-prep') return t.length <= 1 ? ok('二氧化碳末端尾气处理可选。') : fail('二氧化碳至多设置一台可选尾气装置。'); if (!one(t, '尾气处理装置', errors)) return fail('尾气处理装置数量不正确。', errors); return (task === 'nh3-lab-prep' ? (t[0].defId === 'nh3-t-water-funnel' || t[0].defId === 'nh3-t-acid') : t[0].defId === 'so2-t-naoh-funnel') ? ok('尾气吸收与防倒吸条件正确。') : fail('尾气吸收试剂或防倒吸结构不符合本任务。'); } },
      { key: 'ports', label: '接口连接', weight: 20, run: function () { return errors.length ? fail(errors[0].reason, errors) : ok('装置在同一单链中，接口方向和阶段顺序正确。'); } }
    ];
    rules.forEach(function (r) {
      var v = r.run(), fs = v.fatal || [], es = v.errors || [];
      var fatalHere = fatal.filter(function (e) {
        var x = e.instanceId && byId[e.instanceId];
        return x && ((r.key === 'reaction' && x.category === 'reaction') || (r.key === 'receiver' && x.category === 'receiver') || (r.key === 'generate' && x.category === 'generate') || (r.key === 'purify' && x.category === 'purify') || (r.key === 'collect' && x.category === 'collect') || (r.key === 'tail' && x.category === 'tail'));
      });
      fs = fs.concat(fatalHere);
      if (fatalHere.length) es = es.concat(fatalHere);
      dims.push({ key: r.key, label: r.label, weight: r.weight, passed: v.passed && !fs.length, reason: fatalHere.length ? fatalHere[0].reason : v.reason, score: v.passed && !fs.length ? r.weight : fs.length ? 0 : es.length ? Math.round(r.weight * 0.5) : 0, issueInstanceIds: es.concat(fs).map(function (e) { return e.instanceId; }).filter(Boolean) });
    });
    return dims;
  }
  function evaluateTask(pack, input) {
    var build = input && typeof input === 'object' && !Array.isArray(input) ? input : {}, errors = [], fatal = [];
    if (build.schemaVersion !== 1) errors.push(dataIssue('E-SCHEMA-VERSION', '方案版本不受支持，应为 schemaVersion:1。'));
    if (build.taskId !== pack.taskId) errors.push(dataIssue('E-TASK-UNKNOWN', '方案的实验任务与当前题库不一致。'));
    var byId = indexDevices(pack, build, errors, fatal), graph = parseGraph(build, byId, errors);
    stageCheck(pack, byId, graph, errors);
    var dims = dimensionsFor(pack, byId, graph, errors, fatal), total = 0;
    dims.forEach(function (d) { total += d.score; });
    if (fatal.length) total = Math.min(total, 84);
    var passed = !fatal.length && !errors.length && dims.every(function (d) { return d.passed; }) && total >= 85;
    return { schemaVersion: 1, taskId: pack.taskId, dimensions: dims, fatalErrors: fatal, errors: errors, order: graph.order, totalScore: total, passed: passed };
  }
  function evaluate(input) {
    var id = input && input.taskId;
    if (id === 'cl2-lab-prep' && root.CL2_RULES && root.CL2_RULES.evaluate) return root.CL2_RULES.evaluate(input);
    var pack = getPack(id);
    if (!pack) return { schemaVersion: 1, taskId: id || null, dimensions: [], fatalErrors: [], errors: [dataIssue('E-TASK-UNKNOWN', '未收录该实验任务。')], order: [], totalScore: 0, passed: false };
    return evaluateTask(pack, input);
  }
  root.LAB_RULES = { schemaVersion: 1, evaluate: evaluate, highlight: function (ev) { var m = Object.create(null); (ev.fatalErrors || []).concat(ev.errors || []).forEach(function (e) { if (e.instanceId) (m[e.instanceId] = m[e.instanceId] || []).push(e); }); return m; } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
