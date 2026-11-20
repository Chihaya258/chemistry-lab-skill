/* Deterministic replay shared by the offline workbench and the CLI. */
(function (root) {
  'use strict';
  const VERSION = 3;
  const clone = value => JSON.parse(JSON.stringify(value));
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const coordinate = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10000;
  function taskFor(id) {
    const task = root.BATCH_TASKS.find(entry => entry.id === id);
    if (!task) throw Error('这份记录不属于已收录的对照实验。');
    return task;
  }
  const empty = () => ({ equipment: [], log: [] });
  function initial(taskId) {
    const task = taskFor(taskId);
    return { schemaVersion: VERSION, taskId, current: 0, stages: task.stages.map(empty) };
  }
  function blocked(action, equipment, done) {
    const required = [action.tool].concat(action.requires || []);
    const missing = required.find(id => !equipment.includes(id));
    if (missing) return '请先放置' + root.BATCH_TOOLS[missing] + '。';
    if (done.has(action.id)) return '这项操作已记录，可撤销后重做。';
    const unmet = action.needs.find(id => !done.has(id));
    if (unmet) return '这个位置还有前置操作未完成。';
    return '';
  }
  function replay(raw) {
    if (typeof raw === 'string') raw = JSON.parse(raw);
    if (!object(raw) || raw.schemaVersion !== VERSION) throw Error('记录版本不匹配。');
    const task = taskFor(raw.taskId);
    if (!Array.isArray(raw.stages) || raw.stages.length !== task.stages.length || !Number.isInteger(raw.current) || raw.current < 0 || raw.current >= task.stages.length) {
      throw Error('阶段记录格式不正确。');
    }
    const state = initial(task.id);
    const stages = [];
    for (const [index, spec] of task.stages.entries()) {
      const stored = raw.stages[index];
      if (!object(stored) || !Array.isArray(stored.equipment) || stored.equipment.length > spec.tools.length || !Array.isArray(stored.log) || stored.log.length > spec.actions.length) {
        throw Error('器材或操作记录格式不正确。');
      }
      const draft = state.stages[index];
      const equipment = new Set();
      for (const entry of stored.equipment) {
        if (!object(entry) || !spec.tools.includes(entry.id) || equipment.has(entry.id) || !coordinate(entry.x) || !coordinate(entry.y)) throw Error('器材记录无效或重复。');
        equipment.add(entry.id);
        draft.equipment.push({ id: entry.id, x: entry.x, y: entry.y });
      }
      const available = index === 0 || stages[index - 1].passed;
      const done = new Set();
      const effects = {};
      const observations = [];
      const results = [];
      for (const entry of stored.log) {
        const action = object(entry) && spec.actions.find(step => step.id === entry.id);
        if (!action || entry.tool !== action.tool || entry.target !== action.target || !Array.isArray(entry.equipment) || entry.equipment.length > spec.tools.length || new Set(entry.equipment).size !== entry.equipment.length || entry.equipment.some(id => !spec.tools.includes(id))) {
          throw Error('操作来源、接收位置或执行时器材记录有误。');
        }
        const issue = blocked(action, entry.equipment, done);
        if (issue) throw Error(issue);
        draft.log.push({ id: action.id, tool: action.tool, target: action.target, equipment: entry.equipment.slice() });
        done.add(action.id);
        if (!available) continue;
        for (const [slot, change] of Object.entries(action.effects)) {
          effects[slot] = Object.assign(effects[slot] || {}, clone(change));
        }
        if (action.observation) observations.push(action.observation);
        if (action.result) {
          const result = { label: spec.slots.find(slot => slot.id === action.target).label, observation: action.observation };
          if (action.runMs && task.id === 'reaction-rate' && spec.id !== 'catalyst') result.durationMs = action.runMs;
          results.push(result);
        }
      }
      stages.push({ available, passed: available && done.size === spec.actions.length && spec.tools.every(id => equipment.has(id)), done: available ? Array.from(done) : [], effects, observations, results });
    }
    let lastAvailable = 0; stages.forEach((stage, index) => { if (stage.available) lastAvailable = index; }); state.current = Math.min(raw.current, lastAvailable);
    return { state, stages };
  }
  function place(raw, tool, x, y) {
    const { state } = replay(raw);
    const spec = taskFor(state.taskId).stages[state.current];
    if (!spec.tools.includes(tool) || !coordinate(x) || !coordinate(y)) throw Error('当前阶段不能在这里放置该器材。');
    const layout = state.stages[state.current].equipment;
    const entry = layout.find(item => item.id === tool);
    if (entry) Object.assign(entry, { x, y });
    else layout.push({ id: tool, x, y });
    return state;
  }
  function act(raw, actionId, tool, target) {
    const { state, stages } = replay(raw);
    const stage = state.stages[state.current];
    const action = taskFor(state.taskId).stages[state.current].actions.find(entry => entry.id === actionId);
    if (!action || action.tool !== tool || action.target !== target) throw Error('请将所选器材用于对应的观察位置。');
    const equipment = stage.equipment.map(item => item.id);
    const issue = blocked(action, equipment, new Set(stages[state.current].done));
    if (issue) throw Error(issue);
    stage.log.push({ id: action.id, tool, target, equipment });
    return state;
  }
  function go(raw, index) {
    const { state, stages } = replay(raw);
    if (!Number.isInteger(index) || !stages[index]?.available) throw Error('请先完成前一组的观察。');
    state.current = index;
    return state;
  }
  function reset(raw) {
    const { state } = replay(raw);
    state.stages[state.current] = empty();
    return state;
  }
  function undo(raw) {
    const { state } = replay(raw);
    state.stages[state.current].log.pop();
    return state;
  }
  function reference(taskId) {
    const task = taskFor(taskId);
    const raw = initial(taskId);
    for (const [index, spec] of task.stages.entries()) {
      raw.stages[index].equipment = spec.tools.map((id, i) => ({ id, x: 40 + (i % 3) * 280, y: 380 + Math.floor(i / 3) * 420 }));
      raw.stages[index].log = spec.actions.map(action => ({ id: action.id, tool: action.tool, target: action.target, equipment: spec.tools.slice() }));
    }
    return replay(raw).state;
  }
  root.BATCH_MODEL = { initial, replay, place, act, go, reset, undo, reference };
})(globalThis);
