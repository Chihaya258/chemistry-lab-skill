/* Qualitative classroom comparisons. Timings are display timings only. */
(function (root) {
  'use strict';
  var tools = {
    zinc: '锌片', copper: '铜片', graphite: '石墨棒', beaker: '烧杯', wire: '导线', meter: '电流表',
    thiosulfate: '硫代硫酸钠溶液', acid: '稀硫酸', water: '水', cold: '冷水浴', hot: '热水浴',
    peroxide: '过氧化氢溶液', mno2: '二氧化锰', fecl3: '氯化铁溶液', tube: '试管',
    cuso4: '硫酸铜溶液', naoh: '氢氧化钠溶液', agno3: '硝酸银溶液', ammonia: '氨水',
    glucose: '葡萄糖溶液', bath: '水浴',
    burner: '酒精灯', dish: '蒸发皿', watchglass: '表面皿', saltbridge: '盐桥', cell: '双池盐桥装置',
    kscn: '硫氰化钾溶液', ironpowder: '铁粉', k2cr2o7: '重铬酸钾溶液', h2so4: '稀硫酸（另配）',
    cucl2: '氯化铜溶液', nacl: '氯化钠溶液', ki: '碘化钾溶液', na2s: '硫化钠溶液',
    mgcl2: '氯化镁溶液', znso4: '硫酸锌溶液', phenol: '苯酚溶液', bromine: '饱和溴水',
    hcl: '盐酸', sulfur: '硫黄', iodine: '碘', brine: '饱和食盐水',
    magnesium: '镁条', baoh2: '氢氧化钡晶体', nh4cl: '氯化铵晶体',
    rod: '玻璃棒', thermometer: '温度计', wood: '滴水的木片'
  };
  function slot(id, label, art) { return { id: id, label: label, art: art || 'tube', role: art === 'meter' ? 'readout' : 'vessel' }; }
  function action(id, label, tool, target, needs, effect, observation, options) {
    return Object.assign({ id: id, label: label, tool: tool, target: target, needs: needs || [], effects: effect ? { [target]: effect } : {}, observation: observation || '' }, options);
  }
  function stage(id, title, brief, slots, actions, summary) {
    return { id: id, title: title, brief: brief, slots: slots, actions: actions, tools: Array.from(new Set(actions.flatMap(function (a) { return [a.tool].concat(a.requires || []); }))), summary: summary };
  }
  function electrode(id, material, target, electrodes, needs) {
    return action(id, '放入' + tools[material], material, target, needs, { electrodes: electrodes }, '');
  }
  function connect(target, needs) {
    return action(target + '-wire', '接入外电路', 'wire', target, needs, { wired: true }, '', { requires: ['meter'] });
  }
  function meter(target, needs, current, text) {
    return action(target + '-read', '观察电流表', 'meter', target, needs, { current: current, read: true }, text, { result: true });
  }
  function pair(id, first, second, current, text) {
    return [electrode(id + '-a', first, id, [first]), electrode(id + '-b', second, id, [first, second], [id + '-a']),
      connect(id, [id + '-a', id + '-b']), meter(id, [id + '-wire'], current, text)];
  }
  var galvanic = {
    id: 'galvanic-cell', title: '化学能转化成电能', shortTitle: '化学能转化成电能',
    stages: [
      stage('controls', '对照构成条件', '比较未加电解质的锌铜组合与只有锌片的溶液。分别观察电流表与锌片表面。',
        [slot('dry', '干燥锌铜组合', 'meter'), slot('single', '单电极对照', 'beaker')],
        [electrode('dry-a', 'zinc', 'dry', ['zinc']), electrode('dry-b', 'copper', 'dry', ['zinc', 'copper'], ['dry-a']),
          connect('dry', ['dry-a', 'dry-b']), meter('dry', ['dry-wire'], false, '干燥组合的电流表无持续偏转。'),
          action('single-acid', '加入电解质', 'acid', 'single', [], { fill: 0.6 }, ''),
          action('single-zinc', '插入锌片', 'zinc', 'single', ['single-acid'], { electrodes: ['zinc'], effect: 'bubbles' }, '锌片表面的气泡来自化学反应，单电极对照没有完整外电路。', { result: true })],
        '气泡可提示反应发生。电流表的持续偏转需要可工作的两极和闭合电路。'),
      stage('pairs', '比较电极组合', '给各组加入相同电解质，插入电极并接入导线和电流表，比较指针。',
        [slot('zc', '锌片＋铜片', 'beaker'), slot('zg', '锌片＋石墨棒', 'beaker'), slot('cg', '铜片＋石墨棒', 'beaker')],
        [['zc', 'zinc', 'copper', true, '指针出现持续偏转，铜电极处可观察到气泡。'],
          ['zg', 'zinc', 'graphite', true, '指针出现持续偏转，石墨电极处可观察到气泡。'],
          ['cg', 'copper', 'graphite', false, '本题条件下，指针无可辨认的持续偏转。']].flatMap(function (p) {
          var actions = pair.apply(null, p);
          actions[0].needs = [p[0] + '-acid'];
          if (p[3]) actions[3].effects[p[0]].effect = 'bubbles';
          return [action(p[0] + '-acid', '加入电解质', 'acid', p[0], [], { fill: 0.6 }, '')].concat(actions);
        }), '在本题电解质中，锌铜和锌石墨组合能产生可观察的电流。电极材料须结合电解质及可发生的反应判断。')
    ]
  };
  function rateRun(id, needs, effect, duration, text) {
    return action(id + '-run', '加入反应物并观察', effect === 'cloud' ? 'acid' : 'peroxide', id, needs,
      { effect: effect, fill: 0.62, progress: 1 }, text, { result: true, runMs: duration });
  }
  function concentration(id, dilute, milliseconds, text) {
    var base = action(id + '-solution', dilute ? '放入较少的硫代硫酸钠溶液' : '加入硫代硫酸钠溶液', 'thiosulfate', id, [], { fill: dilute ? 0.25 : 0.45 });
    return dilute ? [base, action(id + '-water', '补水使初始液量一致', 'water', id, [base.id], { fill: 0.45 }), rateRun(id, [id + '-water'], 'cloud', milliseconds, text)] : [base, rateRun(id, [base.id], 'cloud', milliseconds, text)];
  }
  function temperature(id, bath, milliseconds, text) {
    return [action(id + '-solution', '加入相同的硫代硫酸钠溶液', 'thiosulfate', id, [], { fill: 0.45 }),
      action(id + '-bath', '放入对应水浴', bath, id, [id + '-solution'], { bath: bath }),
      rateRun(id, [id + '-bath'], 'cloud', milliseconds, text)];
  }
  var rate = {
    id: 'reaction-rate', title: '化学反应速率的影响因素', shortTitle: '反应速率',
    stages: [
      stage('concentration', '比较浓度', '让两组初始液量相同，比较达到同样浑浊程度的先后。', [slot('high', '较高浓度'), slot('low', '较低浓度')],
        concentration('high', false, 950, '较高浓度组先达到观察终点。').concat(concentration('low', true, 1900, '较低浓度组后达到观察终点。')),
        '本组保持其他条件一致，较高浓度组先出现同等浑浊。'),
      stage('temperature', '比较温度', '两组反应物规格相同，分别置于冷、热水浴，再比较浑浊。', [slot('cool', '冷水浴组'), slot('warm', '热水浴组')],
        temperature('cool', 'cold', 1950, '冷水浴组后达到观察终点。').concat(temperature('warm', 'hot', 900, '热水浴组先达到观察终点。')),
        '本组只改变水浴条件，热水浴组先出现同等浑浊。'),
      stage('catalyst', '比较催化剂', '从空白组和两组催化剂中观察放气，比较气泡生成快慢。', [slot('blank', '空白组'), slot('mn', '二氧化锰组'), slot('fe', '氯化铁组')],
        [rateRun('blank', [], 'bubbles', 1800, '空白组气泡较少。'),
          action('mn-load', '设置二氧化锰组', 'mno2', 'mn', [], {}, ''), rateRun('mn', ['mn-load'], 'bubbles', 850, '二氧化锰组比空白组放气明显。'),
          action('fe-load', '设置氯化铁组', 'fecl3', 'fe', [], {}, ''), rateRun('fe', ['fe-load'], 'bubbles', 1100, '氯化铁组比空白组放气明显。')],
        '两种催化剂组分别与空白组比较。本示意仅给出定性差别。')
    ]
  };
  var glucose = {
    id: 'glucose-tests', title: '葡萄糖的检验', shortTitle: '葡萄糖检验',
    stages: [
      stage('copper-test', '新制氢氧化铜检验', '在检验管内现场配制蓝色试剂，再观察与葡萄糖反应的颜色。', [slot('cu', '氢氧化铜检验管')],
        [action('cu-base', '加入氢氧化钠溶液', 'naoh', 'cu', [], { fill: 0.35 }),
          action('cu-new', '滴入硫酸铜溶液', 'cuso4', 'cu', ['cu-base'], { effect: 'blue', fill: 0.45 }, '生成蓝色氢氧化铜沉淀。'),
          action('cu-sugar', '加入葡萄糖样品', 'glucose', 'cu', ['cu-new'], { fill: 0.59 }),
          action('cu-heat', '加热并观察', 'bath', 'cu', ['cu-sugar'], { effect: 'brick', progress: 1 }, '出现砖红色氧化亚铜沉淀。', { result: true, runMs: 1300 })],
        '由蓝色沉淀转为砖红色沉淀，记录葡萄糖的还原性。'),
      stage('silver-test', '银镜检验', '在洁净检验管内配制试剂，观察暂时的沉淀及其消失。随后比较管壁变化。', [slot('ag', '洁净银镜检验管')],
        [action('ag-start', '加入硝酸银溶液', 'agno3', 'ag', [], { fill: 0.34 }),
          action('ag-first', '开始滴加氨水', 'ammonia', 'ag', ['ag-start'], { effect: 'precipitate', fill: 0.41 }, '最初出现沉淀。'),
          action('ag-clear', '继续滴加，观察沉淀恰好消失', 'ammonia', 'ag', ['ag-first'], { effect: 'clear', fill: 0.44 }, '沉淀恰好消失，当前检验试剂配制完成。'),
          action('ag-sugar', '加入葡萄糖样品', 'glucose', 'ag', ['ag-clear'], { fill: 0.58 }),
          action('ag-heat', '放入水浴并观察', 'bath', 'ag', ['ag-sugar'], { effect: 'mirror', progress: 1 }, '光亮的银附着在试管内壁。', { result: true, runMs: 1400 })],
        '银镜和砖红色沉淀是两条可分别观察的定性证据。')
    ]
  };

  /* ---------- 选择性必修：第一优先五项 ---------- */

  var equilibrium = {
    id: 'equilibrium-shift', title: '探究影响化学平衡移动的因素', shortTitle: '化学平衡移动',
    stages: [
      stage('concentration', '改变反应物浓度', '三支试管加入同一份 FeCl₃ 与 KSCN 混合液，分别补加 FeCl₃、KSCN，再向其中一支加铁粉，比较红色深浅。',
        [slot('a', '补加氯化铁', 'tube'), slot('b', '补加硫氰化钾', 'tube'), slot('c', '加铁粉', 'tube')],
        [action('a-mix', '加入等量混合液', 'fecl3', 'a', [], { liquid: '#c9705f', fill: 0.55, intensity: 0.55 }, ''),
          action('b-mix', '加入等量混合液', 'fecl3', 'b', [], { liquid: '#c9705f', fill: 0.55, intensity: 0.55 }, ''),
          action('c-mix', '加入等量混合液', 'fecl3', 'c', [], { liquid: '#c9705f', fill: 0.55, intensity: 0.55 }, ''),
          action('a-add', '补加氯化铁溶液', 'fecl3', 'a', ['a-mix'], { liquid: '#c9705f', intensity: 0.92 }, '补加反应物后红色加深。'),
          action('b-add', '补加硫氰化钾溶液', 'kscn', 'b', ['b-mix'], { liquid: '#c9705f', intensity: 0.92 }, '补加另一种反应物，红色同样加深。'),
          action('c-iron', '加入少量铁粉', 'ironpowder', 'c', ['c-mix'], { liquid: '#c9705f', intensity: 0.2 }, '消耗了 Fe³⁺，红色变浅。', { result: true })],
        '改变参与反应的物质浓度，平衡向减弱这种改变的方向移动；颜色深浅是可观察的证据。'),
      stage('temperature', '改变温度', '两支盛有氯化铜溶液的试管分别放入冷、热水浴，比较颜色。',
        [slot('hot', '热水浴', 'tube'), slot('cold', '冷水浴', 'tube')],
        [action('hot-add', '加入氯化铜溶液', 'cucl2', 'hot', [], { liquid: '#a9d6e8', fill: 0.5 }, ''),
          action('hot-bath', '放入热水浴', 'hot', 'hot', ['hot-add'], { bath: 'hot', liquid: '#b9c46a' }, '受热后溶液转为黄绿色。'),
          action('cold-add', '加入氯化铜溶液', 'cucl2', 'cold', [], { liquid: '#b9c46a', fill: 0.5 }, ''),
          action('cold-bath', '放入冷水浴', 'cold', 'cold', ['cold-add'], { bath: 'cold', liquid: '#a9d6e8' }, '遇冷后溶液转为蓝色。', { result: true })],
        '同一体系升温与降温后颜色朝相反方向移动，说明平衡随温度移动。')
    ]
  };

  var precipitate = {
    id: 'precipitate-shift', title: '沉淀的转化', shortTitle: '沉淀转化',
    stages: [
      stage('silver', '银盐沉淀的逐级转化', '向同一支试管依次加入试剂，观察沉淀颜色由白转黄再转黑。',
        [slot('ag', '沉淀转化管', 'tube')],
        [action('na', '加入氯化钠溶液', 'nacl', 'ag', [], { fill: 0.4 }),
          action('ag', '滴入硝酸银溶液', 'agno3', 'ag', ['na'], { effect: 'white', fill: 0.45 }, '出现白色沉淀。'),
          action('ki', '滴入碘化钾溶液', 'ki', 'ag', ['ag'], { effect: 'yellow' }, '白色沉淀转为黄色沉淀。'),
          action('s', '滴入硫化钠溶液', 'na2s', 'ag', ['ki'], { effect: 'black' }, '黄色沉淀转为黑色沉淀。', { result: true })],
        '每一步都由溶解度更小的沉淀取代前一种沉淀，颜色变化即是转化的证据。'),
      stage('hydroxide', '氢氧化物沉淀的转化', '先制得白色氢氧化镁，再加入氯化铁溶液观察颜色。',
        [slot('mg', '氢氧化物沉淀管', 'tube')],
        [action('mg', '加入氯化镁溶液', 'mgcl2', 'mg', [], { fill: 0.4 }),
          action('na', '滴入氢氧化钠溶液', 'naoh', 'mg', ['mg'], { effect: 'white', fill: 0.46 }, '出现白色沉淀。'),
          action('fe', '加入氯化铁溶液', 'fecl3', 'mg', ['na'], { effect: 'redbrown' }, '白色沉淀转为红褐色沉淀。', { result: true })],
        '氢氧化铁比氢氧化镁更难溶，沉淀随之转化。')
    ]
  };

  var cell = {
    id: 'salt-bridge-cell', title: '盐桥的作用', shortTitle: '盐桥原电池',
    stages: [
      stage('assemble', '搭好双池与盐桥', '两侧分别放入硫酸锌、硫酸铜溶液，插入锌片与铜片，跨上盐桥并接入电流表。',
        [slot('stack', '双池盐桥装置', 'cell')],
        [action('left', '加入硫酸锌溶液', 'znso4', 'stack', [], { left: 0.62 }, ''),
          action('right', '加入硫酸铜溶液', 'cuso4', 'stack', [], { right: 0.62 }, ''),
          action('zn', '插入锌片', 'zinc', 'stack', ['left'], { electrodes: ['zinc', null] }, ''),
          action('cu', '插入铜片', 'copper', 'stack', ['right', 'zn'], { electrodes: ['zinc', 'copper'] }, ''),
          action('bridge', '跨上盐桥', 'saltbridge', 'stack', ['zn', 'cu'], { bridged: true }, '盐桥连通两池，离子得以迁移。'),
          action('wire', '接入导线与电流表', 'wire', 'stack', ['bridge'], { wired: true, current: true }, '指针出现持续偏转。', { requires: ['meter'], result: true })],
        '两个半电池、盐桥与外电路构成闭合回路，化学能转为电能。'),
      stage('remove', '取出盐桥再放回', '取出盐桥观察指针，再放回并重新观察。',
        [slot('stack', '双池盐桥装置', 'cell')],
        [action('left', '加入硫酸锌溶液', 'znso4', 'stack', [], { left: 0.62 }, ''),
          action('right', '加入硫酸铜溶液', 'cuso4', 'stack', [], { right: 0.62 }, ''),
          action('zn', '插入锌片', 'zinc', 'stack', ['left'], { electrodes: ['zinc', null] }, ''),
          action('cu', '插入铜片', 'copper', 'stack', ['right', 'zn'], { electrodes: ['zinc', 'copper'] }, ''),
          action('bridge', '跨上盐桥', 'saltbridge', 'stack', ['zn', 'cu'], { bridged: true }, ''),
          action('wire', '接入导线与电流表', 'wire', 'stack', ['bridge'], { wired: true, current: true }, '', { requires: ['meter'] }),
          action('pull', '取出盐桥', 'saltbridge', 'stack', ['wire'], { bridged: false, current: false }, '取出盐桥后指针回到零点，回路不再闭合。'),
          action('back', '放回盐桥', 'saltbridge', 'stack', ['pull'], { bridged: true, current: true }, '盐桥放回，指针重新偏转。', { result: true })],
        '盐桥不是装饰：它闭合回路并维持两池电中性。')
    ]
  };

  var phenol = {
    id: 'phenol-properties', title: '苯酚的性质', shortTitle: '苯酚性质',
    stages: [
      stage('acid', '弱酸性与析出', '向浑浊的苯酚浊液加入氢氧化钠溶液，再加盐酸。',
        [slot('ph', '苯酚试管', 'tube')],
        [action('add', '加入苯酚溶液', 'phenol', 'ph', [], { liquid: '#e8e2cf', fill: 0.45, effect: 'cloudy' }, '液体呈现浑浊。'),
          action('na', '加入氢氧化钠溶液', 'naoh', 'ph', ['add'], { liquid: '#e8e2cf', effect: 'clear' }, '加入碱后浑浊消失，说明苯酚具有酸性。'),
          action('hcl', '加入盐酸', 'hcl', 'ph', ['na'], { effect: 'cloudy' }, '重新变浑浊，苯酚析出。', { result: true })],
        '苯酚能与碱成盐而溶解，加酸后又游离析出。'),
      stage('substitution', '与溴水的取代', '向苯酚溶液中滴加饱和溴水，观察沉淀。',
        [slot('ph', '苯酚试管', 'tube')],
        [action('add', '加入苯酚溶液', 'phenol', 'ph', [], { liquid: '#e8e2cf', fill: 0.45 }, ''),
          action('br', '滴加饱和溴水', 'bromine', 'ph', ['add'], { effect: 'white' }, '出现白色沉淀，说明发生了取代反应。', { result: true })],
        '苯环上的氢被溴取代，生成难溶的三溴苯酚。'),
      stage('color', '与氯化铁的显色', '向苯酚溶液中滴加氯化铁溶液，观察颜色。',
        [slot('ph', '苯酚试管', 'tube')],
        [action('add', '加入苯酚溶液', 'phenol', 'ph', [], { liquid: '#e8e2cf', fill: 0.45 }, ''),
          action('fe', '滴加氯化铁溶液', 'fecl3', 'ph', ['add'], { effect: 'violet' }, '溶液显紫色，可用于检验苯酚。', { result: true })],
        '显色反应是检验酚羟基的常用证据。')
    ]
  };

  var crystal = {
    id: 'crystal-preparation', title: '晶体的制备', shortTitle: '晶体制备',
    stages: [
      stage('sulfur', '熔融硫黄的冷却结晶', '加热蒸发皿中的硫黄至熔化，停止加热后观察冷却。',
        [slot('dish', '蒸发皿', 'dish')],
        [action('load', '放入硫黄粉末', 'sulfur', 'dish', [], { solid: true }, ''),
          action('heat', '加热至熔化', 'burner', 'dish', ['load'], { effect: 'melt', progress: 1 }, '硫黄熔成黄色液体。', { runMs: 1200 }),
          action('cool', '停止加热，冷却', 'burner', 'dish', ['heat'], { effect: 'crystal' }, '冷却后析出黄色晶体。', { result: true })],
        '熔化后缓慢冷却，得到黄色硫黄晶体。'),
      stage('iodine', '碘的升华与凝华', '加热蒸发皿中的碘，用盛冷水的表面皿盖住上方。',
        [slot('dish', '蒸发皿', 'dish'), slot('glass', '表面皿', 'watchglass')],
        [action('load', '放入碘', 'iodine', 'dish', [], { solid: true }, ''),
          action('cover', '盖上表面皿并加冷水', 'watchglass', 'glass', ['load'], { cool: true }, ''),
          action('heat', '加热', 'burner', 'dish', ['cover'], { effect: 'vapor', progress: 1 }, '皿内出现紫色蒸气。', { runMs: 1100 }),
          action('deposit', '观察表面皿', 'watchglass', 'glass', ['heat'], { effect: 'crystal', crystalColor: '#8d6fa8' }, '蒸气在冷表面皿上凝华成晶体。', { result: true })],
        '升华与凝华是可逆的物理过程，用来提纯碘。'),
      stage('salt', '同离子效应析晶', '向饱和食盐水中滴加浓盐酸，观察析出。',
        [slot('tube', '食盐水试管', 'tube')],
        [action('brine', '加入饱和食盐水', 'nacl', 'tube', [], { liquid: '#eaf2f4', fill: 0.5 }, ''),
          action('hcl', '滴加浓盐酸', 'hcl', 'tube', ['brine'], { effect: 'crystal' }, '氯化钠晶体析出。', { result: true })],
        '增大氯离子浓度使溶解平衡移动，析出晶体。')
    ]
  };

  var thermal = {
    id: 'thermal-change', title: '放热反应与吸热反应', shortTitle: '放热与吸热',
    stages: [
      stage('exo', '放热反应：盐酸与镁', '向盐酸中放入打磨光亮的镁条，观察气泡并用温度计比较反应前后的温度。',
        [slot('tube', '盐酸与镁条', 'tube'), slot('thermo', '温度计读数', 'thermometer')],
        [action('acid', '加入稀盐酸', 'hcl', 'tube', [], { fill: 0.55, liquid: '#eef2f2' }, ''),
          action('read', '测量反应前温度', 'thermometer', 'thermo', ['acid'], { trend: 'steady' }, '记录反应前的温度。'),
          action('mg', '放入镁条', 'magnesium', 'tube', ['read'], { effect: 'bubbles' }, '镁条表面产生大量气泡。', { runMs: 900 }),
          action('hot', '观察温度变化', 'thermometer', 'thermo', ['mg'], { trend: 'up' }, '温度计示数升高，试管外壁变热。', { result: true })],
        '温度升高说明该反应把化学能转化为热能，属于放热反应。'),
      stage('endo', '吸热反应：氢氧化钡晶体与氯化铵', '把烧杯放在滴有水的木片上，混合两种晶体并快速搅拌，再观察温度和木片。',
        [slot('cup', '烧杯中的混合晶体', 'beaker'), slot('pad', '滴水的木片', 'wood'), slot('thermo', '温度计读数', 'thermometer')],
        [action('drip', '在木片上滴几滴水', 'water', 'pad', [], { frozen: false }, ''),
          action('baoh2', '加入氢氧化钡晶体', 'baoh2', 'cup', ['drip'], { solid: true }, ''),
          action('nh4cl', '加入氯化铵晶体', 'nh4cl', 'cup', ['baoh2'], { solid: true }, ''),
          action('stir', '快速搅拌', 'rod', 'cup', ['nh4cl'], { effect: 'cloudy' }, '闻到刺激性气味，杯壁明显变凉。', { runMs: 900 }),
          action('cold', '观察温度变化', 'thermometer', 'thermo', ['stir'], { trend: 'down' }, '温度计示数降低，说明反应吸收热量。'),
          action('freeze', '观察木片上的水', 'water', 'pad', ['cold'], { frozen: true }, '木片上的水结成冰，烧杯与木片粘在一起。', { result: true })],
        '两种晶体反应时吸收热量，使木片上的水结冰，属于吸热反应。')
    ]
  };

  root.BATCH_TOOLS = tools;
  root.BATCH_TASKS = [galvanic, rate, glucose, equilibrium, precipitate, cell, phenol, crystal, thermal];
})(globalThis);
