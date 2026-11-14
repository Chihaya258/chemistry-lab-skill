/* 现象演示播放器
 * - 只负责"按顺序播放"，化学内容全部来自 data/*-phenomena.js。
 * - 通过 handlers 把"当前该高亮哪台装置、该说什么"交给 app.js 去画。
 * - 支持暂停/继续/重播；页面隐藏时自动暂停，避免回来发现已经播完。
 */
(function (root) {
  'use strict';

  /* 把现象脚本的每一步映射到实验台上真实存在的装置实例。
   * 同一个类别有多台装置时（例如除杂有两级），按气流顺序依次占用，不重复使用。 */
  function buildPlan(order, byId, steps) {
    /* 每台实例一段，支持同类多个模块与固体干燥替代项。 */
    return (order || []).map(function (id) {
      var d = byId[id];
      if (!d) return null;
      var template = (steps || []).find(function (s) { return s.role === d.def.role; });
      if (!template) template = (steps || []).find(function (s) { return s.category === d.category; });
      if (!template) return null;
      var step = Object.assign({}, template);
      if (template.animationByDef && template.animationByDef[d.def.defId]) step.animation = template.animationByDef[d.def.defId];
      if (d.def.defId === 'p-cacl2') step.narration = '气体通过无水氯化钙干燥管，水蒸气被吸收。这里是固体干燥剂，没有液体鼓泡。';
      return { step: step, instanceId: id };
    }).filter(Boolean);
  }

  function create(plan, handlers) {
    var i = 0;
    var elapsed = 0;
    var lastTs = 0;
    var raf = null;
    var phase = 'idle'; // idle | playing | paused | done

    function emit() {
      var cur = plan[i];
      if (!cur) return;
      if (handlers.onStep) {
        handlers.onStep({
          index: i,
          total: plan.length,
          step: cur.step,
          instanceId: cur.instanceId
        });
      }
      if (handlers.onProgress) handlers.onProgress(0, cur.step);
    }

    function loop(ts) {
      if (phase !== 'playing') return;
      if (!lastTs) lastTs = ts;
      elapsed += ts - lastTs;
      lastTs = ts;

      var cur = plan[i];
      if (!cur) { finish(); return; }

      if (handlers.onProgress) {
        handlers.onProgress(Math.min(1, elapsed / cur.step.ms), cur.step);
      }
      if (elapsed >= cur.step.ms) {
        elapsed = 0;
        i++;
        if (i >= plan.length) { finish(); return; }
        emit();
      }
      raf = root.requestAnimationFrame(loop);
    }

    function finish() {
      phase = 'done';
      if (raf) root.cancelAnimationFrame(raf);
      raf = null;
      if (handlers.onEnd) handlers.onEnd();
    }

    function cancel() {
      if (raf) root.cancelAnimationFrame(raf);
      raf = null;
    }

    return {
      play: function () {
        cancel();
        phase = 'playing';
        i = 0;
        elapsed = 0;
        lastTs = 0;
        emit();
        raf = root.requestAnimationFrame(loop);
        return phase;
      },
      pause: function () {
        if (phase !== 'playing') return phase;
        phase = 'paused';
        cancel();
        if (handlers.onPause) handlers.onPause();
        return phase;
      },
      resume: function () {
        if (phase !== 'paused') return phase;
        phase = 'playing';
        lastTs = 0;
        raf = root.requestAnimationFrame(loop);
        if (handlers.onResume) handlers.onResume();
        return phase;
      },
      stop: function () {
        cancel();
        phase = 'idle';
        i = 0;
        elapsed = 0;
        lastTs = 0;
        if (handlers.onStop) handlers.onStop();
        return phase;
      },
      replay: function () { return this.play(); },
      getPhase: function () { return phase; },
      getIndex: function () { return i; },
      getPlan: function () { return plan; }
    };
  }

  root.GAS_DEMO = {
    buildPlan: buildPlan,
    create: create
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
