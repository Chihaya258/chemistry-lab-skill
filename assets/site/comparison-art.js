/* 原创教材式线描，240 坐标系。经典 script，无外部依赖。 */
(function (root) {
  'use strict';

  var INK = '#43545d';
  var GLASS = '#fbfdfd';
  var WATER = '#e4f0f5';
  var RIM = '#91aeb9';
  var METAL = '#d7d9d8';
  var NEEDLE = '#a8432c';
  var BUBBLE_EDGE = '#315b6d';
  var CLOUD = '#daca96';
  var ELECTRODES = {
    zinc: ['#b8c1c5', '#e1e7e8'],
    copper: ['#c68d6b', '#eac1a7'],
    graphite: ['#66737b', '#929da3']
  };
  var REAGENTS = {
    thiosulfate: ['Na₂S₂O₃', '#e7f0f3'], acid: ['H₂SO₄', '#e7eff0'],
    peroxide: ['H₂O₂', '#e0edf2'], mno2: ['MnO₂', '#687176'],
    fecl3: ['FeCl₃', '#e8cb92'], cuso4: ['CuSO₄', '#aad1e8'],
    naoh: ['NaOH', '#e5eeeb'], agno3: ['AgNO₃', '#e4edf0'],
    ammonia: ['NH₃·H₂O', '#e5eff2'], glucose: ['C₆H₁₂O₆', '#e7f0f3'],
    /* 选择性必修新增试剂：其余键一律为液体试剂瓶。 */
    kscn: ['KSCN', '#eef1e6'], ironpowder: ['Fe', '#5f666b'],
    k2cr2o7: ['K₂Cr₂O₇', '#f0a04b'], h2so4: ['H₂SO₄', '#e9eff0'],
    cucl2: ['CuCl₂', '#a9d6e8'], nacl: ['NaCl', '#eaf2f4'],
    ki: ['KI', '#eef2ef'], na2s: ['Na₂S', '#e9eee6'],
    mgcl2: ['MgCl₂', '#ecf3f5'], znso4: ['ZnSO₄', '#e9f1f4'],
    phenol: ['C₆H₅OH', '#efe8d8'], bromine: ['Br₂', '#c78b4a'],
    hcl: ['HCl', '#eef2f2'], sulfur: ['S', '#e8d45c'],
    iodine: ['I₂', '#8d6fa8'], brine: ['饱和食盐水', '#eaf2f4'],
    /* 放热/吸热对照新增试剂。 */
    baoh2: ['Ba(OH)₂', '#eef2f0'], nh4cl: ['NH₄Cl', '#f4f7f5']
  };
  /* 旧试剂标签固定 15 号字；新增键按字数自适应，保证旧卡片渲染零差异。 */
  var LEGACY_REAGENTS = { thiosulfate: 1, acid: 1, peroxide: 1, mno2: 1, fecl3: 1, cuso4: 1, naoh: 1, agno3: 1, ammonia: 1, glucose: 1 };
  var SOLID_REAGENTS = { mno2: 1, ironpowder: 1, sulfur: 1, iodine: 1, baoh2: 1, nh4cl: 1 };
  function reagentFont(id, text) {
    if (own(LEGACY_REAGENTS, id)) return 15;
    return text.length > 6 ? 11 : text.length > 4 ? 13 : 15;
  }

  function own(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
  function unit(value, fallback) {
    if (value === true) return fallback;
    return typeof value === 'number' && isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  }
  function opacity(value) { return 'opacity="' + value.toFixed(3) + '"'; }
  function stroke(color, width) { return 'stroke="' + color + '" stroke-width="' + width + '"'; }
  function path(d, fill, extra) { return '<path d="' + d + '" fill="' + (fill || 'none') + '" ' + (extra || '') + '/>'; }
  function circle(x, y, radius, fill, extra) { return '<circle cx="' + x + '" cy="' + y + '" r="' + radius + '" fill="' + (fill || 'none') + '" ' + (extra || '') + '/>'; }
  function rect(x, y, width, height, fill, extra) {
    return '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" fill="' + fill + '" ' + (extra || '') + '/>';
  }
  function label(x, y, value, size) {
    return '<text x="' + x + '" y="' + y + '" fill="' + INK + '" stroke="none" text-anchor="middle" font-family="Arial,sans-serif" font-size="' + size + '">' + value + '</text>';
  }

  function metal(id) {
    var color = ELECTRODES[id];
    if (id === 'graphite') {
      return path('M80 194 L147 42 Q152 32 161 37 Q171 41 168 50 L101 203 Q96 213 88 209 Q79 206 80 194Z', color[0]) +
        path('M87 196 L153 46', null, stroke(color[1], 2.4)) + path('M147 42 Q155 50 168 50 M81 194 Q87 202 101 203');
    }
    return path('M76 184 L121 40 L168 52 L123 196Z', color[1]) +
      path('M76 184 L123 196 L127 205 L80 194Z', color[0]) +
      path('M123 196 L168 52 L172 61 L127 205Z', color[0]) +
      path('M87 176 L126 51 M119 185 L157 63 M91 184 L100 186 M95 174 L104 176', null, stroke('#f7faf9', 1.6));
  }

  /* 镁条是盘绕的细金属带：一条连续的螺旋，不是试剂瓶。 */
  function magnesiumStrip() {
    var cx = 118, cy = 146, turns = 3.15, steps = 96, points = [];
    for (var i = 0; i <= steps; i++) {
      var t = i / steps * turns * Math.PI * 2;
      var radius = 17 + (t / (Math.PI * 2)) * 9.5;
      points.push((cx + Math.cos(t) * radius).toFixed(1) + ' ' + (cy + Math.sin(t) * radius * 0.62).toFixed(1));
    }
    var spiral = 'M' + points.join(' L');
    var tail = 'M' + points[points.length - 1].replace(' ', ' ') + ' L204 96 L196 84';
    var body = path(spiral, null, stroke('#a9b5ba', 11) + ' stroke-linecap="round" stroke-linejoin="round"') +
      path(spiral, null, stroke('#e8eff1', 7) + ' stroke-linecap="round" stroke-linejoin="round"') +
      path(spiral, null, stroke('#ffffff', 2) + ' stroke-linecap="round" stroke-linejoin="round" ' + opacity(.8));
    var end2 = path(tail, null, stroke('#a9b5ba', 11) + ' stroke-linecap="round" stroke-linejoin="round"') +
      path(tail, null, stroke('#e8eff1', 7) + ' stroke-linecap="round" stroke-linejoin="round"');
    return '<g data-ca-magnesium="true">' + body + end2 +
      path('M196 90 l-6 -12', null, stroke('#8d9ba0', 2) + ' stroke-linecap="round"') +
      path('M76 190 l-7 7 M90 184 l-6 8', null, stroke('#c6d0d3', 1.4) + ' stroke-linecap="round"') +
      '</g>';
  }

  function wire() {
    return path('M46 86 C25 124 57 170 105 169 C154 169 177 130 156 104 C135 78 83 88 84 117 C86 154 148 164 192 126', null, stroke(INK, 5)) +
      path('M48 86 C31 119 60 163 106 164 C151 165 172 131 152 108 C135 86 89 93 89 117 C90 149 147 158 191 123', null, stroke('#8b9ba2', 1.3)) +
      path('M40 85 l10 -20 10 4 -5 22 -8 9Z M184 127 l17 -14 9 7 -16 16 -9 2Z', '#b08c72') +
      path('M47 85 l5 -10 M194 128 l9 -8', null, stroke('#f7e8dc', 1.5));
  }

  function dial(current, transform) {
    return '<g data-ca-meter="true"' + (transform ? ' transform="' + transform + '"' : '') + '>' +
      rect(42, 70, 156, 109, '#e1e7e8', 'rx="9"') + rect(55, 81, 130, 71, GLASS, 'rx="5"') +
      path('M75 124 Q115 62 168 117 M75 124 l7 4 M88 108 l5 5 M104 98 l3 6 M122 96 v6 M140 100 l-3 6 M156 108 l-5 5 M168 117 l-6 5') +
      label(77, 138, '0', 10) + label(158, 139, 'A', 13) +
      path(current ? 'M120 144 L151 105' : 'M120 144 L80 122', null,
        stroke(NEEDLE, 4) + ' data-ca-needle="true" data-ca-deflected="' + current + '"') +
      circle(120, 144, 4, NEEDLE, 'stroke="none"') +
      circle(84, 165, 5, '#eef2f2') + circle(156, 165, 5, '#eef2f2') +
      path('M82 165 h4 M153 165 h6 M156 162 v6') + '</g>';
  }

  function meter(state) {
    var ids = electrodes(state);
    if (state.dry !== true && !ids.some(Boolean)) return dial(state.current === true);
    return beaker({ electrodes: ids, wired: state.wired, current: state.current, fill: 0 }, true);
  }

  function electrodeId(entry) {
    var id = typeof entry === 'string' ? entry : entry && (entry.id || entry.type);
    return typeof id === 'string' && own(ELECTRODES, id) ? id : '';
  }

  function electrodes(state) {
    return Array.isArray(state.electrodes) ? state.electrodes.slice(0, 2).map(electrodeId) : [];
  }

  function bubbles(x, top, bottom, spread, capacity, state, progress) {
    var intensity = state.intensity == null ? .75 : unit(state.intensity, 1);
    if (intensity === 0 || progress === 0 || top >= bottom) return '';
    var elapsed = progress < 1 && typeof state.elapsed === 'number' && isFinite(state.elapsed) ? Math.max(0, state.elapsed) : 0;
    var positions = [[-.55,.08,4.8], [.46,.29,3.6], [-.16,.52,4.3], [.75,.71,3.1], [-.78,.89,4.5], [.31,.17,3.7], [-.25,.64,3.2], [.76,.39,4.2], [-.64,.45,3.4], [.12,.79,3.6]];
    var count = Math.min(capacity, Math.max(1, Math.round(capacity * (.12 + .88 * intensity))));
    return '<g data-ca-effect="bubbles" ' + opacity(Math.min(1, progress * 5)) + '>' + positions.slice(0, count).map(function (dot, index) {
      var cycle = (dot[1] + elapsed / (1900 - 900 * intensity + index % 3 * 95)) % 1;
      var sway = Math.sin(cycle * 2 * Math.PI + index) * .085;
      var alpha = .35 + .65 * Math.min(1, cycle * 9, (1 - cycle) * 9);
      return circle((x + spread * (dot[0] + sway)).toFixed(1), (bottom - (bottom - top) * cycle).toFixed(1), dot[2], '#f8fdff',
        stroke(BUBBLE_EDGE, 1.65) + ' ' + opacity(alpha));
    }).join('') + '</g>';
  }

  function beaker(state, dry) {
    var ids = electrodes(state);
    var current = state.current === true;
    var amount = unit(state.fill, .6);
    var level = Math.round(180 - 68 * amount);
    var body = path('M52 71 L66 82 V185 Q66 199 80 199 H160 Q174 199 174 185 V71', GLASS);
    if (amount > 0) {
      body += path('M68 ' + level + ' Q120 ' + (level + 4) + ' 172 ' + level + ' V185 Q172 197 160 197 H80 Q68 197 68 185Z', WATER, 'stroke="none" data-ca-liquid="true"') +
        path('M68 ' + level + ' Q120 ' + (level + 4) + ' 172 ' + level, null, stroke(RIM, 1.4));
    }
    var wired = (current || state.wired === true) && ids[0] && ids[1];
    if (wired) {
      body += path('M95 78 V69 Q95 64 101 64 V54 M145 78 V69 Q145 64 139 64 V54', null,
        stroke(INK, 3.2) + ' data-ca-leads="true"');
    }
    if (wired || dry) body += dial(current, 'translate(57.6 -32.4) scale(.52)');
    ids.forEach(function (id, index) {
      if (!id) return;
      var x = index === 0 ? 95 : 145;
      body += rect(x - 6, 73, 12, 100, ELECTRODES[id][0], 'rx="' + (id === 'graphite' ? 4 : 1.5) + '" data-ca-electrode="' + id + '"') +
        path('M' + (x - 3) + ' 78 V168', null, stroke(ELECTRODES[id][1], 1.4));
    });
    if (amount > 0 && state.effect === 'bubbles' && (ids[0] || ids[1])) {
      var progress = state.progress == null ? 1 : unit(state.progress, 1);
      var second = Boolean(ids[1]) && (current || !ids[0]);
      body += bubbles(second ? 152 : 101, level + 7, 169, 12, 7, state, progress);
    }
    if (state.solid === true) {
      body += '<g data-ca-solid="true">' +
        [[86, 191, 5], [100, 195, 4.2], [116, 190, 5.4], [132, 195, 4.6], [148, 191, 4.2], [110, 186, 3.6], [140, 187, 3.4]].map(function (g) {
          return path('M' + g[0] + ' ' + g[1] + ' l' + g[2] + ' -' + (g[2] + 2) + ' l' + (g[2] + 1) + ' ' + (g[2] + 1) + ' l-' + (g[2] + 1) + ' ' + (g[2] + 1) + 'Z', '#f1f5f2', stroke(RIM, 1));
        }).join('') + '</g>';
    }
    if (state.effect === 'cloudy') {
      var haze = state.progress == null ? 1 : unit(state.progress, 1);
      body += '<g data-ca-effect="cloudy" ' + opacity(.72 * haze) + '>' +
        path('M72 ' + (level + 22) + ' Q96 ' + (level + 10) + ' 120 ' + (level + 20) + ' Q144 ' + (level + 8) + ' 168 ' + (level + 22) + ' V186 Q172 197 160 197 H80 Q68 197 68 186Z', '#f2f6f4', 'stroke="none"') +
        '</g>';
    }
    return body + path('M52 71 H174 M72 97 V125 M163 96 h8 M157 112 h14 M163 128 h8 M157 144 h14 M163 160 h8 M157 176 h14');
  }

  function reservoir(kind, embedded) {
    var cold = kind === 'cold', hot = kind === 'hot';
    var water = cold ? '#d0e7f1' : hot ? '#efdfc5' : WATER;
    var back = path('M48 129 H192 V190 Q192 208 174 208 H66 Q48 208 48 190Z', GLASS) +
      path('M50 150 H190 V190 Q190 206 174 206 H66 Q50 206 50 190Z', water, 'stroke="none"');
    var front = path('M43 129 H197 M54 150 H186 M59 158 H79 M161 158 H180', null, stroke(embedded ? RIM : INK, 1.5));
    if (embedded) front = path('M43 129 H89 M151 129 H197 M54 150 H89 M151 150 H186', null, stroke(RIM, 1.5));
    if (cold) back += path('M61 149 l13 -9 12 6 -8 12 -15 -2Z M159 151 l6 -12 14 5 1 10 -12 5Z', '#eef7fa', stroke(RIM, 1.4));
    if (hot) {
      front += path('M71 118 C60 104 82 97 71 83 M168 118 C157 104 179 97 168 83', null, stroke('#ae9678', 1.8));
      if (!embedded) front += path('M119 118 C108 104 130 97 119 83', null, stroke('#ae9678', 1.8));
    }
    return { back: back, front: front };
  }

  var TUBE_BOTTOM = ' V174 A26 26 0 0 1 94 174 Z';
  function tubeInterior(y) { return 'M94 ' + y + ' H146' + TUBE_BOTTOM; }
  function deposit(color, grain, surface, progress) {
    return '<g ' + opacity(progress) + '>' +
      path('M94 174 Q100 169 109 175 Q117 168 126 174 Q139 169 146 174 A26 26 0 0 1 94 174Z', color, 'stroke="none"') +
      circle(108, 180, 2, grain, 'stroke="none"') + circle(118, 186, 3, grain, 'stroke="none"') +
      circle(130, 179, 2.5, grain, 'stroke="none"') + circle(126, 193, 1.7, surface, 'stroke="none"') + '</g>';
  }
  function testMarker() {
    return '<g data-ca-marker="true">' +
      rect(107, 141, 26, 26, '#f8faf7', 'rx="3" ' + stroke('#597079', 1.25)) +
      path('M114 148 L126 160 M126 148 L114 160', null, stroke('#263b45', 2.8)) + '</g>';
  }

  function cloud(level, progress) {
    var rise = Math.round(171 - (171 - level) * Math.min(1, progress * 1.35));
    var wave = Math.min(rise - level, 7, Math.round((1 - progress) * 10));
    return path('M94 ' + rise + ' Q102 ' + (rise - wave) + ' 113 ' + rise + ' T146 ' + rise + TUBE_BOTTOM,
      CLOUD, 'stroke="none" ' + opacity(Math.min(1, progress * 1.2))) +
      path('M98 176 Q107 169 115 177 Q127 170 142 175 Q135 196 120 197 Q104 196 98 176Z', '#ede2b9', 'stroke="none" ' + opacity(progress)) +
      circle(109, 182, 2.1, '#a18a54', 'stroke="none" ' + opacity(progress)) +
      circle(128, 188, 2.4, '#a18a54', 'stroke="none" ' + opacity(progress));
  }

  function blue(level, progress) {
    return path(tubeInterior(level), '#9bcce6', 'stroke="none" ' + opacity(progress * .65)) +
      deposit('#498eb9', '#265e82', '#a5d9ed', progress);
  }

  function brick() {
    return path('M94 174 Q97 168 103 171 L109 161 L117 169 L124 164 L132 171 L138 167 L146 174 A26 26 0 0 1 94 174Z', '#a34f34', 'stroke="none"') +
      path('M102 176 l5 -4 6 4 -5 5Z M119 183 l5 -6 7 3 -4 7Z M112 192 l6 -3 4 3 -4 4Z', '#753728', 'stroke="none"') +
      circle(106, 165, 1.7, '#753728', 'stroke="none"') +
      circle(129, 163, 2.1, '#a34f34', 'stroke="none"') +
      circle(135, 177, 1.9, '#f0a66e', 'stroke="none"');
  }

  function mirror(level, progress) {
    var edge = Math.round(174 - (174 - level) * Math.min(1, progress * 1.1));
    return '<g ' + opacity(Math.min(1, progress * 1.3)) + '>' +
      path('M94 ' + edge + ' V174 A26 26 0 0 0 146 174 V' + edge + ' H134 V174 A14 14 0 0 1 106 174 V' + edge + 'Z', '#738995', 'stroke="none"') +
      path('M99 ' + (edge + 3) + ' V174 Q99 192 114 195 M140 ' + (edge + 5) + ' V174 Q140 185 132 190', null, stroke('#fcffff', 4.3)) +
      path('M105 ' + edge + ' h-9 M144 ' + edge + ' h-9', null, stroke('#526b78', 1.5)) + '</g>';
  }

  /* ---------- 选择性必修新增现象 ---------- */
  function liquidOpacity(intensity) {
    var value = intensity == null ? 1 : unit(intensity, 1);
    return Math.max(.25, Math.min(1, .3 + .7 * value));
  }
  function puff(x, y, rx, ry, color, alpha) {
    return path('M' + (x - rx) + ' ' + y + ' Q' + (x - rx) + ' ' + (y - ry) + ' ' + x + ' ' + (y - ry) +
      ' Q' + (x + rx) + ' ' + (y - ry) + ' ' + (x + rx) + ' ' + y +
      ' Q' + (x + rx) + ' ' + (y + ry) + ' ' + x + ' ' + (y + ry) +
      ' Q' + (x - rx) + ' ' + (y + ry) + ' ' + (x - rx) + ' ' + y + 'Z', color, 'stroke="none" ' + opacity(alpha));
  }
  function diamond(x, y, half, tall, fill, extra) {
    return path('M' + x + ' ' + (y - tall) + ' L' + (x + half) + ' ' + y + ' L' + x + ' ' + (y + tall) +
      ' L' + (x - half) + ' ' + y + 'Z', fill, extra || '');
  }
  function cloudy(level, progress) {
    var alpha = Math.min(1, .35 + progress * .65);
    var dots = [[106, 158, 1.6], [118, 149, 1.3], [131, 161, 1.7], [124, 171, 1.2], [138, 152, 1.4], [110, 168, 1.1]];
    return path(tubeInterior(level), '#f2f1ea', 'stroke="none" ' + opacity(.66 * alpha)) +
      dots.map(function (dot) {
        return circle(dot[0], dot[1], dot[2], '#e6e3d5', 'stroke="none" ' + opacity(.45 * alpha));
      }).join('');
  }
  function violet(level, progress) {
    var alpha = Math.min(1, .3 + .7 * Math.min(1, progress * 1.2));
    return path(tubeInterior(level), '#8a5fa8', 'stroke="none" ' + opacity(.52 * alpha)) +
      path('M96 ' + (level + 6) + ' Q120 ' + (level + 10) + ' 144 ' + (level + 6), null,
        stroke('#6f4b8c', 1.2) + ' ' + opacity(.5 * alpha));
  }
  function iodineVapor(level, progress) {
    var reach = Math.max(0, Math.min(1, progress));
    var top = Math.round(172 - (172 - Math.max(64, level - 6)) * reach);
    var column = path('M94 ' + top + ' Q120 ' + (top - 9) + ' 146 ' + top + ' V170 A24 24 0 0 1 94 170Z',
      '#9d7cbb', 'stroke="none" ' + opacity(.22));
    var puffs = [[101, 165, 10, 7, .34], [134, 156, 11, 8, .28], [112, 141, 10, 7, .22], [136, 126, 9, 6, .16], [118, 110, 8, 5, .11], [128, 94, 7, 5, .08]];
    return column + puffs.filter(function (p) { return p[1] >= top - 6; }).map(function (p) {
      return puff(p[0], p[1], p[2], p[3], '#9d7cbb', p[4] * Math.max(.35, reach));
    }).join('');
  }
  function crystalGrain(x, y, half, tall, fill, edge) {
    return diamond(x, y, half, tall, fill, stroke(edge, 1.15) + ' data-ca-crystals="true"');
  }
  function tubeCrystals(progress, color) {
    var fill = color || '#fbfdfd';
    var grains = [[104, 172, 5.6, 6.6], [116, 180, 6.4, 7.6], [129, 173, 5.8, 7], [138, 182, 5, 5.8],
      [110, 162, 4.2, 5], [124, 164, 4.6, 5.4], [135, 159, 3.6, 4.4], [97, 181, 4.2, 4.8]];
    return '<g ' + opacity(Math.min(1, progress * 1.3)) + '>' + grains.map(function (g) {
      return crystalGrain(g[0], g[1], g[2], g[3], fill, RIM);
    }).join('') + '</g>';
  }
  function melt(level, progress) {
    var rise = Math.round(174 - (174 - Math.max(level + 6, 168)) * Math.min(1, progress * 1.15));
    return path('M94 ' + rise + ' Q120 ' + (rise + 6) + ' 146 ' + rise + TUBE_BOTTOM, '#e6c93c', 'stroke="none" ' + opacity(.9)) +
      path('M94 ' + rise + ' Q120 ' + (rise + 6) + ' 146 ' + rise, null, stroke('#b99b2f', 1.2)) +
      path('M100 ' + (rise + 9) + ' Q118 ' + (rise + 13) + ' 140 ' + (rise + 8), null, stroke('#f3e79a', 2) + ' ' + opacity(.7));
  }

  function tubeEffect(state, level, progress) {
    var effect = state.effect, art;
    if (effect === 'bubbles') return bubbles(120, level + 7, 170, 22, 10, state, progress);
    if (effect === 'brick') {
      var remainingBlue = state.previousEffect === 'blue' || state.previousEffect == null ? 1 - progress : 0;
      art = (remainingBlue ? '<g data-ca-phase="blue">' + blue(level, remainingBlue) + '</g>' : '') +
        (progress > 0 ? '<g data-ca-phase="brick" ' + opacity(Math.min(1, progress * 1.12)) + '>' + brick() + '</g>' : '');
    } else if (progress <= 0) {
      return '';
    } else if (effect === 'cloud') {
      art = cloud(level, progress);
    } else if (effect === 'blue') {
      art = blue(level, progress);
    } else if (effect === 'precipitate') {
      art = deposit('#837566', '#65594e', '#b0a592', progress);
    } else if (effect === 'mirror') {
      art = mirror(level, progress);
    } else if (effect === 'white') {
      art = deposit('#f4f7f5', '#cdd6d3', '#eef2f0', progress);
    } else if (effect === 'yellow') {
      art = deposit('#e8d05a', '#b99b2f', '#f3e79a', progress);
    } else if (effect === 'black') {
      art = deposit('#3b4145', '#22282b', '#5c6469', progress);
    } else if (effect === 'redbrown') {
      art = deposit('#a05a33', '#77391c', '#c78963', progress);
    } else if (effect === 'cloudy') {
      art = cloudy(level, progress);
    } else if (effect === 'violet') {
      art = violet(level, progress);
    } else if (effect === 'vapor') {
      art = iodineVapor(level, progress);
    } else if (effect === 'crystal') {
      art = tubeCrystals(progress, state.crystalColor);
    } else if (effect === 'melt') {
      art = melt(level, progress);
    } else if (effect === 'clear') {
      art = '';
    } else {
      return '';
    }
    return '<g data-ca-effect="' + effect + '">' + art + '</g>';
  }

  function tube(state) {
    var progress = state.progress == null ? 1 : unit(state.progress, 1);
    var effect = state.effect;
    var amount = unit(state.fill, .57);
    var waterBath = state.bath === 'cold' || state.bath === 'hot' || state.bath === 'bath' ? reservoir(state.bath, true) : null;
    var body = (waterBath ? waterBath.back : '') + path('M91 43 V174 A29 29 0 0 0 149 174 V43', GLASS);
    var liquid = typeof state.liquid === 'string' && state.liquid ? state.liquid : '';
    if (amount > 0) {
      var level = Math.round(164 - 98 * amount);
      body += path(tubeInterior(level), liquid || WATER, 'stroke="none" data-ca-liquid="true"' +
        (liquid ? ' ' + opacity(liquidOpacity(state.intensity)) : ''));
      if (state.marker === true || effect === 'cloud') body += testMarker();
      body += tubeEffect(state, level, progress) +
        path('M94 ' + level + ' Q120 ' + (level + 5) + ' 146 ' + level, null, stroke(RIM, 1.35));
    }
    body += rect(86, 38, 68, 8, GLASS, 'rx="3"') + path('M96 53 V' + (amount ? Math.round(154 - 98 * amount) : 151), null, stroke('#b9cbd1', 1.4));
    return body + (waterBath ? waterBath.front : '');
  }

  function bottle(id) {
    var reagent = REAGENTS[id];
    var solid = own(SOLID_REAGENTS, id);
    var amber = solid || id === 'agno3' || id === 'peroxide';
    var body = path('M97 61 V82 Q97 90 82 98 Q77 102 77 112 V186 Q77 197 88 197 H152 Q163 197 163 186 V112 Q163 102 158 98 Q143 90 143 82 V61Z', amber ? '#eee2cf' : GLASS);
    if (solid) {
      body += path('M79 174 L94 167 L112 170 L132 162 L161 172 V186 Q161 195 152 195 H88 Q79 195 79 186Z', reagent[1], 'stroke="none"') +
        path('M90 182 l4 -3 5 2 -3 4Z M110 186 l5 -4 5 3 -3 4Z M136 176 l5 -4 6 4 -4 4Z M147 187 l4 -3 6 3 -4 5Z', '#a6a9a5', 'stroke="none"');
    } else {
      body += path('M79 151 Q120 154 161 151 V186 Q161 195 152 195 H88 Q79 195 79 186Z', reagent[1], 'stroke="none"') +
        path('M79 151 Q120 154 161 151', null, stroke(RIM, 1.35));
    }
    return body + rect(90, 50, 60, 15, amber ? '#af9c83' : METAL, 'rx="2"') +
      path('M97 53 V61 M106 53 V61 M115 53 V61 M124 53 V61 M133 53 V61 M142 53 V61 M83 111 V129') +
      rect(86, 117, 68, 38, '#fbfcf9', 'rx="2"') + label(120, 141, reagent[0], reagentFont(id, reagent[0]));
  }

  function water() {
    return path('M68 75 L51 94 L78 111 V171 Q78 195 102 195 H140 Q164 195 164 171 V99 L179 77Z', GLASS) +
      path('M80 134 Q120 138 162 134 V171 Q162 193 140 193 H102 Q80 193 80 171Z', WATER, 'stroke="none"') +
      path('M68 75 L179 77 M80 134 Q120 138 162 134 M149 108 h11 M143 123 h17 M149 139 h11 M143 154 h17 M149 169 h11');
  }

  /* ---------- 选择性必修新增器材 ---------- */
  function burner(state) {
    var lit = state.lit === true;
    var body = path('M88 176 Q84 190 88 202 Q92 214 108 214 H132 Q148 214 152 202 Q156 190 152 176 Q144 160 132 156 H108 Q96 160 88 176Z', GLASS) +
      path('M92 196 Q120 202 148 196 V202 Q148 211 132 211 H108 Q92 211 92 202Z', '#e6eef1', 'stroke="none"') +
      path('M92 196 Q120 202 148 196', null, stroke(RIM, 1.2)) +
      path('M100 186 Q120 190 140 186 M104 174 Q120 178 136 174', null, stroke('#dbe6ea', 1.4)) +
      rect(108, 142, 24, 16, GLASS, 'stroke="' + INK + '" stroke-width="1.6"') +
      rect(102, 132, 36, 12, METAL, 'rx="2"') +
      path('M104 136 h32', null, stroke('#b9c1c0', 1.2)) +
      rect(116, 122, 8, 11, '#c9bda4', 'rx="1"') +
      path('M120 122 v-4', null, stroke('#6b6250', 2));
    if (!lit) return body + path('M120 118 q4 -6 0 -10', null, stroke('#b8a98c', 1.4));
    return body + '<g data-ca-flame="true">' +
      path('M120 64 C103 86 108 104 120 119 C132 104 137 86 120 64Z', '#f2b46a', stroke('#c98a3c', 1.5)) +
      path('M120 82 C111 94 114 106 120 115 C126 106 129 94 120 82Z', '#fdf0c4', stroke('#d9a152', 1.1)) +
      '</g>' + path('M104 120 q6 -4 12 0 M124 120 q6 -4 12 0', null, stroke('#e0c79a', 1.2));
  }

  function dish(state) {
    var amount = state.fill == null ? 0 : unit(state.fill, 1);
    var progress = state.progress == null ? 1 : unit(state.progress, 1);
    var body = path('M54 140 Q120 124 186 140 Q180 190 120 194 Q60 190 54 140Z', GLASS) +
      path('M54 140 Q120 124 186 140', null, stroke(INK, 1.6)) +
      path('M58 142 Q120 132 182 142 Q176 186 120 190 Q64 186 58 142Z', null, stroke(RIM, 1.1)) +
      path('M96 172 h10 M118 178 h12 M142 170 h9', null, stroke('#c8d8dd', 1.3)) +
      path('M56 141 Q44 139 40 127 Q52 133 63 137Z', GLASS, stroke(INK, 1.6));
    var inner = '';
    if (state.solid === true) {
      inner = path('M66 182 Q82 167 96 176 Q110 160 124 172 Q140 157 154 171 Q168 170 174 182 Q150 190 120 190 Q88 190 66 182Z', '#e8d45c', 'stroke="none"') +
        path('M80 180 l4 -2 4 2 -2 3Z M104 184 l5 -3 5 2 -3 4Z M132 182 l4 -3 5 3 -3 3Z M152 178 l4 -2 5 2 -3 3Z', '#b99b2f', 'stroke="none"');
    } else if (state.effect === 'melt') {
      var mLevel = Math.round(184 - 30 * Math.max(.12, progress));
      inner = '<g data-ca-effect="melt">' +
        path('M62 ' + mLevel + ' Q120 ' + (mLevel + 5) + ' 178 ' + mLevel + ' Q172 188 120 192 Q68 188 62 ' + mLevel + 'Z', '#e6c93c', 'stroke="none" ' + opacity(.92)) +
        path('M62 ' + mLevel + ' Q120 ' + (mLevel + 5) + ' 178 ' + mLevel, null, stroke('#b99b2f', 1.2)) +
        path('M84 ' + (mLevel + 8) + ' Q120 ' + (mLevel + 12) + ' 158 ' + (mLevel + 7), null, stroke('#f5ea9e', 2.2) + ' ' + opacity(.75)) +
        '</g>';
    } else if (state.effect === 'crystal') {
      inner = '<g data-ca-effect="crystal" ' + opacity(Math.max(.4, Math.min(1, progress))) + '>' +
        [[76, 174, 4, 5.4], [96, 181, 4.6, 6], [114, 177, 4, 5.2], [132, 182, 4.4, 5.8], [150, 175, 3.6, 4.8], [164, 180, 3.2, 4.2]].map(function (g) {
          return crystalGrain(g[0], g[1], g[2], g[3], state.crystalColor || '#e8d45c', RIM);
        }).join('') + '</g>';
    } else if (state.effect === 'vapor') {
      inner = '<g data-ca-effect="vapor" ' + opacity(Math.max(.3, progress)) + '>' +
        [[92, 168, 13, 9, .30], [132, 158, 14, 10, .26], [110, 142, 13, 9, .20], [140, 128, 11, 8, .14], [112, 112, 10, 7, .09], [130, 96, 8, 6, .06]].map(function (p) {
          return puff(p[0], p[1], p[2], p[3], '#9d7cbb', p[4]);
        }).join('') + '</g>';
    } else if (amount > 0) {
      var level = Math.round(184 - 34 * amount);
      inner = path('M60 ' + level + ' Q120 ' + (level + 5) + ' 180 ' + level + ' Q174 188 120 192 Q66 188 60 ' + level + 'Z',
        typeof state.liquid === 'string' && state.liquid ? state.liquid : WATER, 'stroke="none" data-ca-liquid="true"') +
        path('M60 ' + level + ' Q120 ' + (level + 5) + ' 180 ' + level, null, stroke(RIM, 1.2));
    }
    return body + inner;
  }

  function watchglass(state) {
    /* 教材常见的斜视画法：皿沿为扁椭圆，内壁向下凹，故水膜/晶体都落在椭圆内偏上处。 */
    var rim = path('M42 148 A78 15 0 1 0 198 148 A78 15 0 1 0 42 148Z', GLASS, stroke(INK, 1.6));
    var inner = path('M60 148 A60 10.5 0 1 0 180 148 A60 10.5 0 1 0 60 148Z', null, stroke(RIM, 1.1));
    var shine = path('M66 141 Q120 132 174 141', null, stroke('#dceef4', 1.8) + ' ' + opacity(.85));
    var body = rim + inner + shine;
    if (state.cool === true) {
      body += path('M60 148 A60 10.5 0 0 0 180 148 Q120 139 60 148Z', '#d9ecf4', 'stroke="none" ' + opacity(.6)) +
        path('M60 148 A60 10.5 0 0 0 180 148 Q120 139 60 148Z', null, stroke('#a8cfe0', 1) + ' ' + opacity(.85)) +
        circle(94, 151, 2.3, '#f4fbfd', stroke('#a8cfe0', 1)) +
        circle(121, 154, 2.7, '#f4fbfd', stroke('#a8cfe0', 1)) +
        circle(147, 150, 2.1, '#f4fbfd', stroke('#a8cfe0', 1)) +
        circle(109, 152, 1.7, '#f4fbfd', stroke('#a8cfe0', 1));
    }
    if (state.effect === 'crystal') {
      body += '<g data-ca-effect="crystal">' +
        [[92, 151, 4.4, 5.6], [110, 154, 4.8, 6], [128, 154, 4.2, 5.4], [146, 150, 4.6, 5.8], [119, 148, 3.4, 4.4]].map(function (g) {
          return crystalGrain(g[0], g[1], g[2], g[3], state.crystalColor || '#fbfdfd', RIM);
        }).join('') + '</g>';
    } else if (state.effect === 'vapor') {
      body += '<g data-ca-effect="vapor" ' + opacity(.55) + '>' +
        [[92, 136, 12, 8, .26], [130, 128, 13, 9, .2], [110, 114, 11, 7, .12]].map(function (p) {
          return puff(p[0], p[1], p[2], p[3], '#9d7cbb', p[4]);
        }).join('') + '</g>';
    }
    return body;
  }

  /* ---------- 放热/吸热对照新增器材 ---------- */
  /* 温度计读数只表示方向（升高/降低/与室温相近），不给具体数值。 */
  function thermometer(state) {
    var trend = state.trend === 'up' || state.trend === 'down' ? state.trend : 'steady';
    var top = trend === 'up' ? 78 : trend === 'down' ? 150 : 114;
    var body = circle(120, 194, 15, '#c9422f', stroke(INK, 1.7)) +
      rect(114, 46, 12, 148, GLASS, 'stroke="' + INK + '" stroke-width="1.7" rx="6"') +
      path('M120 ' + top + ' V192', null, stroke('#c9422f', 6)) +
      path('M126 62 h8 M126 78 h8 M126 94 h8 M126 110 h8 M126 126 h8 M126 142 h8 M126 158 h8', null, stroke(RIM, 1.1)) +
      path('M136 60 V42', null, stroke(RIM, 1.2)) + circle(136, 39, 3.4, null, stroke(RIM, 1.2));
    var mark = trend === 'up'
      ? path('M172 96 V62 M164 72 L172 60 L180 72', null, stroke('#c9422f', 2.4))
      : trend === 'down'
        ? path('M172 96 V130 M164 120 L172 132 L180 120', null, stroke('#2f6f93', 2.4))
        : path('M164 96 h16', null, stroke(RIM, 2.2));
    return '<g data-ca-thermo="true" data-ca-trend="' + trend + '">' + body + mark + '</g>';
  }

  function rod(state) {
    var moving = state.moving === true;
    return path('M62 202 L158 46', null, stroke('#eef4f6', 7)) +
      path('M62 202 L158 46', null, stroke(RIM, 1.5)) +
      circle(158, 46, 5.5, GLASS, stroke(INK, 1.6)) +
      (moving ? path('M74 168 q-14 -6 -22 -14 M92 146 q-16 -4 -26 -12', null, stroke('#9fbcc6', 1.6)) : '');
  }

  /* 滴水的木片：吸热后木片与烧杯间的水结冰，画霜纹与冰层。 */
  function wood(state) {
    var frozen = state.frozen === true;
    var body = path('M40 168 H200 V196 Q200 204 190 204 H50 Q40 204 40 196Z', '#d8c3a3', stroke(INK, 1.6)) +
      path('M40 168 H200', null, stroke('#a98f6c', 1.4)) +
      path('M56 178 H184 M64 188 H176', null, stroke('#c4ad8c', 1.2));
    if (!frozen) {
      body += circle(96, 164, 4.4, '#cfe6ef', stroke('#8fb9c9', 1.1)) +
        circle(124, 161, 3.4, '#cfe6ef', stroke('#8fb9c9', 1.1)) +
        circle(150, 165, 2.8, '#cfe6ef', stroke('#8fb9c9', 1.1));
      return body;
    }
    return body + '<g data-ca-frozen="true">' +
      path('M40 168 H200 V152 H40Z', '#e6f4f8', stroke('#8fb9c9', 1.3)) +
      path('M52 160 h26 l-8 -8 M104 158 l14 -8 -6 10 M150 160 l18 -9' , null, stroke('#bfe0ea', 1.6)) +
      path('M72 150 l6 -6 M120 149 l7 -5 M168 150 l6 -6', null, stroke('#9dc9d8', 1.4)) +
      '</g>';
  }

  /* 倒 U 玻璃管：lx/rx 为两腿中心，top 为横管顶，bottom 为开口端。 */
  function uTube(lx, rx, top, bottom, showAgar) {
    var w = 7, bend = 16, inner = 8;
    var shell = path('M' + (lx - w) + ' ' + bottom + ' V' + (top + bend) +
      ' Q' + (lx - w) + ' ' + top + ' ' + (lx - w + bend) + ' ' + top +
      ' H' + (rx + w - bend) + ' Q' + (rx + w) + ' ' + top + ' ' + (rx + w) + ' ' + (top + bend) +
      ' V' + bottom + ' H' + (rx - w) + ' V' + (top + bend) +
      ' Q' + (rx - w) + ' ' + (top + inner) + ' ' + (rx - w - inner) + ' ' + (top + inner) +
      ' H' + (lx + w + inner) + ' Q' + (lx + w) + ' ' + (top + inner) + ' ' + (lx + w) + ' ' + (top + bend) +
      ' V' + bottom + 'Z', GLASS, stroke(INK, 1.7));
    var agar = '';
    if (showAgar) {
      var surface = top + bend + 4, foot = bottom - 13;
      agar = path('M' + (lx + w) + ' ' + foot + ' V' + surface +
        ' Q' + (lx + w) + ' ' + (top + inner) + ' ' + (lx + w + inner) + ' ' + (top + inner) +
        ' H' + (rx - w - inner) + ' Q' + (rx - w) + ' ' + (top + inner) + ' ' + (rx - w) + ' ' + surface +
        ' V' + foot + 'Z', '#e7eee2', 'stroke="none" ' + opacity(.95)) +
        path('M' + (lx + w + 2) + ' ' + surface + ' Q' + lx + ' ' + (surface + 3) + ' ' + (lx + w + 12) + ' ' + surface +
          ' M' + (rx - w - 12) + ' ' + surface + ' Q' + rx + ' ' + (surface + 3) + ' ' + (rx - w - 2) + ' ' + surface,
          null, stroke('#c3d0be', 1.1)) +
        circle(lx + 2, surface + 14, 1.5, '#f6faf3', 'stroke="none"') + circle(rx - 3, surface + 26, 1.3, '#f6faf3', 'stroke="none"');
    }
    return shell + agar +
      rect(lx - w, bottom - 12, 2 * w, 12, '#f6f3e7', 'rx="3" ' + stroke('#c9c3b0', 1)) +
      rect(rx - w, bottom - 12, 2 * w, 12, '#f6f3e7', 'rx="3" ' + stroke('#c9c3b0', 1));
  }

  function saltbridge() {
    return '<g data-ca-bridge="true" data-ca-bridged="true">' + uTube(104, 136, 58, 200, true) + '</g>';
  }

  function cellVessel(x, level, tint) {
    var body = path('M' + x + ' 102 L' + (x + 12) + ' 112 V180 Q' + (x + 12) + ' 196 ' + (x + 26) + ' 196 H' + (x + 42) +
      ' Q' + (x + 56) + ' 196 ' + (x + 56) + ' 180 V112 L' + (x + 68) + ' 102', GLASS);
    if (level > 0) {
      var y = Math.round(188 - 66 * level);
      body += path('M' + (x + 14) + ' ' + y + ' Q' + (x + 34) + ' ' + (y + 4) + ' ' + (x + 54) + ' ' + y +
        ' V180 Q' + (x + 54) + ' 194 ' + (x + 42) + ' 194 H' + (x + 26) + ' Q' + (x + 14) + ' 194 ' + (x + 14) + ' 180Z',
        tint, 'stroke="none" data-ca-liquid="true"') +
        path('M' + (x + 14) + ' ' + y + ' Q' + (x + 34) + ' ' + (y + 4) + ' ' + (x + 54) + ' ' + y, null, stroke(RIM, 1.3));
    }
    return body + path('M' + x + ' 102 H' + (x + 68));
  }

  function cellStick(x, id) {
    if (!id) return '';
    var pair = ELECTRODES[id];
    return rect(x - 5, 94, 10, 78, pair[0], 'rx="' + (id === 'graphite' ? 3 : 1.2) + '" data-ca-electrode="' + id + '"') +
      path('M' + (x - 2.5) + ' 99 V168', null, stroke(pair[1], 1.3));
  }

  function cell(state) {
    var ids = electrodes(state);
    var left = unit(state.left, 0), right = unit(state.right, 0);
    var bridged = state.bridged === true, wired = state.wired === true;
    var body = cellVessel(28, left, REAGENTS.znso4[1]) + cellVessel(144, right, REAGENTS.cuso4[1]) +
      cellStick(58, ids[0]) + cellStick(182, ids[1]);
    /* 盐桥与导线始终输出带 data 钩子的分组；data-ca-bridged / data-ca-wired 记录真实状态。 */
    body += '<g data-ca-bridge="true" data-ca-bridged="' + bridged + '">' +
      (bridged ? uTube(70, 170, 92, 166, true) : '') + '</g>';
    body += '<g data-ca-leads="true" data-ca-wired="' + wired + '">' +
      (wired ? path('M58 94 V78 H105 V70 M182 94 V78 H135 V70', null, stroke(INK, 3.2)) : '') + '</g>';
    /* 未接线时不画电流表，但仍保留 needle/deflected 钩子（空组，无可见图形）。 */
    body += wired
      ? dial(state.current === true, 'translate(69.6 0) scale(.42)')
      : '<g data-ca-needle="true" data-ca-deflected="false"></g>';
    return body;
  }


  var painters = {
    meter: meter, beaker: beaker, tube: tube, wire: wire, water: water,
    burner: burner, dish: dish, watchglass: watchglass, saltbridge: saltbridge, cell: cell,
    thermometer: thermometer, rod: rod, wood: wood
  };
  Object.keys(ELECTRODES).forEach(function (id) { painters[id] = function () { return metal(id); }; });
  Object.keys(REAGENTS).forEach(function (id) { painters[id] = function () { return bottle(id); }; });
  painters.magnesium = magnesiumStrip;
  ['cold', 'hot', 'bath'].forEach(function (id) {
    painters[id] = function () { var art = reservoir(id, false); return art.back + art.front; };
  });

  // The caller supplies observation progress and elapsed milliseconds; a finished observation is static.
  function draw(id, state) {
    var key = typeof id === 'string' && own(painters, id) ? id : 'unknown';
    var body = key === 'unknown' ? '' : painters[key](state || {});
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240" aria-hidden="true" data-ca-art="' + key + '">' +
      '<g fill="none" stroke="' + INK + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + body + '</g></svg>';
  }
  root.COMPARISON_ART = { draw: draw };
}(globalThis));
