/* Batch experiments: classic-script UI; model and data are supplied by batch-model.js and data/batch-tasks.js.
 * BATCH_UI.activate(task|id), deactivate(), isActive(), standard(), inspect().
 * All visible DOM and event handlers belong to #batch-layout.
 */
(function (root) {
  'use strict';
  var BOOKS = ['初中 九年级上册', '必修 第一册', '必修 第二册', '选择性必修1 化学反应原理', '选择性必修2 物质结构与性质', '选择性必修3 有机化学基础'];
  var host = null, task = null, state = null, practice = null, active = false;
  var mode = 'practice', selected = null, keyboardTool = null, pending = [], paused = false;
  var frame = 0, previousTime = 0, suppressClick = false, gesture = null, cache = Object.create(null);
  var hiddenLayouts = [], notice = '';
  function model() { if (!root.BATCH_MODEL) throw Error('实验数据尚未就绪，请稍后重试。'); return root.BATCH_MODEL; }
  function tasks() { var data = root.BATCH_TASKS || []; return Array.isArray(data) ? data : Object.keys(data).map(function (id) { return data[id]; }); }
  function $(selector) { return host && host.querySelector(selector); }
  function all(selector) { return host ? Array.from(host.querySelectorAll(selector)) : []; }
  function esc(value) { return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function toolInfo(id) { var info = (root.BATCH_TOOLS || {})[id]; return typeof info === 'string' ? { name: info } : info || {}; }
  function toolName(id) { var info = toolInfo(id); return info.name || info.label || info.title || id; }
  function stage() { return task.stages[state.current]; }
  function key() { return 'chemistry-lab:batch:' + task.id + ':v3'; }
  function save() { if (!active || mode !== 'practice') return; practice = state; cache[task.id] = clone(practice); try { localStorage.setItem(key(), JSON.stringify(practice)); } catch (ignore) {} }
  function report(text) { notice = text || ''; var node = $('#batch-notice'); if (node) { node.textContent = notice; node.hidden = !notice; } }
  function safe(fn) { try { return fn(); } catch (error) { report(error.message || '操作未完成，请核对器材与顺序。'); return false; } }
  function replay() { return model().replay(state); }
  function stop() { if (frame) cancelAnimationFrame(frame); frame = 0; previousTime = 0; }
  function cancelPending() { stop(); pending = []; keyboardTool = null; paused = false; }
  function clearGesture() { if (gesture && gesture.cleanup) gesture.cleanup(); gesture = null; }
  function art(id, effect, slot) {
    return root.COMPARISON_ART.draw(slot ? slot.art : id, effect || {});
  }
  function shell() {
    host.classList.add('batch-layout');
    host.innerHTML = '<aside class="batch-palette"><div class="batch-section-head"><h2>选器材</h2><p>点选后点台面落位，也可拖入</p></div><label class="batch-picker-label">当前实验<select id="batch-task-select" aria-label="选择练习实验"></select></label><div id="batch-palette"></div></aside><section class="batch-work"><nav id="batch-stage-nav" aria-label="实验阶段"></nav><div class="batch-heading"><div><h2 id="batch-title"></h2><p id="batch-brief"></p></div><button id="batch-practice" type="button" hidden>返回练习</button></div><div class="batch-toolbar"><p id="batch-tip">把器材拖到对应容器上方操作，拖到空白处可搬位。</p><div><button id="batch-undo" type="button">撤销操作</button><button id="batch-reset" type="button">重做本阶段</button></div></div><p id="batch-notice" role="status" aria-live="polite" hidden></p><div id="batch-scroll"><div id="batch-bench" tabindex="0" aria-label="实验画布，空白处拖动平移；选中器材后按回车落位"></div></div><div class="batch-live"><span id="batch-live-label" role="status"></span><progress id="batch-progress" max="1" value="0"></progress><button id="batch-pause" type="button" hidden>暂停观察</button><button id="batch-next" type="button">下一阶段</button></div><section class="batch-observations"><h3>操作与现象</h3><ol id="batch-events"></ol><div id="batch-results"></div></section></section><aside class="batch-panel"><section><h2>阶段评价</h2><div id="batch-score"></div><div id="batch-checklist"></div><p id="batch-summary"></p></section><section><h2>参考与记录</h2><button id="batch-reference" type="button">查看只读参考</button><p class="batch-muted">参考与练习独立保存。现象采用定性教学示意。</p><button id="batch-export" type="button">导出 JSON</button><details><summary>导入 / 查看记录</summary><textarea id="batch-import-text" aria-label="练习 JSON" spellcheck="false"></textarea><button id="batch-import" type="button">导入练习</button></details></section></aside>';
    function bookOf(id) { var g = (root.GAS_TASKS && root.GAS_TASKS.tasks) || []; for (var i = 0; i < g.length; i++) if (g[i].id === id) return (g[i].textbook && g[i].textbook.book) || '其他'; return '其他'; }
  function grouped(list) { var map = {}; list.forEach(function (t) { var b = bookOf(t.id); (map[b] || (map[b] = [])).push(t); }); return Object.keys(map).sort(function (a, b) { var oa = BOOKS.indexOf(a), ob = BOOKS.indexOf(b); return (oa < 0 ? 99 : oa) - (ob < 0 ? 99 : ob); }).map(function (b) { return '<optgroup label="' + esc(b) + '">' + map[b].map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.title) + '</option>'; }).join('') + '</optgroup>'; }).join(''); }
  $('#batch-task-select').innerHTML = grouped(tasks());
    $('#batch-task-select').value = task.id;
    $('#batch-task-select').onchange = function () { var id = this.value, outer = document.getElementById('task-select'); if (outer && Array.from(outer.options).some(function (o) { return o.value === id; })) { outer.value = id; outer.dispatchEvent(new Event('change', { bubbles: true })); } else activate(id); };
    $('#batch-reference').onclick = standard;
    $('#batch-practice').onclick = function () { cancelPending(); mode = 'practice'; state = practice; selected = null; render(); report('已返回练习，原有器材和记录保留。'); };
    $('#batch-undo').onclick = function () { safe(function () { var observing = pending.length > 0; cancelPending(); if (!observing) undoLast(); save(); render(); report('已撤销最近一次操作或观察。'); }); };
    $('#batch-reset').onclick = function () { safe(function () { cancelPending(); state = model().reset(state); save(); render(); report('本阶段已重置，后续依赖结果已重新检查。'); }); };
    $('#batch-next').onclick = function () { go(state.current + 1); };
    $('#batch-pause').onclick = function () { paused = !paused; previousTime = 0; renderLive(replay().stages[state.current]); if (!paused) run(); };
    $('#batch-export').onclick = function () { var text = JSON.stringify(practice, null, 2); $('#batch-import-text').value = text; var url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a'); a.href = url; a.download = task.id + '-practice.json'; a.click(); setTimeout(function () { URL.revokeObjectURL(url); }, 500); report('练习已导出；参考状态不会写入文件。'); };
    $('#batch-import').onclick = function () { safe(function () { var raw = JSON.parse($('#batch-import-text').value); if (!raw || raw.taskId !== task.id || !Array.isArray(raw.stages)) throw Error('记录所属实验不匹配或格式不正确。'); var restored = model().replay(raw); cancelPending(); mode = 'practice'; state = restored.state; save(); render(); report('记录已导入。所有现象已根据有效操作重算；没有自动启动过程。'); }); };
    bindBench();
  }
  function render() {
    if (!active) return;
    clearGesture(); var result = replay(); state = result.state || state; var current = result.stages[state.current], readOnly = mode === 'reference';
    $('#batch-title').textContent = (state.current + 1) + ' / ' + task.stages.length + ' ' + stage().title;
    $('#batch-brief').textContent = stage().brief || stage().description || '';
    $('#batch-stage-nav').innerHTML = task.stages.map(function (s, i) { return '<button type="button" data-batch-stage="' + i + '" class="' + (i === state.current ? 'is-current' : '') + '" aria-current="' + (i === state.current ? 'step' : 'false') + '">' + (result.stages[i].passed ? '✓ ' : '') + (i + 1) + ' ' + esc(s.title) + '</button>'; }).join('');
    all('[data-batch-stage]').forEach(function (button) { button.onclick = function () { go(Number(button.dataset.batchStage)); }; });
    $('#batch-palette').innerHTML = stage().tools.map(function (id) { var placed = state.stages[state.current].equipment.some(function (e) { return e.id === id; }); return '<button type="button" class="batch-candidate" data-batch-tool="' + esc(id) + '" aria-pressed="' + (selected === id) + '" draggable="' + (!readOnly && !placed) + '"' + (readOnly || placed ? ' disabled' : '') + '><span>' + art(id) + '</span><strong>' + esc(toolName(id)) + '</strong><small>' + (placed ? '已放入台面' : '点选落位') + '</small></button>'; }).join('');
    all('[data-batch-tool]').forEach(function (button) { button.onclick = function () { selected = button.dataset.batchTool; keyboardTool = null; all('[data-batch-tool]').forEach(function (n) { n.setAttribute('aria-pressed', String(n === button)); }); report('已选中' + toolName(selected) + '，点空白台面落位，或聚焦台面后按回车。'); }; button.ondragstart = function (e) { e.dataTransfer.setData('text/plain', button.dataset.batchTool); e.dataTransfer.effectAllowed = 'copy'; }; });
    $('#batch-practice').hidden = !readOnly;
    $('#batch-undo').disabled = readOnly;
    $('#batch-reset').disabled = readOnly || pending.length > 0;
    $('#batch-next').disabled = !current.passed || state.current === task.stages.length - 1 || pending.length > 0;
    $('#batch-next').textContent = state.current === task.stages.length - 1 ? '已到最后阶段' : '下一阶段';
    $('#batch-score').innerHTML = '<strong class="' + (current.passed ? 'is-passed' : '') + '">' + (current.passed ? '本阶段通过' : '操作进行中') + '</strong><p>' + result.stages.filter(function (s) { return s.passed; }).length + ' / ' + task.stages.length + ' 阶段完成' + (readOnly ? ' · 只读参考' : '') + '</p>';
    $('#batch-checklist').innerHTML = stage().actions.map(function (action) { var done = (current.done || []).indexOf(action.id) >= 0; return '<p class="' + (done ? 'is-passed' : '') + '"><span>' + (done ? '✓' : '○') + '</span>' + esc(action.label) + '</p>'; }).join('');
    $('#batch-summary').textContent = current.passed ? stage().summary || '本阶段所需操作已完成，请比较各槽的现象。' : '把所需器材放入台面，按实际顺序操作。';
    $('#batch-events').innerHTML = (current.observations || []).map(function (item) { return '<li>' + esc(typeof item === 'string' ? item : item.text || item.observation || '') + '</li>'; }).join('') || '<li class="batch-muted">现象会随操作显示在器材上，并记录在这里。</li>';
    $('#batch-results').innerHTML = (current.results || []).map(function (item) { return '<article class="batch-result"><h4>' + esc(item.label) + '</h4><p>' + esc(item.observation || item.text) + (typeof item.durationMs === 'number' ? ' <small>缩时示意 · 同一观察终点</small>' : '') + '</p></article>'; }).join('');
    renderBench(current); updateLive(); report(notice);
  }
  function isRate() { return task.id === 'reaction-rate'; }
  function synchronized(action) { return isRate() && action.runMs > 0; }
  function rateActions() { return stage().actions.filter(synchronized); }
  function actionAvailable(action, current) {
    var equipment = state.stages[state.current].equipment;
    return !current.done.includes(action.id) && action.needs.every(function (id) { return current.done.includes(id); }) &&
      [action.tool].concat(action.requires || []).every(function (id) { return equipment.some(function (item) { return item.id === id; }); });
  }
  function availableActions(tool, current) {
    if (pending.length || mode !== 'practice') return [];
    return stage().actions.filter(function (action) {
      if (action.tool !== tool || !actionAvailable(action, current)) return false;
      return !synchronized(action) || rateActions().filter(function (step) { return !current.done.includes(step.id); })
        .every(function (step) { return actionAvailable(step, current); });
    });
  }
  function inferredAction(tool, target) {
    return availableActions(tool, replay().stages[state.current]).find(function (action) { return action.target === target; });
  }
  function undoLast() {
    var log = state.stages[state.current].log;
    var last = log[log.length - 1];
    var rounds = last && synchronized(stage().actions.find(function (action) { return action.id === last.id; })) ? rateActions().length : 1;
    while (rounds--) {
      var tail = state.stages[state.current].log.slice(-1)[0];
      if (!tail || (last && synchronized(stage().actions.find(function (action) { return action.id === last.id; })) &&
        !rateActions().some(function (action) { return action.id === tail.id; }))) break;
      state = model().undo(state);
    }
  }
  function slotEffect(slot, current, job) {
    var effect = Object.assign({ dry: slot.id === 'dry' }, current.effects[slot.id]);
    if (isRate() && stage().id !== 'catalyst') effect.marker = true;
    if (isRate() && stage().id === 'catalyst') {
      effect.intensity = slot.id === 'blank' ? .20 : .92;
      effect.catalyst = slot.id === 'mn' && current.done.includes('mn-load') ? 'mno2' : slot.id === 'fe' && current.done.includes('fe-load') ? 'fecl3' : null;
    }
    if (job) {
      var changes = job.step.effects[slot.id] || {};
      var progress = Math.min(1, job.elapsed / job.duration);
      effect.previousEffect = effect.effect;
      if (changes.fill != null) changes = Object.assign({}, changes, { fill: (effect.fill || 0) + (changes.fill - (effect.fill || 0)) * Math.min(1, progress * 8) });
      Object.assign(effect, changes, { progress: progress, elapsed: job.elapsed });
      if (task.id === 'glucose-tests') effect.bath = 'bath';
    } else if (task.id === 'glucose-tests' && (effect.effect === 'mirror' || effect.effect === 'brick')) effect.bath = 'bath';
    return effect;
  }
  function transferKind(id) {
    if (['zinc', 'copper', 'graphite'].includes(id)) return 'insert';
    if (['wire', 'meter'].includes(id)) return 'connect';
    if (['cold', 'hot', 'bath'].includes(id)) return 'bath';
    return 'pour';
  }
  function renderBench(current) {
    var bench = $('#batch-bench'), scroll = $('#batch-scroll');
    bench.style.setProperty('--slot-count', stage().slots.length);
    bench.innerHTML = stage().slots.map(function (slot, index) {
      return '<div tabindex="0" class="batch-slot" data-batch-slot="' + esc(slot.id) + '" style="--slot-index:' + index + ';top:16px" aria-label="' + esc(slot.label) + '">' +
        '<div class="batch-slot-art">' + art(slot.id, slotEffect(slot, current), slot) + '</div><strong>' + esc(slot.label) + '</strong><small hidden></small></div>';
    }).join('');
    var equipment = state.stages[state.current].equipment;
    var maxX = Math.max(740, stage().slots.length * 242 + 12), maxY = 465;
    equipment.forEach(function (item) {
      maxX = Math.max(maxX, item.x + 210); maxY = Math.max(maxY, item.y + 210);
      var card = document.createElement('article');
      card.className = 'batch-device'; card.dataset.batchDevice = item.id; card.style.left = item.x + 'px'; card.style.top = item.y + 'px';
      card.tabIndex = 0; card.title = toolName(item.id); card.setAttribute('aria-label', toolName(item.id) + '，方向键移动，回车选择器材');
      card.innerHTML = '<div class="batch-device-visual">' + art(item.id) + '</div><h3>' + esc(toolName(item.id)) + '</h3>';
      bindDevice(card, item); bench.appendChild(card);
    });
    bench.style.width = Math.max(maxX, scroll.clientWidth + 120) + 'px'; bench.style.height = Math.max(maxY, scroll.clientHeight + 120) + 'px';
    all('[data-batch-slot]').forEach(function (node) {
      node.onkeydown = function (event) {
        if (!keyboardTool || !['Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        var action = inferredAction(keyboardTool, node.dataset.batchSlot);
        if (action) perform(action);
        else report('请核对容器和本组尚未完成的准备。');
      };
    });
    highlightTargets(keyboardTool);
  }
  function highlightTargets(tool, hovered) {
    var actions = tool ? availableActions(tool, replay().stages[state.current]) : [];
    all('[data-batch-slot]').forEach(function (node) {
      var compatible = actions.some(function (action) { return action.target === node.dataset.batchSlot; });
      node.classList.toggle('is-target', compatible);
      node.classList.toggle('is-drop', compatible && node.dataset.batchSlot === hovered);
    });
  }
  function perform(action) {
    if (mode !== 'practice' || pending.length) return;
    return safe(function () {
      var current = replay().stages[state.current];
      var steps = synchronized(action) ? rateActions().filter(function (step) { return !current.done.includes(step.id); }) : [action];
      var next = steps.reduce(function (draft, step) { return model().act(draft, step.id, step.tool, step.target); }, state);
      keyboardTool = null;
      if (!action.runMs) {
        state = next; save(); render(); report(action.observation || '');
        return;
      }
      var paired = synchronized(action), catalyst = paired && stage().id === 'catalyst';
      pending = steps.map(function (step) {
        return { step: step, target: step.target, elapsed: 0, duration: catalyst ? 4400 : 2.6 * step.runMs };
      });
      paused = false; previousTime = 0; lastPaint = -Infinity;
      highlightTargets(null); renderLive(current); report(''); run();
    });
  }
  function updateLive() {
    if (!active) return;
    var current = replay().stages[state.current];
    $('#batch-pause').hidden = !pending.length;
    $('#batch-pause').textContent = paused ? '继续观察' : '暂停观察';
    $('#batch-undo').disabled = mode === 'reference';
    $('#batch-reset').disabled = mode === 'reference' || pending.length > 0;
    $('#batch-next').disabled = !current.passed || state.current === task.stages.length - 1 || pending.length > 0;
    $('#batch-progress').value = pending.length ? Math.min(1, pending.reduce(function (n, p) { return n + Math.min(1, p.elapsed / p.duration); }, 0) / pending.length) : current.passed ? 1 : 0;
    $('#batch-live-label').textContent = mode === 'reference' ? '只读参考' : pending.length ? paused ? '观察已暂停' : isRate() ? '各组同时开始观察' : '观察进行中' : '';
  }
  function renderLive(current) {
    updateLive();
    all('[data-batch-slot]').forEach(function (node) {
      var job = pending.find(function (entry) { return entry.target === node.dataset.batchSlot; });
      if (!job) return;
      var slot = stage().slots.find(function (item) { return item.id === job.target; });
      var drawing = node.querySelector('.batch-slot-art');
      var stream = drawing.querySelector('.batch-stream');
      drawing.querySelector('svg').outerHTML = art(slot.id, slotEffect(slot, current, job), slot);
      if (isRate() && job.elapsed < 650 && !stream) {
        drawing.insertAdjacentHTML('beforeend', '<span class="batch-stream" aria-hidden="true"></span>');
      } else if (stream && job.elapsed >= 650) stream.remove();
      var label = node.querySelector('small');
      label.hidden = false;
      label.textContent = job.elapsed >= job.duration ? '达到观察终点' : paused ? '暂停' : '观察中';
    });
  }
  var lastPaint = -Infinity;
  function run() {
    if (frame || !pending.length || paused || !active) return;
    previousTime = 0; frame = requestAnimationFrame(tick);
  }
  function tick(time) {
    frame = 0;
    if (!active || !pending.length || paused) { previousTime = 0; return; }
    var dt = previousTime ? Math.min(100, time - previousTime) : 0;
    previousTime = time;
    pending.forEach(function (job) { job.elapsed += dt; });
    if (pending.every(function (job) { return job.elapsed >= job.duration; })) {
      var complete = pending;
      cancelPending();
      safe(function () { state = complete.reduce(function (draft, job) { return model().act(draft, job.step.id, job.step.tool, job.target); }, state); });
      save(); render();
      return;
    }
    if (time - lastPaint >= 38) { lastPaint = time; renderLive(replay().stages[state.current]); }
    frame = requestAnimationFrame(tick);
  }
  function go(index) { safe(function () { if (pending.length) throw Error('请先完成当前观察，或撤销本次过程。'); if (index < 0 || index >= task.stages.length) return; state = model().go(state, index); keyboardTool = selected = null; if (mode === 'practice') save(); render(); $('#batch-scroll').scrollLeft = $('#batch-scroll').scrollTop = 0; }); }
  function place(id, clientX, clientY) {
    if (mode !== 'practice' || pending.length || stage().tools.indexOf(id) < 0) return;
    safe(function () { var rect = $('#batch-bench').getBoundingClientRect(), count = state.stages[state.current].equipment.length, x = clientX == null ? 25 + (count % 5) * 146 : clientX - rect.left - 72, y = clientY == null ? 250 + Math.floor(count / 5) * 150 : clientY - rect.top - 72; state = model().place(state, id, Math.max(8, x), Math.max(8, y)); selected = keyboardTool = null; save(); render(); report(''); });
  }
  function bindDevice(card, item) {
    card.onpointerdown = function (event) {
      if (mode !== 'practice' || event.button !== 0 || event.isPrimary === false) return;
      event.stopPropagation(); clearGesture(); keyboardTool = null; selected = null;
      var startX = event.clientX, startY = event.clientY, x = item.x, y = item.y, moved = false;
      var kind = transferKind(item.id), visual = card.querySelector('.batch-device-visual');
      var bench = $('#batch-bench'), scroll = $('#batch-scroll');
      var originLeft = scroll.scrollLeft, originTop = scroll.scrollTop;
      var pointerX = startX, pointerY = startY, slot = null, chosen = null, raf = 0;
      var actions = availableActions(item.id, replay().stages[state.current]);
      function drawPosition() {
        var left = Math.min(10000, Math.max(8, x + pointerX - startX + scroll.scrollLeft - originLeft));
        var top = Math.min(10000, Math.max(8, y + pointerY - startY + scroll.scrollTop - originTop));
        card.style.left = left + 'px'; card.style.top = top + 'px';
        var target = document.elementFromPoint(pointerX, pointerY);
        slot = target && target.closest('[data-batch-slot]');
        chosen = slot && actions.find(function (action) { return action.target === slot.dataset.batchSlot; });
        visual.classList.toggle('is-tilted', !!chosen && kind === 'pour');
        highlightTargets(item.id, chosen && chosen.target);
      }
      function trackEdge() {
        if (!moved) return;
        var rect = scroll.getBoundingClientRect();
        var withinY = pointerY >= rect.top && pointerY <= rect.bottom;
        var withinX = pointerX >= rect.left && pointerX <= rect.right;
        if (withinY && pointerX >= rect.left && pointerX < rect.left + 22) scroll.scrollLeft -= 9;
        else if (withinY && pointerX <= rect.right && pointerX > rect.right - 22) scroll.scrollLeft += 9;
        if (withinX && pointerY >= rect.top && pointerY < rect.top + 22) scroll.scrollTop -= 7;
        else if (withinX && pointerY <= rect.bottom && pointerY > rect.bottom - 22) scroll.scrollTop += 7;
        drawPosition(); raf = requestAnimationFrame(trackEdge);
      }
      function move(e) {
        if (e.pointerId !== event.pointerId) return;
        pointerX = e.clientX; pointerY = e.clientY;
        if (!moved && Math.hypot(pointerX - startX, pointerY - startY) < 8) return;
        if (!moved) { moved = true; card.classList.add('is-dragging'); raf = requestAnimationFrame(trackEdge); }
        drawPosition();
      }
      function cleanup() {
        cancelAnimationFrame(raf);
        card.classList.remove('is-dragging'); visual.classList.remove('is-tilted');
        card.style.left = item.x + 'px'; card.style.top = item.y + 'px';
        card.removeEventListener('pointermove', move);
        card.removeEventListener('pointerup', end);
        card.removeEventListener('pointercancel', end);
        card.removeEventListener('lostpointercapture', end);
        highlightTargets(null);
      }
      function end(e) {
        if (e.pointerId !== event.pointerId) return;
        if (moved && e.type === 'pointerup') { pointerX = e.clientX; pointerY = e.clientY; drawPosition(); }
        var left = parseFloat(card.style.left), top = parseFloat(card.style.top);
        cleanup(); gesture = null;
        if (!moved || e.type !== 'pointerup') return;
        suppressClick = true;
        if (chosen) perform(chosen);
        else if (slot) report(pending.length ? '请等这一轮观察结束。' : '请核对器材并完成这个容器的前置操作。');
        else {
          item.x = left; item.y = top; card.style.left = left + 'px'; card.style.top = top + 'px';
          bench.style.width = Math.max(parseFloat(bench.style.width), left + 200) + 'px';
          bench.style.height = Math.max(parseFloat(bench.style.height), top + 200) + 'px';
          save(); report('');
        }
      }
      gesture = { cleanup: cleanup };
      card.setPointerCapture(event.pointerId);
      card.addEventListener('pointermove', move); card.addEventListener('pointerup', end);
      card.addEventListener('pointercancel', end); card.addEventListener('lostpointercapture', end);
    };
    card.onkeydown = function (event) {
      if (event.target !== card || mode !== 'practice') return;
      if (['Enter', ' '].includes(event.key)) {
        event.preventDefault(); keyboardTool = item.id;
        highlightTargets(keyboardTool);
        var target = $('.batch-slot.is-target');
        if (target) target.focus();
        else report('请先完成对应容器的准备。');
        return;
      }
      var delta = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[event.key];
      if (!delta) return;
      event.preventDefault(); item.x = Math.min(10000, Math.max(8, item.x + delta[0])); item.y = Math.min(10000, Math.max(8, item.y + delta[1]));
      card.style.left = item.x + 'px'; card.style.top = item.y + 'px'; save();
    };
  }
  function bindBench() {
    var bench = $('#batch-bench'), scroll = $('#batch-scroll'), pan = null;
    bench.ondragover = function (e) { if (mode === 'practice') e.preventDefault(); };
    bench.ondrop = function (e) { e.preventDefault(); place(e.dataTransfer.getData('text/plain'), e.clientX, e.clientY); };
    bench.onclick = function (e) { if (suppressClick) { suppressClick = false; return; } if (e.target.closest('.batch-device,.batch-slot')) return; if (selected) place(selected, e.clientX, e.clientY); };
    bench.onkeydown = function (e) { if (e.key === 'Escape') { keyboardTool = selected = null; clearGesture(); highlightTargets(null); report('已取消当前选择。'); } else if (e.target === bench && selected && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); place(selected); } };
    bench.onpointerdown = function (e) { if (e.button !== 0 || e.isPrimary === false || e.target.closest('.batch-device,.batch-slot,button')) return; suppressClick = false; pan = { id: e.pointerId, x: e.clientX, y: e.clientY, left: scroll.scrollLeft, top: scroll.scrollTop }; bench.setPointerCapture(e.pointerId); };
    bench.onpointermove = function (e) { if (!pan || pan.id !== e.pointerId) return; var dx = e.clientX - pan.x, dy = e.clientY - pan.y; scroll.scrollLeft = pan.left - dx; scroll.scrollTop = pan.top - dy; if (Math.abs(dx) + Math.abs(dy) > 5) { suppressClick = true; bench.classList.add('is-panning'); } };
    bench.onpointerup = bench.onpointercancel = bench.onlostpointercapture = function () { pan = null; bench.classList.remove('is-panning'); };
  }
  function standard() { if (!active) return false; return safe(function () { save(); cancelPending(); clearGesture(); var reference = model().reference(task.id); mode = 'reference'; state = reference; selected = null; render(); report('正在查看只读参考；返回练习可继续原进度。'); return true; }); }
  function activate(value) {
    return safe(function () {
      var nextTask = typeof value === 'string' ? tasks().find(function (t) { return t.id === value; }) : value;
      if (!nextTask || !nextTask.stages) throw Error('未找到实验任务。');
      if (active) { save(); cancelPending(); clearGesture(); }
      task = nextTask; host = document.getElementById('batch-layout');
      if (!host) { host = document.createElement('main'); host.id = 'batch-layout'; var anchor = document.getElementById('staged-layout'); if (anchor) anchor.insertAdjacentElement('afterend', host); else document.body.appendChild(host); }
      mode = 'practice'; state = cache[task.id] || null;
      if (!state) { try { var raw = localStorage.getItem(key()); if (raw) state = model().replay(JSON.parse(raw)).state; } catch (ignore) {} }
      if (!state) state = model().initial(task.id);
      state = clone(state); practice = state; selected = keyboardTool = null; pending = []; paused = false; notice = ''; active = true;
      if (!hiddenLayouts.length) ['gas-layout', 'staged-layout'].forEach(function (id) { var node = document.getElementById(id); if (node) hiddenLayouts.push({ node: node, hidden: node.hidden }); });
      hiddenLayouts.forEach(function (entry) { entry.node.hidden = true; }); host.hidden = false; shell(); render(); return true;
    });
  }
  function deactivate() { if (!active) return; save(); cancelPending(); clearGesture(); active = false; host.hidden = true; host.innerHTML = ''; hiddenLayouts.forEach(function (entry) { entry.node.hidden = entry.hidden; }); hiddenLayouts = []; }
  function inspect() { if (!active) return { active: false }; var result = replay(); return clone({ active: true, taskId: task.id, mode: mode, current: state.current, state: state, practice: practice, stages: result.stages, selected: selected, keyboardTool: keyboardTool, paused: paused, pending: pending.length ? pending.map(function (p) { return { action: p.step.id, target: p.target, elapsed: p.elapsed, duration: p.duration }; }) : null }); }
  root.BATCH_UI = { activate: activate, deactivate: deactivate, isActive: function () { return active; }, standard: standard, inspect: inspect };
  document.addEventListener('visibilitychange', function () { if (active && document.hidden && pending.length) { paused = true; stop(); updateLive(); } });
  root.addEventListener('pagehide', function () { if (active) { if (pending.length) { paused = true; stop(); } save(); } });
})(typeof globalThis !== 'undefined' ? globalThis : this);
