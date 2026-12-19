/* O LEVEL MASTERY — interactive widgets for the rebuilt lesson system.
   Loaded before app.js. Every widget is driven by the lessJSON preset
   (step.widget / step.preset / step.widgetConfig) and exposes stable
   data-widget / data-widget-input / data-widget-readout hooks. */
(() => {
  'use strict';

  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
  const num = (value, fallback = 0) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const round = (value, dp = 1) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return '0';
    return String(Number(n.toFixed(dp)));
  };
  const int = value => String(Math.round(num(value)));
  const mergeCfg = (step, defaults) => ({
    ...defaults,
    ...(step && step.widgetConfig && typeof step.widgetConfig === 'object' ? step.widgetConfig : {}),
  });
  const svg = (label, body, w = 360, h = 220) => `<svg class="widget-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" data-widget-svg>${body}</svg>`;
  const fmtNum = value => {
    const n = Number(value);
    if (!Number.isFinite(n)) return '0';
    if (Math.abs(n) >= 10000) return n.toExponential(2).replace('e+', ' × 10^');
    return String(Number(n.toPrecision(4)));
  };

  function slider(o) {
    const value = clamp(num(o.value, o.min), o.min, o.max);
    const unit = o.unit ? ` <span class="widget-unit">${esc(o.unit)}</span>` : '';
    return `<label class="widget-slider" data-control="${esc(o.name)}">
      <span>${esc(o.label)}${unit}: <b data-widget-value="${esc(o.name)}">${esc(fmtNum(value))}${o.unit ? ` ${esc(o.unit)}` : ''}</b></span>
      <input type="range" name="${esc(o.name)}" min="${o.min}" max="${o.max}" step="${o.step == null ? 1 : o.step}" value="${value}" data-widget-input aria-label="${esc(o.label)}">
    </label>`;
  }

  function selectInput(o) {
    return `<label class="widget-select" data-control="${esc(o.name)}"><span>${esc(o.label)}</span>
      <select name="${esc(o.name)}" data-widget-input>${o.options.map(opt => {
        const value = Array.isArray(opt) ? opt[0] : opt;
        const label = Array.isArray(opt) ? opt[1] : opt;
        return `<option value="${esc(value)}" ${String(value) === String(o.value) ? 'selected' : ''}>${esc(label)}</option>`;
      }).join('')}</select></label>`;
  }

  function checkboxInput(o) {
    return `<label class="widget-check"><input type="checkbox" name="${esc(o.name)}" data-widget-input ${o.value ? 'checked' : ''}><span>${esc(o.label)}</span></label>`;
  }

  function wire(root, update) {
    let ticks = 0;
    const run = () => {
      const values = {};
      root.querySelectorAll('[data-widget-input]').forEach(el => {
        if (el.type === 'checkbox') values[el.name] = el.checked;
        else if (el.type === 'range' || el.type === 'number') values[el.name] = Number(el.value);
        else values[el.name] = el.value;
      });
      update(values);
      ticks += 1;
      root.dataset.widgetTick = String(ticks);
    };
    root.querySelectorAll('[data-widget-input]').forEach(el => {
      el.addEventListener('input', run);
      el.addEventListener('change', run);
    });
    run();
    return run;
  }

  function setBadge(root, name, value, unit = '') {
    const el = root.querySelector(`[data-widget-value="${name}"]`);
    if (el) el.textContent = `${fmtNum(value)}${unit ? ` ${unit}` : ''}`;
  }

  function readout(root, html) {
    const el = root.querySelector('[data-widget-readout]');
    if (el) el.innerHTML = html;
  }

  /* ------------------------------------------------------------------ */
  /* 1. graphLab — motion graphs and Hooke's law                         */
  /* ------------------------------------------------------------------ */
  const graphLab = {
    render(step) {
      const preset = step.preset || 'motion';
      if (preset === 'hooke') {
        const cfg = mergeCfg(step, { k: 50, limit: 0.3 });
        const limit = clamp(num(cfg.limit, 0.3), 0.05, 0.5);
        const k = clamp(num(cfg.k, 50), 10, 300);
        const xMax = Math.max(0.5, Number((limit * 1.8).toFixed(2)));
        const x0 = Math.min(limit * 0.6, xMax);
        return `<div class="widget" data-widget="graphLab">
          <div class="widget-head"><span class="widget-title">Force–extension graph · spring constant ${esc(fmtNum(k))} N/m</span>
            <span class="tiny muted">limit of proportionality ${esc(round(limit, 2))} m</span></div>
          <div class="widget-stage">${svg('Force against extension graph', `
            <g stroke="currentColor" opacity=".16">
              <line x1="46" y1="20" x2="46" y2="186"/><line x1="46" y1="186" x2="340" y2="186"/>
              <line x1="46" y1="110" x2="340" y2="110" stroke-dasharray="2 5"/>
            </g>
            <line data-g-limit-line x1="46" y1="20" x2="46" y2="186" stroke="#b45309" stroke-width="1.5" stroke-dasharray="5 4" opacity=".7"/>
            <path data-g-path fill="none" stroke="var(--accent, #b45309)" stroke-width="3" stroke-linejoin="round"/>
            <path data-g-elastic fill="none" stroke="#0f766e" stroke-width="1.5" stroke-dasharray="3 4" opacity=".65"/>
            <circle data-g-dot r="5" fill="var(--accent, #b45309)"/>
            <text x="50" y="14" font-size="10" fill="currentColor" opacity=".65">Force / N</text>
            <text x="300" y="204" font-size="10" fill="currentColor" opacity=".65" text-anchor="end">Extension / m</text>
            <text data-g-limit-label x="60" y="32" font-size="10" fill="#b45309">limit</text>
          `)}</div>
          <div class="widget-sliders">${slider({ name: 'x', label: 'Extension', min: 0, max: xMax, step: 0.01, value: x0, unit: 'm' })}</div>
          <p class="widget-readout" data-widget-readout></p>
        </div>`;
      }
      const cfg = mergeCfg(step, { graph: 'dt', variant: 1 });
      const graph = cfg.graph === 'vt' ? 'vt' : 'dt';
      const variant = num(cfg.variant, 1) === 2 ? 2 : 1;
      const tMax = 8;
      return `<div class="widget" data-widget="graphLab">
        <div class="widget-head">
          <div class="segmented" role="group" aria-label="Graph type">
            <button class="seg-btn${graph === 'dt' ? ' active' : ''}" type="button" data-graph-tab="dt">Distance–time</button>
            <button class="seg-btn${graph === 'vt' ? ' active' : ''}" type="button" data-graph-tab="vt">Velocity–time</button>
          </div>
          <span class="tiny muted" data-g-caption></span>
        </div>
        <div class="widget-stage">${svg('Motion graph', `
          <g stroke="currentColor" opacity=".16">
            <line x1="46" y1="20" x2="46" y2="186"/><line x1="46" y1="186" x2="340" y2="186"/>
            ${[1, 2, 3, 4, 5].filter(i => i * 38 <= 166).map(i => `<line x1="46" y1="${186 - i * 38}" x2="340" y2="${186 - i * 38}"/>`).join('')}
            ${[1, 2, 3, 4, 5, 6, 7].map(i => `<line x1="${46 + i * 294 / 8}" y1="20" x2="${46 + i * 294 / 8}" y2="186"/>`).join('')}
          </g>
          <g data-g-line stroke="var(--accent, #b45309)" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"></g>
          <circle data-g-dot r="5" fill="var(--accent, #b45309)"/>
          <text x="50" y="14" font-size="10" fill="currentColor" opacity=".65" data-g-ylabel>Distance / m</text>
          <text x="304" y="204" font-size="10" fill="currentColor" opacity=".65" text-anchor="end">Time / s</text>
          <text x="338" y="202" font-size="9" fill="currentColor" opacity=".5" text-anchor="end">8</text>
          <text x="42" y="190" font-size="9" fill="currentColor" opacity=".5" text-anchor="end">0</text>
        `)}</div>
        <div class="widget-sliders">${slider({ name: 't', label: 'Time', min: 0, max: tMax, step: 0.1, value: 0, unit: 's' })}</div>
        <p class="widget-readout" data-widget-readout></p>
      </div>`;
    },
    mount(root, step) {
      const preset = step.preset || 'motion';
      if (preset === 'hooke') {
        const cfg = mergeCfg(step, { k: 50, limit: 0.3 });
        const limit = clamp(num(cfg.limit, 0.3), 0.05, 0.5);
        const k = clamp(num(cfg.k, 50), 10, 300);
        const xMax = Math.max(0.5, Number((limit * 1.8).toFixed(2)));
        const path = root.querySelector('[data-g-path]');
        const elastic = root.querySelector('[data-g-elastic]');
        const dot = root.querySelector('[data-g-dot]');
        const limitLine = root.querySelector('[data-g-limit-line]');
        const limitLabel = root.querySelector('[data-g-limit-label]');
        const forceAt = x => (x <= limit ? k * x : k * limit + 0.42 * k * (x - limit));
        const yMax = Math.max(forceAt(xMax), k * limit * 1.2, 1);
        const xPx = x => 46 + (x / xMax) * 294;
        const yPx = f => 186 - (f / yMax) * 160;
        const limX = xPx(limit);
        limitLine.setAttribute('x1', limX.toFixed(1));
        limitLine.setAttribute('x2', limX.toFixed(1));
        limitLabel.setAttribute('x', Math.min(limX + 6, 285).toFixed(1));
        limitLabel.textContent = `limit ${round(limit, 2)} m`;
        let elasticPath = '';
        for (let i = 0; i <= 30; i += 1) {
          const x = (limit / 30) * i;
          elasticPath += `${i ? 'L' : 'M'}${xPx(x).toFixed(1)} ${yPx(k * x).toFixed(1)}`;
        }
        elastic.setAttribute('d', elasticPath);
        wire(root, values => {
          const x = clamp(num(values.x, 0), 0, xMax);
          setBadge(root, 'x', x, 'm');
          let pathD = '';
          for (let i = 0; i <= 90; i += 1) {
            const xx = (xMax / 90) * i;
            const f = forceAt(xx);
            const cmd = i === 0 ? 'M' : 'L';
            if (Math.abs(xx - limit) < xMax / 180 && i > 0) {
              const f0 = forceAt(Math.max(0, limit - 0.0001));
              pathD += `L${xPx(limit).toFixed(1)} ${yPx(f0).toFixed(1)}`;
            }
            pathD += `${cmd}${xPx(xx).toFixed(1)} ${yPx(f).toFixed(1)}`;
          }
          path.setAttribute('d', pathD);
          const f = forceAt(x);
          dot.setAttribute('cx', xPx(x).toFixed(1));
          dot.setAttribute('cy', yPx(f).toFixed(1));
          const inLinear = x <= limit + 1e-9;
          readout(root, inLinear
            ? `F = kx = ${esc(fmtNum(k))} × ${esc(round(x, 2))} = <b>${esc(round(f, 1))} N</b>. Still in the straight-line region: <b>elastic</b>.`
            : `Past the limit of proportionality (${esc(round(limit, 2))} m): the graph curves, so extension is no longer proportional to force. Material is becoming <b>plastic</b> and will not return. Model force <b>${esc(round(f, 1))} N</b>.`);
        });
        return;
      }
      const cfg = mergeCfg(step, { graph: 'dt', variant: 1 });
      const variant = num(cfg.variant, 1) === 2 ? 2 : 1;
      const DATASETS = {
        dt1: [[0, 0, 2, 4], [2, 4, 6, 4], [6, 4, 8, 10]],
        dt2: [[0, 0, 1, 2], [1, 2, 3, 2], [3, 2, 5, 6], [5, 6, 8, 10]],
        vt1: [[0, 0, 2, 2], [2, 2, 4, 2], [4, 2, 6, 6], [6, 6, 8, 6]],
        vt2: [[0, 0, 1, 3], [1, 3, 3, 3], [3, 3, 5, 9], [5, 9, 8, 9]],
      };
      let mode = cfg.graph === 'vt' ? 'vt' : 'dt';
      const line = root.querySelector('[data-g-line]');
      const dot = root.querySelector('[data-g-dot]');
      const caption = root.querySelector('[data-g-caption]');
      const yLabel = root.querySelector('[data-g-ylabel]');
      const x = t => 46 + (t / 8) * 294;
      const y = v => 186 - clamp(v, 0, 10) / 10 * 166 * 0.965;
      const segsFor = () => DATASETS[`${mode}${variant}`];
      const valueAt = (segs, t) => {
        for (const s of segs) {
          if (t >= s[0] && t <= s[2]) {
            const k = (t - s[0]) / (s[2] - s[0] || 1);
            return s[1] + (s[3] - s[1]) * k;
          }
        }
        return segs[segs.length - 1][3];
      };
      const areaAt = (segs, t) => {
        let total = 0;
        for (const s of segs) {
          const end = Math.min(t, s[2]);
          if (end <= s[0]) break;
          const k = (end - s[0]) / (s[2] - s[0] || 1);
          const v = s[1] + (s[3] - s[1]) * k;
          total += (s[1] + v) / 2 * (end - s[0]);
        }
        return total;
      };
      const gradientAt = (segs, t) => {
        for (const s of segs) {
          if (t >= s[0] && t <= s[2]) return (s[3] - s[1]) / (s[2] - s[0] || 1);
        }
        return 0;
      };
      let drawValues = null;
      function draw(values) {
        const segs = segsFor();
        line.innerHTML = segs.map(s => `<line x1="${x(s[0]).toFixed(1)}" y1="${y(s[1]).toFixed(1)}" x2="${x(s[2]).toFixed(1)}" y2="${y(s[3]).toFixed(1)}"/>`).join('');
        yLabel.textContent = mode === 'dt' ? 'Distance / m' : 'Velocity / m/s';
        caption.textContent = mode === 'dt' ? 'gradient = speed' : 'gradient = acceleration · area = distance';
        root.querySelectorAll('[data-graph-tab]').forEach(btn => btn.classList.toggle('active', btn.dataset.graphTab === mode));
        if (!values) return;
        const t = clamp(num(values.t, 0), 0, 8);
        setBadge(root, 't', t, 's');
        const v = valueAt(segs, t);
        dot.setAttribute('cx', x(t).toFixed(1));
        dot.setAttribute('cy', y(v).toFixed(1));
        const slope = gradientAt(segs, t);
        if (mode === 'dt') {
          readout(root, `At t = <b>${round(t, 1)} s</b>: distance = <b>${round(v, 1)} m</b> · gradient = speed = <b>${round(slope, 1)} m/s</b>${Math.abs(slope) < 0.05 ? ' · <b>stationary</b>' : ''}`);
        } else {
          readout(root, `At t = <b>${round(t, 1)} s</b>: velocity = <b>${round(v, 1)} m/s</b> · gradient = acceleration = <b>${round(slope, 1)} m/s²</b> · area so far = <b>${round(areaAt(segs, t), 1)} m</b>`);
        }
      }
      root.querySelectorAll('[data-graph-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
          mode = btn.dataset.graphTab;
          draw(drawValues);
        });
      });
      const run = wire(root, values => {
        drawValues = values;
        draw(values);
      });
    },
  };

  /* ------------------------------------------------------------------ */
  /* 2. osmosisLab — water potential and cell state                      */
  /* ------------------------------------------------------------------ */
  const osmosisLab = {
    render(step) {
      const cfg = mergeCfg(step, { outside: 0.5 });
      return `<div class="widget" data-widget="osmosisLab">
        <div class="widget-head"><span class="widget-title">Water potential across a partially permeable membrane</span>
          <span class="tiny muted">cell sap ≈ 0.35 mol/dm³</span></div>
        <div class="widget-stage">${svg('Osmosis in a plant cell', `
          <rect x="74" y="28" width="212" height="164" rx="20" fill="none" stroke="currentColor" opacity=".45" stroke-width="3"/>
          <rect x="86" y="40" width="188" height="140" rx="16" fill="none" stroke="currentColor" opacity=".28" stroke-width="2"/>
          <circle data-os-vacuole cx="180" cy="110" r="40" fill="var(--accent, #b45309)" opacity=".22" stroke="var(--accent, #b45309)" stroke-width="2"/>
          <g data-os-arrows stroke="#0f766e" stroke-width="3" fill="none" stroke-linecap="round"></g>
          <text x="180" y="210" text-anchor="middle" font-size="10" fill="currentColor" opacity=".55">outside solution ↔ cell</text>
          <text x="180" y="112" text-anchor="middle" font-size="10" fill="currentColor" opacity=".6" data-os-label>cell</text>
        `)}</div>
        <div class="widget-sliders">${slider({ name: 'outside', label: 'Solute concentration outside', min: 0, max: 2, step: 0.05, value: cfg.outside, unit: 'mol/dm³' })}</div>
        <p class="widget-readout" data-widget-readout></p>
      </div>`;
    },
    mount(root) {
      const vacuole = root.querySelector('[data-os-vacuole]');
      const arrows = root.querySelector('[data-os-arrows]');
      const label = root.querySelector('[data-os-label]');
      const INSIDE = 0.35;
      wire(root, values => {
        const outside = clamp(num(values.outside, 0.5), 0, 2);
        setBadge(root, 'outside', outside, 'mol/dm³');
        const diff = outside - INSIDE;
        const dir = Math.abs(diff) < 0.04 ? 0 : diff < 0 ? 1 : -1;
        const arrowsHtml = [];
        const strength = Math.min(1, Math.abs(diff) / 0.9);
        const len = 16 + strength * 34;
        for (let i = 0; i < 5; i += 1) {
          const y = 58 + i * 26;
          if (dir === 1) {
            const x1 = 40;
            arrowsHtml.push(`<line x1="${x1}" y1="${y}" x2="${x1 + len}" y2="${y}"/><path d="M${x1 + len - 7} ${y - 5} l7 5 l-7 5"/>`);
          } else if (dir === -1) {
            const x2 = 320;
            arrowsHtml.push(`<line x1="${x2}" y1="${y}" x2="${x2 - len}" y2="${y}"/><path d="M${x2 - len + 7} ${y - 5} l-7 5 l7 5"/>`);
          }
        }
        arrows.innerHTML = arrowsHtml.join('');
        const r = dir === 1 ? 54 : dir === -1 ? (outside > 0.8 ? 22 : 30) : 40;
        vacuole.setAttribute('r', r);
        const pct = Math.round((outside / 2) * 100);
        if (dir === 1) {
          label.textContent = 'turgid';
          readout(root, `Outside is <b>dilute</b> (${esc(round(outside, 2))} mol/dm³, ${pct}% of the slider) → higher water potential outside. Water moves <b>into</b> the cell by osmosis; the vacuole swells and the cell becomes <b>turgid</b>.`);
        } else if (dir === -1) {
          label.textContent = outside > 0.8 ? 'plasmolysed' : 'flaccid';
          readout(root, `Outside is <b>concentrated</b> (${esc(round(outside, 2))} mol/dm³, ${pct}% of the slider) → lower water potential outside. Water moves <b>out</b> of the cell. ${outside > 0.8 ? 'The vacuole shrinks and the membrane pulls away: <b>plasmolysed</b>.' : 'The cell becomes <b>flaccid</b>.'}`);
        } else {
          label.textContent = 'balanced';
          readout(root, `Outside ≈ inside water potential (${esc(round(outside, 2))} mol/dm³). Net water movement is <b>near zero</b>; the cell is <b>flaccid/unchanged</b>.`);
        }
      });
    },
  };

  /* ------------------------------------------------------------------ */
  /* 3. sliderLab — broad formula / relationship labs                    */
  /* ------------------------------------------------------------------ */
  const SLD = {};
  const bandInfo = [
    { name: 'Radio waves', wave: '> 1 m', use: 'TV and radio broadcasting', risk: 'Low energy — not ionising' },
    { name: 'Microwaves', wave: '1 mm – 1 m', use: 'Cooking and satellite communications', risk: 'Internal heating of body tissue' },
    { name: 'Infrared', wave: '700 nm – 1 mm', use: 'Heating, TV remotes, thermal cameras', risk: 'Scalds / skin burns' },
    { name: 'Visible light', wave: '400 – 700 nm', use: 'Sight, photography, optical fibres', risk: 'Intense light damages the retina' },
    { name: 'Ultraviolet', wave: '10 – 400 nm', use: 'Fluorescent lamps, sterilising', risk: 'Sunburn, skin cancer, cataracts' },
    { name: 'X-rays', wave: '0.01 – 10 nm', use: 'Medical imaging', risk: 'Ionising — damages cells / cancer' },
    { name: 'Gamma rays', wave: '< 0.01 nm', use: 'Sterilising medical equipment, cancer treatment', risk: 'Ionising — mutations, cell damage' },
  ];

  SLD['unit-convert'] = {
    title: 'Unit conversion',
    extra: cfg => selectInput({ name: 'sub', label: 'Conversion', value: cfg.sub || 'speed', options: [
      ['speed', 'km/h → m/s'], ['energy', 'kWh → J'], ['magnetic', 'mT → T'], ['radioactivity', 'kBq → Bq'], ['astronomy', 'AU → m'],
    ] }),
    sliders: cfg => [{ id: 'value', label: 'Value', min: 0, max: 1000, step: 1, def: 72, unit: '' }],
    primary: () => 'value',
    calc(v) {
      const value = num(v.value, 0);
      if (v.sub === 'energy') {
        const j = value * 3.6e6;
        return { metric: value / 1000, html: `<b>${esc(fmtNum(value))} kWh × 3.6 × 10⁶ = ${esc(fmtNum(j))} J</b>. 1 kWh is the energy used by a 1 kW appliance for 1 hour.` };
      }
      if (v.sub === 'magnetic') {
        const t = value / 1000;
        return { metric: value / 1000, html: `<b>${esc(fmtNum(value))} mT ÷ 1000 = ${esc(fmtNum(t))} T</b>. milli- means × 10⁻³.` };
      }
      if (v.sub === 'radioactivity') {
        const bq = value * 1000;
        return { metric: value / 1000, html: `<b>${esc(fmtNum(value))} kBq × 1000 = ${esc(fmtNum(bq))} Bq</b>. Activity is measured in becquerels (decays per second).` };
      }
      if (v.sub === 'astronomy') {
        const m = value * 1.496e11;
        return { metric: value / 1000, html: `<b>${esc(fmtNum(value))} AU × 1.496 × 10¹¹ = ${esc(fmtNum(m))} m</b>. 1 AU is the mean Earth–Sun distance.` };
      }
      const ms = value / 3.6;
      return { metric: value / 1000, html: `<b>${esc(fmtNum(value))} km/h ÷ 3.6 = ${esc(fmtNum(ms))} m/s</b>. Divide by 3.6 to change km/h into m/s; multiply to go back.` };
    },
  };

  SLD['density'] = {
    title: 'Density (ρ = m ÷ V)',
    sliders: () => [
      { id: 'm', label: 'Mass', min: 0, max: 1000, step: 5, def: 270, unit: 'g' },
      { id: 'V', label: 'Volume', min: 10, max: 500, step: 5, def: 100, unit: 'cm³' },
    ],
    primary: () => 'V',
    curve: v => clamp((v.m / Math.max(1, v.V)) / 8, 0, 1),
    calc(v) {
      const rho = v.m / Math.max(1, v.V);
      return { metric: clamp(rho / 8, 0, 1), html: `ρ = m ÷ V = ${esc(fmtNum(v.m))} ÷ ${esc(fmtNum(v.V))} = <b>${esc(round(rho, 2))} g/cm³</b> = <b>${esc(fmtNum(rho * 1000))} kg/m³</b>.` };
    },
  };

  SLD['stopping'] = {
    title: 'Stopping distance',
    sliders: () => [{ id: 'v', label: 'Speed', min: 5, max: 40, step: 1, def: 20, unit: 'm/s' }],
    primary: () => 'v',
    curve: v => clamp((v.v * 0.6 + (v.v * v.v) / 13) / 160, 0, 1),
    calc(v) {
      const thinking = v.v * 0.6;
      const braking = (v.v * v.v) / 13;
      return { metric: clamp((thinking + braking) / 160, 0, 1), html: `Thinking distance = ${esc(round(thinking, 1))} m · braking distance = ${esc(round(braking, 1))} m · <b>total stopping distance = ${esc(round(thinking + braking, 1))} m</b>. Braking distance grows with v², so doubling speed roughly quadruples it.` };
    },
  };

  SLD['weight'] = {
    title: 'Weight (W = m g)',
    sliders: () => [{ id: 'm', label: 'Mass', min: 0, max: 100, step: 0.5, def: 10, unit: 'kg' }],
    primary: () => 'm',
    curve: v => clamp((v.m * 9.8) / 980, 0, 1),
    calc(v) {
      const w = v.m * 9.8;
      return { metric: clamp(w / 980, 0, 1), html: `W = m g = ${esc(fmtNum(v.m))} × 9.8 = <b>${esc(round(w, 1))} N</b>. Mass stays the same everywhere; weight depends on gravitational field strength.` };
    },
  };

  SLD['charge'] = {
    title: 'Charge and energy (Q = It, E = QV)',
    extra: cfg => selectInput({ name: 'mode', label: 'Formula', value: cfg.mode === 'energy' ? 'energy' : 'charge', options: [
      ['charge', 'Q = I t'], ['energy', 'E = Q V'],
    ] }),
    sliders: () => [
      { id: 'I', label: 'Current', min: 0, max: 10, step: 0.1, def: 2, unit: 'A' },
      { id: 't', label: 'Time', min: 0, max: 120, step: 1, def: 10, unit: 's' },
      { id: 'Q', label: 'Charge', min: 0, max: 100, step: 1, def: 20, unit: 'C' },
      { id: 'V', label: 'Potential difference', min: 0, max: 240, step: 1, def: 12, unit: 'V' },
    ],
    show: { I: v => v.mode !== 'energy', t: v => v.mode !== 'energy', Q: v => v.mode === 'energy', V: v => v.mode === 'energy' },
    primary: v => (v.mode === 'energy' ? 'Q' : 't'),
    curve(v) {
      if (v.mode === 'energy') return clamp((v.Q * v.V) / (100 * 240), 0, 1);
      return clamp((v.I * v.t) / (10 * 120), 0, 1);
    },
    calc(v) {
      if (v.mode === 'energy') {
        const e = v.Q * v.V;
        return { metric: clamp(e / (100 * 240), 0, 1), html: `E = Q V = ${esc(fmtNum(v.Q))} × ${esc(fmtNum(v.V))} = <b>${esc(fmtNum(e))} J</b> (${esc(fmtNum(e / 1000))} kJ). Voltage is energy transferred per coulomb.` };
      }
      const q = v.I * v.t;
      return { metric: clamp(q / (10 * 120), 0, 1), html: `Q = I t = ${esc(fmtNum(v.I))} × ${esc(fmtNum(v.t))} = <b>${esc(round(q, 1))} C</b>. One ampere is one coulomb per second.` };
    },
  };

  SLD['power'] = {
    title: 'Electrical power (P = V I)',
    sliders: () => [
      { id: 'V', label: 'Potential difference', min: 0, max: 240, step: 1, def: 230, unit: 'V' },
      { id: 'I', label: 'Current', min: 0, max: 13, step: 0.1, def: 5, unit: 'A' },
    ],
    primary: () => 'I',
    curve: v => clamp((v.V * v.I) / (240 * 13), 0, 1),
    calc(v) {
      const p = v.V * v.I;
      return { metric: clamp(p / (240 * 13), 0, 1), html: `P = V I = ${esc(fmtNum(v.V))} × ${esc(fmtNum(v.I))} = <b>${esc(fmtNum(p))} W</b> = ${esc(round(p / 1000, 2))} kW. Energy transferred each second: <b>${esc(fmtNum(p))} J</b>.` };
    },
  };

  SLD['ldr'] = {
    title: 'Light-dependent resistor',
    sliders: () => [{ id: 'light', label: 'Light intensity', min: 0, max: 1000, step: 10, def: 200, unit: 'lux' }],
    primary: () => 'light',
    curve: v => clamp((100000 / (v.light + 20)) / 5000, 0, 1),
    calc(v) {
      const r = 100000 / (v.light + 20);
      return { metric: clamp(v.light / 1000, 0, 1), html: `At ${esc(fmtNum(v.light))} lux, resistance ≈ <b>${esc(fmtNum(r))} Ω</b>. As light intensity rises, the LDR's resistance <b>falls</b>, so the current in a series circuit rises.` };
    },
  };

  SLD['electrostatic'] = {
    title: 'Electrostatic force',
    sliders: () => [
      { id: 'q', label: 'Charge (×10⁻⁸ C)', min: 1, max: 10, step: 0.5, def: 5, unit: '' },
      { id: 'd', label: 'Distance', min: 1, max: 10, step: 0.5, def: 3, unit: 'cm' },
    ],
    primary: () => 'd',
    curve: v => clamp((9 * v.q * v.q / (v.d * v.d)) / 300, 0, 1),
    calc(v) {
      const f = 9 * v.q * v.q / (v.d * v.d);
      return { metric: clamp(f / 300, 0, 1), html: `Model force F = 9 q² / d² = <b>${esc(round(f, 2))} mN</b>. Doubling q quadruples the force; doubling distance quarters it (inverse-square).` };
    },
  };

  SLD['em-spectrum'] = {
    title: 'The electromagnetic spectrum',
    sliders: () => [{ id: 'band', label: 'Band', min: 1, max: 7, step: 1, def: 3, unit: '' }],
    primary: () => 'band',
    calc(v) {
      const idx = clamp(Math.round(v.band), 1, 7) - 1;
      const b = bandInfo[idx];
      return { metric: (idx + 0.5) / 7, html: `Band ${idx + 1} of 7: <b>${esc(b.name)}</b> · wavelength ${esc(b.wave)} · use: ${esc(b.use)} · hazard: ${esc(b.risk)}.` };
    },
  };

  SLD['gpe'] = {
    title: 'Gravitational potential energy (GPE = m g h)',
    sliders: () => [
      { id: 'm', label: 'Mass', min: 0, max: 100, step: 1, def: 10, unit: 'kg' },
      { id: 'h', label: 'Height', min: 0, max: 20, step: 0.5, def: 5, unit: 'm' },
    ],
    primary: () => 'h',
    curve: v => clamp((v.m * 9.8 * v.h) / (100 * 9.8 * 20), 0, 1),
    calc(v) {
      const e = v.m * 9.8 * v.h;
      return { metric: clamp(e / (100 * 9.8 * 20), 0, 1), html: `GPE = m g h = ${esc(fmtNum(v.m))} × 9.8 × ${esc(fmtNum(v.h))} = <b>${esc(fmtNum(e))} J</b> (${esc(round(e / 1000, 2))} kJ).` };
    },
  };

  SLD['ke'] = {
    title: 'Kinetic energy (KE = ½ m v²)',
    sliders: () => [
      { id: 'm', label: 'Mass', min: 0, max: 2000, step: 10, def: 1000, unit: 'kg' },
      { id: 'v', label: 'Speed', min: 0, max: 40, step: 1, def: 20, unit: 'm/s' },
    ],
    primary: () => 'v',
    curve: v => clamp((0.5 * v.m * v.v * v.v) / (0.5 * 2000 * 1600), 0, 1),
    calc(v) {
      const e = 0.5 * v.m * v.v * v.v;
      return { metric: clamp(e / (0.5 * 2000 * 1600), 0, 1), html: `KE = ½ m v² = ½ × ${esc(fmtNum(v.m))} × ${esc(fmtNum(v.v))}² = <b>${esc(fmtNum(e))} J</b> (${esc(round(e / 1000, 1))} kJ). Doubling speed quadruples KE.` };
    },
  };

  SLD['efficiency'] = {
    title: 'Efficiency',
    sliders: () => [
      { id: 'useful', label: 'Useful output', min: 0, max: 1000, step: 10, def: 300, unit: 'W' },
      { id: 'total', label: 'Total input', min: 0, max: 1000, step: 10, def: 500, unit: 'W' },
    ],
    primary: () => 'useful',
    curve: v => clamp(v.useful / Math.max(1, v.total), 0, 1),
    calc(v) {
      const valid = v.useful <= v.total && v.total > 0;
      const eff = v.total > 0 ? Math.min(100, (v.useful / v.total) * 100) : 0;
      const wasted = Math.max(0, v.total - v.useful);
      return { metric: clamp(eff / 100, 0, 1), html: valid
        ? `Efficiency = useful ÷ total × 100 = ${esc(fmtNum(v.useful))} ÷ ${esc(fmtNum(v.total))} × 100 = <b>${esc(round(eff, 1))}%</b>. Wasted power = <b>${esc(fmtNum(wasted))} W</b> (mostly thermal).`
        : `Useful output cannot exceed total input (${esc(fmtNum(v.useful))} W > ${esc(fmtNum(v.total))} W). Lower the useful output or raise the input.` };
    },
  };

  SLD['transformer'] = {
    title: 'Transformer (Vp ÷ Vs = Np ÷ Ns)',
    sliders: () => [
      { id: 'Vp', label: 'Primary p.d.', min: 0, max: 240, step: 1, def: 240, unit: 'V' },
      { id: 'Np', label: 'Primary turns', min: 100, max: 2000, step: 50, def: 1000, unit: 'turns' },
      { id: 'Ns', label: 'Secondary turns', min: 100, max: 2000, step: 50, def: 500, unit: 'turns' },
    ],
    primary: () => 'Ns',
    curve: v => clamp((v.Vp * v.Ns / Math.max(1, v.Np)) / 1500, 0, 1),
    calc(v) {
      const vs = v.Vp * v.Ns / Math.max(1, v.Np);
      const kind = v.Ns === v.Np ? 'isolating (same p.d.)' : v.Ns < v.Np ? 'step-down' : 'step-up';
      return { metric: clamp(vs / 1500, 0, 1), html: `Vs = Vp × Ns ÷ Np = ${esc(fmtNum(v.Vp))} × ${esc(fmtNum(v.Ns))} ÷ ${esc(fmtNum(v.Np))} = <b>${esc(round(vs, 1))} V</b>. This is a <b>${kind}</b> transformer.` };
    },
  };

  SLD['motor'] = {
    title: 'Motor effect (F = B I L)',
    sliders: () => [
      { id: 'I', label: 'Current', min: 0, max: 10, step: 0.1, def: 4, unit: 'A' },
      { id: 'B', label: 'Flux density', min: 0, max: 1.5, step: 0.05, def: 0.5, unit: 'T' },
    ],
    primary: () => 'I',
    curve: v => clamp((v.B * v.I * 0.5) / (1.5 * 10 * 0.5), 0, 1),
    calc(v) {
      const f = v.B * v.I * 0.5;
      return { metric: clamp(f / 7.5, 0, 1), html: `F = B I L (L = 0.50 m) = ${esc(fmtNum(v.B))} × ${esc(fmtNum(v.I))} × 0.50 = <b>${esc(round(f, 2))} N</b>. Reverse the current or swap the poles to reverse the force (Fleming's left-hand rule).` };
    },
  };

  SLD['field'] = {
    title: 'Magnetic and gravitational fields',
    extra: cfg => selectInput({ name: 'mode', label: 'Field', value: cfg.mode || 'magnet', options: [['magnet', 'Bar magnet'], ['electromagnet', 'Electromagnet'], ['gravity', 'Gravity']] }),
    sliders: () => [
      { id: 'd', label: 'Distance from pole', min: 1, max: 10, step: 0.5, def: 4, unit: 'cm' },
      { id: 'I', label: 'Current', min: 0, max: 10, step: 0.1, def: 2, unit: 'A' },
      { id: 'turns', label: 'Turns', min: 50, max: 500, step: 10, def: 200, unit: 'turns' },
      { id: 'r', label: 'Distance from centre', min: 1, max: 10, step: 0.5, def: 2, unit: 'R⊕' },
    ],
    show: { d: v => v.mode === 'magnet', I: v => v.mode === 'electromagnet', turns: v => v.mode === 'electromagnet', r: v => v.mode === 'gravity' },
    primary: v => (v.mode === 'gravity' ? 'r' : v.mode === 'electromagnet' ? 'I' : 'd'),
    curve(v) {
      if (v.mode === 'gravity') return clamp((9.8 / (v.r * v.r)) / 9.8, 0, 1);
      if (v.mode === 'electromagnet') return clamp((v.I * v.turns) / 5000, 0, 1);
      return clamp((100 / (v.d * v.d)) / 100, 0, 1);
    },
    calc(v) {
      if (v.mode === 'gravity') {
        const g = 9.8 / (v.r * v.r);
        return { metric: clamp(g / 9.8, 0, 1), html: `Gravitational field strength at ${esc(fmtNum(v.r))} Earth radii ≈ <b>${esc(round(g, 2))} N/kg</b> (inverse-square: g ∝ 1/r²).` };
      }
      if (v.mode === 'electromagnet') {
        const b = (v.I * v.turns) / 100;
        return { metric: clamp(b / 50, 0, 1), html: `Model field strength = I × turns ÷ 100 = <b>${esc(round(b, 2))} mT</b>. More current or more turns gives a stronger electromagnet; adding a soft-iron core strengthens it further.` };
      }
      const relative = 100 / (v.d * v.d);
      return { metric: clamp(relative / 100, 0, 1), html: `Field index ∝ 1/d²: at ${esc(fmtNum(v.d))} cm from the pole, field strength = <b>${esc(round(relative, 1))}%</b> of its value at 1 cm.` };
    },
  };

  SLD['induction'] = {
    title: 'Electromagnetic induction (E = N ΔΦ/Δt)',
    sliders: () => [
      { id: 'rate', label: 'Flux change rate', min: 0, max: 20, step: 0.5, def: 5, unit: 'Wb/s' },
      { id: 'turns', label: 'Turns', min: 10, max: 500, step: 10, def: 100, unit: 'turns' },
    ],
    primary: () => 'rate',
    curve: v => clamp((v.turns * v.rate) / 2000, 0, 1),
    calc(v) {
      const e = v.turns * v.rate;
      return { metric: clamp(e / 2000, 0, 1), html: `Induced p.d. = N × (ΔΦ/Δt) = ${esc(fmtNum(v.turns))} × ${esc(fmtNum(v.rate))} = <b>${esc(fmtNum(e))} V</b>. Faster flux change or more turns gives a larger induced voltage.` };
    },
  };

  SLD['redshift'] = {
    title: 'Red-shift (z = Δλ ÷ λ₀)',
    sliders: () => [{ id: 'obs', label: 'Observed wavelength', min: 400, max: 700, step: 1, def: 500, unit: 'nm' }],
    primary: () => 'obs',
    curve: v => clamp((((v.obs - 486) / 486) * 3e8) / 1.5e8, 0, 1),
    calc(v) {
      const rest = 486;
      const delta = v.obs - rest;
      const z = delta / rest;
      const speed = z * 3e8;
      const dir = delta >= 0 ? 'red-shift (moving away)' : 'blue-shift (moving towards)';
      return { metric: clamp((speed / 1.5e8), 0, 1), html: `λ₀ = 486 nm → observed ${esc(fmtNum(v.obs))} nm: Δλ = ${esc(round(delta, 1))} nm, z = <b>${esc(round(z, 4))}</b>, v ≈ <b>${esc(fmtNum(speed / 1000))} km/s</b>. This is <b>${dir}</b>.` };
    },
  };

  SLD['hubble'] = {
    title: 'Hubble’s law (v = H₀ d)',
    sliders: () => [{ id: 'd', label: 'Galaxy distance', min: 0, max: 1000, step: 10, def: 200, unit: 'Mpc' }],
    primary: () => 'd',
    curve: v => clamp((70 * v.d) / 70000, 0, 1),
    calc(v) {
      const speed = 70 * v.d;
      return { metric: clamp(speed / 70000, 0, 1), html: `v = H₀ d = 70 × ${esc(fmtNum(v.d))} = <b>${esc(fmtNum(speed))} km/s</b> (about ${esc(round(speed * 1000 / 3e8, 3))} c). The further the galaxy, the faster it recedes.` };
    },
  };

  SLD['orbit'] = {
    title: 'Orbital motion (v ∝ 1/√r, T² ∝ r³)',
    sliders: () => [{ id: 'r', label: 'Orbital radius', min: 2, max: 24, step: 1, def: 8, unit: 'units' }],
    primary: () => 'r',
    curve: v => clamp((1 / Math.sqrt(Math.max(1, v.r))) / 0.7, 0, 1),
    calc(v) {
      const speed = 1 / Math.sqrt(Math.max(0.5, v.r));
      const period = Math.pow(Math.max(0.5, v.r), 1.5);
      return { metric: clamp(speed / 0.7, 0, 1), html: `Orbital speed ∝ 1/√r = <b>${esc(round(speed, 3))}</b> (relative) and orbital period T ∝ r<sup>3/2</sup> = <b>${esc(round(period, 2))}</b>. Increasing the orbital radius weakens gravity and gives a slower, longer orbit.` };
    },
  };

  SLD['star'] = {
    title: 'Star colour and surface temperature',
    sliders: () => [{ id: 'temp', label: 'Surface temperature', min: 2500, max: 30000, step: 250, def: 5500, unit: 'K' }],
    primary: () => 'temp',
    curve: v => clamp((v.temp - 2500) / 27500, 0, 1),
    calc(v) {
      const t = clamp(v.temp, 2500, 30000);
      const colour = t < 3700 ? 'red' : t < 5200 ? 'orange' : t < 6200 ? 'yellow' : t < 9500 ? 'white' : 'blue-white';
      const peak = 2.9e6 / t;
      return { metric: clamp((t - 2500) / 27500, 0, 1), html: `At <b>${esc(fmtNum(t))} K</b> the star looks <b>${colour}</b>; peak wavelength ≈ <b>${esc(fmtNum(peak))} nm</b> (Wien’s law: hotter → shorter peak wavelength). Hot blue stars are much hotter than cool red giants.` };
    },
  };

  SLD['stellar'] = {
    title: 'Stellar mass, lifetime and fate',
    sliders: () => [{ id: 'mass', label: 'Star mass', min: 0.2, max: 25, step: 0.2, def: 1, unit: 'M☉' }],
    primary: () => 'mass',
    curve: v => clamp(1 - Math.log10(Math.max(0.2, v.mass) * 10) / Math.log10(250), 0, 1),
    calc(v) {
      const m = Math.max(0.2, v.mass);
      const life = 10 / Math.pow(m, 2.5);
      const fate = m < 0.5 ? 'red dwarf with an extremely long stable life'
        : m < 8 ? 'red giant, then white dwarf (Sun-like star)'
        : m < 20 ? 'supernova, leaving a neutron star' : 'supernova, leaving a black hole';
      const lifeText = life >= 1 ? `${esc(round(life, 1))} billion years` : `${esc(round(life * 1000, 1))} million years`;
      return { metric: clamp(1 - Math.log10(m * 10) / Math.log10(250), 0, 1), html: `A <b>${esc(round(m, 1))} M☉</b> star shines for about <b>${lifeText}</b> (much shorter for massive stars) and ends as: ${fate}.` };
    },
  };

  SLD['magnitude'] = {
    title: 'Apparent vs absolute magnitude',
    sliders: () => [
      { id: 'm', label: 'Apparent magnitude m', min: -2, max: 18, step: 0.5, def: 5, unit: 'mag' },
      { id: 'd', label: 'Distance', min: 10, max: 3000, step: 10, def: 100, unit: 'pc' },
    ],
    primary: () => 'd',
    curve: v => clamp((20 - (v.m - 5 * Math.log10(Math.max(1, v.d) / 10))) / 24, 0, 1),
    calc(v) {
      const d = Math.max(1, v.d);
      const M = v.m - 5 * Math.log10(d / 10);
      return { metric: clamp((20 - M) / 24, 0, 1), html: `M = m − 5 log₁₀(d/10) = ${esc(round(v.m, 1))} − 5 log₁₀(${esc(fmtNum(d))}/10) = <b>${esc(round(M, 2))}</b>. Absolute magnitude is the brightness a star would have at 10 pc; apparent magnitude alone does not tell true brightness because distance matters.` };
    },
  };

  SLD['sa-vol'] = {
    title: 'Surface-area-to-volume ratio',
    sliders: () => [{ id: 'size', label: 'Cube side length', min: 0.5, max: 8, step: 0.1, def: 1, unit: 'cm' }],
    primary: () => 'size',
    curve: v => clamp((6 / Math.max(0.2, v.size)) / 30, 0, 1),
    calc(v) {
      const s = Math.max(0.2, v.size);
      const ratio = 6 / s;
      return { metric: clamp(ratio / 30, 0, 1), html: `SA = 6s², V = s³, so SA:V = 6 ÷ ${esc(round(s, 1))} = <b>${esc(round(ratio, 2))} : 1</b>. Smaller organisms/gas-exchange surfaces have a larger SA:V ratio, so diffusion is fast enough to supply their cells.` };
    },
  };

  SLD['magnification'] = {
    title: 'Microscope magnification',
    sliders: () => [
      { id: 'actual', label: 'Actual size', min: 0.1, max: 50, step: 0.1, def: 2, unit: 'mm' },
      { id: 'image', label: 'Image size', min: 10, max: 2000, step: 10, def: 400, unit: 'mm' },
    ],
    primary: () => 'image',
    curve: v => clamp((v.image / Math.max(0.1, v.actual)) / 1000, 0, 1),
    calc(v) {
      const mag = v.image / Math.max(0.1, v.actual);
      return { metric: clamp(mag / 1000, 0, 1), html: `Magnification = image ÷ actual = ${esc(fmtNum(v.image))} ÷ ${esc(round(v.actual, 1))} = <b>×${esc(fmtNum(mag))}</b>. Rearrange to find actual size: actual = image ÷ magnification.` };
    },
  };

  SLD['energy-needs'] = {
    title: 'Daily energy requirement',
    extra: cfg => selectInput({ name: 'activity', label: 'Activity level', value: cfg.activity || 'moderate', options: [['low', 'Low'], ['moderate', 'Moderate'], ['high', 'High']] }),
    sliders: () => [{ id: 'mass', label: 'Body mass', min: 20, max: 120, step: 1, def: 60, unit: 'kg' }],
    primary: () => 'mass',
    curve: v => clamp((v.mass * ({ low: 100, moderate: 130, high: 170 }[v.activity] || 130)) / 20400, 0, 1),
    calc(v) {
      const factor = { low: 100, moderate: 130, high: 170 }[v.activity] || 130;
      const need = v.mass * factor;
      return { metric: clamp(need / 20400, 0, 1), html: `At <b>${esc(round(v.mass, 0))} kg</b> with <b>${esc(v.activity || 'moderate')}</b> activity, daily energy need ≈ <b>${esc(fmtNum(need))} kJ/day</b> (model ${factor} kJ per kg). More active and larger bodies use more energy; energy comes from respiration of glucose.` };
    },
  };

  SLD['exercise'] = {
    title: 'Exercise: heart rate and energy use',
    sliders: () => [
      { id: 'intensity', label: 'Exercise intensity', min: 20, max: 100, step: 5, def: 50, unit: '%' },
      { id: 'time', label: 'Duration', min: 1, max: 30, step: 1, def: 5, unit: 'min' },
    ],
    primary: () => 'intensity',
    curve: v => clamp((v.intensity / 100), 0, 1),
    calc(v) {
      const hr = 70 + v.intensity * 0.85;
      const energy = (v.intensity / 100) * v.time * 35;
      return { metric: clamp(v.intensity / 100, 0, 1), html: `Estimated heart rate ≈ <b>${esc(round(hr, 0))} bpm</b>; energy used ≈ <b>${esc(fmtNum(energy))} kJ</b>. Muscles respire faster to release energy, so heart rate and breathing rate rise to deliver more oxygen and glucose and remove CO₂.` };
    },
  };

  SLD['breathing'] = {
    title: 'Breathing rate, depth and minute volume',
    sliders: () => [
      { id: 'rate', label: 'Breathing rate', min: 8, max: 30, step: 1, def: 12, unit: 'breaths/min' },
      { id: 'depth', label: 'Tidal volume', min: 350, max: 900, step: 10, def: 500, unit: 'cm³' },
    ],
    primary: () => 'rate',
    curve: v => clamp((v.rate * v.depth) / 27000, 0, 1),
    calc(v) {
      const minute = v.rate * v.depth;
      return { metric: clamp(minute / 27000, 0, 1), html: `Minute volume = rate × depth = ${esc(fmtNum(v.rate))} × ${esc(fmtNum(v.depth))} = <b>${esc(round(minute / 1000, 2))} dm³/min</b>. During exercise both rate and depth increase to increase gas exchange in the alveoli.` };
    },
  };

  SLD['transpiration'] = {
    title: 'Transpiration rate: temperature and wind',
    sliders: () => [
      { id: 'temp', label: 'Air temperature', min: 10, max: 40, step: 0.5, def: 22, unit: '°C' },
      { id: 'wind', label: 'Wind speed', min: 0, max: 5, step: 0.5, def: 1, unit: 'index' },
    ],
    primary: () => 'temp',
    curve: v => clamp(0.12 + 0.55 * ((v.temp - 10) / 30) + 0.3 * (v.wind / 5), 0, 1),
    calc(v) {
      const relative = clamp(0.12 + 0.55 * ((v.temp - 10) / 30) + 0.3 * (v.wind / 5), 0, 1);
      return { metric: relative, html: `Relative transpiration rate ≈ <b>${esc(Math.round(relative * 100))}%</b>. Warmer air increases evaporation from the leaf and wind removes humid air, keeping a steep water-vapour gradient; light also opens stomata.` };
    },
  };

  SLD['heart'] = {
    title: 'Cardiac output (rate × stroke volume)',
    sliders: () => [
      { id: 'rate', label: 'Heart rate', min: 40, max: 200, step: 5, def: 70, unit: 'bpm' },
      { id: 'stroke', label: 'Stroke volume', min: 40, max: 150, step: 5, def: 70, unit: 'cm³' },
    ],
    primary: () => 'rate',
    curve: v => clamp((v.rate * v.stroke) / 30000, 0, 1),
    calc(v) {
      const out = v.rate * v.stroke / 1000;
      return { metric: clamp(out / 30, 0, 1), html: `Cardiac output = ${esc(fmtNum(v.rate))} beats/min × ${esc(fmtNum(v.stroke))} cm³ = <b>${esc(round(out, 2))} dm³/min</b>. More oxygen and glucose reach respiring muscles when cardiac output increases during exercise.` };
    },
  };

  SLD['kidney'] = {
    title: 'Kidney: water, salt, ADH and urine',
    sliders: () => [
      { id: 'water', label: 'Water intake', min: 10, max: 100, step: 5, def: 70, unit: '%' },
      { id: 'salt', label: 'Salt intake', min: 10, max: 100, step: 5, def: 40, unit: '%' },
    ],
    primary: () => 'water',
    curve: v => clamp(0.08 + ((100 - v.water) / 100) * 0.5 + (v.salt / 100) * 0.42, 0, 1),
    calc(v) {
      const adh = clamp(0.08 + ((100 - v.water) / 100) * 0.5 + (v.salt / 100) * 0.42, 0, 1);
      const volume = clamp(3 * (v.water / 100) * (1.15 - v.salt / 120), 0.3, 3.4);
      const conc = clamp(220 + (1 - v.water / 100) * 700 + (v.salt / 100) * 350, 200, 1400);
      const level = adh > 0.66 ? 'high' : adh > 0.36 ? 'moderate' : 'low';
      return { metric: adh, html: `ADH level is <b>${level}</b>; estimated urine = <b>${esc(round(volume, 2))} dm³/day</b>, concentration index <b>${esc(round(conc, 0))}</b>. High ADH makes the collecting duct more permeable, so more water is reabsorbed and a smaller, more concentrated urine is made.` };
    },
  };

  SLD['homeostasis'] = {
    title: 'Thermoregulation negative feedback',
    sliders: () => [{ id: 'temp', label: 'Core body temperature', min: 34, max: 41, step: 0.1, def: 37, unit: '°C' }],
    primary: () => 'temp',
    curve: v => clamp(Math.abs(v.temp - 37) / 4, 0, 1),
    calc(v) {
      const t = Number(v.temp);
      const response = t > 37.4 ? 'Too hot: <b>sweating</b> increases evaporation and <b>vasodilation</b> radiates more heat. Hypothalamus coordinates the response.'
        : t < 36.6 ? 'Too cold: <b>shivering</b> releases heat by respiration and <b>vasoconstriction</b> reduces heat loss. Erector pili muscles raise hairs for insulation.' : 'Normal (≈37 °C): corrective mechanisms are balanced — negative feedback keeps temperature near the set point.';
      return { metric: clamp(Math.abs(t - 37) / 4, 0, 1), html: `At <b>${esc(round(t, 1))} °C</b>: ${response}` };
    },
  };

  SLD['auxin'] = {
    title: 'Auxin and phototropism',
    sliders: () => [{ id: 'auxin', label: 'Auxin on shaded side', min: 0, max: 100, step: 5, def: 60, unit: '%' }],
    primary: () => 'auxin',
    curve: v => clamp(v.auxin / 100, 0, 1),
    calc(v) {
      const angle = v.auxin * 0.45;
      return { metric: clamp(v.auxin / 100, 0, 1), html: `Shoot bends about <b>${esc(round(angle, 0))}°</b> towards the light. Auxin produced in the tip diffuses to the shaded side; higher auxin there makes cells elongate more, so the shaded side grows faster and the shoot curves towards light.` };
    },
  };

  SLD['reflex'] = {
    title: 'Reflex response time',
    sliders: () => [{ id: 'stimulus', label: 'Stimulus intensity', min: 0, max: 100, step: 5, def: 30, unit: '%' }],
    primary: () => 'stimulus',
    curve: v => clamp(v.stimulus / 100, 0, 1),
    calc(v) {
      const ms = 280 - v.stimulus * 2;
      return { metric: clamp(v.stimulus / 100, 0, 1), html: `Estimated reflex response <b>${esc(round(ms, 0))} ms</b> (stronger stimulus → faster response). Pathway: receptor → sensory neurone → relay neurone in spinal cord → motor neurone → effector. It bypasses the brain, protecting the body quickly.` };
    },
  };

  SLD['focus'] = {
    title: 'Accommodation: object distance and lens shape',
    sliders: () => [{ id: 'distance', label: 'Object distance', min: 10, max: 150, step: 1, def: 25, unit: 'cm' }],
    primary: () => 'distance',
    curve: v => clamp(1 / (Math.max(10, v.distance) / 10), 0, 1),
    calc(v) {
      const d = Math.max(10, v.distance);
      const power = 1 / (d / 100);
      const near = d < 50;
      return { metric: clamp(power / 10, 0, 1), html: `At ${esc(fmtNum(d))} cm, accommodation ≈ <b>${esc(round(power, 2))} D</b> of extra power. ${near ? 'Near object: ciliary muscles contract, suspensory ligaments slacken, lens becomes fatter and more curved (more power).' : 'Distant object: ciliary muscles relax, suspensory ligaments tighten, lens becomes thinner (less power).'}` };
    },
  };

  SLD['blood-glucose'] = {
    title: 'Blood glucose and negative feedback',
    sliders: () => [{ id: 'glucose', label: 'Blood glucose', min: 2, max: 15, step: 0.1, def: 5, unit: 'mmol/dm³' }],
    primary: () => 'glucose',
    curve: v => clamp(Math.abs(v.glucose - 5) / 10, 0, 1),
    calc(v) {
      const g = Number(v.glucose);
      const response = g < 4 ? 'Low: <b>glucagon</b> is released by the pancreas; liver cells convert glycogen to glucose, raising blood glucose.'
        : g > 7 ? 'High: <b>insulin</b> is released by the pancreas; liver and muscle cells convert glucose to glycogen and store fat, lowering blood glucose.'
        : 'Within the normal range (≈4–7 mmol/dm³): insulin and glucagon are balanced.';
      return { metric: clamp(Math.abs(g - 5) / 10, 0, 1), html: `At <b>${esc(round(g, 1))} mmol/dm³</b>: ${response} This is negative feedback — the response reverses the original change.` };
    },
  };

  SLD['menstrual'] = {
    title: 'Menstrual cycle: day, hormones and lining',
    sliders: () => [{ id: 'day', label: 'Day of cycle', min: 1, max: 28, step: 1, def: 14, unit: 'day' }],
    primary: () => 'day',
    curve: v => clamp(Math.abs(v.day - 14) / 27, 0, 1),
    calc(v) {
      const day = clamp(Math.round(v.day), 1, 28);
      const info = day <= 5 ? 'Menstruation: the thickened lining breaks down; oestrogen and progesterone are low, FSH begins to rise.'
        : day < 14 ? 'Follicular phase: FSH matures a follicle; oestrogen rises and repairs/thickens the lining. LH surge near day 14.'
        : day === 14 ? 'Ovulation: the LH surge triggers release of an egg from the ovary.'
        : day < 22 ? 'Luteal phase: the corpus luteum secretes progesterone, maintaining the lining; FSH and LH are inhibited.'
        : 'Late luteal phase: if no fertilisation, the corpus luteum breaks down, progesterone falls and the lining will be shed.';
      return { metric: clamp(Math.abs(day - 14) / 27, 0, 1), html: `Day <b>${day}</b>: ${info}` };
    },
  };

  SLD['energy-transfer'] = {
    title: 'Energy transfer along a food chain (10% rule)',
    sliders: () => [{ id: 'level', label: 'Trophic level', min: 1, max: 5, step: 1, def: 1, unit: '' }],
    primary: () => 'level',
    curve: v => clamp(Math.pow(v.level, 0.5) / Math.sqrt(5), 0, 1),
    calc(v) {
      const lvl = clamp(Math.round(v.level), 1, 5);
      const names = ['Producer', 'Primary consumer', 'Secondary consumer', 'Tertiary consumer', 'Quaternary consumer'];
      const energy = 10000 * Math.pow(0.1, lvl - 1);
      const pct = Math.pow(0.1, lvl - 1) * 100;
      return { metric: clamp(pct / 100, 0, 1), html: `Level <b>${lvl} · ${names[lvl - 1]}</b>: energy left ≈ <b>${esc(fmtNum(energy))} kJ</b> per m² per year (<b>${esc(round(pct, 2))}%</b> of the producer’s 10 000 kJ). About 90% is lost at each transfer through respiration (heat), movement, excretion and uneaten parts.` };
    },
  };

  SLD['quadrat'] = {
    title: 'Quadrat sampling: population estimate',
    sliders: () => [
      { id: 'mean', label: 'Mean count per quadrat', min: 0.5, max: 20, step: 0.5, def: 6, unit: '' },
      { id: 'samples', label: 'Number of samples', min: 1, max: 30, step: 1, def: 10, unit: '' },
    ],
    primary: () => 'mean',
    curve: v => clamp(v.mean / 20, 0, 1),
    calc(v) {
      const estimate = v.mean * 1000;
      const reliable = v.samples >= 15 ? 'large sample' : v.samples >= 8 ? 'moderate sample' : 'small sample';
      return { metric: clamp(v.mean / 20, 0, 1), html: `Population estimate = mean × total area ÷ quadrat area = ${esc(round(v.mean, 1))} × 1000 = <b>${esc(fmtNum(estimate))} organisms</b> (assuming 1000 m² total, 1 m² quadrats). ${esc(v.samples)} samples = ${reliable}; more random samples make the estimate more reliable.` };
    },
  };

  SLD['population'] = {
    title: 'Population growth: birth and death rates',
    sliders: () => [
      { id: 'birth', label: 'Birth rate', min: 0, max: 10, step: 0.5, def: 5, unit: 'per 1000/yr' },
      { id: 'death', label: 'Death rate', min: 0, max: 10, step: 0.5, def: 3, unit: 'per 1000/yr' },
    ],
    primary: () => 'birth',
    curve: v => clamp(0.5 + (v.birth - v.death) / 20, 0, 1),
    calc(v) {
      const net = (v.birth - v.death) / 10;
      const trend = net > 0.05 ? 'growing' : net < -0.05 ? 'declining' : 'stable';
      const extra = net > 0 ? ` Doubling time ≈ ${esc(round(70 / net, 0))} years.` : '';
      return { metric: clamp(0.5 + (v.birth - v.death) / 20, 0, 1), html: `Net change = (${esc(round(v.birth, 1))} − ${esc(round(v.death, 1))}) ÷ 1000 = <b>${esc(round(net, 2))}% per year</b> → population is <b>${trend}</b>.${extra}` };
    },
  };

  SLD['greenhouse'] = {
    title: 'Greenhouse effect and atmospheric CO₂',
    sliders: () => [{ id: 'co2', label: 'Atmospheric CO₂', min: 380, max: 650, step: 5, def: 420, unit: 'ppm' }],
    primary: () => 'co2',
    curve: v => clamp((3 * Math.log2(Math.max(280, v.co2) / 280)) / 4, 0, 1),
    calc(v) {
      const warming = 3 * Math.log2(Math.max(280, v.co2) / 280);
      const level = warming < 1.5 ? 'moderate' : warming < 2.5 ? 'high' : 'very high';
      return { metric: clamp(warming / 4, 0, 1), html: `At <b>${esc(fmtNum(v.co2))} ppm</b> CO₂, equilibrium warming ≈ <b>${esc(round(warming, 2))} °C</b> above pre-industrial (${level} projection). CO₂ and methane absorb infrared radiation and re-radiate it back towards Earth; more greenhouse gases → more warming, melting ice and thermal expansion → sea-level rise.` };
    },
  };

  SLD['yield'] = {
    title: 'Limiting factors and crop yield',
    sliders: () => [
      { id: 'fertiliser', label: 'Fertiliser / nutrients', min: 0, max: 100, step: 5, def: 40, unit: '%' },
      { id: 'light', label: 'Light intensity', min: 0, max: 100, step: 5, def: 60, unit: '%' },
    ],
    primary: () => 'light',
    curve: v => clamp(Math.min(v.light, v.fertiliser) / 100, 0, 1),
    calc(v) {
      const light = Number(v.light), fert = Number(v.fertiliser);
      const limiting = light < fert ? 'light intensity' : fert < light ? 'fertiliser / mineral ions' : 'both equally';
      return { metric: clamp(Math.min(light, fert) / 100, 0, 1), html: `Yield index ≈ <b>${esc(Math.round(Math.min(light, fert)))}%</b>; currently limited by <b>${limiting}</b>. Law of limiting factors: increasing the factor in shortest supply raises yield until another factor becomes limiting. Excess fertiliser can wash into rivers and cause eutrophication.` };
    },
  };

  SLD['pest'] = {
    title: 'Pest control and crop loss',
    sliders: () => [
      { id: 'pests', label: 'Pest population', min: 0, max: 100, step: 5, def: 40, unit: '%' },
      { id: 'control', label: 'Control effectiveness', min: 0, max: 100, step: 5, def: 20, unit: '%' },
    ],
    primary: () => 'control',
    curve: v => clamp((v.pests * (1 - v.control / 100)) / 100, 0, 1),
    calc(v) {
      const loss = v.pests * (1 - v.control / 100) * 0.8;
      const saved = 100 - loss;
      return { metric: clamp(loss / 100, 0, 1), html: `Estimated crop loss ≈ <b>${esc(round(loss, 1))}%</b> (yield retained ≈ ${esc(round(saved, 1))}%). Biological control uses predators/parasites to reduce pests; pesticides can be effective but may harm non-target species, persist in food chains (bioaccumulation) or select resistant pests.` };
    },
  };

  SLD['pollution'] = {
    title: 'Water pollution, oxygen and biodiversity',
    sliders: () => [{ id: 'pollutant', label: 'Organic pollutant / sewage', min: 0, max: 100, step: 5, def: 20, unit: '%' }],
    primary: () => 'pollutant',
    curve: v => clamp(v.pollutant / 100, 0, 1),
    calc(v) {
      const oxygen = clamp(100 - v.pollutant * 0.85, 5, 100);
      const species = clamp(100 - v.pollutant * 0.95, 0, 100);
      return { metric: clamp(oxygen / 100, 0, 1), html: `Dissolved oxygen ≈ <b>${esc(Math.round(oxygen))}%</b> of normal; biodiversity index ≈ <b>${esc(Math.round(species))}%</b>. Sewage/sewage fungus and eutrophication cause bacteria to respire, using up oxygen; fish and sensitive invertebrates die, leaving pollution-tolerant indicator species.` };
    },
  };

  SLD['dna'] = {
    title: 'Gene mutation and protein function',
    sliders: () => [{ id: 'mutations', label: 'Mutations in the gene', min: 0, max: 10, step: 1, def: 0, unit: '' }],
    primary: () => 'mutations',
    curve: v => clamp(100 - v.mutations * 12, 0, 100) / 100,
    calc(v) {
      const n = Math.round(v.mutations);
      const effect = n === 0 ? 'No mutation: normal amino-acid sequence, so the protein folds correctly and works.'
        : n <= 1 ? 'One base substitution: may be silent (genetic code is degenerate) or change one amino acid; shape may still work.'
        : n <= 3 ? 'Several base changes: amino-acid sequence changes, so the protein’s 3-D shape (tertiary structure) may be altered and its active site may no longer fit.'
        : 'Many changes: the protein is likely non-functional or not made; this can remove an enzyme or structural protein and produce a faulty phenotype.';
      const fn = clamp(100 - n * 12, 0, 100);
      return { metric: clamp(fn / 100, 0, 1), html: `<b>${n}</b> mutation(s): estimated normal protein function ≈ <b>${esc(Math.round(fn))}%</b>. ${effect}` };
    },
  };

  SLD['peristalsis'] = {
    title: 'Peristalsis along the oesophagus',
    sliders: () => [{ id: 'contraction', label: 'Contraction wave', min: 0, max: 10, step: 1, def: 2, unit: '' }],
    primary: () => 'contraction',
    curve: v => clamp(v.contraction / 10, 0, 1),
    calc(v) {
      const c = clamp(Math.round(v.contraction), 0, 10);
      const progress = c * 11;
      return { metric: clamp(progress / 100, 0, 1), html: `Peristaltic wave at stage <b>${c}/10</b>: bolus is about <b>${esc(Math.round(progress))}%</b> of the way down the oesophagus${c >= 9 ? ' and reaches the stomach' : ''}. Circular muscles contract behind the bolus and longitudinal muscles relax/contract ahead; mucus lubricates the food.` };
    },
  };

  SLD['immunity'] = {
    title: 'Immunity: exposure and vaccination',
    extra: cfg => checkboxInput({ name: 'vaccinated', label: 'Vaccinated', value: cfg.vaccinated === true }),
    sliders: () => [{ id: 'exposure', label: 'Exposure / infection dose', min: 1, max: 5, step: 1, def: 1, unit: 'dose' }],
    primary: () => 'exposure',
    curve: v => clamp((v.exposure * (v.vaccinated ? 4 : 1)) / 20, 0, 1),
    calc(v) {
      const exp = Math.max(1, v.exposure);
      const vaccinated = !!v.vaccinated;
      const antibodies = clamp(exp * (vaccinated ? 4 : 1) * 25, 0, 100);
      const memory = vaccinated ? 'Memory cells already present from the vaccine: secondary response is faster and stronger.'
        : exp >= 2 ? 'Memory cells have formed after the earlier exposure.' : 'No memory cells yet: primary response is slow, so illness is likely.';
      return { metric: clamp(antibodies / 100, 0, 1), html: `Antibody level index ≈ <b>${esc(Math.round(antibodies))}%</b>. ${memory} Vaccination exposes you to a dead/weakened pathogen (antigen) so white blood cells make antibodies and memory cells without causing disease.` };
    },
  };

  SLD['vessels'] = {
    title: 'Vessel lumen, resistance and blood flow',
    sliders: () => [{ id: 'lumen', label: 'Lumen diameter', min: 10, max: 100, step: 5, def: 80, unit: '% of max' }],
    primary: () => 'lumen',
    curve: v => clamp(Math.pow(v.lumen / 100, 4), 0, 1),
    calc(v) {
      const r = Math.max(0.1, v.lumen / 100);
      const flow = Math.pow(r, 4);
      const resistance = 1 / Math.pow(r, 4);
      return { metric: clamp(flow, 0, 1), html: `At <b>${esc(fmtNum(v.lumen))}%</b> lumen: relative flow ≈ <b>${esc(round(flow * 100, 1))}%</b> and relative resistance ≈ <b>${esc(round(resistance, 1))}×</b> the wide-vessel value. Vasoconstriction narrows arterioles (smooth muscle contracts), raising resistance and reducing flow; vasodilation does the opposite, shunting blood to active muscles.` };
    },
  };

  SLD['pollination'] = {
    title: 'Pollination and seed set',
    sliders: () => [{ id: 'visits', label: 'Pollinator visits per flower', min: 0, max: 10, step: 1, def: 4, unit: '' }],
    primary: () => 'visits',
    curve: v => clamp((v.visits * 12) / 100, 0, 1),
    calc(v) {
      const visits = Math.max(0, v.visits);
      const seedSet = clamp(visits * 12, 0, 100);
      return { metric: seedSet / 100, html: `Seed/fruit set ≈ <b>${esc(Math.round(seedSet))}%</b> after ${esc(round(visits, 0))} pollinator visit(s). Pollinators transfer pollen from anther to stigma; more visits → more pollen lands on the stigma → more fertilisation and seeds. Wind-pollinated flowers rely on large amounts of light pollen instead.` };
    },
  };

  SLD['cloning'] = {
    title: 'Cloning: genetically identical offspring',
    sliders: () => [{ id: 'offspring', label: 'Offspring produced', min: 1, max: 20, step: 1, def: 4, unit: '' }],
    primary: () => 'offspring',
    curve: v => clamp(v.offspring / 20, 0, 1),
    calc(v) {
      const n = Math.max(1, Math.round(v.offspring));
      return { metric: clamp(n / 20, 0, 1), html: `<b>${n}</b> offspring, all <b>genetically identical</b> to the parent (100% clones). Cloning uses mitosis/asexual reproduction (cuttings, runners, tissue culture) so desired characteristics are preserved and many identical plants are produced quickly — but there is little genetic variation, so all are vulnerable to the same disease or environmental change.` };
    },
  };

  /* ------------------------------------------------------------------ */
  /* 3. sliderLab — generic engine for the SLD presets above             */
  /* ------------------------------------------------------------------ */
  const sliderLab = {
    render(step) {
      const preset = step.preset || 'density';
      const def = SLD[preset] || SLD['density'];
      const cfg = mergeCfg(step, {});
      const defs = def.sliders(cfg);
      const extra = def.extra ? def.extra(cfg) : '';
      const fields = defs.map(s => slider({
        name: s.id, label: s.label, min: s.min, max: s.max,
        step: s.step == null ? 1 : s.step,
        value: cfg[s.id] != null ? cfg[s.id] : s.def,
        unit: s.unit || '',
      })).join('');
      return `<div class="widget" data-widget="sliderLab" data-preset="${esc(preset)}">
        <div class="widget-head"><span class="widget-title">${esc(def.title)}</span><span class="tiny muted">${esc(step.task || '')}</span></div>
        <div class="widget-stage">${svg(def.title, `
          <rect x="46" y="24" width="268" height="150" rx="10" fill="none" stroke="currentColor" opacity=".14"/>
          <g data-s-curve></g>
          <line data-s-axis x1="46" y1="186" x2="314" y2="186" stroke="currentColor" opacity=".3"/>
          <circle data-s-dot r="6" fill="var(--accent, #b45309)"/>
          <text data-s-primary-label x="46" y="205" font-size="10" fill="currentColor" opacity=".65"></text>
          <text data-s-y-label x="46" y="17" font-size="10" fill="currentColor" opacity=".65"></text>
        `)}</div>
        <div class="widget-sliders">${extra}${fields}</div>
        <p class="widget-readout" data-widget-readout></p>
      </div>`;
    },
    mount(root, step) {
      const preset = step.preset || 'density';
      const def = SLD[preset] || SLD['density'];
      const cfg = mergeCfg(step, {});
      const defs = def.sliders(cfg);
      const curveG = root.querySelector('[data-s-curve]');
      const dot = root.querySelector('[data-s-dot]');
      const axisLabel = root.querySelector('[data-s-primary-label]');
      const yLabel = root.querySelector('[data-s-y-label]');
      const xPx = frac => 46 + frac * 268;
      const yPx = metric => 174 - clamp(metric, 0, 1) * 146;
      wire(root, values => {
        defs.forEach(s => {
          const el = root.querySelector(`.widget-slider[data-control="${s.id}"]`);
          if (!el) return;
          const visible = !def.show || !def.show[s.id] || !!def.show[s.id](values);
          el.hidden = !visible;
        });
        const primary = def.primary ? def.primary(values) : defs[0].id;
        const pdef = defs.find(s => s.id === primary) || defs[0];
        const pval = clamp(num(values[primary], pdef.def), pdef.min, pdef.max);
        const metricAt = v => {
          if (def.curve) return clamp(num(def.curve(v), 0), 0, 1);
          const out = def.calc(v);
          return clamp(num(out && out.metric, 0), 0, 1);
        };
        let d = '';
        const N = 44;
        for (let i = 0; i <= N; i += 1) {
          const frac = i / N;
          const sim = { ...values, [primary]: pdef.min + (pdef.max - pdef.min) * frac };
          const m = metricAt(sim);
          d += `${i ? 'L' : 'M'}${xPx(frac).toFixed(1)} ${yPx(m).toFixed(1)}`;
        }
        curveG.innerHTML = `<path d="${d}" fill="none" stroke="var(--accent, #b45309)" stroke-width="3" stroke-linecap="round"/>`;
        const frac = (pval - pdef.min) / Math.max(1e-9, pdef.max - pdef.min);
        const metric = metricAt(values);
        dot.setAttribute('cx', xPx(frac).toFixed(1));
        dot.setAttribute('cy', yPx(metric).toFixed(1));
        axisLabel.textContent = `${pdef.label}${pdef.unit ? ` / ${pdef.unit}` : ''} = ${fmtNum(pval)} → model ${Math.round(metric * 100)}%`;
        yLabel.textContent = def.title;
        defs.forEach(s => {
          if (typeof values[s.id] === 'number') setBadge(root, s.id, values[s.id], s.unit || '');
        });
        const result = def.calc(values);
        readout(root, result.html);
        root.dataset.primary = primary;
      });
    },
  };

  /* ------------------------------------------------------------------ */
  /* 4. circuitLab — series, parallel, Ohm's law and I–V curves          */
  /* ------------------------------------------------------------------ */
  const circuitLab = {
    render(step) {
      const preset = step.preset || 'series';
      const cfg = mergeCfg(step, {});
      const titles = {
        series: 'Series circuit: current and p.d. share',
        parallel: 'Parallel circuit: current splits',
        ohm: 'Ohm’s law: V = I R',
        iv: 'I–V characteristics: resistor vs lamp',
      };
      const defs = preset === 'parallel'
        ? [{ id: 'V', label: 'Supply p.d.', min: 0, max: 24, step: 1, def: 12, unit: 'V' },
           { id: 'R1', label: 'Resistor R₁', min: 1, max: 100, step: 1, def: 20, unit: 'Ω' },
           { id: 'R2', label: 'Resistor R₂', min: 1, max: 100, step: 1, def: 30, unit: 'Ω' }]
        : preset === 'ohm'
          ? [{ id: 'V', label: 'Potential difference', min: 0, max: 24, step: 1, def: 6, unit: 'V' },
             { id: 'R', label: 'Resistance', min: 1, max: 100, step: 1, def: 20, unit: 'Ω' }]
          : preset === 'iv'
            ? [{ id: 'V', label: 'Potential difference', min: 0, max: 12, step: 0.5, def: 6, unit: 'V' },
               { id: 'R', label: 'Resistor', min: 1, max: 50, step: 1, def: 10, unit: 'Ω' }]
            : [{ id: 'V', label: 'Supply p.d.', min: 0, max: 24, step: 1, def: 12, unit: 'V' },
               { id: 'R1', label: 'Resistor R₁', min: 1, max: 100, step: 1, def: 10, unit: 'Ω' },
               { id: 'R2', label: 'Resistor R₂', min: 1, max: 100, step: 1, def: 40, unit: 'Ω' }];
      const fields = defs.map(s => slider({
        name: s.id, label: s.label, min: s.min, max: s.max, step: s.step,
        value: cfg[s.id] != null ? cfg[s.id] : s.def, unit: s.unit || '',
      })).join('');
      return `<div class="widget" data-widget="circuitLab" data-preset="${esc(preset)}">
        <div class="widget-head"><span class="widget-title">${esc(titles[preset] || titles.series)}</span><span class="tiny muted">${esc(step.task || '')}</span></div>
        <div class="widget-stage">${svg(titles[preset] || 'Circuit', `<g data-c-stage></g>`)}</div>
        <div class="widget-sliders">${fields}</div>
        <p class="widget-readout" data-widget-readout></p>
      </div>`;
    },
    mount(root, step) {
      const preset = step.preset || 'series';
      const stage = root.querySelector('[data-c-stage]');
      wire(root, values => {
        if (preset === 'series') {
          const V = Math.max(0, values.V), R1 = Math.max(1, values.R1), R2 = Math.max(1, values.R2);
          const R = R1 + R2, I = V / R, V1 = I * R1, V2 = I * R2;
          const a1 = clamp(I * 12, 2, 18);
          stage.innerHTML = `
            <line x1="48" y1="110" x2="312" y2="110" stroke="currentColor" stroke-width="2" opacity=".45"/>
            <line x1="70" y1="72" x2="70" y2="148" stroke="currentColor" stroke-width="3"/>
            <line x1="60" y1="88" x2="80" y2="88" stroke="currentColor" stroke-width="2"/>
            <line x1="64" y1="136" x2="76" y2="136" stroke="currentColor" stroke-width="1.5"/>
            <rect x="128" y="92" width="70" height="36" rx="4" fill="none" stroke="var(--accent, #b45309)" stroke-width="3"/>
            <rect x="222" y="92" width="70" height="36" rx="4" fill="none" stroke="var(--accent, #b45309)" stroke-width="3"/>
            <text x="163" y="115" text-anchor="middle" font-size="12" fill="currentColor">R₁ ${fmtNum(R1)} Ω</text>
            <text x="257" y="115" text-anchor="middle" font-size="12" fill="currentColor">R₂ ${fmtNum(R2)} Ω</text>
            <text x="163" y="84" text-anchor="middle" font-size="10" fill="var(--accent, #b45309)" data-c-v1>${round(V1, 1)} V</text>
            <text x="257" y="84" text-anchor="middle" font-size="10" fill="var(--accent, #b45309)" data-c-v2>${round(V2, 1)} V</text>
            <line x1="94" y1="110" x2="${94 + a1 * 3}" y2="110" stroke="#0f766e" stroke-width="3" stroke-linecap="round" data-c-flow/>
            <polygon points="${94 + a1 * 3 + 10},110 ${94 + a1 * 3},105 ${94 + a1 * 3},115" fill="#0f766e"/>
            <text x="180" y="156" text-anchor="middle" font-size="12" fill="currentColor" data-c-current>I = ${round(I, 2)} A</text>`;
          setBadge(root, 'V', V, 'V'); setBadge(root, 'R1', R1, 'Ω'); setBadge(root, 'R2', R2, 'Ω');
          readout(root, `R<sub>total</sub> = R₁ + R₂ = ${fmtNum(R1)} + ${fmtNum(R2)} = <b>${fmtNum(R)} Ω</b>. I = V ÷ R = ${fmtNum(V)} ÷ ${fmtNum(R)} = <b>${round(I, 3)} A</b> — <b>the same current</b> flows through every component. V₁ = I R₁ = <b>${round(V1, 2)} V</b>, V₂ = I R₂ = <b>${round(V2, 2)} V</b>; V₁ + V₂ = ${round(V1 + V2, 2)} V = supply p.d.`);
        } else if (preset === 'parallel') {
          const V = Math.max(0, values.V), R1 = Math.max(1, values.R1), R2 = Math.max(1, values.R2);
          const I1 = V / R1, I2 = V / R2, It = I1 + I2, Rp = V > 0 ? V / It : 0;
          stage.innerHTML = `
            <line x1="96" y1="60" x2="280" y2="60" stroke="currentColor" stroke-width="2" opacity=".45"/>
            <line x1="96" y1="168" x2="280" y2="168" stroke="currentColor" stroke-width="2" opacity=".45"/>
            <line x1="96" y1="60" x2="96" y2="168" stroke="currentColor" stroke-width="2" opacity=".45"/>
            <line x1="280" y1="60" x2="280" y2="168" stroke="currentColor" stroke-width="2" opacity=".45"/>
            <line x1="168" y1="60" x2="168" y2="168" stroke="currentColor" stroke-width="2" opacity=".45"/>
            <line x1="224" y1="60" x2="224" y2="168" stroke="currentColor" stroke-width="2" opacity=".45"/>
            <rect x="146" y="98" width="44" height="28" rx="3" fill="none" stroke="var(--accent, #b45309)" stroke-width="3"/>
            <rect x="202" y="98" width="44" height="28" rx="3" fill="none" stroke="var(--accent, #b45309)" stroke-width="3"/>
            <text x="168" y="92" text-anchor="middle" font-size="10" fill="currentColor">R₁ ${fmtNum(R1)} Ω</text>
            <text x="224" y="92" text-anchor="middle" font-size="10" fill="currentColor">R₂ ${fmtNum(R2)} Ω</text>
            <text x="180" y="202" text-anchor="middle" font-size="11" fill="currentColor" data-c-current>I₁ = ${round(I1, 2)} A · I₂ = ${round(I2, 2)} A · I<sub>total</sub> = ${round(It, 2)} A</text>
            <text x="180" y="32" text-anchor="middle" font-size="11" fill="var(--accent, #b45309)">Each branch has the full ${round(V, 1)} V</text>`;
          setBadge(root, 'V', V, 'V'); setBadge(root, 'R1', R1, 'Ω'); setBadge(root, 'R2', R2, 'Ω');
          readout(root, `Each branch has the <b>full supply p.d.</b> (${round(V, 1)} V). I₁ = V ÷ R₁ = <b>${round(I1, 2)} A</b>; I₂ = V ÷ R₂ = <b>${round(I2, 2)} A</b>; total current = I₁ + I₂ = <b>${round(It, 2)} A</b>. Equivalent resistance 1/R = 1/R₁ + 1/R₂ → R ≈ <b>${round(Rp, 2)} Ω</b>, smaller than either resistor.`);
        } else if (preset === 'ohm') {
          const V = Math.max(0, values.V), R = Math.max(1, values.R), I = V / R;
          const x2 = 70 + clamp(V / 24, 0, 1) * 200;
          const y2 = 170 - clamp(I / 24, 0, 1) * 120;
          stage.innerHTML = `
            <line x1="60" y1="170" x2="300" y2="170" stroke="currentColor" opacity=".4"/>
            <line x1="60" y1="40" x2="60" y2="170" stroke="currentColor" opacity=".4"/>
            <line x1="60" y1="170" x2="70" y2="170" stroke="currentColor" opacity=".4"/>
            <line x1="60" y1="170" x2="300" y2="170" stroke="var(--accent, #b45309)" stroke-width="2.5" data-c-iv-line/>
            <line x1="${x2.toFixed(1)}" y1="${y2.toFixed(1)}" x2="300" y2="170" stroke="currentColor" opacity=".12" stroke-dasharray="3 4"/>
            <line x1="${x2.toFixed(1)}" y1="${y2.toFixed(1)}" x2="60" y2="${y2.toFixed(1)}" stroke="currentColor" opacity=".12" stroke-dasharray="3 4"/>
            <circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="6" fill="var(--accent, #b45309)" data-c-dot/>
            <text x="300" y="188" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">V / V</text>
            <text x="52" y="38" font-size="10" fill="currentColor" opacity=".6">I / A</text>
            <text x="${Math.min(x2 + 10, 240).toFixed(1)}" y="${Math.max(y2 - 8, 48).toFixed(1)}" font-size="11" fill="currentColor">I = ${round(I, 2)} A</text>`;
          setBadge(root, 'V', V, 'V'); setBadge(root, 'R', R, 'Ω');
          readout(root, `I = V ÷ R = ${fmtNum(V)} ÷ ${fmtNum(R)} = <b>${round(I, 3)} A</b>. Rearranging: R = V ÷ I and V = I R. For an ohmic conductor at constant temperature, I is directly proportional to V, so the I–V graph is a straight line through the origin.`);
        } else {
          const V = Math.max(0, values.V), R = Math.max(1, values.R);
          const Ires = V / R;
          const Ilamp = 0.6 * Math.sqrt(V) * (10 / R);
          const x2 = 66 + clamp(V / 12, 0, 1) * 230;
          const y2 = 166 - clamp(Ires / 6, 0, 1) * 116;
          const y3 = 166 - clamp(Ilamp / 6, 0, 1) * 116;
          stage.innerHTML = `
            <line x1="60" y1="170" x2="302" y2="170" stroke="currentColor" opacity=".4"/>
            <line x1="60" y1="40" x2="60" y2="170" stroke="currentColor" opacity=".4"/>
            <line x1="60" y1="170" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--accent, #b45309)" stroke-width="3" data-c-res-line/>
            <line x1="60" y1="170" x2="${x2.toFixed(1)}" y2="${y3.toFixed(1)}" stroke="#0f766e" stroke-width="3" stroke-dasharray="5 4" data-c-lamp-line/>
            <circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="5" fill="var(--accent, #b45309)" data-c-dot/>
            <circle cx="${x2.toFixed(1)}" cy="${y3.toFixed(1)}" r="5" fill="#0f766e" data-c-dot-lamp/>
            <text x="302" y="188" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">V / V</text>
            <text x="52" y="38" font-size="10" fill="currentColor" opacity=".6">I / A</text>
            <text x="210" y="54" font-size="10" fill="var(--accent, #b45309)">resistor</text>
            <text x="210" y="68" font-size="10" fill="#0f766e">filament lamp</text>`;
          setBadge(root, 'V', V, 'V'); setBadge(root, 'R', R, 'Ω');
          readout(root, `At ${round(V, 1)} V: resistor current = <b>${round(Ires, 2)} A</b>; lamp current ≈ <b>${round(Ilamp, 2)} A</b>. The resistor’s I–V line is straight (constant resistance). The lamp’s curve flattens at higher p.d. because the filament heats up, so its resistance increases.`);
        }
      });
    },
  };

  /* ------------------------------------------------------------------ */
  /* 5. heatingLab — heating/cooling curves and specific heat capacity   */
  /* ------------------------------------------------------------------ */
  const heatingLab = {
    render(step) {
      const preset = step.preset || 'curve';
      const cfg = mergeCfg(step, {});
      const titles = { curve: 'Heating curve of water', shc: 'Specific heat capacity (E = m c ΔT)', cooling: 'Cooling curve' };
      const fields = preset === 'shc'
        ? [slider({ name: 'm', label: 'Mass', min: 0.5, max: 5, step: 0.5, value: cfg.m != null ? cfg.m : 1, unit: 'kg' }),
           slider({ name: 'dT', label: 'Temperature rise', min: 5, max: 80, step: 5, value: cfg.dT != null ? cfg.dT : 30, unit: '°C' })]
        : [slider({ name: 't', label: 'Time', min: 0, max: preset === 'cooling' ? 60 : 45, step: 1, value: cfg.t != null ? cfg.t : (preset === 'cooling' ? 10 : 5), unit: 'min' })];
      return `<div class="widget" data-widget="heatingLab" data-preset="${esc(preset)}">
        <div class="widget-head"><span class="widget-title">${esc(titles[preset] || titles.curve)}</span><span class="tiny muted">${esc(step.task || '')}</span></div>
        <div class="widget-stage">${svg(titles[preset] || 'Graph', `
          <g stroke="currentColor" opacity=".16"><line x1="46" y1="20" x2="46" y2="186"/><line x1="46" y1="186" x2="330" y2="186"/></g>
          <path data-h-curve fill="none" stroke="var(--accent, #b45309)" stroke-width="3" stroke-linejoin="round"/>
          <line data-h-marker x1="0" y1="24" x2="0" y2="186" stroke="#0f766e" stroke-width="1.5" stroke-dasharray="4 4"/>
          <circle data-h-dot r="5" fill="var(--accent, #b45309)"/>
          <text data-h-ylabel x="50" y="14" font-size="10" fill="currentColor" opacity=".65"></text>
          <text data-h-xlabel x="326" y="202" text-anchor="end" font-size="10" fill="currentColor" opacity=".65"></text>
        `)}</div>
        <div class="widget-sliders">${fields}</div>
        <p class="widget-readout" data-widget-readout></p>
      </div>`;
    },
    mount(root, step) {
      const preset = step.preset || 'curve';
      const curve = root.querySelector('[data-h-curve]');
      const marker = root.querySelector('[data-h-marker]');
      const dot = root.querySelector('[data-h-dot]');
      const ylabel = root.querySelector('[data-h-ylabel]');
      const xlabel = root.querySelector('[data-h-xlabel]');
      const X = (frac, x0 = 46, w = 280) => x0 + clamp(frac, 0, 1) * w;
      const Y = (frac) => 182 - clamp(frac, 0, 1) * 158;
      wire(root, values => {
        if (preset === 'shc') {
          const m = Math.max(0.01, values.m), dT = Math.max(0, values.dT);
          const c = 4200;
          const E = m * c * dT;
          const frac = clamp(E / (5 * c * 80), 0, 1);
          const path = `M${X(0)} ${Y(0)} L${X(1)} ${Y(1)}`;
          curve.setAttribute('d', path);
          dot.setAttribute('cx', X(frac).toFixed(1));
          dot.setAttribute('cy', Y(frac).toFixed(1));
          marker.setAttribute('x1', X(frac).toFixed(1));
          marker.setAttribute('x2', X(frac).toFixed(1));
          ylabel.textContent = 'Energy transferred';
          xlabel.textContent = 'E = m c ΔT (c water = 4200 J/kg°C)';
          setBadge(root, 'm', m, 'kg'); setBadge(root, 'dT', dT, '°C');
          readout(root, `E = m c ΔT = ${fmtNum(m)} × 4200 × ${fmtNum(dT)} = <b>${fmtNum(E)} J</b> = <b>${round(E / 1000, 1)} kJ</b>. Specific heat capacity is the energy needed to raise 1 kg by 1 °C; water’s high value means it warms slowly and is good for cooling/transporting heat.`);
          return;
        }
        if (preset === 'cooling') {
          const t = Math.max(0, values.t);
          const temp = 20 + 70 * Math.exp(-t / 12);
          const path = `M${X(0)} ${Y(1)} L${X(1)} ${Y((temp - 20) / 70)}`;
          curve.setAttribute('d', path);
          const frac = t / 60;
          dot.setAttribute('cx', X(frac).toFixed(1));
          dot.setAttribute('cy', Y((temp - 20) / 70).toFixed(1));
          marker.setAttribute('x1', X(frac).toFixed(1));
          marker.setAttribute('x2', X(frac).toFixed(1));
          ylabel.textContent = 'Temperature above room (cooling)';
          xlabel.textContent = 'Time / minutes →';
          setBadge(root, 't', t, 'min');
          const rate = 70 / 12 * Math.exp(-t / 12);
          readout(root, `After ${round(t, 0)} min the object is at <b>${round(temp, 1)} °C</b> (room = 20 °C), cooling at ≈ <b>${round(rate, 2)} °C/min</b>. The curve flattens as the temperature difference from the surroundings falls, so the rate of heat loss decreases (Newton’s law of cooling).`);
          return;
        }
        const t = Math.max(0, values.t);
        const tempAt = tt => {
          if (tt <= 5) return -10 + 10 * (tt / 5);
          if (tt <= 12) return 0;
          if (tt <= 27) return (tt - 12) / 15 * 100;
          return 100;
        };
        const stateAt = tt => tt <= 5 ? 'ice warming (solid)' : tt <= 12 ? 'ice melting at 0 °C (solid + liquid)' : tt <= 27 ? 'water warming (liquid)' : 'water boiling at 100 °C (liquid + gas)';
        let d = '';
        for (let i = 0; i <= 45; i += 1) {
          const tt = i;
          const temp = tempAt(tt);
          const py = 182 - clamp((temp + 10) / 120, 0, 1) * 158;
          d += `${i ? 'L' : 'M'}${X(tt / 45).toFixed(1)} ${py.toFixed(1)}`;
        }
        curve.setAttribute('d', d);
        const temp = tempAt(t);
        const py = 182 - clamp((temp + 10) / 120, 0, 1) * 158;
        dot.setAttribute('cx', X(t / 45).toFixed(1));
        dot.setAttribute('cy', py.toFixed(1));
        marker.setAttribute('x1', X(t / 45).toFixed(1));
        marker.setAttribute('x2', X(t / 45).toFixed(1));
        ylabel.textContent = 'Temperature / °C';
        xlabel.textContent = 'Time / min →  (flat parts = state change)';
        setBadge(root, 't', t, 'min');
        readout(root, `At ${round(t, 0)} min: temperature = <b>${round(temp, 0)} °C</b>, state: <b>${stateAt(t)}</b>. On a flat plateau, energy is breaking intermolecular bonds (latent heat) rather than raising temperature; the thermometer stays constant while the substance changes state.`);
      });
    },
  };

  /* ------------------------------------------------------------------ */
  /* 6. gasLab — Boyle's law, pressure/temperature and kinetic theory    */
  /* ------------------------------------------------------------------ */
  const gasLab = {
    render(step) {
      const preset = step.preset || 'temperature';
      const cfg = mergeCfg(step, {});
      const titles = { boyle: 'Boyle’s law (p V = constant)', temperature: 'Gas laws and absolute temperature', kinetic: 'Kinetic particle model' };
      const fields = preset === 'boyle'
        ? [slider({ name: 'V', label: 'Volume', min: 1, max: 10, step: 0.5, value: cfg.V != null ? cfg.V : 4, unit: 'dm³' })]
        : preset === 'kinetic'
          ? [slider({ name: 'T', label: 'Temperature', min: 50, max: 800, step: 10, value: cfg.T != null ? cfg.T : 300, unit: 'K' })]
          : [selectInput({ name: 'mode', label: 'Fixed quantity', value: cfg.mode === 'volume' ? 'volume' : 'pressure', options: [['pressure', 'pressure (V fixed)'], ['volume', 'volume (p fixed)']] }),
             slider({ name: 'T', label: 'Absolute temperature', min: 100, max: 600, step: 10, value: cfg.T != null ? cfg.T : 300, unit: 'K' })];
      return `<div class="widget" data-widget="gasLab" data-preset="${esc(preset)}">
        <div class="widget-head"><span class="widget-title">${esc(titles[preset] || titles.boyle)}</span><span class="tiny muted">${esc(step.task || '')}</span></div>
        <div class="widget-stage">${svg(titles[preset] || 'Gas', `<g data-gas-stage></g>`)}</div>
        <div class="widget-sliders">${fields}</div>
        <p class="widget-readout" data-widget-readout></p>
      </div>`;
    },
    mount(root, step) {
      const preset = step.preset || 'temperature';
      const stage = root.querySelector('[data-gas-stage]');
      wire(root, values => {
        if (preset === 'boyle') {
          const V = Math.max(0.5, values.V);
          const k = 120;
          const P = k / V;
          const xMax = 10, pMax = 120;
          let d = '';
          for (let i = 0; i <= 50; i += 1) {
            const v = 1 + (9 * i) / 50;
            const p = k / v;
            d += `${i ? 'L' : 'M'}${(56 + (v / xMax) * 250).toFixed(1)} ${(170 - (p / pMax) * 140).toFixed(1)}`;
          }
          const cx = 56 + (V / xMax) * 250;
          const cy = 170 - (P / pMax) * 140;
          stage.innerHTML = `
            <line x1="56" y1="170" x2="306" y2="170" stroke="currentColor" opacity=".35"/>
            <line x1="56" y1="30" x2="56" y2="170" stroke="currentColor" opacity=".35"/>
            <path d="${d}" fill="none" stroke="var(--accent, #b45309)" stroke-width="3"/>
            <line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${cx.toFixed(1)}" y2="170" stroke="currentColor" opacity=".2" stroke-dasharray="3 4"/>
            <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6" fill="#0f766e"/>
            <text x="306" y="187" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">V / dm³</text>
            <text x="48" y="28" font-size="10" fill="currentColor" opacity=".6">p / kPa</text>
            <text x="${Math.min(cx + 10, 250).toFixed(1)}" y="${Math.max(cy - 8, 40).toFixed(1)}" font-size="11" fill="currentColor">p = ${round(P, 1)} kPa</text>`;
          setBadge(root, 'V', V, 'dm³');
          readout(root, `At V = ${round(V, 1)} dm³ and constant temperature, p = k ÷ V = 120 ÷ ${round(V, 1)} = <b>${round(P, 1)} kPa</b>, so pV = <b>${round(P * V, 0)} kPa·dm³</b> (constant). Halving the volume doubles the pressure because particles hit the walls twice as often.`);
        } else if (preset === 'temperature') {
          const T = Math.max(50, values.T);
          const mode = values.mode === 'volume' ? 'volume' : 'pressure';
          const P = 100 * (T / 300);
          const V = 24 * (T / 300);
          const frac = clamp(T / 600, 0, 1);
          stage.innerHTML = `
            <line x1="56" y1="170" x2="306" y2="170" stroke="currentColor" opacity=".35"/>
            <line x1="56" y1="30" x2="56" y2="170" stroke="currentColor" opacity=".35"/>
            <line x1="56" y1="170" x2="${(56 + frac * 250).toFixed(1)}" y2="${(170 - frac * 132).toFixed(1)}" stroke="var(--accent, #b45309)" stroke-width="4" stroke-linecap="round"/>
            <circle cx="${(56 + frac * 250).toFixed(1)}" cy="${(170 - frac * 132).toFixed(1)}" r="6" fill="#0f766e"/>
            <text x="306" y="187" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">T / K</text>
            <text x="48" y="28" font-size="10" fill="currentColor" opacity=".6">${mode === 'pressure' ? 'p / kPa' : 'V / dm³'}</text>
            <text x="180" y="52" text-anchor="middle" font-size="11" fill="currentColor">${mode === 'pressure' ? `p = ${round(P, 1)} kPa` : `V = ${round(V, 1)} dm³`} at ${round(T, 0)} K</text>`;
          setBadge(root, 'T', T, 'K');
          readout(root, `At T = ${round(T, 0)} K (${round(T - 273, 0)} °C): ${mode === 'pressure' ? `pressure = ${round(P, 1)} kPa` : `volume = ${round(V, 1)} dm³`} (${mode === 'pressure' ? 'volume fixed' : 'pressure fixed'}). Gas pressure/volume is directly proportional to <b>absolute temperature in kelvin</b>; doubling T from 300 K to 600 K doubles ${mode}. Always convert °C to K by adding 273.`);
        } else {
          const T = Math.max(50, values.T);
          const frac = clamp((T - 50) / 750, 0, 1);
          const speed = Math.sqrt(T / 300);
          const r = 5 + frac * 3;
          const particles = [];
          for (let i = 0; i < 14; i += 1) {
            const angle = i * 1.7;
            const radius = 30 + ((i * 37) % 100);
            const px = 180 + Math.cos(angle) * radius * (0.6 + frac * 0.25);
            const py = 108 + Math.sin(angle) * radius * 0.55;
            const trail = 4 + frac * 20;
            particles.push(`<line x1="${(px - trail * Math.cos(angle)).toFixed(1)}" y1="${(py - trail * Math.sin(angle) * 0.6).toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="var(--accent, #b45309)" stroke-width="2" opacity=".45"/><circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r.toFixed(1)}" fill="#0f766e" opacity=".85"/>`);
          }
          stage.innerHTML = `
            <rect x="56" y="34" width="248" height="146" rx="10" fill="none" stroke="currentColor" opacity=".35" stroke-width="2"/>
            ${particles.join('')}
            <text x="180" y="198" text-anchor="middle" font-size="11" fill="currentColor">mean particle speed ∝ √T ≈ ${round(speed, 2)}× at 300 K</text>`;
          setBadge(root, 'T', T, 'K');
          readout(root, `At <b>${round(T, 0)} K</b> (${round(T - 273, 0)} °C), gas particles move <b>${round(speed, 2)}×</b> as fast as at 300 K. Heating transfers kinetic energy to particles: they move faster and collide with the container walls more often and harder, so gas pressure rises.`);
        }
      });
    },
  };

  /* ------------------------------------------------------------------ */
  /* 7. waveLab — wave speed, Doppler effect and EM spectrum             */
  /* ------------------------------------------------------------------ */
  const waveLab = {
    render(step) {
      const preset = step.preset || 'wave';
      const cfg = mergeCfg(step, {});
      const titles = { wave: 'Wave speed (v = f λ)', doppler: 'Doppler effect', em: 'Electromagnetic spectrum' };
      let fields = '';
      if (preset === 'wave') {
        const f = cfg.f != null ? Number(cfg.f) : 2;
        const fMin = cfg.fMin != null ? Number(cfg.fMin) : 0.5;
        const fMax = cfg.fMax != null ? Number(cfg.fMax) : Math.max(10, Math.ceil(f * 3));
        const stepSize = (fMax - fMin) > 100 ? 10 : 0.5;
        fields = `${slider({ name: 'f', label: 'Frequency', min: fMin, max: fMax, step: stepSize, value: f, unit: 'Hz' })}${slider({ name: 'amp', label: 'Amplitude', min: 1, max: 5, step: 0.5, value: 2, unit: 'units' })}`;
      } else if (preset === 'doppler') {
        fields = slider({ name: 'vs', label: 'Source speed', min: 0, max: 250, step: 5, value: cfg.sourceSpeed != null ? Number(cfg.sourceSpeed) : 80, unit: 'm/s' });
      } else {
        fields = slider({ name: 'band', label: 'EM band (1–7)', min: 1, max: 7, step: 1, value: cfg.band != null ? Number(cfg.band) : 2, unit: '' });
      }
      return `<div class="widget" data-widget="waveLab" data-preset="${esc(preset)}">
        <div class="widget-head"><span class="widget-title">${esc(titles[preset] || titles.wave)}</span><span class="tiny muted">${esc(step.task || '')}</span></div>
        <div class="widget-stage">${svg(titles[preset] || 'Wave', `<g data-w-stage></g>`)}</div>
        <div class="widget-sliders">${fields}</div>
        <p class="widget-readout" data-widget-readout></p>
      </div>`;
    },
    mount(root, step) {
      const preset = step.preset || 'wave';
      const cfg = mergeCfg(step, {});
      const stage = root.querySelector('[data-w-stage]');
      wire(root, values => {
        if (preset === 'wave') {
          const f = Math.max(0.01, values.f);
          const amp = clamp(values.amp, 1, 5);
          const speed = cfg.speed != null ? Number(cfg.speed) : 340;
          const fMin = cfg.fMin != null ? Number(cfg.fMin) : 0.5;
          const fMax = cfg.fMax != null ? Number(cfg.fMax) : Math.max(10, Math.ceil((cfg.f != null ? Number(cfg.f) : 2) * 3));
          const lambda = speed / f;
          const pxLambda = clamp(40 * ((speed / f) / (speed / fMax)), 16, 270);
          const ampPx = 10 + (amp - 1) / 4 * 66;
          let d = '';
          for (let i = 0; i <= 110; i += 1) {
            const x = 46 + (268 * i) / 110;
            const y = 112 - ampPx * Math.sin(((x - 46) / pxLambda) * Math.PI * 2);
            d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
          }
          stage.innerHTML = `
            <line x1="46" y1="112" x2="314" y2="112" stroke="currentColor" opacity=".2" stroke-dasharray="3 5"/>
            <path d="${d}" fill="none" stroke="var(--accent, #b45309)" stroke-width="3" stroke-linejoin="round"/>
            <line x1="46" y1="${(112 - ampPx).toFixed(1)}" x2="46" y2="${(112 + ampPx).toFixed(1)}" stroke="#0f766e" stroke-width="2"/>
            <text x="54" y="${(112 - ampPx - 4).toFixed(1)}" font-size="10" fill="#0f766e">amplitude = ${fmtNum(amp)} units</text>
            <text x="314" y="24" text-anchor="end" font-size="11" fill="currentColor">v = ${fmtNum(speed)} m/s · f = ${fmtNum(f)} Hz · λ = ${round(lambda, 2)} m</text>
            <text x="180" y="203" text-anchor="middle" font-size="10" fill="currentColor" opacity=".65">wavelength = distance between identical points on adjacent waves</text>`;
          setBadge(root, 'f', f, 'Hz'); setBadge(root, 'amp', amp, '');
          readout(root, `λ = v ÷ f = ${fmtNum(speed)} ÷ ${fmtNum(f)} = <b>${round(lambda, 3)} m</b>. At fixed speed, higher frequency means a shorter wavelength (f and λ are inversely proportional); increasing amplitude increases the wave’s energy/height but does not change wavelength or speed.`);
        } else if (preset === 'doppler') {
          const v = 340, f = 440;
          const vs = clamp(values.vs, 0, 250);
          const fAhead = f * v / (v - vs);
          const fBehind = f * v / (v + vs);
          const lAhead = (v - vs) / f;
          const lBehind = (v + vs) / f;
          const shift = (fAhead - f) / f * 100;
          const cx = 190, cy = 112;
          const front = [1, 2, 3, 4].map(i => {
            const r = i * 34 - (vs / 250) * 24 * i / 4;
            return `<path d="M${cx + r} ${cy} A${r} ${r} 0 0 1 ${cx} ${cy - r}" fill="none" stroke="var(--accent, #b45309)" stroke-width="2" opacity=".65"/>`;
          }).join('');
          const back = [1, 2, 3, 4].map(i => {
            const r = i * 30 + (vs / 250) * 26 * i / 4;
            return `<path d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx} ${cy - r}" fill="none" stroke="#0f766e" stroke-width="2" opacity=".65"/>`;
          }).join('');
          stage.innerHTML = `
            <line x1="30" y1="${cy}" x2="330" y2="${cy}" stroke="currentColor" opacity=".15"/>
            ${back}${front}
            <circle cx="${cx}" cy="${cy}" r="8" fill="#0f766e"/>
            <line x1="${cx}" y1="${cy}" x2="${cx + 34 + (vs / 250) * 20}" y2="${cy}" stroke="#0f766e" stroke-width="3"/>
            <polygon points="${cx + 44 + (vs / 250) * 20},${cy} ${cx + 34 + (vs / 250) * 20},${cy - 5} ${cx + 34 + (vs / 250) * 20},${cy + 5}" fill="#0f766e"/>
            <text x="330" y="32" text-anchor="end" font-size="10" fill="var(--accent, #b45309)">ahead: f = ${round(fAhead, 1)} Hz, λ = ${round(lAhead, 3)} m</text>
            <text x="30" y="32" font-size="10" fill="#0f766e">behind: f = ${round(fBehind, 1)} Hz, λ = ${round(lBehind, 3)} m</text>
            <text x="180" y="203" text-anchor="middle" font-size="10" fill="currentColor" opacity=".65">source moving right at ${round(vs, 0)} m/s (sound v = 340 m/s)</text>`;
          setBadge(root, 'vs', vs, 'm/s');
          readout(root, `Source speed ${round(vs, 0)} m/s: ahead f = f v/(v−v<sub>s</sub>) = <b>${round(fAhead, 1)} Hz</b> (λ = ${round(lAhead, 3)} m); behind f = f v/(v+v<sub>s</sub>) = <b>${round(fBehind, 1)} Hz</b> (λ = ${round(lBehind, 3)} m). Relative shift ≈ <b>${round(shift, 1)}%</b>. Wavefronts bunch up ahead (higher frequency, shorter wavelength) and spread out behind (lower frequency); this is red-shift/blue-shift for light from galaxies.`);
        } else {
          const band = clamp(Math.round(values.band), 1, 7) - 1;
          const b = bandInfo[band];
          const cx = 48 + (band + 0.5) * 38;
          const cols = ['#64748b', '#7c3aed', '#dc2626', '#f59e0b', '#16a34a', '#2563eb', '#6d28d9'];
          stage.innerHTML = `
            <g>${bandInfo.map((x, i) => `<rect x="${48 + i * 38}" y="72" width="34" height="64" rx="4" fill="${cols[i]}" opacity="${i === band ? 1 : 0.28}"/>`).join('')}</g>
            <polygon points="${cx},64 ${cx - 7},52 ${cx + 7},52" fill="currentColor"/>
            <text x="180" y="40" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">${esc(b.name)}</text>
            <text x="180" y="164" text-anchor="middle" font-size="10" fill="currentColor" opacity=".75">wavelength ${esc(b.wave)}</text>
            <text x="180" y="184" text-anchor="middle" font-size="10" fill="currentColor" opacity=".65">${esc(b.use)}</text>
            <text x="180" y="204" text-anchor="middle" font-size="10" fill="currentColor" opacity=".65">hazard: ${esc(b.risk)}</text>`;
          setBadge(root, 'band', band + 1, '');
          readout(root, `Band ${band + 1}/7: <b>${esc(b.name)}</b> — wavelength ${esc(b.wave)}, use: ${esc(b.use)}, hazard: ${esc(b.risk)}. All EM waves are transverse and travel at 3 × 10⁸ m/s in a vacuum; as wavelength decreases, frequency and energy increase.`);
        }
      });
    },
  };

  /* ------------------------------------------------------------------ */
  /* 8. rayLab — reflection, refraction and total internal reflection    */
  /* ------------------------------------------------------------------ */
  const rayLab = {
    render(step) {
      const preset = step.preset || 'reflection';
      const cfg = mergeCfg(step, {});
      const titles = { reflection: 'Reflection at a plane mirror', refraction: 'Refraction (Snell’s law)', tir: 'Total internal reflection' };
      let fields = slider({ name: 'angle', label: 'Angle of incidence', min: 0, max: 85, step: 1, value: cfg.angle != null ? cfg.angle : 30, unit: '°' });
      if (preset !== 'reflection') {
        fields += slider({ name: 'n', label: 'Refractive index n', min: 1.01, max: 2, step: 0.01, value: cfg.n != null ? cfg.n : 1.5, unit: '' });
      }
      return `<div class="widget" data-widget="rayLab" data-preset="${esc(preset)}">
        <div class="widget-head"><span class="widget-title">${esc(titles[preset] || titles.reflection)}</span><span class="tiny muted">${esc(step.task || '')}</span></div>
        <div class="widget-stage">${svg(titles[preset] || 'Ray diagram', `<g data-r-stage></g>`)}</div>
        <div class="widget-sliders">${fields}</div>
        <p class="widget-readout" data-widget-readout></p>
      </div>`;
    },
    mount(root, step) {
      const preset = step.preset || 'reflection';
      const stage = root.querySelector('[data-r-stage]');
      const rad = deg => deg * Math.PI / 180;
      const X = (x, y, len, ang) => (x + len * Math.sin(rad(ang))).toFixed(1);
      const Y = (x, y, len, ang) => (y - len * Math.cos(rad(ang))).toFixed(1);
      wire(root, values => {
        const angle = clamp(values.angle, 0, 85);
        if (preset === 'reflection') {
          const P = { x: 180, y: 162 };
          const inc = { x: X(P.x, P.y, 125, -angle), y: Y(P.x, P.y, 125, -angle) };
          const ref = { x: X(P.x, P.y, 125, angle), y: Y(P.x, P.y, 125, angle) };
          stage.innerHTML = `
            <rect x="46" y="162" width="268" height="24" fill="currentColor" opacity=".12"/>
            <line x1="46" y1="162" x2="314" y2="162" stroke="currentColor" stroke-width="3" opacity=".55"/>
            <line x1="${P.x}" y1="34" x2="${P.x}" y2="194" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 4" opacity=".6"/>
            <line x1="${inc.x}" y1="${inc.y}" x2="${P.x}" y2="${P.y}" stroke="var(--accent, #b45309)" stroke-width="3"/>
            <polygon points="${P.x},${P.y} ${Number(inc.x) + 8},${Number(inc.y) + 4} ${Number(inc.x) + 2},${Number(inc.y) - 4}" fill="var(--accent, #b45309)"/>
            <line x1="${P.x}" y1="${P.y}" x2="${ref.x}" y2="${ref.y}" stroke="#0f766e" stroke-width="3"/>
            <polygon points="${ref.x},${ref.y} ${Number(ref.x) - 8},${Number(ref.y) - 2} ${Number(ref.x) - 2},${Number(ref.y) + 6}" fill="#0f766e"/>
            <text x="${P.x - 46}" y="86" font-size="11" fill="var(--accent, #b45309)">i = ${round(angle, 0)}°</text>
            <text x="${P.x + 12}" y="86" font-size="11" fill="#0f766e">r = ${round(angle, 0)}°</text>
            <text x="180" y="204" text-anchor="middle" font-size="10" fill="currentColor" opacity=".65">normal</text>
            <text x="52" y="156" font-size="10" fill="currentColor" opacity=".65">plane mirror</text>`;
          setBadge(root, 'angle', angle, '°');
          readout(root, `Angle of incidence i = ${round(angle, 0)}° → angle of reflection r = <b>${round(angle, 0)}°</b>. Law of reflection: i = r, with the incident ray, reflected ray and normal all in the same plane; angles are measured from the <b>normal</b>. A plane mirror forms a virtual, upright, laterally inverted image of the same size.`);
        } else if (preset === 'refraction') {
          const n = clamp(values.n, 1.01, 2);
          const sin2 = Math.sin(rad(angle)) / n;
          const a2 = Math.asin(clamp(sin2, 0, 1)) * 180 / Math.PI;
          const P = { x: 180, y: 132 };
          const inc = { x: X(P.x, P.y, 110, -angle), y: Y(P.x, P.y, 110, -angle) };
          const refr = { x: X(P.x, P.y, 96, 180 - a2), y: Y(P.x, P.y, 96, 180 - a2) };
          const yRefl = (P.y - 96 * Math.cos(rad(angle))).toFixed(1);
          stage.innerHTML = `
            <rect x="46" y="132" width="268" height="72" fill="var(--accent, #b45309)" opacity=".07"/>
            <line x1="46" y1="132" x2="314" y2="132" stroke="currentColor" stroke-width="2" opacity=".55"/>
            <line x1="${P.x}" y1="26" x2="${P.x}" y2="204" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 4" opacity=".55"/>
            <line x1="${inc.x}" y1="${inc.y}" x2="${P.x}" y2="${P.y}" stroke="var(--accent, #b45309)" stroke-width="3"/>
            <line x1="${P.x}" y1="${P.y}" x2="${refr.x}" y2="${refr.y}" stroke="#0f766e" stroke-width="3"/>
            <line x1="${P.x}" y1="${P.y}" x2="${X(P.x, P.y, 85, angle)}" y2="${yRefl}" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 4" opacity=".35"/>
            <text x="56" y="58" font-size="11" fill="currentColor">air (n = 1.00)</text>
            <text x="56" y="196" font-size="11" fill="var(--accent, #b45309)">medium (n = ${round(n, 2)})</text>
            <text x="${P.x - 58}" y="84" font-size="11" fill="var(--accent, #b45309)">i = ${round(angle, 0)}°</text>
            <text x="${P.x + 10}" y="158" font-size="11" fill="#0f766e">r = ${round(a2, 1)}°</text>`;
          setBadge(root, 'angle', angle, '°'); setBadge(root, 'n', n, '');
          readout(root, `Snell’s law: n₁ sin i = n₂ sin r → sin r = sin ${round(angle, 0)}° ÷ ${round(n, 2)} = ${round(sin2, 3)} → r = <b>${round(a2, 1)}°</b>. Entering a denser medium the ray bends <b>towards the normal</b>; speed in the medium v = c ÷ n ≈ ${round(3e8 / n / 1e8, 2)} × 10⁸ m/s; frequency stays the same.`);
        } else {
          const n = clamp(values.n, 1.01, 2);
          const crit = Math.asin(1 / n) * 180 / Math.PI;
          const P = { x: 180, y: 112 };
          // incident start below-left: direction (-sinθ, +cosθ) from P
          const startX = (P.x - 104 * Math.sin(rad(angle))).toFixed(1);
          const startY = (P.y + 104 * Math.cos(rad(angle))).toFixed(1);
          let outSvg = '';
          let isTIR = false, a2 = 0;
          if (angle > crit + 1e-9) {
            isTIR = true;
            const rf = { x: (P.x + 104 * Math.sin(rad(angle))).toFixed(1), y: (P.y + 104 * Math.cos(rad(angle))).toFixed(1) };
            outSvg = `<line x1="${P.x}" y1="${P.y}" x2="${rf.x}" y2="${rf.y}" stroke="#0f766e" stroke-width="3"/>
              <text x="${P.x + 12}" y="150" font-size="11" fill="#0f766e">r = ${round(angle, 0)}°</text>`;
          } else {
            const sin2 = n * Math.sin(rad(angle));
            a2 = Math.asin(clamp(sin2, 0, 1)) * 180 / Math.PI;
            outSvg = `<line x1="${P.x}" y1="${P.y}" x2="${X(P.x, P.y, 98, 180 - a2)}" y2="${(P.y - 98 * Math.cos(rad(a2))).toFixed(1)}" stroke="#0f766e" stroke-width="3"/>
              <text x="${P.x + 10}" y="52" font-size="11" fill="#0f766e">r = ${round(a2, 1)}°</text>`;
          }
          stage.innerHTML = `
            <rect x="46" y="112" width="268" height="92" fill="var(--accent, #b45309)" opacity=".07"/>
            <line x1="46" y1="112" x2="314" y2="112" stroke="currentColor" stroke-width="2" opacity=".55"/>
            <line x1="${P.x}" y1="20" x2="${P.x}" y2="204" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 4" opacity=".55"/>
            <line x1="${startX}" y1="${startY}" x2="${P.x}" y2="${P.y}" stroke="var(--accent, #b45309)" stroke-width="3"/>
            ${outSvg}
            <text x="56" y="52" font-size="11" fill="currentColor">air (n = 1.00)</text>
            <text x="56" y="196" font-size="11" fill="var(--accent, #b45309)">denser medium (n = ${round(n, 2)})</text>
            <text x="${P.x - 66}" y="164" font-size="11" fill="var(--accent, #b45309)">i = ${round(angle, 0)}°</text>`;
          setBadge(root, 'angle', angle, '°'); setBadge(root, 'n', n, '');
          if (isTIR) {
            readout(root, `Critical angle = sin⁻¹(1/n) = sin⁻¹(1/${round(n, 2)}) = <b>${round(crit, 1)}°</b>. Since i = ${round(angle, 0)}° &gt; ${round(crit, 1)}°, total internal reflection occurs: <b>no light refracts out</b>, and the ray reflects at r = ${round(angle, 0)}° (i = r). TIR needs light travelling from a denser to a less dense medium AND i greater than the critical angle — used in optical fibres and prisms.`);
          } else {
            readout(root, `Critical angle = sin⁻¹(1/n) = <b>${round(crit, 1)}°</b>. Since i = ${round(angle, 0)}° &lt; ${round(crit, 1)}°, the ray refracts out into the air at r = <b>${round(a2, 1)}°</b> (bending away from the normal) with some weak internal reflection. Increase i above ${round(crit, 1)}° to get total internal reflection.`);
          }
        }
      });
    },
  };

  /* ------------------------------------------------------------------ */
  /* 9. decayLab — half-life, penetration, nuclear equations, chain      */
  /* ------------------------------------------------------------------ */
  const SYMS = { 1: 'H', 2: 'He', 3: 'Li', 4: 'Be', 5: 'B', 6: 'C', 7: 'N', 8: 'O', 9: 'F', 10: 'Ne', 11: 'Na', 12: 'Mg', 13: 'Al', 14: 'Si', 15: 'P', 16: 'S', 17: 'Cl', 18: 'Ar', 19: 'K', 20: 'Ca', 26: 'Fe', 27: 'Co', 28: 'Ni', 29: 'Cu', 30: 'Zn', 36: 'Kr', 38: 'Sr', 47: 'Ag', 53: 'I', 54: 'Xe', 55: 'Cs', 56: 'Ba', 82: 'Pb', 86: 'Rn', 88: 'Ra', 89: 'Ac', 90: 'Th', 91: 'Pa', 92: 'U', 93: 'Np', 94: 'Pu' };
  const symOf = z => SYMS[z] || `E${z}`;
  const decayLab = {
    render(step) {
      const preset = step.preset || 'decay';
      const cfg = mergeCfg(step, {});
      const titles = { decay: 'Radioactive decay and half-life', penetration: 'Penetrating power of radiation', nuclide: 'Nuclear decay equations', chain: 'Chain reaction' };
      let fields = '';
      if (preset === 'decay') {
        fields = `${slider({ name: 'initial', label: 'Initial count rate', min: 20, max: 200, step: 10, value: cfg.initial != null ? cfg.initial : 100, unit: 'Bq' })}
          ${slider({ name: 'halfLife', label: 'Half-life', min: 1, max: 10, step: 1, value: cfg.halfLife != null ? cfg.halfLife : 4, unit: 's' })}
          ${slider({ name: 't', label: 'Time', min: 0, max: 30, step: 1, value: cfg.t != null ? cfg.t : 4, unit: 's' })}`;
      } else if (preset === 'penetration') {
        fields = slider({ name: 'radiation', label: 'Radiation (0 α · 1 β · 2 γ)', min: 0, max: 2, step: 1, value: cfg.radiation != null ? cfg.radiation : 0, unit: '' });
      } else if (preset === 'nuclide') {
        fields = `${slider({ name: 'A', label: 'Mass number A', min: 4, max: 246, step: 1, value: cfg.A != null ? cfg.A : 238, unit: '' })}
          ${slider({ name: 'Z', label: 'Atomic number Z', min: 1, max: 95, step: 1, value: cfg.Z != null ? cfg.Z : 92, unit: '' })}
          ${selectInput({ name: 'decay', label: 'Decay type', value: cfg.decay || 'alpha', options: [['alpha', 'Alpha (α)'], ['beta', 'Beta (β)']] })}`;
      } else {
        fields = `${slider({ name: 'neutrons', label: 'Neutrons released per fission', min: 1, max: 3, step: 1, value: cfg.neutrons != null ? cfg.neutrons : 2, unit: '' })}
          ${slider({ name: 'gen', label: 'Generation', min: 1, max: 5, step: 1, value: cfg.gen != null ? cfg.gen : 3, unit: '' })}`;
      }
      return `<div class="widget" data-widget="decayLab" data-preset="${esc(preset)}">
        <div class="widget-head"><span class="widget-title">${esc(titles[preset] || titles.decay)}</span><span class="tiny muted">${esc(step.task || '')}</span></div>
        <div class="widget-stage">${svg(titles[preset] || 'Nuclear physics', `<g data-d-stage></g>`)}</div>
        <div class="widget-sliders">${fields}</div>
        <p class="widget-readout" data-widget-readout></p>
      </div>`;
    },
    mount(root, step) {
      const preset = step.preset || 'decay';
      const stage = root.querySelector('[data-d-stage]');
      wire(root, values => {
        if (preset === 'decay') {
          const initial = Math.max(1, values.initial);
          const halfLife = Math.max(0.1, values.halfLife);
          const t = Math.max(0, values.t);
          const A = initial * Math.pow(0.5, t / halfLife);
          const n = initial, tMax = 30;
          let d = '';
          for (let i = 0; i <= 80; i += 1) {
            const tt = (tMax * i) / 80;
            const val = initial * Math.pow(0.5, tt / halfLife);
            const x = 52 + (tt / tMax) * 248;
            const y = 172 - (val / n) * 136;
            d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
          }
          const cx = 52 + (t / tMax) * 248;
          const cy = 172 - (A / n) * 136;
          stage.innerHTML = `
            <line x1="52" y1="172" x2="304" y2="172" stroke="currentColor" opacity=".35"/>
            <line x1="52" y1="28" x2="52" y2="172" stroke="currentColor" opacity=".35"/>
            <path d="${d}" fill="none" stroke="var(--accent, #b45309)" stroke-width="3"/>
            <line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${cx.toFixed(1)}" y2="172" stroke="currentColor" opacity=".2" stroke-dasharray="3 4"/>
            <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6" fill="#0f766e"/>
            <text x="304" y="188" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">time / s</text>
            <text x="44" y="26" font-size="10" fill="currentColor" opacity=".6">activity</text>
            <text x="${Math.min(cx + 10, 250).toFixed(1)}" y="${Math.max(cy - 8, 40).toFixed(1)}" font-size="11" fill="currentColor">${round(A, 1)} Bq</text>`;
          setBadge(root, 'initial', initial, 'Bq'); setBadge(root, 'halfLife', halfLife, 's'); setBadge(root, 't', t, 's');
          readout(root, `After ${round(t, 0)} s (${round(t / halfLife, 2)} half-lives), activity = ${fmtNum(initial)} × (½)<sup>${round(t / halfLife, 2)}</sup> = <b>${round(A, 2)} Bq</b>. Every half-life the count rate halves: after 1 half-life ${round(initial / 2, 1)} Bq, after 2 ${round(initial / 4, 1)} Bq. Radioactive decay is random, but large samples follow this predictable half-life pattern.`);
        } else if (preset === 'penetration') {
          const idx = clamp(Math.round(values.radiation), 0, 2);
          const info = [
            { name: 'Alpha (α)', stopped: 'paper or skin', detail: 'He nucleus (2 protons + 2 neutrons), strongly ionising, range only a few cm in air.', col: 'var(--accent, #b45309)' },
            { name: 'Beta (β)', stopped: 'a few mm of aluminium', detail: 'fast electron emitted from the nucleus, moderately ionising, range ~1 m in air.', col: '#0f766e' },
            { name: 'Gamma (γ)', stopped: 'thick lead or concrete (reduced, never fully stopped)', detail: 'high-energy EM wave, weakly ionising, travels far and needs thick dense shielding.', col: '#6d28d9' },
          ][idx];
          const rayEnd = idx === 0 ? 142 : idx === 1 ? 212 : 306;
          const rayY = [96, 122, 148][idx];
          stage.innerHTML = `
            <rect x="48" y="84" width="38" height="82" rx="6" fill="currentColor" opacity=".14"/>
            <text x="67" y="196" text-anchor="middle" font-size="10" fill="currentColor">source</text>
            <rect x="148" y="66" width="10" height="116" fill="#94a3b8"/>
            <text x="153" y="58" text-anchor="middle" font-size="9" fill="currentColor">paper</text>
            <rect x="216" y="66" width="14" height="116" fill="#64748b"/>
            <text x="223" y="58" text-anchor="middle" font-size="9" fill="currentColor">aluminium</text>
            <rect x="280" y="66" width="22" height="116" fill="#334155"/>
            <text x="291" y="58" text-anchor="middle" font-size="9" fill="currentColor">lead</text>
            <line x1="86" y1="${rayY}" x2="${rayEnd}" y2="${rayY}" stroke="${info.col}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${idx === 2 && rayEnd === 306 ? '10 5' : '0'}"/>
            <text x="180" y="206" text-anchor="middle" font-size="11" fill="currentColor">${esc(info.name)} — stopped by ${esc(info.stopped)}</text>`;
          setBadge(root, 'radiation', idx, '');
          readout(root, `<b>${info.name}</b>: ${info.detail} Test with paper, aluminium and lead: whichever material absorbs the radiation lets you identify it.`);
        } else if (preset === 'nuclide') {
          const A = Math.round(values.A), Z = Math.round(values.Z);
          const beta = values.decay === 'beta';
          const ok = !( !beta && (A < 5 || Z < 3) );
          const dA = beta ? A : A - 4;
          const dZ = beta ? Z + 1 : Z - 2;
          const parent = symOf(Z), daughter = symOf(Math.max(0, dZ));
          if (!ok) {
            stage.innerHTML = `<text x="180" y="110" text-anchor="middle" font-size="12" fill="currentColor">Not enough nucleons for alpha emission — try beta or a larger nucleus.</text>`;
            readout(root, 'Alpha emission removes 2 protons and 2 neutrons (an He-4 nucleus). Choose higher A and Z, or switch to beta decay.');
          } else {
            const particle = beta ? 'e⁻ (β⁻ particle, A = 0, Z = −1)' : 'He-4 (α particle, A = 4, Z = 2)';
            stage.innerHTML = `
              <rect x="34" y="72" width="112" height="72" rx="10" fill="var(--accent, #b45309)" opacity=".12" stroke="var(--accent, #b45309)"/>
              <text x="90" y="104" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">${esc(parent)}-${A}</text>
              <text x="90" y="124" text-anchor="middle" font-size="10" fill="currentColor">A = ${A}, Z = ${Z}</text>
              <line x1="150" y1="108" x2="206" y2="108" stroke="currentColor" stroke-width="2"/>
              <polygon points="214,108 204,102 204,114" fill="currentColor"/>
              <text x="180" y="98" text-anchor="middle" font-size="11" fill="currentColor">${beta ? 'β⁻' : 'α'}</text>
              <rect x="220" y="72" width="108" height="72" rx="10" fill="#0f766e" opacity=".12" stroke="#0f766e"/>
              <text x="274" y="104" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">${esc(daughter)}-${dA}</text>
              <text x="274" y="124" text-anchor="middle" font-size="10" fill="currentColor">A = ${dA}, Z = ${dZ}</text>
              <text x="180" y="182" text-anchor="middle" font-size="11" fill="currentColor">+ ${esc(particle)}</text>`;
            readout(root, `Equation: <b>${esc(parent)}-${A} → ${esc(daughter)}-${dA} + ${esc(particle)}</b>. ${beta ? `Beta decay: a neutron changes into a proton + electron, so A stays ${A} and Z increases ${Z} → ${dZ}.` : `Alpha decay: the nucleus loses 2 protons and 2 neutrons, so A falls ${A} → ${dA} and Z falls ${Z} → ${dZ}.`} Both mass number and charge/proton number balance on each side.`);
          }
          setBadge(root, 'A', A, ''); setBadge(root, 'Z', Z, '');
        } else {
          const neutrons = clamp(Math.round(values.neutrons), 1, 3);
          const gen = clamp(Math.round(values.gen), 1, 5);
          const counts = [];
          for (let g = 1; g <= gen; g += 1) counts.push(Math.pow(neutrons, g - 1));
          const total = counts.reduce((a, b) => a + b, 0);
          const bars = counts.map((c, i) => {
            const h = clamp(c / Math.max(8, Math.pow(neutrons, 4)) * 120, 6, 130);
            const x = 60 + i * 54;
            return `<rect x="${x}" y="${172 - h}" width="34" height="${h}" rx="4" fill="var(--accent, #b45309)" opacity="${i === counts.length - 1 ? 1 : 0.45}"/><text x="${x + 17}" y="${182}" text-anchor="middle" font-size="10" fill="currentColor">G${i + 1}</text><text x="${x + 17}" y="${166 - h}" text-anchor="middle" font-size="10" fill="currentColor">${c}</text>`;
          }).join('');
          stage.innerHTML = `
            <line x1="46" y1="176" x2="320" y2="176" stroke="currentColor" opacity=".3"/>
            ${bars}
            <text x="180" y="204" text-anchor="middle" font-size="11" fill="currentColor">fissions per generation · generation ${gen}: ${counts[counts.length - 1]}</text>`;
          setBadge(root, 'neutrons', neutrons, ''); setBadge(root, 'gen', gen, '');
          readout(root, `Each fission releases <b>${neutrons}</b> neutron(s), so generation ${gen} has <b>${counts[counts.length - 1]}</b> fission(s) and generations 1–${gen} total <b>${total}</b>. ${neutrons === 1 ? 'With only one neutron per fission the chain is not self-sustaining.' : 'Neutrons multiply exponentially: an uncontrolled chain reaction releases enormous energy in a nuclear weapon, while in a reactor control rods absorb neutrons to keep the rate steady and a moderator slows neutrons so they can cause further fission.'}`);
        }
      });
    },
  };

  /* ------------------------------------------------------------------ */
  /* 10. enzymeLab — temperature, pH and digestion                       */
  /* ------------------------------------------------------------------ */
  const enzymeLab = {
    render(step) {
      const preset = step.preset || 'temperature';
      const cfg = mergeCfg(step, {});
      const titles = { temperature: 'Enzyme rate vs temperature', ph: 'Enzyme rate vs pH', digestion: 'Digestion: substrate → product' };
      const fields = preset === 'temperature'
        ? slider({ name: 'temp', label: 'Temperature', min: 0, max: 100, step: 1, value: cfg.temp != null ? cfg.temp : 37, unit: '°C' })
        : preset === 'ph'
          ? slider({ name: 'ph', label: 'pH', min: 0, max: 14, step: 0.1, value: cfg.ph != null ? cfg.ph : 7, unit: '' })
          : slider({ name: 'time', label: 'Time', min: 0, max: 15, step: 0.5, value: cfg.time != null ? cfg.time : 4, unit: 'min' });
      return `<div class="widget" data-widget="enzymeLab" data-preset="${esc(preset)}">
        <div class="widget-head"><span class="widget-title">${esc(titles[preset] || titles.temperature)}</span><span class="tiny muted">${esc(step.task || '')}</span></div>
        <div class="widget-stage">${svg(titles[preset] || 'Enzyme graph', `
          <g stroke="currentColor" opacity=".16"><line x1="46" y1="20" x2="46" y2="186"/><line x1="46" y1="186" x2="324" y2="186"/></g>
          <path data-e-curve fill="none" stroke="var(--accent, #b45309)" stroke-width="3" stroke-linejoin="round"/>
          <circle data-e-dot r="6" fill="#0f766e"/>
          <text data-e-xlabel x="320" y="203" text-anchor="end" font-size="10" fill="currentColor" opacity=".65"></text>
          <text data-e-ylabel x="50" y="14" font-size="10" fill="currentColor" opacity=".65"></text>
        `)}</div>
        <div class="widget-sliders">${fields}</div>
        <p class="widget-readout" data-widget-readout></p>
      </div>`;
    },
    mount(root, step) {
      const preset = step.preset || 'temperature';
      const curve = root.querySelector('[data-e-curve]');
      const dot = root.querySelector('[data-e-dot]');
      const xlabel = root.querySelector('[data-e-xlabel]');
      const ylabel = root.querySelector('[data-e-ylabel]');
      const X = (frac) => 52 + clamp(frac, 0, 1) * 260;
      const Y = (rate) => 180 - clamp(rate, 0, 100) / 100 * 152;
      wire(root, values => {
        if (preset === 'temperature') {
          const temp = clamp(values.temp, 0, 100);
          const rateAt = t => t <= 0 ? 0 : t <= 37 ? 100 * t / 37 : t <= 45 ? 100 : clamp(100 - (t - 45) * 4.2, 0, 100);
          let d = '';
          for (let i = 0; i <= 100; i += 1) {
            const t = i;
            d += `${i ? 'L' : 'M'}${X(t / 100).toFixed(1)} ${Y(rateAt(t)).toFixed(1)}`;
          }
          curve.setAttribute('d', d);
          const rate = rateAt(temp);
          dot.setAttribute('cx', X(temp / 100).toFixed(1));
          dot.setAttribute('cy', Y(rate).toFixed(1));
          xlabel.textContent = 'Temperature / °C (optimum ≈ 37 °C for human enzymes)';
          ylabel.textContent = 'Rate of reaction (% maximum)';
          setBadge(root, 'temp', temp, '°C');
          const state = temp < 10 ? 'very slow: few collisions (not denatured)'
            : temp < 37 ? 'increasing: particles collide more often'
            : temp <= 37.5 ? 'optimum: maximum enzyme activity'
            : temp <= 45 ? 'near optimum, slightly above 37 °C'
            : rate > 0 ? 'falling: hydrogen bonds break, active site changes shape (denaturing)'
            : 'denatured: active site permanently changed, no substrate fits';
          readout(root, `At ${round(temp, 0)} °C, reaction rate ≈ <b>${round(rate, 0)}%</b> of maximum — ${state}. Enzymes work at an optimum temperature; above it, denaturation is permanent.`);
        } else if (preset === 'ph') {
          const ph = clamp(values.ph, 0, 14);
          const rateAt = p => 100 * Math.exp(-Math.pow(p - 7, 2) / (2 * 1.8 * 1.8));
          let d = '';
          for (let i = 0; i <= 70; i += 1) {
            const p = 14 * i / 70;
            d += `${i ? 'L' : 'M'}${X(p / 14).toFixed(1)} ${Y(rateAt(p)).toFixed(1)}`;
          }
          curve.setAttribute('d', d);
          const rate = rateAt(ph);
          dot.setAttribute('cx', X(ph / 14).toFixed(1));
          dot.setAttribute('cy', Y(rate).toFixed(1));
          xlabel.textContent = 'pH (model optimum pH 7; pepsin works near pH 2)';
          ylabel.textContent = 'Rate of reaction (% maximum)';
          setBadge(root, 'ph', ph, '');
          const state = rate > 80 ? 'near optimum pH'
            : rate > 25 ? 'sub-optimal: active site partly changed'
            : rate > 2 ? 'very low: most enzyme active sites altered'
            : 'denatured/inactive: pH extremes break bonds holding the enzyme’s shape';
          readout(root, `At pH ${round(ph, 1)}, reaction rate ≈ <b>${round(rate, 0)}%</b> — ${state}. pH changes affect the charges on amino acids in the active site, altering its 3-D shape; most human enzymes have an optimum near pH 7 (pepsin is adapted to pH 2 in the stomach).`);
        } else {
          const time = Math.max(0, values.time);
          const substrateAt = t => 100 * Math.exp(-t / 3.2);
          const productAt = t => 100 - substrateAt(t);
          let d1 = '', d2 = '';
          for (let i = 0; i <= 60; i += 1) {
            const tt = 15 * i / 60;
            d1 += `${i ? 'L' : 'M'}${X(tt / 15).toFixed(1)} ${Y(substrateAt(tt)).toFixed(1)}`;
            d2 += `${i ? 'L' : 'M'}${X(tt / 15).toFixed(1)} ${Y(productAt(tt)).toFixed(1)}`;
          }
          curve.setAttribute('d', d1);
          let prodPath = root.querySelector('[data-e-product]');
          if (!prodPath) {
            prodPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            prodPath.setAttribute('data-e-product', '');
            prodPath.setAttribute('fill', 'none');
            prodPath.setAttribute('stroke', '#0f766e');
            prodPath.setAttribute('stroke-width', '3');
            prodPath.setAttribute('stroke-dasharray', '6 4');
            curve.parentNode.insertBefore(prodPath, dot);
          }
          prodPath.setAttribute('d', d2);
          const sub = substrateAt(time), prod = productAt(time);
          dot.setAttribute('cx', X(time / 15).toFixed(1));
          dot.setAttribute('cy', Y(sub).toFixed(1));
          xlabel.textContent = 'Time / min — solid: substrate (starch); dashed: product (sugar)';
          ylabel.textContent = 'Amount remaining / product formed (%)';
          setBadge(root, 'time', time, 'min');
          readout(root, `After ${round(time, 1)} min: substrate remaining ≈ <b>${round(sub, 1)}%</b>, product formed ≈ <b>${round(prod, 1)}%</b>. The rate is fastest at the start when substrate concentration is high; it slows as substrate is used up. The enzyme is not used up, so it can catalyse the reaction again (lock-and-key: substrate fits the active site).`);
        }
      });
    },
  };

  /* ------------------------------------------------------------------ */
  /* 11. photosynthesisLab — limiting factors                            */
  /* ------------------------------------------------------------------ */
  const photosynthesisLab = {
    render(step) {
      const cfg = mergeCfg(step, {});
      return `<div class="widget" data-widget="photosynthesisLab" data-preset="limiting">
        <div class="widget-head"><span class="widget-title">Limiting factors of photosynthesis</span><span class="tiny muted">${esc(step.task || '')}</span></div>
        <div class="widget-stage">${svg('Limiting factors bar chart', `<g data-p-stage></g>`)}</div>
        <div class="widget-sliders">
          ${slider({ name: 'light', label: 'Light intensity', min: 0, max: 100, step: 5, value: cfg.light != null ? cfg.light : 60, unit: '%' })}
          ${slider({ name: 'co2', label: 'CO₂ concentration', min: 0, max: 100, step: 5, value: cfg.co2 != null ? cfg.co2 : 80, unit: '%' })}
        </div>
        <p class="widget-readout" data-widget-readout></p>
      </div>`;
    },
    mount(root, step) {
      const stage = root.querySelector('[data-p-stage]');
      wire(root, values => {
        const light = clamp(values.light, 0, 100), co2 = clamp(values.co2, 0, 100);
        const rate = Math.min(light, co2);
        const limiting = light < co2 ? 'Light intensity' : co2 < light ? 'CO₂ concentration' : 'Both equally (temperature might limit next)';
        const bar = (x, label, val, col) => {
          const w = (val / 100) * 150;
          return `<text x="${x}" y="56" font-size="11" fill="currentColor">${label}</text>
            <rect x="${x}" y="66" width="150" height="22" rx="5" fill="currentColor" opacity=".12"/>
            <rect x="${x}" y="66" width="${w.toFixed(1)}" height="22" rx="5" fill="${col}"/>
            <text x="${x + 158}" y="82" font-size="11" fill="currentColor">${round(val, 0)}%</text>`;
        };
        stage.innerHTML = `
          ${bar(38, 'Light intensity', light, '#f59e0b')}
          ${bar(38, 'CO₂ concentration', co2, '#0f766e')}
          ${bar(38, 'Photosynthesis rate', rate, 'var(--accent, #b45309)')}
          <text x="180" y="144" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Rate = ${round(rate, 0)}%</text>
          <text x="180" y="164" text-anchor="middle" font-size="11" fill="var(--accent, #b45309)">Limiting factor: ${esc(limiting)}</text>
          <text x="180" y="190" text-anchor="middle" font-size="10" fill="currentColor" opacity=".65">Rate follows whichever factor is in shortest supply (minimum).</text>`;
        setBadge(root, 'light', light, '%'); setBadge(root, 'co2', co2, '%');
        readout(root, `Photosynthesis rate ≈ <b>${round(rate, 0)}%</b>, limited by <b>${esc(limiting)}</b>. Law of limiting factors: raising the factor in shortest supply increases the rate until another factor (light, CO₂ or temperature) becomes limiting. In pondweed experiments, counting oxygen bubbles or measuring oxygen volume per minute indicates the rate; temperature affects enzyme activity in the Calvin cycle/light-independent stage.`);
      });
    },
  };

  /* ------------------------------------------------------------------ */
  /* 12. geneticsLab — Punnett square, sex ratio and selection           */
  /* ------------------------------------------------------------------ */
  const geneticsLab = {
    render(step) {
      const preset = step.preset || 'punnett';
      const cfg = mergeCfg(step, {});
      const titles = { punnett: 'Monohybrid Punnett square', sex: 'Sex ratio: sample size', selection: 'Natural selection and allele frequency' };
      let fields = '';
      if (preset === 'punnett') {
        const letter = ((String(cfg.parent1 || 'Bb').match(/[A-Za-z]/) || ['B'])[0]).toUpperCase();
        const l = letter.toLowerCase();
        const opts = [[letter + letter, letter + letter], [letter + l, letter + l], [l + l, l + l]];
        fields = selectInput({ name: 'parent1', label: 'Parent 1 genotype', value: cfg.parent1 || 'Bb', options: opts })
          + selectInput({ name: 'parent2', label: 'Parent 2 genotype', value: cfg.parent2 || 'Bb', options: opts });
      } else if (preset === 'sex') {
        fields = slider({ name: 'sample', label: 'Sample size (offspring)', min: 10, max: 300, step: 10, value: cfg.sample != null ? cfg.sample : 40, unit: '' });
      } else {
        fields = slider({ name: 'pressure', label: 'Selection pressure', min: 0, max: 100, step: 5, value: cfg.pressure != null ? cfg.pressure : 50, unit: '%' });
      }
      return `<div class="widget" data-widget="geneticsLab" data-preset="${esc(preset)}">
        <div class="widget-head"><span class="widget-title">${esc(titles[preset] || titles.punnett)}</span><span class="tiny muted">${esc(step.task || '')}</span></div>
        <div class="widget-stage">${svg(titles[preset] || 'Genetics', `<g data-gen-stage></g>`)}</div>
        <div class="widget-sliders">${fields}</div>
        <p class="widget-readout" data-widget-readout></p>
      </div>`;
    },
    mount(root, step) {
      const preset = step.preset || 'punnett';
      const stage = root.querySelector('[data-gen-stage]');
      wire(root, values => {
        if (preset === 'punnett') {
          const g1 = String(values.parent1 || 'Bb').slice(0, 2);
          const g2 = String(values.parent2 || 'Bb').slice(0, 2);
          const gam1 = [g1[0], g1[1]], gam2 = [g2[0], g2[1]];
          const sorter = (a, b) => (a === b ? a + b : a.toUpperCase() === a ? a + b : b + a);
          const grid = [];
          for (let r = 0; r < 2; r += 1) {
            for (let c = 0; c < 2; c += 1) grid.push(sorter(gam1[r], gam2[c]));
          }
          const genoCounts = {};
          grid.forEach(g => { genoCounts[g] = (genoCounts[g] || 0) + 1; });
          const dom = grid.filter(g => g !== g.toLowerCase()).length;
          const rec = 4 - dom;
          const letter = g1[0].toUpperCase();
          const cell = (x, y, g) => `<rect x="${x}" y="${y}" width="58" height="58" rx="6" fill="${g === g.toLowerCase() ? '#0f766e' : 'var(--accent, #b45309)'}" opacity=".16" stroke="currentColor" stroke-opacity=".25"/><text x="${x + 29}" y="${y + 36}" text-anchor="middle" font-size="18" font-weight="700" fill="currentColor">${esc(g)}</text>`;
          stage.innerHTML = `
            <text x="${74}" y="54" text-anchor="middle" font-size="11" fill="currentColor">${esc(gam2[0])}</text>
            <text x="${140}" y="54" text-anchor="middle" font-size="11" fill="currentColor">${esc(gam2[1])}</text>
            <text x="42" y="${104}" text-anchor="middle" font-size="11" fill="currentColor">${esc(gam1[0])}</text>
            <text x="42" y="${170}" text-anchor="middle" font-size="11" fill="currentColor">${esc(gam1[1])}</text>
            ${cell(80, 62, grid[0])}${cell(146, 62, grid[1])}
            ${cell(80, 128, grid[2])}${cell(146, 128, grid[3])}
            <text x="190" y="92" font-size="11" fill="currentColor">genotypes</text>
            <text x="190" y="112" font-size="11" fill="var(--accent, #b45309)">${Object.entries(genoCounts).map(([k, v]) => `${v} ${k}`).join(' : ')}</text>
            <text x="190" y="146" font-size="11" fill="currentColor">phenotypes</text>
            <text x="190" y="166" font-size="11" fill="#0f766e">${dom} dominant:${rec} recessive (${rec === 0 ? `all ${letter}-` : rec === 4 ? `all ${letter.toLowerCase()}` : `${dom}:${rec}`})</text>`;
          const phenoText = rec === 0 ? `all offspring show the dominant phenotype`
            : dom === 0 ? `all offspring show the recessive phenotype`
            : `${dom} dominant : ${rec} recessive`;
          readout(root, `Cross ${esc(g1)} × ${esc(g2)}: each parent produces two gametes, giving 4 equally likely fertilisations. Genotype ratio: <b>${Object.entries(genoCounts).map(([k, v]) => `${v} ${k}`).join(' : ')}</b>. Phenotype ratio: <b>${phenoText}</b>. A dominant allele (${letter}) is expressed whenever present; the recessive allele is only expressed when homozygous (${letter.toLowerCase()}${letter.toLowerCase()}).`);
        } else if (preset === 'sex') {
          const n = clamp(Math.round(values.sample), 10, 300);
          const half = n / 2;
          const px = 240;
          const wF = clamp(half / 300, 0, 1) * px;
          const wM = wF;
          stage.innerHTML = `
            <text x="40" y="56" font-size="11" fill="currentColor">Chromosomes: XX ♀ / XY ♂</text>
            <text x="40" y="94" font-size="11" fill="currentColor">Expected females (XX)</text>
            <rect x="40" y="102" width="${px}" height="22" rx="5" fill="currentColor" opacity=".12"/>
            <rect x="40" y="102" width="${wF.toFixed(1)}" height="22" rx="5" fill="var(--accent, #b45309)"/>
            <text x="288" y="118" font-size="11" fill="currentColor">${round(half, 1)}</text>
            <text x="40" y="150" font-size="11" fill="currentColor">Expected males (XY)</text>
            <rect x="40" y="158" width="${px}" height="22" rx="5" fill="currentColor" opacity=".12"/>
            <rect x="40" y="158" width="${wM.toFixed(1)}" height="22" rx="5" fill="#0f766e"/>
            <text x="288" y="174" font-size="11" fill="currentColor">${round(half, 1)}</text>
            <text x="180" y="204" text-anchor="middle" font-size="10" fill="currentColor" opacity=".65">sample size = ${n}; expected ratio 1 : 1 (larger samples are closer to 50 : 50)</text>`;
          setBadge(root, 'sample', n, '');
          readout(root, `Expected from ${n} offspring: <b>${round(half, 0)} females (XX)</b> and <b>${round(half, 0)} males (XY)</b> — a 1 : 1 ratio. The father’s sperm carries either X or Y, so each child has a 50% chance of each sex. A small sample can deviate from 1 : 1 by chance; larger samples approach the theoretical ratio.`);
        } else {
          const p = clamp(values.pressure, 0, 100);
          const favoured = Math.round(10 + p * 0.8);
          const original = 100 - favoured;
          const bw = 240;
          stage.innerHTML = `
            <text x="180" y="36" text-anchor="middle" font-size="12" fill="currentColor">Phenotype frequencies after selection</text>
            <text x="36" y="76" font-size="11" fill="currentColor">Favoured (dark) phenotype</text>
            <rect x="36" y="84" width="${bw}" height="24" rx="5" fill="currentColor" opacity=".12"/>
            <rect x="36" y="84" width="${(favoured / 100 * bw).toFixed(1)}" height="24" rx="5" fill="var(--accent, #b45309)"/>
            <text x="286" y="101" font-size="11" fill="currentColor">${favoured}%</text>
            <text x="36" y="136" font-size="11" fill="currentColor">Other (light) phenotype</text>
            <rect x="36" y="144" width="${bw}" height="24" rx="5" fill="currentColor" opacity=".12"/>
            <rect x="36" y="144" width="${(original / 100 * bw).toFixed(1)}" height="24" rx="5" fill="#0f766e"/>
            <text x="286" y="161" font-size="11" fill="currentColor">${original}%</text>
            <text x="180" y="198" text-anchor="middle" font-size="10" fill="currentColor" opacity=".65">Selection pressure = ${round(p, 0)}%</text>`;
          setBadge(root, 'pressure', p, '%');
          readout(root, `At ${round(p, 0)}% selection pressure, the favoured phenotype rises from 10% to <b>${favoured}%</b> of the population and the other falls to ${original}%. Natural selection: variation exists → selection pressure (predator, disease, pollution) favours one phenotype → survivors reproduce and pass advantageous alleles on → the allele frequency increases over generations, so the population adapts.`);
        }
      });
    },
  };

  /* ------------------------------------------------------------------ */
  /* 13. forceLab — Newton's second law, vectors, moments and momentum   */
  /* ------------------------------------------------------------------ */
  const forceLab = {
    render(step) {
      const preset = step.preset || 'newton';
      const cfg = mergeCfg(step, {});
      const titles = { newton: 'Resultant force (F = m a)', vectors: 'Adding two vectors', moment: 'Moment of a force (M = F d)', momentum: 'Momentum and stopping force (F = Δp ÷ t)' };
      let fields = '';
      if (preset === 'newton') {
        fields = `${slider({ name: 'm', label: 'Mass', min: 0.5, max: 1500, step: 0.5, value: cfg.m != null ? cfg.m : 5, unit: 'kg' })}
          ${slider({ name: 'a', label: 'Acceleration', min: 0.5, max: 10, step: 0.1, value: cfg.a != null ? cfg.a : 4, unit: 'm/s²' })}`;
      } else if (preset === 'vectors') {
        fields = `${slider({ name: 'F1', label: 'Force F₁', min: 0, max: 100, step: 1, value: cfg.F1 != null ? cfg.F1 : 30, unit: 'N' })}
          ${slider({ name: 'F2', label: 'Force F₂', min: 0, max: 100, step: 1, value: cfg.F2 != null ? cfg.F2 : 40, unit: 'N' })}
          ${slider({ name: 'angle', label: 'Angle between forces', min: 0, max: 180, step: 1, value: cfg.angle != null ? cfg.angle : 90, unit: '°' })}`;
      } else if (preset === 'moment') {
        fields = `${slider({ name: 'F', label: 'Force', min: 0, max: 100, step: 1, value: cfg.F != null ? cfg.F : 20, unit: 'N' })}
          ${slider({ name: 'd', label: 'Perpendicular distance', min: 0, max: 2, step: 0.05, value: cfg.d != null ? cfg.d : 0.5, unit: 'm' })}`;
      } else {
        fields = `${slider({ name: 'm', label: 'Mass', min: 0.05, max: 10, step: 0.05, value: cfg.m != null ? cfg.m : 4, unit: 'kg' })}
          ${slider({ name: 'v', label: 'Velocity', min: 0, max: 30, step: 0.5, value: cfg.v != null ? cfg.v : 5, unit: 'm/s' })}
          ${slider({ name: 't', label: 'Stopping time', min: 0.05, max: 2, step: 0.05, value: cfg.t != null ? cfg.t : 0.5, unit: 's' })}`;
      }
      return `<div class="widget" data-widget="forceLab" data-preset="${esc(preset)}">
        <div class="widget-head"><span class="widget-title">${esc(titles[preset] || titles.newton)}</span><span class="tiny muted">${esc(step.task || '')}</span></div>
        <div class="widget-stage">${svg(titles[preset] || 'Forces', `<g data-f-stage></g>`)}</div>
        <div class="widget-sliders">${fields}</div>
        <p class="widget-readout" data-widget-readout></p>
      </div>`;
    },
    mount(root, step) {
      const preset = step.preset || 'newton';
      const stage = root.querySelector('[data-f-stage]');
      wire(root, values => {
        if (preset === 'newton') {
          const m = Math.max(0.01, values.m), a = Math.max(0, values.a);
          const F = m * a;
          const arrowLen = clamp(30 + Math.log10(F + 1) * 42, 26, 210);
          stage.innerHTML = `
            <line x1="30" y1="148" x2="330" y2="148" stroke="currentColor" opacity=".25"/>
            <rect x="${(180 - arrowLen / 2).toFixed(1)}" y="112" width="${arrowLen.toFixed(1)}" height="36" rx="6" fill="var(--accent, #b45309)" opacity=".18" stroke="var(--accent, #b45309)"/>
            <text x="180" y="136" text-anchor="middle" font-size="13" fill="currentColor">${round(m, 1)} kg</text>
            <line x1="${(180 + arrowLen / 2).toFixed(1)}" y1="130" x2="${(Math.min(180 + arrowLen / 2 + 60, 330)).toFixed(1)}" y2="130" stroke="#0f766e" stroke-width="4"/>
            <polygon points="${Math.min(180 + arrowLen / 2 + 72, 342)},130 ${Math.min(180 + arrowLen / 2 + 60, 330)},123 ${Math.min(180 + arrowLen / 2 + 60, 330)},137" fill="#0f766e"/>
            <text x="180" y="54" text-anchor="middle" font-size="13" font-weight="700" fill="var(--accent, #b45309)">F = ${fmtNum(F)} N</text>
            <text x="180" y="78" text-anchor="middle" font-size="11" fill="currentColor">a = ${round(a, 1)} m/s² →</text>
            <text x="180" y="190" text-anchor="middle" font-size="10" fill="currentColor" opacity=".65">F = m × a; 1 N accelerates 1 kg at 1 m/s²</text>`;
          setBadge(root, 'm', m, 'kg'); setBadge(root, 'a', a, 'm/s²');
          const weight = m * 9.8;
          readout(root, `F = m a = ${fmtNum(m)} × ${round(a, 1)} = <b>${fmtNum(F)} N</b>. A resultant force causes acceleration in the same direction; zero resultant force means constant velocity (Newton’s first law). On Earth this mass has weight W = m g = ${fmtNum(m)} × 9.8 = <b>${fmtNum(weight)} N</b> (weight is a force; mass stays constant).`);
        } else if (preset === 'vectors') {
          const F1 = Math.max(0, values.F1), F2 = Math.max(0, values.F2), ang = clamp(values.angle, 0, 180);
          const rad = ang * Math.PI / 180;
          const R = Math.sqrt(F1 * F1 + F2 * F2 + 2 * F1 * F2 * Math.cos(rad));
          const O = { x: 74, y: 174 };
          const sc = 0.86;
          const a1 = { x: O.x + F1 * sc, y: O.y };
          const a2 = { x: O.x + F2 * Math.cos(rad) * sc, y: O.y - F2 * Math.sin(rad) * sc };
          const sum = { x: O.x + (F1 + F2 * Math.cos(rad)) * sc, y: O.y - F2 * Math.sin(rad) * sc };
          const dx = sum.x - O.x, dy = sum.y - O.y;
          const rlen = Math.sqrt(dx * dx + dy * dy) || 1;
          const ux = dx / rlen, uy = dy / rlen;
          const tip = { x: O.x + ux * R * sc, y: O.y + uy * R * sc };
          stage.innerHTML = `
            <line x1="${O.x}" y1="${O.y}" x2="${tip.x.toFixed(1)}" y2="${tip.y.toFixed(1)}" stroke="var(--accent, #b45309)" stroke-width="4"/>
            <polygon points="${tip.x.toFixed(1)},${tip.y.toFixed(1)} ${(tip.x - ux * 10 - uy * 5).toFixed(1)},${(tip.y - uy * 10 + ux * 5).toFixed(1)} ${(tip.x - ux * 10 + uy * 5).toFixed(1)},${(tip.y - uy * 10 - ux * 5).toFixed(1)}" fill="var(--accent, #b45309)"/>
            <line x1="${O.x}" y1="${O.y}" x2="${a1.x.toFixed(1)}" y2="${a1.y.toFixed(1)}" stroke="#0f766e" stroke-width="3"/>
            <line x1="${O.x}" y1="${O.y}" x2="${a2.x.toFixed(1)}" y2="${a2.y.toFixed(1)}" stroke="#2563eb" stroke-width="3"/>
            <line x1="${a1.x.toFixed(1)}" y1="${a1.y.toFixed(1)}" x2="${tip.x.toFixed(1)}" y2="${tip.y.toFixed(1)}" stroke="#2563eb" stroke-width="1.5" stroke-dasharray="4 4" opacity=".55"/>
            <line x1="${a2.x.toFixed(1)}" y1="${a2.y.toFixed(1)}" x2="${tip.x.toFixed(1)}" y2="${tip.y.toFixed(1)}" stroke="#0f766e" stroke-width="1.5" stroke-dasharray="4 4" opacity=".55"/>
            <circle cx="${O.x}" cy="${O.y}" r="4" fill="currentColor"/>
            <text x="${a1.x.toFixed(1)}" y="${(a1.y + 16).toFixed(1)}" text-anchor="middle" font-size="10" fill="#0f766e">F₁ ${round(F1, 0)} N</text>
            <text x="${a2.x.toFixed(1)}" y="${(a2.y - 8).toFixed(1)}" text-anchor="middle" font-size="10" fill="#2563eb">F₂ ${round(F2, 0)} N</text>
            <text x="${(O.x + tip.x) / 2 + 6}" y="${(O.y + tip.y) / 2 - 8}" font-size="11" fill="var(--accent, #b45309)">R = ${round(R, 1)} N</text>
            <text x="180" y="206" text-anchor="middle" font-size="10" fill="currentColor" opacity=".65">angle between forces = ${round(ang, 0)}°</text>`;
          setBadge(root, 'F1', F1, 'N'); setBadge(root, 'F2', F2, 'N'); setBadge(root, 'angle', ang, '°');
          readout(root, `Resultant R = √(F₁² + F₂² + 2 F₁ F₂ cos θ) = √(${round(F1, 0)}² + ${round(F2, 0)}² + 2×${round(F1, 0)}×${round(F2, 0)}×cos ${round(ang, 0)}°) = <b>${round(R, 1)} N</b>. At 90° this is Pythagoras; at 0° the forces add; at 180° they subtract. A vector needs both magnitude and direction — draw them tip-to-tail to find the resultant.`);
        } else if (preset === 'moment') {
          const F = Math.max(0, values.F), d = clamp(values.d, 0, 2);
          const M = F * d;
          const px = 180 + (d / 2) * 120;
          stage.innerHTML = `
            <line x1="48" y1="118" x2="312" y2="118" stroke="currentColor" stroke-width="4" opacity=".45"/>
            <polygon points="180,118 166,146 194,146" fill="currentColor" opacity=".65"/>
            <text x="180" y="164" text-anchor="middle" font-size="10" fill="currentColor">pivot</text>
            <line x1="${px.toFixed(1)}" y1="54" x2="${px.toFixed(1)}" y2="${clamp(54 + 18 + F * 0.7, 62, 116).toFixed(1)}" stroke="var(--accent, #b45309)" stroke-width="4"/>
            <polygon points="${px.toFixed(1)},${clamp(64 + 18 + F * 0.7, 72, 124).toFixed(1)} ${(px - 7).toFixed(1)},${clamp(52 + 18 + F * 0.7, 60, 112).toFixed(1)} ${(px + 7).toFixed(1)},${clamp(52 + 18 + F * 0.7, 60, 112).toFixed(1)}" fill="var(--accent, #b45309)"/>
            <text x="${px.toFixed(1)}" y="42" text-anchor="middle" font-size="11" fill="var(--accent, #b45309)">F = ${round(F, 0)} N</text>
            <line x1="180" y1="92" x2="${px.toFixed(1)}" y2="92" stroke="#0f766e" stroke-width="2"/>
            <text x="${((180 + px) / 2).toFixed(1)}" y="84" text-anchor="middle" font-size="11" fill="#0f766e">d = ${round(d, 2)} m</text>
            <text x="180" y="196" text-anchor="middle" font-size="12" fill="currentColor">Moment = F × d = <b>${round(M, 2)} N m</b></text>`;
          setBadge(root, 'F', F, 'N'); setBadge(root, 'd', d, 'm');
          readout(root, `Moment = F × perpendicular distance from pivot = ${round(F, 0)} × ${round(d, 2)} = <b>${round(M, 2)} N m</b> (${M === 0 ? 'no turning effect' : 'turning effect about the pivot'}). For a balanced lever, total clockwise moments = total anticlockwise moments (principle of moments). A longer spanner or lever arm increases the moment for the same force.`);
        } else {
          const m = Math.max(0.01, values.m), v = Math.max(0, values.v), t = Math.max(0.01, values.t);
          const p = m * v;
          const F = p / t;
          const barW = clamp(p / 40, 0, 1) * 240;
          stage.innerHTML = `
            <text x="180" y="38" text-anchor="middle" font-size="12" fill="currentColor">Momentum p = m × v</text>
            <rect x="52" y="54" width="256" height="26" rx="6" fill="currentColor" opacity=".12"/>
            <rect x="52" y="54" width="${barW.toFixed(1)}" height="26" rx="6" fill="var(--accent, #b45309)"/>
            <text x="180" y="104" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">p = ${round(p, 2)} kg m/s</text>
            <text x="180" y="132" text-anchor="middle" font-size="12" fill="currentColor">Stopped in ${round(t, 2)} s → F = Δp ÷ t</text>
            <text x="180" y="160" text-anchor="middle" font-size="14" font-weight="700" fill="var(--accent, #b45309)">F = ${round(F, 2)} N</text>
            <text x="180" y="190" text-anchor="middle" font-size="10" fill="currentColor" opacity=".65">Longer stopping time → smaller force (crumple zones, airbags)</text>`;
          setBadge(root, 'm', m, 'kg'); setBadge(root, 'v', v, 'm/s'); setBadge(root, 't', t, 's');
          readout(root, `Momentum = mass × velocity = ${round(m, 2)} × ${round(v, 1)} = <b>${round(p, 2)} kg m/s</b>. To stop in ${round(t, 2)} s, change in momentum Δp = ${round(p, 2)} kg m/s, so force = Δp ÷ t = <b>${round(F, 2)} N</b>. Momentum is conserved in collisions (total before = total after); increasing stopping time reduces the force on passengers.`);
        }
      });
    },
  };

  window.OLM_WIDGETS = {
    graphLab, osmosisLab, sliderLab, circuitLab, heatingLab, gasLab, waveLab,
    rayLab, decayLab, enzymeLab, photosynthesisLab, geneticsLab, forceLab,
  };
})();
