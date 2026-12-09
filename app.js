/* GlobalGoal - savings goal planner. Plain JavaScript, no build step. */
(function () {
  'use strict';

  var I = window.I18N;
  var KEY = 'globalgoal_v3';

  var CUR = {
    USD: { n: 'US Dollar', l: 'en-US' }, EUR: { n: 'Euro', l: 'de-DE' }, GBP: { n: 'British Pound', l: 'en-GB' },
    LKR: { n: 'Sri Lankan Rupee', l: 'en-LK' }, INR: { n: 'Indian Rupee', l: 'en-IN' }, AUD: { n: 'Australian Dollar', l: 'en-AU' },
    CAD: { n: 'Canadian Dollar', l: 'en-CA' }, JPY: { n: 'Japanese Yen', l: 'ja-JP' }, CNY: { n: 'Chinese Yuan', l: 'zh-CN' },
    SGD: { n: 'Singapore Dollar', l: 'en-SG' }, AED: { n: 'UAE Dirham', l: 'en-AE' }, MYR: { n: 'Malaysian Ringgit', l: 'ms-MY' }
  };
  /* Approximate units per 1 USD. Editable in Settings and refreshable online. */
  var DEFAULT_RATES = { USD: 1, EUR: 0.92, GBP: 0.79, LKR: 300, INR: 84, AUD: 1.52, CAD: 1.37, JPY: 150, CNY: 7.2, SGD: 1.34, AED: 3.67, MYR: 4.5 };
  var ICONS = ['🎯', '🛡️', '🏠', '🚗', '✈️', '🎓', '💍', '💻', '📱', '👶', '🏥', '📈'];
  var COLORS = ['#0f7a5c', '#2563eb', '#b97d0c', '#c0392b', '#7c3aed', '#0891b2'];
  var EMERGENCY_ICON = '🛡️';

  /* ---------- helpers ---------- */
  function $(s) { return document.querySelector(s); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addMonths(d, n) { var x = new Date(d.getTime()); x.setMonth(x.getMonth() + n); return x; }
  function sameId(a, b) { return String(a) === String(b); }

  /* ---------- state ---------- */
  function defaults() {
    return {
      v: 3, goals: [],
      settings: { lang: null, currency: 'USD', theme: 'auto', reminderOn: false, reminderDay: 25, rates: Object.assign({}, DEFAULT_RATES), ratesUpdated: null, lastNotified: null }
    };
  }
  function fixGoal(g) {
    var hist = Array.isArray(g.history) ? g.history.filter(function (x) { return x && isFinite(+x.a); }).map(function (x) {
      return { id: String(x.id || uid()), a: +x.a, d: x.d || new Date().toISOString(), s: x.s ? 1 : 0 };
    }) : [];
    return {
      id: String(g.id || uid()), name: String(g.name || 'Goal'), icon: g.icon || ICONS[0], color: g.color || COLORS[0],
      target: +g.target > 0 ? +g.target : 1, monthly: +g.monthly > 0 ? +g.monthly : 0, deadline: g.deadline || '',
      currency: CUR[g.currency] ? g.currency : 'USD', created: g.created || new Date().toISOString(), history: hist
    };
  }
  function makeGoal(o) {
    var g = fixGoal({ name: o.name, icon: o.icon, color: o.color, target: o.target, monthly: o.monthly, deadline: o.deadline, currency: o.currency, history: [] });
    if (+o.saved > 0) g.history.push({ id: uid(), a: +o.saved, d: new Date().toISOString(), s: 1 });
    return g;
  }
  function normalize(s) {
    var st = Object.assign({}, defaults().settings, s.settings || {});
    st.rates = Object.assign({}, DEFAULT_RATES, (s.settings && s.settings.rates) || {});
    if (!CUR[st.currency]) st.currency = 'USD';
    return { v: 3, goals: (s.goals || []).map(fixGoal), settings: st };
  }
  function seedDemo(st) {
    var now = new Date();
    function mk(name, icon, color, target, monthly, months, entries) {
      var g = makeGoal({ name: name, icon: icon, color: color, target: target, monthly: monthly, currency: 'USD', deadline: months ? ymd(addMonths(now, months)) : '' });
      entries.forEach(function (e) {
        var d = addMonths(now, -e[0]); d.setDate(Math.min(d.getDate(), 20));
        g.history.push({ id: uid(), a: e[1], d: d.toISOString(), s: e[2] ? 1 : 0 });
      });
      return g;
    }
    st.goals.push(mk('Emergency fund (example)', EMERGENCY_ICON, COLORS[0], 5000, 250, 8, [[5, 1000, 1], [4, 400], [3, 350], [2, 450], [1, 500], [0, 500]]));
    st.goals.push(mk('New laptop (example)', '💻', COLORS[1], 1500, 100, 8, [[3, 250, 1], [1, 100], [0, 50]]));
    st.goals.push(mk('Holiday trip (example)', '✈️', COLORS[2], 2000, 0, 0, [[5, 800, 1], [3, 700], [1, 500]]));
  }
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (raw) {
      try { var p = JSON.parse(raw); if (p && Array.isArray(p.goals)) return normalize(p); } catch (e) {}
    }
    var st = defaults();
    try {
      var old = JSON.parse(localStorage.getItem('goals_v2') || 'null');
      var oc = localStorage.getItem('appCurrency'), ol = localStorage.getItem('appLang');
      if (oc && CUR[oc]) st.settings.currency = oc;
      if (ol && I[ol]) st.settings.lang = ol;
      if (Array.isArray(old)) {
        old.forEach(function (o) {
          st.goals.push(makeGoal({
            name: o.name, target: o.target, monthly: o.monthly, saved: o.saved, currency: st.settings.currency,
            deadline: +o.months > 0 ? ymd(addMonths(new Date(o.createdAt || Date.now()), +o.months)) : ''
          }));
        });
      }
    } catch (e) {}
    if (!st.goals.length && window.GG_DEMO) seedDemo(st);
    return st;
  }
  var S = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- language ---------- */
  function lang() {
    if (S.settings.lang && I[S.settings.lang]) return S.settings.lang;
    var list = navigator.languages || [navigator.language || 'en'];
    for (var i = 0; i < list.length; i++) {
      var c = String(list[i]).toLowerCase().split('-')[0];
      if (I[c]) return c;
    }
    return 'en';
  }
  function t(key) {
    var args = [].slice.call(arguments, 1);
    var v = (I[lang()] || I.en)[key];
    if (v === undefined) v = I.en[key];
    if (v === undefined) return key;
    if (typeof v !== 'string') return v;
    return v.replace(/\{(\d+)\}/g, function (_, i) { return args[i] !== undefined ? args[i] : ''; });
  }
  function T() { return esc(t.apply(null, arguments)); }

  /* ---------- money and dates ---------- */
  function money(a, cur) {
    cur = cur || S.settings.currency;
    try {
      return new Intl.NumberFormat(CUR[cur].l, { style: 'currency', currency: cur, maximumFractionDigits: cur === 'JPY' ? 0 : 2, minimumFractionDigits: 0 }).format(a);
    } catch (e) { return cur + ' ' + Math.round(a * 100) / 100; }
  }
  function conv(a, from, to) {
    to = to || S.settings.currency;
    if (from === to) return a;
    var r = S.settings.rates;
    return a / (r[from] || 1) * (r[to] || 1);
  }
  function dmoney(a, from) { return money(conv(a, from)); }
  function fmtDate(iso) {
    if (!iso) return '';
    var d = iso.length <= 10 ? new Date(iso + 'T00:00:00') : new Date(iso);
    try { return new Intl.DateTimeFormat(lang(), { year: 'numeric', month: 'short', day: 'numeric' }).format(d); }
    catch (e) { return ymd(d); }
  }

  /* ---------- goal maths ---------- */
  function savedOf(g) { return g.history.reduce(function (s, h) { return s + h.a; }, 0); }
  function lastDate(g) {
    var best = null;
    g.history.forEach(function (h) { if (!h.s) { var d = new Date(h.d); if (!best || d > best) best = d; } });
    return best;
  }
  function calc(g) {
    var saved = savedOf(g);
    var remaining = Math.max(g.target - saved, 0);
    var pct = Math.max(0, Math.min(saved / g.target * 100, 100));
    var done = saved >= g.target;
    var monthsLeft = null, needed = null, projected = null, late = 0;
    if (g.deadline) {
      monthsLeft = Math.max(Math.ceil((new Date(g.deadline + 'T00:00:00') - new Date()) / (30.4375 * 864e5)), 0);
      if (!done) needed = remaining / Math.max(monthsLeft, 1);
    }
    if (!done && g.monthly > 0) projected = Math.ceil(remaining / g.monthly);
    if (projected !== null && monthsLeft !== null && projected > monthsLeft) late = projected - monthsLeft;
    return { saved: saved, remaining: remaining, pct: pct, done: done, monthsLeft: monthsLeft, needed: needed, projected: projected, late: late };
  }
  function find(id) { for (var i = 0; i < S.goals.length; i++) if (sameId(S.goals[i].id, id)) return S.goals[i]; return null; }

  /* ---------- insights and reminder ---------- */
  function buildInsights() {
    var out = [], now = new Date(), gs = S.goals;
    gs.forEach(function (g) {
      var c = calc(g);
      if (c.done) {
        if (g.monthly > 0 && gs.some(function (o) { return o.id !== g.id && !calc(o).done; })) out.push({ k: 'info', text: t('insRedirect', g.name) });
        return;
      }
      if (c.late > 0) out.push({ k: 'warn', text: t('insLate', g.name, dmoney(c.needed, g.currency), fmtDate(g.deadline)) });
      else if (!(g.monthly > 0) && g.deadline) out.push({ k: 'info', text: t('insNeedMonthly', g.name, dmoney(c.needed, g.currency), fmtDate(g.deadline)) });
      var last = lastDate(g);
      if (g.monthly > 0 && last) {
        var days = Math.floor((now - last) / 864e5);
        if (days >= 30) out.push({ k: 'warn', text: t('insIdle', g.name, days) });
      }
    });
    if (!gs.some(function (g) { return g.icon === EMERGENCY_ICON; })) out.push({ k: 'info', text: t('insNoEmergency'), act: 'createEmergency', label: t('createIt') });
    out.sort(function (a, b) { return (a.k === 'warn' ? 0 : 1) - (b.k === 'warn' ? 0 : 1); });
    return out.slice(0, 4);
  }
  function dueNow() {
    var s = S.settings;
    if (!s.reminderOn) return false;
    var now = new Date();
    if (now.getDate() < s.reminderDay) return false;
    var m = now.getFullYear() + '-' + now.getMonth();
    return S.goals.some(function (g) {
      if (calc(g).done || !(g.monthly > 0)) return false;
      return !g.history.some(function (h) { var d = new Date(h.d); return !h.s && d.getFullYear() + '-' + d.getMonth() === m; });
    });
  }
  function notifyIfDue() {
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted' || !dueNow()) return;
      var today = ymd(new Date());
      if (S.settings.lastNotified === today) return;
      new Notification('GlobalGoal', { body: t('reminderBanner'), icon: 'icons/icon-192.png' });
      S.settings.lastNotified = today; save();
    } catch (e) {}
  }

  /* ---------- UI state ---------- */
  var tab = 'home', filter = 'all', sortBy = 'newest';
  var sheet = null;            /* {type:'detail', id} | {type:'form'} etc. */
  var formState = { icon: ICONS[0], color: COLORS[0] };
  var lastAdd = null;

  /* ---------- views ---------- */
  function goalCard(g) {
    var c = calc(g);
    var parts;
    if (c.done) parts = '<span class="ok">✓ ' + T('done') + '</span>';
    else {
      var p = [T('remaining') + ': <b class="num">' + esc(dmoney(c.remaining, g.currency)) + '</b>'];
      if (c.late > 0) p.push('<span class="warn">' + T('behindBy', c.late) + '</span>');
      else if (g.monthly > 0 && c.monthsLeft !== null) p.push('<span class="ok">' + T('onTrack') + '</span>');
      if (g.monthly > 0) p.push(T('monthsToGo', c.projected));
      else if (c.needed !== null) p.push(T('needMonthly', dmoney(c.needed, g.currency)));
      if (g.deadline) p.push(T('due', fmtDate(g.deadline)));
      parts = p.join(' · ');
    }
    return '<div class="goal ' + (c.done ? 'done' : '') + '" role="button" tabindex="0" data-action="open" data-id="' + esc(g.id) + '">' +
      '<div class="g-top"><span class="gicon" style="--c:' + esc(g.color) + '">' + esc(g.icon) + '</span>' +
      '<div class="g-main"><div class="g-name">' + esc(g.name) + '</div>' +
      '<div class="g-sub num">' + esc(dmoney(c.saved, g.currency)) + ' / ' + esc(dmoney(g.target, g.currency)) + '</div></div>' +
      '<span class="pill num">' + (c.done ? '✓' : Math.round(c.pct) + '%') + '</span></div>' +
      '<div class="bar"><i style="width:' + c.pct.toFixed(1) + '%;background:' + esc(g.color) + '"></i></div>' +
      '<div class="g-info">' + parts + '</div></div>';
  }

  function emptyState() {
    return '<div class="card empty"><h3>' + T('emptyTitle') + '</h3><p>' + T('emptyMsg') + '</p>' +
      '<button class="btn" type="button" data-action="newGoal">' + T('addGoal') + '</button></div>';
  }

  function viewHome() {
    var gs = S.goals, h = '';
    if (!gs.length) return emptyState();
    var tot = 0, sv = 0, act = 0, dn = 0;
    gs.forEach(function (g) { var c = calc(g); tot += conv(g.target, g.currency); sv += conv(c.saved, g.currency); if (c.done) dn++; else act++; });
    var pct = tot > 0 ? Math.min(sv / tot * 100, 100) : 0;
    h += '<section class="card hero"><div class="lbl">' + T('totalSaved') + '</div><div class="big num">' + esc(money(sv)) + '</div>' +
      '<div class="sub">' + T('totalTarget') + ': <b class="num">' + esc(money(tot)) + '</b></div>' +
      '<div class="bar lg"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
      '<div class="trio"><div><b class="num">' + act + '</b><span>' + T('activeGoals') + '</span></div>' +
      '<div><b class="num">' + dn + '</b><span>' + T('achieved') + '</span></div>' +
      '<div><b class="num">' + Math.round(pct) + '%</b><span>' + T('overall') + '</span></div></div></section>';
    if (dueNow()) h += '<div class="banner"><span>' + T('reminderBanner') + '</span><button class="btn small" type="button" data-action="goGoals">' + T('reminderBtn') + '</button></div>';
    var tips = t('tips'), now = new Date();
    var doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
    var tp = tips[doy % tips.length];
    h += '<section class="tip"><div class="k">' + T('tipOfDay') + '</div><h3>' + esc(tp[0]) + '</h3><p>' + esc(tp[1]) + '</p></section>';
    var ins = buildInsights();
    h += '<section class="card"><h2>' + T('insights') + '</h2>';
    if (!ins.length) h += '<p>' + T('allGood') + '</p>';
    else h += '<ul class="ins-list">' + ins.map(function (i) {
      return '<li class="ins ' + i.k + '"><span class="dot"></span><div>' + esc(i.text) +
        (i.act ? '<button class="btn small" type="button" data-action="' + i.act + '">' + esc(i.label) + '</button>' : '') + '</div></li>';
    }).join('') + '</ul>';
    h += '</section>';
    return h;
  }

  function sortedGoals() {
    var list = S.goals.filter(function (g) {
      if (filter === 'active') return !calc(g).done;
      if (filter === 'done') return calc(g).done;
      return true;
    });
    list.sort(function (a, b) {
      if (sortBy === 'progress') return calc(b).pct - calc(a).pct;
      if (sortBy === 'target') return conv(b.target, b.currency) - conv(a.target, a.currency);
      if (sortBy === 'deadline') {
        var x = a.deadline ? new Date(a.deadline).getTime() : Infinity, y = b.deadline ? new Date(b.deadline).getTime() : Infinity;
        return x - y;
      }
      return new Date(b.created) - new Date(a.created);
    });
    return list;
  }
  function viewGoals() {
    if (!S.goals.length) return emptyState();
    var chips = [['all', 'fAll'], ['active', 'fActive'], ['done', 'fDone']].map(function (f) {
      return '<button class="chip" type="button" data-action="setFilter" data-v="' + f[0] + '" aria-pressed="' + (filter === f[0]) + '">' + T(f[1]) + '</button>';
    }).join('');
    var opts = [['newest', 'sortNewest'], ['progress', 'sortProgress'], ['target', 'sortTarget'], ['deadline', 'sortDeadline']].map(function (o) {
      return '<option value="' + o[0] + '"' + (sortBy === o[0] ? ' selected' : '') + '>' + T(o[1]) + '</option>';
    }).join('');
    var list = sortedGoals();
    return '<div class="controls"><div class="chips">' + chips + '</div><select class="sm" id="sortSel" aria-label="Sort">' + opts + '</select></div>' +
      '<div class="goals">' + (list.length ? list.map(goalCard).join('') : '<p class="hint" style="text-align:center;padding:20px">' + T('noData') + '</p>') + '</div>';
  }

  function donut(p) {
    var R = 46, C = 2 * Math.PI * R;
    return '<svg viewBox="0 0 120 120" class="donut" role="img" aria-label="' + Math.round(p) + '%">' +
      '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="var(--surface-2)" stroke-width="14"/>' +
      '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="var(--accent)" stroke-width="14" stroke-linecap="round" stroke-dasharray="' + (p / 100 * C).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 60 60)"/>' +
      '<text x="60" y="67" text-anchor="middle" class="dtxt">' + Math.round(p) + '%</text></svg>';
  }
  function trendChart() {
    var now = new Date(), pts = [], i;
    for (i = 5; i >= 0; i--) {
      var end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59);
      var total = 0;
      S.goals.forEach(function (g) {
        g.history.forEach(function (h) { if (new Date(h.d) <= end) total += conv(h.a, g.currency); });
      });
      var lab;
      try { lab = new Intl.DateTimeFormat(lang(), { month: 'short' }).format(end); } catch (e) { lab = pad(end.getMonth() + 1); }
      pts.push({ v: total, l: lab });
    }
    var max = Math.max.apply(null, pts.map(function (p) { return p.v; }));
    if (!(max > 0)) return '<p class="hint">' + T('noData') + '</p>';
    var W = 320, H = 170, pl = 46, pr = 12, pt = 14, pb = 26, iw = W - pl - pr, ih = H - pt - pb;
    var fmt;
    try { var nf = new Intl.NumberFormat(lang(), { notation: 'compact', maximumFractionDigits: 1 }); fmt = function (v) { return nf.format(v); }; }
    catch (e) { fmt = function (v) { return Math.round(v); }; }
    var ymax = max * 1.1;
    function X(k) { return pl + k * iw / 5; }
    function Y(v) { return pt + (1 - v / ymax) * ih; }
    var line = pts.map(function (p, k) { return (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(p.v).toFixed(1); }).join(' ');
    var area = line + ' L' + X(5).toFixed(1) + ' ' + (pt + ih) + ' L' + X(0).toFixed(1) + ' ' + (pt + ih) + ' Z';
    var svg = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(t('chartTrend')) + '">';
    [0, 0.5, 1].forEach(function (f) {
      var y = pt + (1 - f) * ih, v = ymax * f;
      svg += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="var(--line)" stroke-width="1"/>' +
        '<text x="' + (pl - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end">' + esc(fmt(v)) + '</text>';
    });
    svg += '<path d="' + area + '" fill="var(--accent)" fill-opacity="0.14"/><path d="' + line + '" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
    pts.forEach(function (p, k) {
      svg += '<text x="' + X(k).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(p.l) + '</text>';
      svg += '<circle cx="' + X(k).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="' + (k === 5 ? 4.5 : 2.5) + '" fill="var(--accent)" stroke="var(--surface)" stroke-width="' + (k === 5 ? 2 : 0) + '"/>';
    });
    return svg + '</svg>';
  }
  function viewStats() {
    if (!S.goals.length) return emptyState();
    var tot = 0, sv = 0;
    S.goals.forEach(function (g) { tot += conv(g.target, g.currency); sv += conv(Math.min(savedOf(g), g.target), g.currency); });
    var pct = tot > 0 ? sv / tot * 100 : 0;
    var bars = S.goals.map(function (g) {
      var c = calc(g);
      return '<div class="hbar"><div class="t"><span>' + esc(g.icon) + ' ' + esc(g.name) + '</span><b class="num">' + Math.round(c.pct) + '%</b></div>' +
        '<div class="bar"><i style="width:' + c.pct.toFixed(1) + '%;background:' + esc(g.color) + '"></i></div></div>';
    }).join('');
    return '<section class="card"><h2>' + T('chartProgress') + '</h2><div class="donut-row">' + donut(pct) +
      '<div><div class="hint">' + T('totalSaved') + '</div><b class="num" style="font-size:1.2rem">' + esc(money(sv)) + '</b>' +
      '<div class="hint" style="margin-top:6px">' + T('totalTarget') + '</div><b class="num">' + esc(money(tot)) + '</b></div></div></section>' +
      '<section class="card"><h2>' + T('chartGoals') + '</h2><div class="hbars">' + bars + '</div></section>' +
      '<section class="card"><h2>' + T('chartTrend') + '</h2><div class="chart-wrap">' + trendChart() + '</div></section>';
  }

  function viewTips() {
    var tips = t('tips');
    return '<div class="sec-title">' + T('tipsTitle') + '</div><div class="tips">' + tips.map(function (tp, i) {
      return '<section class="tip"><h3><span class="n num">' + (i + 1) + '.</span><span>' + esc(tp[0]) + '</span></h3><p>' + esc(tp[1]) + '</p></section>';
    }).join('') + '</div>';
  }

  function viewSettings() {
    var s = S.settings, L = lang();
    var langOpts = Object.keys(I).map(function (c) { return '<option value="' + c + '"' + (c === L ? ' selected' : '') + '>' + esc(I[c].name) + '</option>'; }).join('');
    var curOpts = Object.keys(CUR).map(function (c) { return '<option value="' + c + '"' + (c === s.currency ? ' selected' : '') + '>' + c + ' - ' + esc(CUR[c].n) + '</option>'; }).join('');
    var themeOpts = [['auto', 'themeAuto'], ['light', 'themeLight'], ['dark', 'themeDark']].map(function (o) {
      return '<option value="' + o[0] + '"' + (s.theme === o[0] ? ' selected' : '') + '>' + T(o[1]) + '</option>';
    }).join('');
    var rateRows = Object.keys(CUR).map(function (c) {
      return '<label><span>' + c + '</span><input class="rate-in num" type="number" step="any" min="0" inputmode="decimal" data-code="' + c + '" value="' + s.rates[c] + '"' + (c === 'USD' ? ' disabled' : '') + '></label>';
    }).join('');
    var notif = '';
    if ('Notification' in window) {
      if (Notification.permission === 'granted') notif = '<p class="hint">' + T('notifOn') + '</p>';
      else if (Notification.permission === 'denied') notif = '<p class="hint">' + T('notifBlocked') + '</p>';
      else notif = '<button class="btn ghost small" type="button" data-action="enableNotif">' + T('enableNotif') + '</button>';
    }
    return '<section class="card"><div class="set-row"><label for="setLang">' + T('language') + '</label><select id="setLang">' + langOpts + '</select></div>' +
      '<div class="set-row"><label for="setCur">' + T('displayCurrency') + '</label><select id="setCur">' + curOpts + '</select></div>' +
      '<div class="set-row"><label for="setTheme">' + T('theme') + '</label><select id="setTheme">' + themeOpts + '</select></div></section>' +
      '<section class="card"><h2>' + T('rates') + '</h2><p class="hint" style="margin-bottom:10px">' + T('ratesHint') + (s.ratesUpdated ? ' ' + esc(fmtDate(s.ratesUpdated)) : '') + '</p>' +
      '<div class="rates">' + rateRows + '</div><div style="margin-top:12px"><button class="btn ghost small" type="button" data-action="ratesUpdate">' + T('ratesUpdate') + '</button></div></section>' +
      '<section class="card"><h2>' + T('reminder') + '</h2><div class="set-row"><label class="switch"><input type="checkbox" id="setRemOn"' + (s.reminderOn ? ' checked' : '') + '><span>' + T('reminderOn') + '</span></label></div>' +
      '<div class="set-row"><label for="setRemDay">' + T('reminderDay') + '</label><input type="number" id="setRemDay" min="1" max="28" inputmode="numeric" value="' + s.reminderDay + '"></div>' +
      '<div class="set-row">' + notif + '</div></section>' +
      '<section class="card"><h2>' + T('backup') + '</h2><div class="btn-row"><button class="btn ghost small" type="button" data-action="exportFile">' + T('exportFile') + '</button>' +
      '<button class="btn ghost small" type="button" data-action="copyJson">' + T('copyJson') + '</button></div>' +
      '<div style="margin-top:8px"><label class="btn ghost small block" style="cursor:pointer">' + T('importFile') + '<input type="file" id="importFile" accept="application/json,.json" hidden></label></div>' +
      '<div style="margin-top:14px"><button class="btn danger small block" type="button" data-action="resetAsk">' + T('reset') + '</button></div></section>' +
      '<p class="foot">' + T('disclaimer') + '</p>';
  }

  /* ---------- sheets ---------- */
  function openSheet(inner) {
    $('#sheetRoot').innerHTML = '<div class="backdrop" data-action="closeSheet"></div><div class="sheet" role="dialog" aria-modal="true">' + inner + '</div>';
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() {
    sheet = null;
    $('#sheetRoot').innerHTML = '';
    document.body.style.overflow = '';
  }
  function sheetHead(title) {
    return '<div class="sheet-h"><h2>' + esc(title) + '</h2><button class="x" type="button" data-action="closeSheet" aria-label="' + esc(t('cancel')) + '">×</button></div>';
  }

  function goalForm(id, prefill) {
    var g = id ? find(id) : null, p = prefill || {};
    formState = { icon: (g && g.icon) || p.icon || ICONS[0], color: (g && g.color) || COLORS[0] };
    sheet = { type: 'form', id: id || '' };
    var cur = g ? g.currency : S.settings.currency;
    var curOpts = Object.keys(CUR).map(function (c) { return '<option value="' + c + '"' + (c === cur ? ' selected' : '') + '>' + c + '</option>'; }).join('');
    var icons = ICONS.map(function (ic) { return '<button class="pick" type="button" data-action="pickIcon" data-v="' + ic + '" aria-pressed="' + (ic === formState.icon) + '">' + ic + '</button>'; }).join('');
    var colors = COLORS.map(function (c) { return '<button class="pick sw" type="button" data-action="pickColor" data-v="' + c + '" aria-pressed="' + (c === formState.color) + '" aria-label="' + c + '"><span style="background:' + c + '"></span></button>'; }).join('');
    openSheet(sheetHead(t(g ? 'editGoal' : 'addGoal')) +
      '<form class="form" id="goalForm" data-id="' + esc(id || '') + '" novalidate>' +
      '<div class="field"><label for="gfName">' + T('goalName') + '</label><input type="text" id="gfName" autocomplete="off" placeholder="' + esc(t('goalNamePh')) + '" value="' + esc(g ? g.name : (p.name || '')) + '"></div>' +
      '<div class="field"><span class="lab">' + T('icon') + '</span><div class="picks">' + icons + '</div></div>' +
      '<div class="field"><span class="lab">' + T('color') + '</span><div class="picks">' + colors + '</div></div>' +
      '<div class="row2"><div class="field"><label for="gfTarget">' + T('target') + '</label><input type="number" id="gfTarget" step="any" min="0" inputmode="decimal" value="' + (g ? g.target : '') + '"></div>' +
      '<div class="field"><label for="gfCur">' + T('currency') + '</label><select id="gfCur"' + (g ? ' disabled' : '') + '>' + curOpts + '</select></div></div>' +
      (g ? '' : '<div class="field"><label for="gfSaved">' + T('alreadySaved') + '</label><input type="number" id="gfSaved" step="any" min="0" inputmode="decimal" value="0"></div>') +
      '<div class="row2"><div class="field"><label for="gfMonthly">' + T('monthly') + '</label><input type="number" id="gfMonthly" step="any" min="0" inputmode="decimal" value="' + (g ? g.monthly : 0) + '"></div>' +
      '<div class="field"><label for="gfDeadline">' + T('deadline') + '</label><input type="date" id="gfDeadline" value="' + esc(g ? g.deadline : '') + '"></div></div>' +
      '<button class="btn block" type="submit">' + T('save') + '</button></form>');
  }

  function detail(id) {
    var g = find(id);
    if (!g) { closeSheet(); return; }
    sheet = { type: 'detail', id: g.id };
    var c = calc(g);
    var hist = g.history.slice().sort(function (a, b) { return new Date(b.d) - new Date(a.d); });
    var info = [];
    if (c.done) info.push('<span class="ok">✓ ' + T('done') + '</span>');
    else {
      if (c.late > 0) info.push('<span class="warn">' + T('behindBy', c.late) + '</span>');
      else if (g.monthly > 0 && c.monthsLeft !== null) info.push('<span class="ok">' + T('onTrack') + '</span>');
      if (g.monthly > 0) info.push(T('monthsToGo', c.projected));
      else if (c.needed !== null) info.push(T('needMonthly', dmoney(c.needed, g.currency)));
    }
    var list = hist.length ? '<ul class="hist">' + hist.map(function (h) {
      return '<li><span class="d">' + esc(fmtDate(h.d)) + (h.s ? ' · ' + T('initialBal') : '') + '</span><span class="a num">' + (h.a >= 0 ? '+' : '') + esc(money(h.a, g.currency)) +
        '</span><button type="button" data-action="delHist" data-id="' + esc(g.id) + '" data-hid="' + esc(h.id) + '" aria-label="' + esc(t('delete')) + '">×</button></li>';
    }).join('') + '</ul>' : '<p class="hint">' + T('noHistory') + '</p>';
    openSheet(sheetHead(g.icon + ' ' + g.name) +
      '<div class="bar lg"><i style="width:' + c.pct.toFixed(1) + '%;background:' + esc(g.color) + '"></i></div>' +
      '<div class="detail-stats"><div><span>' + T('saved') + '</span><b class="num">' + esc(money(c.saved, g.currency)) + '</b></div>' +
      '<div><span>' + T('targetShort') + '</span><b class="num">' + esc(money(g.target, g.currency)) + '</b></div>' +
      '<div><span>' + T('remaining') + '</span><b class="num">' + esc(money(c.remaining, g.currency)) + '</b></div>' +
      '<div><span>' + T('deadline') + '</span><b>' + (g.deadline ? esc(fmtDate(g.deadline)) : '-') + '</b></div></div>' +
      '<p class="g-info" style="margin-bottom:12px">' + info.join(' · ') + '</p>' +
      '<div class="btn-row" style="margin-bottom:16px"><button class="btn" type="button" data-action="addSavingOpen" data-id="' + esc(g.id) + '">' + T('addSaving') + '</button>' +
      '<button class="btn ghost" type="button" data-action="editGoal" data-id="' + esc(g.id) + '">' + T('edit') + '</button></div>' +
      '<div class="sec-title" style="margin:0 0 6px">' + T('history') + '</div>' + list +
      '<div style="margin-top:18px"><button class="btn danger block" type="button" data-action="delGoalAsk" data-id="' + esc(g.id) + '">' + T('delete') + '</button></div>');
  }

  function savingForm(id) {
    var g = find(id); if (!g) return;
    sheet = { type: 'saving', id: g.id };
    openSheet(sheetHead(g.name) +
      '<form class="form" id="savingForm" data-id="' + esc(g.id) + '" novalidate>' +
      '<div class="field"><label for="svAmount">' + T('amountIn', g.currency) + '</label><input type="number" id="svAmount" step="any" min="0" inputmode="decimal"></div>' +
      '<div class="btn-row"><button class="btn ghost" type="button" data-action="open" data-id="' + esc(g.id) + '">' + T('cancel') + '</button><button class="btn" type="submit">' + T('add') + '</button></div></form>');
    setTimeout(function () { var el = $('#svAmount'); if (el) el.focus(); }, 60);
  }

  function confirmSheet(title, msg, yesLabel, yesAction, id) {
    sheet = { type: 'confirm' };
    openSheet(sheetHead(title) + '<p style="margin-bottom:16px;color:var(--muted)">' + esc(msg) + '</p>' +
      '<div class="btn-row"><button class="btn ghost" type="button" data-action="closeSheet">' + T('cancel') + '</button>' +
      '<button class="btn danger" type="button" data-action="' + yesAction + '"' + (id ? ' data-id="' + esc(id) + '"' : '') + '>' + esc(yesLabel) + '</button></div>');
  }

  /* ---------- toast ---------- */
  var toastTimer;
  function toast(msg, label, fn) {
    var el = $('#toast');
    el.innerHTML = '<span>' + esc(msg) + '</span>' + (label ? '<button type="button" id="toastAct">' + esc(label) + '</button>' : '');
    el.classList.add('show');
    if (label) { var b = $('#toastAct'); b.onclick = function () { fn(); el.classList.remove('show'); }; }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, label ? 5000 : 2400);
  }

  /* ---------- render ---------- */
  function applyTheme() {
    var th = S.settings.theme, root = document.documentElement;
    if (th === 'light' || th === 'dark') root.setAttribute('data-theme', th); else root.removeAttribute('data-theme');
    var dark = th === 'dark' || (th === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', dark ? '#0c1512' : '#0f7a5c');
  }
  function render() {
    applyTheme();
    document.documentElement.lang = lang();
    $('#brandSub').textContent = t('brandSub');
    [].forEach.call(document.querySelectorAll('[data-i18n]'), function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    [].forEach.call(document.querySelectorAll('.tabbar button'), function (b) {
      if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $('#fab').hidden = !(tab === 'home' || tab === 'goals');
    $('#fab').setAttribute('aria-label', t('addGoal'));
    var v = { home: viewHome, goals: viewGoals, stats: viewStats, tips: viewTips, settings: viewSettings }[tab];
    $('#view').innerHTML = v();
  }
  function go(name) { tab = name; render(); window.scrollTo(0, 0); }
  function refreshAll() {
    save(); render();
    if (sheet && sheet.type === 'detail') detail(sheet.id);
  }

  /* ---------- backup ---------- */
  function backupText() {
    return JSON.stringify({ app: 'GlobalGoal', version: 3, exportedAt: new Date().toISOString(), goals: S.goals, settings: S.settings }, null, 2);
  }
  function importText(text) {
    var d = JSON.parse(text);
    if (!d || !Array.isArray(d.goals)) throw new Error('bad');
    var goals = d.goals.filter(function (g) { return g && typeof g.name === 'string' && +g.target > 0; });
    S = normalize({ goals: goals, settings: d.settings || {} });
    save();
  }

  /* ---------- actions ---------- */
  var ACT = {
    newGoal: function () { goalForm(); },
    createEmergency: function () { goalForm('', { name: t('emergencyName'), icon: EMERGENCY_ICON }); },
    goGoals: function () { go('goals'); },
    setFilter: function (el) { filter = el.dataset.v; render(); },
    open: function (el) { detail(el.dataset.id); },
    closeSheet: function () { closeSheet(); },
    editGoal: function (el) { goalForm(el.dataset.id); },
    pickIcon: function (el) {
      formState.icon = el.dataset.v;
      [].forEach.call(document.querySelectorAll('[data-action="pickIcon"]'), function (b) { b.setAttribute('aria-pressed', b === el); });
    },
    pickColor: function (el) {
      formState.color = el.dataset.v;
      [].forEach.call(document.querySelectorAll('[data-action="pickColor"]'), function (b) { b.setAttribute('aria-pressed', b === el); });
    },
    addSavingOpen: function (el) { savingForm(el.dataset.id); },
    delHist: function (el) {
      var g = find(el.dataset.id); if (!g) return;
      g.history = g.history.filter(function (h) { return !sameId(h.id, el.dataset.hid); });
      refreshAll();
    },
    delGoalAsk: function (el) {
      var g = find(el.dataset.id); if (!g) return;
      confirmSheet(t('deleteTitle'), t('deleteMsg', g.name), t('delete'), 'delGoalYes', g.id);
    },
    delGoalYes: function (el) {
      S.goals = S.goals.filter(function (g) { return !sameId(g.id, el.dataset.id); });
      closeSheet(); save(); render(); toast(t('goalRemoved'));
    },
    resetAsk: function () { confirmSheet(t('reset'), t('resetMsg'), t('resetYes'), 'resetYes'); },
    resetYes: function () {
      var keepLang = S.settings.lang;
      S = defaults(); S.settings.lang = keepLang; save(); closeSheet(); render();
    },
    exportFile: function () {
      try {
        var blob = new Blob([backupText()], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'globalgoal-backup-' + ymd(new Date()) + '.json';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      } catch (e) { ACT.copyJson(); }
    },
    copyJson: function () {
      var txt = backupText();
      function fallback() { toast(t('invalid')); }
      try { navigator.clipboard.writeText(txt).then(function () { toast(t('copied')); }, fallback); } catch (e) { fallback(); }
    },
    ratesUpdate: function () {
      fetch('https://open.er-api.com/v6/latest/USD').then(function (r) { return r.json(); }).then(function (d) {
        if (!d || !d.rates) throw new Error('no rates');
        Object.keys(CUR).forEach(function (c) { if (d.rates[c]) S.settings.rates[c] = d.rates[c]; });
        S.settings.ratesUpdated = new Date().toISOString();
        save(); render(); toast(t('ratesOk'));
      }).catch(function () { toast(t('ratesFail')); });
    },
    enableNotif: function () {
      try { Notification.requestPermission().then(function () { render(); notifyIfDue(); }); } catch (e) {}
    },
    createEmergencyDummy: function () {}
  };

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action],[data-tab]');
    if (!el) return;
    if (el.dataset.tab) { closeSheet(); go(el.dataset.tab); return; }
    var fn = ACT[el.dataset.action];
    if (fn) fn(el, e);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeSheet();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('goal')) {
      e.preventDefault(); detail(e.target.dataset.id);
    }
  });

  document.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    if (f.id === 'goalForm') {
      var name = $('#gfName').value.trim();
      var target = parseFloat($('#gfTarget').value);
      var monthly = parseFloat($('#gfMonthly').value) || 0;
      var deadline = $('#gfDeadline').value || '';
      var id = f.dataset.id;
      if (!name || !(target > 0) || monthly < 0) { toast(t('invalid')); return; }
      if (id) {
        var g = find(id);
        g.name = name; g.target = target; g.monthly = monthly; g.deadline = deadline; g.icon = formState.icon; g.color = formState.color;
        save(); render(); detail(id); toast(t('goalUpdated'));
      } else {
        var saved = parseFloat($('#gfSaved').value) || 0;
        if (saved < 0) { toast(t('invalid')); return; }
        S.goals.push(makeGoal({ name: name, icon: formState.icon, color: formState.color, target: target, saved: saved, monthly: monthly, deadline: deadline, currency: $('#gfCur').value }));
        save(); closeSheet(); render(); toast(t('goalAdded'));
      }
    } else if (f.id === 'savingForm') {
      var gg = find(f.dataset.id); if (!gg) return;
      var amt = parseFloat($('#svAmount').value);
      if (!(amt > 0)) { toast(t('invalid')); return; }
      var entry = { id: uid(), a: amt, d: new Date().toISOString(), s: 0 };
      gg.history.push(entry);
      lastAdd = { gid: gg.id, hid: entry.id };
      save(); render(); detail(gg.id);
      toast(t('savedAdded', money(amt, gg.currency)), t('undo'), function () {
        var g2 = find(lastAdd.gid); if (!g2) return;
        g2.history = g2.history.filter(function (h) { return !sameId(h.id, lastAdd.hid); });
        refreshAll();
      });
    }
  });

  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.id === 'sortSel') { sortBy = el.value; render(); }
    else if (el.id === 'setLang') { S.settings.lang = el.value; save(); render(); }
    else if (el.id === 'setCur') { S.settings.currency = el.value; save(); render(); }
    else if (el.id === 'setTheme') { S.settings.theme = el.value; save(); applyTheme(); }
    else if (el.id === 'setRemOn') { S.settings.reminderOn = el.checked; save(); }
    else if (el.id === 'setRemDay') { var d = Math.max(1, Math.min(28, parseInt(el.value, 10) || 25)); S.settings.reminderDay = d; el.value = d; save(); }
    else if (el.classList && el.classList.contains('rate-in')) {
      var v = parseFloat(el.value);
      if (v > 0) { S.settings.rates[el.dataset.code] = v; save(); } else el.value = S.settings.rates[el.dataset.code];
    } else if (el.id === 'importFile') {
      var file = el.files && el.files[0]; if (!file) return;
      var rd = new FileReader();
      rd.onload = function () {
        try { importText(String(rd.result)); render(); toast(t('importOk')); } catch (err) { toast(t('importFail')); }
      };
      rd.readAsText(file); el.value = '';
    }
  });

  /* ---------- init ---------- */
  render();
  notifyIfDue();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
