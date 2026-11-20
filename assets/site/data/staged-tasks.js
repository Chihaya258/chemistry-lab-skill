/* Qualitative, evidence-scoped staged tasks. No volumes, concentrations or real execution advice.
 * All observations are derived by STAGED_ENGINE from replayed facts, never chosen by learners.
 * Samples inherit their parent's facts unless an explicit separation changes a stated component.
 */
(function (root) {
  'use strict';
  function act(id, label, tool, extra) {
    return Object.assign({ id: id, label: label, tool: tool }, extra || {});
  }
  function end(id, label, facts, sample, absent) {
    var out = { id: id, label: label, facts: facts || {}, absent: absent || [] };
    if (sample) out.sample = sample;
    return out;
  }
  function judge(correct, options) {
    return { correct: correct, options: options.map(function (o) { return { id: o[0], label: o[1] }; }) };
  }
  function route(ids) { return ids.map(function (id) { return typeof id === 'string' ? { actionId: id } : id; }); }
  function handoff(id, label, tool, choice, extra) {
    return act(id, label, tool, Object.assign({ choices: [{ id: choice, label: label }], observation: '已明确选定本阶段样品；其未处理组分随样品保留。' }, extra || {}));
  }
  var filterRelations = [
    { from: 'filter', to: 'beaker', kind: 'receive' },
    { from: 'rod', to: 'filter', kind: 'guide' }
  ];
  var salt = {
    id: 'salt-purification', title: '用化学沉淀法去除粗盐中的杂质离子', shortTitle: '粗盐提纯',
    description: '溶解、除杂检验、过滤、滤液处理及蒸发冷却；按操作记录追踪可溶杂质与分离产物。',
    scope: '教材粗盐提纯路线的定性教学模型。只表达不足、继续加入至过量和独立少量检验，不代表真实浓度、纯度或可实际执行的操作规程。BaCl₂必须在Na₂CO₃前；NaOH与BaCl₂的加入先后可互换。',
    verified: false,
    evidence: [{ label: '人教版必修第二册实验活动4：已核对教材文字，具体印次尚未冻结', source: 'textbook-text-audit', status: 'text-checked' }],
    initialSample: { id: 'crude-salt', label: '含可溶性杂质与泥沙的粗盐', kind: 'solid-mixture', facts: {
      sodiumChloride: true, dissolved: false, insolublePresent: true,
      sulfateRemaining: true, magnesiumRemaining: true, calciumRemaining: true,
      bariumRemaining: false, hydroxideExcess: false, carbonateExcess: false
    } },
    stages: [
      {
        id: 'salt-dissolve', title: '溶解', goal: '用水溶解粗盐并搅拌，得到保留泥沙与可溶性杂质的混合物。',
        tools: ['beaker', 'rod'], palette: ['beaker', 'rod', 'evaporator', 'separatory'],
        actions: [
          act('salt-add-water', '向粗盐加入适量水', 'beaker', { set: { waterAdded: true }, observation: '盐逐渐溶入水中，泥沙等不溶物仍可见。' }),
          act('salt-stir-dissolve', '用玻璃棒搅拌溶解', 'rod', { requires: ['salt-add-water'], preconditions: { tools: ['beaker'] }, set: { dissolved: true, stirred: true }, observation: '可溶性盐进入溶液；液体与泥沙共存，搅拌不会除去可溶性杂质。' }),
          handoff('salt-keep-mixture', '保留全部溶解混合物', 'beaker', 'keep-mixture', { requires: ['salt-stir-dissolve'] })
        ],
        requiredActions: ['salt-add-water', 'salt-stir-dissolve', 'salt-keep-mixture'],
        output: end('salt-dissolved-mixture', '粗盐溶解混合物', { dissolved: true, insolublePresent: true, sulfateRemaining: true, magnesiumRemaining: true, calciumRemaining: true }),
        judgment: judge('mixture', [['mixture', '可溶性盐已溶解，泥沙和可溶杂质仍需后续处理'], ['pure', '搅拌后已得到纯氯化钠溶液'], ['sediment', '只保留杯底泥沙']]),
        hints: ['溶解与除杂是不同任务。', '玻璃棒加快溶解，但不会让硫酸根、镁离子或钙离子自行消失。'],
        reference: route(['salt-add-water', 'salt-stir-dissolve', { actionId: 'salt-keep-mixture', choice: 'keep-mixture' }])
      },
      {
        id: 'salt-precipitate', title: '除杂与检验', goal: '按有化学意义的先后关系加入试剂，取独立少量上清液检验，确认沉淀完全。',
        tools: ['beaker', 'rod', 'test-tube'], palette: ['beaker', 'rod', 'test-tube', 'ph-paper', 'distillation'],
        initialFacts: { supernatantReady: false },
        actions: [
          act('salt-bacl2-small', '加入少量BaCl₂溶液（量不足）', 'beaker', { preconditions: { facts: { dissolved: true, sulfateRemaining: true }, absent: ['carbonateAdded', 'bariumDose'] }, set: { bariumAdded: true, bariumDose: 'insufficient', sulfateRemaining: true, precipitate: true, supernatantReady: false }, unset: ['sulfateTestClear'], observation: '生成白色沉淀；本次定性加料尚不足，原样仍有硫酸根。' }),
          act('salt-bacl2-excess', '继续加入BaCl₂溶液', 'beaker', { requires: ['salt-bacl2-small'], preconditions: { absent: ['carbonateAdded'], tools: ['rod'] }, set: { bariumDose: 'excess', sulfateRemaining: false, bariumRemaining: true, precipitate: true, supernatantReady: false }, unset: ['sulfateTestClear', 'cationsTestClear'], observation: '继续有白色沉淀形成；BaCl₂已加入至本题设定的过量状态，过量钡离子留在原样中，仍须检验。' }),
          act('salt-naoh-small', '加入少量NaOH溶液（量不足）', 'beaker', { preconditions: { facts: { magnesiumRemaining: true }, absent: ['hydroxideDose'] }, set: { hydroxideAdded: true, hydroxideDose: 'insufficient', magnesiumRemaining: true, precipitate: true, supernatantReady: false }, unset: ['magnesiumTestClear'], observation: '生成白色Mg(OH)₂沉淀；本次加入不足，原样仍有镁离子。' }),
          act('salt-naoh-excess', '继续加入NaOH溶液', 'beaker', { requires: ['salt-naoh-small'], preconditions: { tools: ['rod'] }, set: { hydroxideDose: 'excess', magnesiumRemaining: false, hydroxideExcess: true, precipitate: true, supernatantReady: false }, unset: ['magnesiumTestClear'], observation: '继续生成白色沉淀；NaOH达到本题设定的过量状态，过量OH⁻仍留在原样中。' }),
          act('salt-settle', '搅拌后静置，等待上清液', 'rod', { preconditions: { tools: ['beaker'], facts: { precipitate: true } }, set: { supernatantReady: true }, observation: '沉淀下沉，上部液体较清；外观澄清不等于所有离子已沉淀完全。' }),
          act('salt-test-sulfate', '另取少量上清液，加BaCl₂检验硫酸根', 'test-tube', {
            preconditions: { facts: { supernatantReady: true }, tools: ['beaker'] },
            checks: [
              { when: { facts: { sulfateRemaining: true } }, observation: '独立检验份出现新的白色沉淀：原样中仍有硫酸根，应继续处理。检验份不倒回原杯。', set: { sulfateTestClear: false, sulfateAliquotDiscarded: true } },
              { when: { facts: { sulfateRemaining: false } }, observation: '独立检验份不出现新的白色沉淀：按本题状态，硫酸根已沉淀完全。检验份不倒回原杯。', set: { sulfateTestClear: true, sulfateAliquotDiscarded: true } }
            ]
          }),
          act('salt-na2co3-small', '加入少量Na₂CO₃溶液（量不足）', 'beaker', {
            requires: ['salt-bacl2-excess', 'salt-test-sulfate', 'salt-naoh-excess'], preconditions: { facts: { sulfateTestClear: true, bariumDose: 'excess', magnesiumRemaining: false }, absent: ['carbonateDose'] },
            set: { carbonateAdded: true, carbonateDose: 'insufficient', calciumRemaining: true, bariumRemaining: true, precipitate: true, supernatantReady: false }, unset: ['cationsTestClear'],
            observation: '生成CaCO₃和BaCO₃白色沉淀；本次加入不足，原样仍有钙、钡离子。Na₂CO₃同时处理原有Ca²⁺与此前引入的Ba²⁺。'
          }),
          act('salt-na2co3-excess', '继续加入Na₂CO₃溶液', 'beaker', {
            requires: ['salt-na2co3-small'], preconditions: { tools: ['rod'] },
            set: { carbonateDose: 'excess', calciumRemaining: false, bariumRemaining: false, carbonateExcess: true, precipitate: true, supernatantReady: false }, unset: ['cationsTestClear'],
            observation: '继续生成白色沉淀；钙、钡离子转入沉淀，过量碳酸根仍留在原样中，需取样检验。'
          }),
          act('salt-test-magnesium', '另取少量上清液，加NaOH检验Mg²⁺', 'test-tube', {
            preconditions: { facts: { supernatantReady: true }, tools: ['beaker'] },
            checks: [
              { when: { facts: { magnesiumRemaining: true } }, observation: '独立检验份出现白色沉淀：Mg²⁺尚未沉淀完全。检验份不倒回原样。', set: { magnesiumTestClear: false, magnesiumAliquotDiscarded: true } },
              { when: { facts: { magnesiumRemaining: false } }, observation: '独立检验份未出现新沉淀：按本题状态，Mg²⁺已沉淀完全。检验份不倒回原样。', set: { magnesiumTestClear: true, magnesiumAliquotDiscarded: true } }
            ]
          }),
          act('salt-test-calcium-barium', '另取少量上清液，加Na₂CO₃检验Ca²⁺/Ba²⁺', 'test-tube', {
            preconditions: { facts: { supernatantReady: true }, tools: ['beaker'] },
            checks: [
              { when: { facts: { calciumRemaining: true } }, observation: '独立检验份出现白色沉淀：仍有未沉淀的Ca²⁺/Ba²⁺，不能进入过滤。检验份不倒回原样。', set: { cationsTestClear: false, cationsAliquotDiscarded: true } },
              { when: { facts: { calciumRemaining: false, bariumRemaining: true } }, observation: '独立检验份出现白色沉淀：引入的Ba²⁺尚未沉淀完全。检验份不倒回原样。', set: { cationsTestClear: false, cationsAliquotDiscarded: true } },
              { when: { facts: { calciumRemaining: false, bariumRemaining: false } }, observation: '独立检验份不出现新沉淀：按本题状态，Ca²⁺、Ba²⁺均已沉淀完全。检验份不倒回原样。', set: { cationsTestClear: true, cationsAliquotDiscarded: true } }
            ]
          }),
          act('salt-return-aliquot-wrong', '把检验份倒回原样', 'test-tube', { preconditions: { tools: ['beaker'] }, set: { contaminatedByAliquot: true }, observation: '检验试剂随检验份进入原样，破坏原样的物料追踪；应撤销此步，检验份独立处理。' }),
          handoff('salt-keep-precipitate-mixture', '保留原杯待过滤混合物', 'beaker', 'keep-original-mixture')
        ],
        requiredActions: ['salt-bacl2-excess', 'salt-test-sulfate', 'salt-naoh-excess', 'salt-na2co3-excess', 'salt-test-magnesium', 'salt-test-calcium-barium', 'salt-keep-precipitate-mixture'],
        output: end('salt-precipitated-mixture', '已检验的待过滤混合物', { sulfateRemaining: false, magnesiumRemaining: false, calciumRemaining: false, bariumRemaining: false, sulfateTestClear: true, magnesiumTestClear: true, cationsTestClear: true, hydroxideExcess: true, carbonateExcess: true, precipitate: true }, null, ['contaminatedByAliquot']),
        judgment: judge('checked', [['checked', '各独立检验份均无新沉淀，原样仍含沉淀及过量OH⁻、CO₃²⁻'], ['clear', '只要上清液澄清就说明所有杂质已除尽'], ['return', '把检验份倒回原杯能避免样品损失']]),
        hints: ['白色沉淀出现只能说明反应发生，不能直接证明沉淀完全。', 'BaCl₂须先于Na₂CO₃；NaOH可先于或后于BaCl₂。', 'Na₂CO₃既除原有Ca²⁺，也除BaCl₂引入的Ba²⁺；检验必须另取少量上清液。'],
        reference: route(['salt-bacl2-small', 'salt-bacl2-excess', 'salt-settle', 'salt-test-sulfate', 'salt-naoh-small', 'salt-naoh-excess', 'salt-na2co3-small', 'salt-na2co3-excess', 'salt-settle', 'salt-test-magnesium', 'salt-test-calcium-barium', { actionId: 'salt-keep-precipitate-mixture', choice: 'keep-original-mixture' }])
      },
      {
        id: 'salt-filter', title: '过滤', goal: '建立引流与承接关系，分离沉淀和泥沙，明确保留滤液。',
        tools: ['filter', 'rod', 'beaker'], palette: ['filter', 'rod', 'beaker', 'separatory', 'tongs'], relations: filterRelations,
        actions: [
          act('salt-filter-mixture', '沿玻璃棒过滤混合物', 'filter', {
            target: 'beaker', preconditions: { relations: filterRelations, tools: ['rod', 'beaker'] }, set: { filtered: true },
            samples: [
              { id: 'salt-filtrate', label: '滤液：NaCl及过量OH⁻、CO₃²⁻', kind: 'filtrate', facts: { insolublePresent: false, precipitate: false, phase: 'aqueous' } },
              { id: 'salt-residue', label: '滤渣：泥沙与难溶沉淀', kind: 'residue', facts: { insolublePresent: true, precipitate: true, sodiumChloride: false, phase: 'solid', hydroxideExcess: false, carbonateExcess: false } }
            ], observation: '泥沙与难溶沉淀留在滤纸上；NaCl及可溶的过量OH⁻、CO₃²⁻进入滤液，过滤不会自动除去它们。'
          }),
          act('salt-select-filter-output', '选择过滤后保留的样品', 'beaker', { requires: ['salt-filter-mixture'], choices: [
            { id: 'keep-filtrate', label: '保留滤液', sample: 'salt-filtrate' }, { id: 'keep-residue', label: '保留滤渣', sample: 'salt-residue' }
          ], observation: '已记录所选样品及其来源，后续只交接该样品。' })
        ],
        requiredActions: ['salt-filter-mixture', 'salt-select-filter-output'],
        output: end('salt-filtered-solution', '待处理的粗盐滤液', { filtered: true, sodiumChloride: true, insolublePresent: false, precipitate: false, hydroxideExcess: true, carbonateExcess: true }, 'salt-filtrate', ['contaminatedByAliquot']),
        judgment: judge('filtrate', [['filtrate', '保留滤液，其中仍有过量OH⁻和CO₃²⁻'], ['residue', '保留滤渣作为氯化钠产品'], ['all-pure', '过滤已经除去所有可溶杂质']]),
        hints: ['过滤分离固体与液体，不能把溶解离子筛出来。', '明确设置过滤器到烧杯的承接关系，以及玻璃棒到过滤器的引流关系。'],
        reference: route(['salt-filter-mixture', { actionId: 'salt-select-filter-output', choice: 'keep-filtrate' }])
      },
      {
        id: 'salt-neutralize', title: '滤液处理', goal: '处理滤液中残余OH⁻与CO₃²⁻，结合气泡和pH判断终点。',
        tools: ['beaker', 'rod', 'ph-paper'], palette: ['beaker', 'rod', 'ph-paper', 'test-tube', 'distillation'],
        initialFacts: { acidEndpointChecked: false },
        actions: [
          act('salt-hcl-small', '向滤液加入少量稀盐酸（量不足）', 'beaker', { preconditions: { tools: ['rod'], facts: { filtered: true, phase: 'aqueous', hydroxideExcess: true, carbonateExcess: true }, absent: ['acidDose'] }, set: { hclAdded: true, acidDose: 'insufficient', hydroxideExcess: true, carbonateExcess: true, bubbles: true, pH: 'alkaline', acidEndpointChecked: false }, observation: '搅拌时有气泡产生；本次酸量不足，样品仍含待处理的OH⁻和CO₃²⁻。' }),
          act('salt-hcl-continue', '继续缓慢加入稀盐酸并搅拌', 'beaker', { requires: ['salt-hcl-small'], preconditions: { tools: ['rod'] }, set: { acidDose: 'endpoint', hydroxideExcess: false, carbonateExcess: false, bubbles: false, pH: 'neutral-or-slightly-acidic', acidEndpointChecked: false }, observation: '继续反应后不再有气泡；气泡停止还需结合pH检验，不能只凭外观确定终点。' }),
          act('salt-check-gas-end', '搅拌并观察是否继续产生气泡', 'rod', { requires: ['salt-hcl-small'], preconditions: { tools: ['beaker'] }, checks: [
            { when: { facts: { carbonateExcess: true } }, observation: '继续处理时仍产生气泡：碳酸根尚未处理完全。', set: { noBubblesChecked: false } },
            { when: { facts: { carbonateExcess: false } }, observation: '搅拌后不再有气泡产生；还须读取pH检验结果。', set: { noBubblesChecked: true } }
          ] }),
          act('salt-check-ph', '取少量滤液，用pH试纸检验', 'ph-paper', { requires: ['salt-hcl-small'], preconditions: { tools: ['beaker'] }, checks: [
            { when: { facts: { pH: 'alkaline' } }, observation: '独立少量样品呈碱性：处理尚未完成。试纸不伸入原样。', set: { acidEndpointChecked: false } },
            { when: { facts: { pH: 'neutral-or-slightly-acidic' } }, observation: '独立少量样品呈中性或微酸性；结合无气泡的观察，符合本题处理终点。试纸不伸入原样。', set: { acidEndpointChecked: true } },
            { when: { facts: { pH: 'strongly-acidic' } }, observation: '样品明显酸性，盐酸加入过多；需撤销并重做本阶段。', set: { acidEndpointChecked: false } }
          ] }),
          act('salt-hcl-too-much', '继续大量加入稀盐酸', 'beaker', { requires: ['salt-hcl-continue'], set: { pH: 'strongly-acidic', acidOveradded: true, acidEndpointChecked: false }, observation: '本题记录为过量加入盐酸，样品呈明显酸性，超出中性或微酸性的终点要求。' }),
          handoff('salt-keep-treated', '保留待蒸发盐溶液', 'beaker', 'keep-treated')
        ],
        requiredActions: ['salt-hcl-continue', 'salt-check-gas-end', 'salt-check-ph', 'salt-keep-treated'],
        output: end('salt-treated-solution', '待蒸发盐溶液', { sodiumChloride: true, hydroxideExcess: false, carbonateExcess: false, noBubblesChecked: true, acidEndpointChecked: true, pH: 'neutral-or-slightly-acidic' }, null, ['acidOveradded', 'contaminatedByAliquot']),
        judgment: judge('both', [['both', '不再产生气泡，且独立检验显示中性或微酸性'], ['gas-only', '气泡一停就可直接蒸发，不必检验pH'], ['acid-more', '盐酸越多越能保证得到纯盐']]),
        hints: ['盐酸要处理NaOH与Na₂CO₃带来的可溶残余。', '无气泡与pH是两个互补证据；不要把检验试纸直接浸入原样。'],
        reference: route(['salt-hcl-small', 'salt-hcl-continue', 'salt-check-gas-end', 'salt-check-ph', { actionId: 'salt-keep-treated', choice: 'keep-treated' }])
      },
      {
        id: 'salt-evaporate', title: '蒸发与冷却', goal: '蒸发时搅拌，出现较多固体时停止加热，利用余热并用坩埚钳移置冷却。',
        tools: ['evaporator', 'rod', 'tongs'], palette: ['evaporator', 'rod', 'tongs', 'distillation', 'filter'],
        initialFacts: { heat: false, saltCrystals: false },
        actions: [
          act('salt-transfer-evaporator', '把处理后的盐溶液转入蒸发皿', 'evaporator', { set: { inEvaporator: true }, observation: '盐溶液进入蒸发皿；样品状态与前阶段检验结论一并保留。' }),
          act('salt-stir-evaporate', '用玻璃棒持续搅拌', 'rod', { requires: ['salt-transfer-evaporator'], preconditions: { tools: ['evaporator'] }, set: { evaporationStirring: true }, observation: '搅拌使受热较均匀，减少局部过热和液滴飞溅。' }),
          act('evaporate-salt', '加热蒸发并持续搅拌', 'evaporator', { requires: ['salt-stir-evaporate'], preconditions: { tools: ['rod'], facts: { inEvaporator: true, evaporationStirring: true } }, set: { heat: true, liquidConcentrating: true }, observation: '水分逐渐蒸发，溶液浓缩；本题未到停止加热时机。' }),
          act('salt-many-solids', '继续蒸发并搅拌，观察析出', 'evaporator', { requires: ['evaporate-salt'], preconditions: { tools: ['rod'] }, set: { manySolids: true, saltCrystals: true }, observation: '蒸发皿中出现较多固体；此时应停止加热，利用余热蒸干剩余水分。' }),
          act('stop-heating', '出现较多固体后停止加热', 'evaporator', { requires: ['salt-many-solids'], set: { heat: false, heatingStopped: true }, observation: '已停止加热，蒸发皿仍热，剩余少量水分可利用余热蒸干。' }),
          act('residual-heat', '利用余热蒸干剩余少量水分', 'evaporator', { requires: ['stop-heating'], preconditions: { facts: { heat: false } }, set: { residualHeatUsed: true, waterRemoved: true }, observation: '利用余热，剩余少量水分蒸发，留下固体盐。' }),
          act('salt-heat-dry-wrong', '持续加热至完全干燥', 'evaporator', { requires: ['salt-many-solids'], set: { heatedToDryness: true, heat: true }, observation: '较多固体出现后仍持续加热至干，容易飞溅；不符合本题停火与余热处理要求。' }),
          act('salt-tongs-transfer', '用坩埚钳夹取蒸发皿移置', 'tongs', { requires: ['residual-heat'], preconditions: { tools: ['evaporator'] }, set: { movedWithTongs: true }, observation: '用坩埚钳夹取热皿，移到合适位置冷却，不能徒手触碰热皿。' }),
          act('cool-salt', '静置冷却', 'evaporator', { requires: ['salt-tongs-transfer'], preconditions: { facts: { heat: false } }, set: { cooled: true, product: 'refined-salt' }, observation: '蒸发皿与盐样冷却，得到本题操作条件下的精盐样品；本模型不宣称测得真实纯度或产率。' }),
          handoff('salt-keep-product', '保留已冷却精盐样品', 'evaporator', 'keep-salt', { requires: ['cool-salt'] })
        ],
        requiredActions: ['salt-transfer-evaporator', 'salt-stir-evaporate', 'evaporate-salt', 'salt-many-solids', 'stop-heating', 'residual-heat', 'salt-tongs-transfer', 'cool-salt', 'salt-keep-product'],
        output: end('refined-salt', '已冷却的精盐样品', { saltCrystals: true, heat: false, heatingStopped: true, residualHeatUsed: true, waterRemoved: true, movedWithTongs: true, cooled: true }, null, ['heatedToDryness', 'acidOveradded', 'contaminatedByAliquot']),
        judgment: judge('residual', [['residual', '较多固体出现时停火，余热蒸干后用钳移置冷却'], ['dry-fire', '必须一直加热到完全无水才停火'], ['touch', '停火后立即徒手取走蒸发皿']]),
        hints: ['停止加热的信号是出现较多固体。', '蒸发时搅拌；停火后仍有余热，热蒸发皿用坩埚钳夹取。'],
        reference: route(['salt-transfer-evaporator', 'salt-stir-evaporate', 'evaporate-salt', 'salt-many-solids', 'stop-heating', 'residual-heat', 'salt-tongs-transfer', 'cool-salt', { actionId: 'salt-keep-product', choice: 'keep-salt' }])
      }
    ]
  };
  var iodine = {
    id: 'seaweed-iodine', title: '海带提取碘', shortTitle: '海带提碘',
    description: '从已提供的海带灰开始，经浸取、过滤、氧化、萃取分液与室温挥发，获得独立碘晶体。',
    scope: '教材主干加可靠扩展：教材提供海带提碘主干与CCl₄线索；本题为补齐独立单质碘终点，固定采用RSC/Nuffield环己烷路线。环己烷有机相在上层，在通风条件下室温挥发且不得加热。灼烧海带仅作前置说明。全部动作只作定性教学示意，不是现实操作规程。',
    verified: false,
    safety: '酸、氧化剂、易燃有机溶剂及碘均有危险；本页面仅供定性教学，实际操作需要专业实验条件。不得加热含环己烷的蒸发皿。',
    evidence: [
      { label: '人教版必修第二册海带提碘流程题：主干已核，不能据此声称教材使用环己烷末端路线', source: 'textbook-flow-audit', status: 'scope-limited' },
      { label: 'RSC/Nuffield: Extracting iodine from seaweed，Procedure 4–9及Teaching notes', url: 'https://edu.rsc.org/experiments/extracting-iodine-from-seaweed/1915.article', status: 'full-page-checked', supports: '先酸化再H₂O₂氧化、环己烷上层紫色相、通风橱内室温挥发且不加热、黑亮碘晶体' }
    ],
    initialSample: { id: 'seaweed-ash', label: '已提供的海带灰', kind: 'solid-mixture', facts: { seaweedAsh: true, iodide: true, iodine: false, iodideExtracted: false, insolublePresent: true, acidified: false, solvent: 'none' } },
    stages: [
      {
        id: 'iodine-leach', title: '浸取', goal: '用水浸取提供的海带灰并搅拌，使碘离子进入水相。',
        tools: ['beaker', 'rod'], palette: ['beaker', 'rod', 'distillation', 'tongs'],
        actions: [
          act('iodine-add-water', '向海带灰中加入水', 'beaker', { set: { waterAdded: true, phase: 'aqueous-mixture' }, observation: '海带灰与水接触形成混合物，固体灰渣仍可见。' }),
          act('iodine-stir-leach', '搅拌浸取海带灰', 'rod', { requires: ['iodine-add-water'], preconditions: { tools: ['beaker'] }, set: { iodideExtracted: true, leached: true }, observation: '水溶性碘化物进入水相，不溶性灰渣仍留在混合物中；此时碘主要以I⁻存在，尚未得到单质碘。' }),
          handoff('iodine-keep-leachate', '保留全部浸取混合物', 'beaker', 'keep-leachate', { requires: ['iodine-stir-leach'] })
        ], requiredActions: ['iodine-add-water', 'iodine-stir-leach', 'iodine-keep-leachate'],
        output: end('seaweed-leached-mixture', '含碘离子的浸取混合物', { iodideExtracted: true, iodide: true, iodine: false, insolublePresent: true }),
        judgment: judge('iodide', [['iodide', '碘化物进入水相，灰渣仍需过滤'], ['iodine', '已析出可直接收集的单质碘'], ['ash', '丢掉水相，只保留灰渣']]),
        hints: ['起点是已提供的海带灰，灼烧不作为本题操作关卡。', '浸取使可溶组分进入水相，不等于氧化得到I₂。'],
        reference: route(['iodine-add-water', 'iodine-stir-leach', { actionId: 'iodine-keep-leachate', choice: 'keep-leachate' }])
      },
      {
        id: 'iodine-filter', title: '过滤', goal: '分离海带灰渣，明确保留含碘离子的滤液。',
        tools: ['filter', 'rod', 'beaker'], palette: ['filter', 'rod', 'beaker', 'separatory', 'evaporator'], relations: filterRelations,
        actions: [
          act('iodine-filter-ash', '沿玻璃棒过滤浸取混合物', 'filter', { target: 'beaker', requires: [], preconditions: { facts: { iodideExtracted: true }, tools: ['rod', 'beaker'], relations: filterRelations }, set: { filtered: true }, samples: [
            { id: 'iodine-filtrate', label: '含I⁻的水相滤液', kind: 'filtrate', facts: { insolublePresent: false, phase: 'aqueous', seaweedAsh: false } },
            { id: 'iodine-ash-residue', label: '海带灰滤渣', kind: 'residue', facts: { iodide: false, iodideExtracted: false, insolublePresent: true, phase: 'solid' } }
          ], observation: '不溶性灰渣留在滤纸上，含I⁻的液体进入承接烧杯。' }),
          act('iodine-select-filtrate', '选择过滤后保留的样品', 'beaker', { requires: ['iodine-filter-ash'], choices: [
            { id: 'keep-filtrate', label: '保留含I⁻的滤液', sample: 'iodine-filtrate' }, { id: 'keep-residue', label: '保留灰渣', sample: 'iodine-ash-residue' }
          ], observation: '已记录保留样品；只有含I⁻的滤液可进入后续氧化。' })
        ], requiredActions: ['iodine-filter-ash', 'iodine-select-filtrate'],
        output: end('iodide-aqueous-filtrate', '含碘离子的水相滤液', { filtered: true, iodide: true, iodideExtracted: true, insolublePresent: false, phase: 'aqueous' }, 'iodine-filtrate'),
        judgment: judge('filtrate', [['filtrate', '保留含I⁻的水相滤液'], ['ash', '保留滤渣才能得到碘'], ['organic', '此时应保留有机相']]),
        hints: ['当前尚未加入有机溶剂。', '碘化物是水溶性组分，应随滤液继续。'],
        reference: route(['iodine-filter-ash', { actionId: 'iodine-select-filtrate', choice: 'keep-filtrate' }])
      },
      {
        id: 'iodine-oxidize', title: '氧化', goal: '先酸化含I⁻滤液，再用H₂O₂将I⁻氧化为I₂。',
        tools: ['beaker', 'rod'], palette: ['beaker', 'rod', 'ph-paper', 'distillation'],
        actions: [
          act('iodine-acidify', '向含I⁻滤液加入稀硫酸', 'beaker', { preconditions: { facts: { iodide: true, phase: 'aqueous' } }, set: { acidified: true }, observation: '滤液已酸化；酸化本身不等于已把I⁻氧化成I₂。' }),
          act('iodine-oxidize', '酸化后加入H₂O₂并搅拌', 'beaker', { requires: ['iodine-acidify'], preconditions: { facts: { acidified: true, iodide: true }, tools: ['rod'] }, set: { iodine: true, iodineForm: 'elemental-in-water', aqueousColor: 'brown', oxidationPerformed: true }, observation: '水相显棕色，表明I⁻在酸性条件下被H₂O₂氧化生成I₂；此时仍是含碘水相，不是独立碘样品。' }),
          handoff('iodine-keep-oxidized', '保留含I₂的水相', 'beaker', 'keep-oxidized', { requires: ['iodine-oxidize'] })
        ], requiredActions: ['iodine-acidify', 'iodine-oxidize', 'iodine-keep-oxidized'],
        output: end('iodine-aqueous', '含单质碘的棕色水相', { acidified: true, oxidationPerformed: true, iodine: true, aqueousColor: 'brown', phase: 'aqueous' }),
        judgment: judge('oxidized', [['oxidized', '先酸化再加H₂O₂，棕色水相中含I₂'], ['acid-only', '仅加稀硫酸就已获得固体碘'], ['pure', '棕色水相就是纯碘产品']]),
        hints: ['反应对象是水相中的I⁻，目标是将其氧化为I₂。', '本题固定支持先稀硫酸酸化、后H₂O₂氧化的已核路线。'],
        reference: route(['iodine-acidify', 'iodine-oxidize', { actionId: 'iodine-keep-oxidized', choice: 'keep-oxidized' }])
      },
      {
        id: 'iodine-extract', title: '萃取与分液', goal: '采用已核RSC环己烷路线，振荡放气后静置分层，保留上层紫色有机相。',
        tools: ['separatory', 'beaker'], palette: ['separatory', 'beaker', 'conical', 'filter', 'distillation'], relations: [{ from: 'separatory', to: 'beaker', kind: 'receive' }],
        actions: [
          act('iodine-load-separatory', '把含碘水相转入分液漏斗', 'separatory', { preconditions: { facts: { iodine: true, phase: 'aqueous' } }, set: { inSeparatory: true }, observation: '含碘水相进入分液漏斗。' }),
          act('iodine-add-solvent', '加入环己烷', 'separatory', { requires: ['iodine-load-separatory'], set: { solvent: 'cyclohexane', organicLayer: 'upper', solventAdded: true, heat: false }, observation: '环己烷与水不互溶且密度较小；本题有机相在上层。此处采用RSC补充路线，不能套用CCl₄的下层判断。' }),
          act('iodine-shake', '盖好后振荡使两相接触', 'separatory', { requires: ['iodine-add-solvent'], set: { shaken: true, vented: false, layersSettled: false, iodineInOrganic: true }, observation: '两相充分接触，碘向环己烷相分配，静置前界面暂不清晰。' }),
          act('iodine-vent', '振荡过程中及时放气', 'separatory', { requires: ['iodine-shake'], set: { vented: true }, observation: '已记录振荡过程中的放气操作；真实操作需在专业实验条件下控制方向与压力。' }),
          act('iodine-settle', '静置，观察分层', 'separatory', { requires: ['iodine-shake', 'iodine-vent'], preconditions: { facts: { vented: true } }, set: { layersSettled: true, organicLayer: 'upper', organicColor: 'purple', aqueousColor: 'pale-brown' }, observation: '形成两层：上层为紫色含碘环己烷相，下层为颜色较浅的水相；水相仍可能含碘，萃取不等于获得纯碘。' }),
          act('iodine-separate', '按相分离并分别承接', 'separatory', { requires: ['iodine-settle'], target: 'beaker', preconditions: { facts: { layersSettled: true }, relations: [{ from: 'separatory', to: 'beaker', kind: 'receive' }] }, set: { separated: true }, samples: [
            { id: 'iodine-organic', label: '上层紫色含碘环己烷相', kind: 'organic-phase', facts: { phase: 'organic', organicLayer: 'upper', iodineInOrganic: true, iodineForm: 'dissolved-in-cyclohexane', waterPhasePresent: false } },
            { id: 'iodine-water', label: '下层水相', kind: 'aqueous-phase', facts: { phase: 'aqueous', iodineInOrganic: false, organicLayer: 'none', solvent: 'none', waterPhasePresent: true } }
          ], observation: '先从下口放出下层水相并另行承接，再将保留的上层有机相从上口倒入另一容器，避免重新混合。' }),
          act('iodine-select-phase', '选择保留的相', 'beaker', { requires: ['iodine-separate'], choices: [
            { id: 'keep-upper-organic', label: '保留上层紫色环己烷相', sample: 'iodine-organic' }, { id: 'keep-lower-water', label: '保留下层水相', sample: 'iodine-water' }
          ], observation: '已明确记录所保留相的身份；含碘有机相仍不是独立单质碘产品。' })
        ], requiredActions: ['iodine-load-separatory', 'iodine-add-solvent', 'iodine-shake', 'iodine-vent', 'iodine-settle', 'iodine-separate', 'iodine-select-phase'],
        output: end('iodine-organic-extract', '上层紫色含碘环己烷相', { phase: 'organic', solvent: 'cyclohexane', organicLayer: 'upper', iodineInOrganic: true, separated: true }, 'iodine-organic'),
        judgment: judge('upper', [['upper', '环己烷相在上层，保留紫色上层继续分离溶剂'], ['lower', '所有含碘有机溶剂都应取下层'], ['done', '紫色有机相已经是独立纯碘']]),
        hints: ['相的位置取决于具体溶剂，本题是环己烷。', '环己烷相在上层；分液后仍需分离溶剂才得到独立碘样品。'],
        reference: route(['iodine-load-separatory', 'iodine-add-solvent', 'iodine-shake', 'iodine-vent', 'iodine-settle', 'iodine-separate', { actionId: 'iodine-select-phase', choice: 'keep-upper-organic' }])
      },
      {
        id: 'iodine-isolate', title: '获得单质碘', goal: '把含碘环己烷相转入蒸发皿，在通风条件下室温静置挥发，观察独立碘晶体。',
        tools: ['evaporator'], palette: ['evaporator', 'distillation', 'filter', 'tongs'],
        initialFacts: { heat: false, solventEvaporated: false, iodineCrystals: false },
        actions: [
          act('iodine-transfer', '将上层含碘有机相转入蒸发皿', 'evaporator', { preconditions: { facts: { phase: 'organic', solvent: 'cyclohexane', iodineInOrganic: true } }, set: { inEvaporator: true }, observation: '蒸发皿中为紫色含碘环己烷溶液，仍未得到独立固体碘。' }),
          act('iodine-ventilate', '将蒸发皿置于通风条件下', 'evaporator', { requires: ['iodine-transfer'], set: { ventilated: true, fumeCupboard: true }, observation: '本题记录蒸发皿位于通风条件下；真实操作需使用通风橱。' }),
          act('iodine-evaporate-room', '室温静置，让溶剂自然挥发（不加热）', 'evaporator', { requires: ['iodine-ventilate'], preconditions: { facts: { ventilated: true, fumeCupboard: true, inEvaporator: true, heat: false }, absent: ['unsafeHeating'] }, set: { solventEvaporated: true, iodineCrystals: true, iodineForm: 'elemental-solid', phase: 'solid', solvent: 'none', heat: false }, observation: '室温下环己烷逐渐挥发，留下有光泽的黑色或紫黑色碘晶体。此时才得到独立的单质碘样品；不得加热。' }),
          act('iodine-heat-wrong', '加热含环己烷的蒸发皿', 'evaporator', { requires: ['iodine-transfer'], set: { unsafeHeating: true, heat: true }, observation: '该路线明确要求DO NOT HEAT。环己烷易燃，碘也易升华；此加热记录不符合本题路线，须撤销重做。' }),
          handoff('iodine-keep-crystals', '保留独立的碘晶体样品', 'evaporator', 'keep-iodine-crystals', { requires: ['iodine-evaporate-room'] })
        ], requiredActions: ['iodine-transfer', 'iodine-ventilate', 'iodine-evaporate-room', 'iodine-keep-crystals'],
        output: end('elemental-iodine', '独立单质碘晶体', { phase: 'solid', iodine: true, solvent: 'none', solventEvaporated: true, iodineCrystals: true, heat: false, ventilated: true, fumeCupboard: true }, null, ['unsafeHeating']),
        judgment: judge('crystals', [['crystals', '通风条件下室温挥发，不加热，得到黑亮碘晶体'], ['heat', '直接加热有机相可以更快安全得到碘'], ['purple', '仍是紫色有机溶液即可宣布完成']]),
        hints: ['本阶段依据RSC/Nuffield补充，教材主干不能单独证明这一末端路线。', '蒸发皿在此只是盛器；不用火焰加热。终点是独立晶体，不是含碘溶液。'],
        reference: route(['iodine-transfer', 'iodine-ventilate', 'iodine-evaporate-room', { actionId: 'iodine-keep-crystals', choice: 'keep-iodine-crystals' }])
      }
    ]
  };
  root.STAGED_TASKS = [salt, iodine];
})(typeof globalThis !== 'undefined' ? globalThis : this);
