/* app.js — 交互逻辑、计算编排、持久化 */
(function () {
  'use strict';

  var C = window.TZCore;
  var TZ = C.TZ;
  var STORE_KEY = 'cn-us-lesson-time-manager-v1';

  // ---------- 种子数据：老师提供的不可用时间（北京时间） ----------
  // 修改种子内容后请递增 SEED_VERSION，浏览器会以「日期 + 起止时间」去重合并，不覆盖用户自己的改动。
  var SEED_VERSION = 5;
  var SEED_UNAVAILABLE = {
    '2026-11-19': [['07:00','07:50'],['10:30','11:20'],['17:00','19:00'],['20:00','20:30']],
    '2026-11-20': [['08:00','09:00'],['09:00','10:00'],['16:00','17:00'],['19:00','20:00']],
    '2026-11-21': [['07:15','08:15'],['09:30','10:30'],['10:30','11:20'],['11:30','12:20'],['14:00','15:00'],['21:00','21:50']],
    '2026-11-22': [['08:00','09:00'],['09:30','10:30'],['14:30','15:00'],['18:00','19:00'],['21:00','21:50']],
    '2026-11-23': [['10:30','11:20'],['15:00','16:00'],['17:00','18:00'],['19:00','20:00'],['21:00','22:00']],
    '2026-11-24': [['08:00','08:50'],['09:00','10:00'],['11:00','11:50'],['15:00','16:00'],['17:00','18:00'],['19:00','20:00'],['20:00','20:30']],
    '2026-11-25': [['08:30','09:30'],['10:30','11:20'],['13:30','14:30']],
    '2026-11-26': [['07:00','07:50'],['09:30','10:30'],['10:30','11:20'],['17:00','18:00'],['18:00','19:00'],['20:00','20:30']],
    '2026-11-27': [['08:00','09:00'],['09:30','10:30'],['16:00','17:00'],['17:00','17:50'],['18:00','18:50'],['19:00','20:00']],
    '2026-11-28': [['09:30','10:30'],['10:30','11:20'],['14:00','15:00'],['21:00','21:50']],
    '2026-11-30': [['16:00','17:00'],['19:00','20:00'],['21:00','22:00']],
    // 12 月第一周：忙碌时间（北京时间）；['ALL'] 表示全天忙碌
    // 12 月：原人名课程时段已按要求全部改为忙碌（北京时间）；['ALL'] 表示全天忙碌
    '2026-12-01': [['08:00','08:50'],['10:00','11:00'],['11:00','11:50'],['15:00','16:00'],['17:00','20:30'],['21:30','22:00']],
    '2026-12-02': [['10:30','11:20'],['13:30','14:30']],
    '2026-12-03': [['07:00','07:50'],['10:30','11:20'],['17:00','18:00'],['18:00','19:00']],
    '2026-12-04': [['08:00','09:00'],['16:00','17:00'],['17:00','18:00'],['18:00','19:00'],['19:00','20:00'],['20:00','21:00'],['21:00','22:00']],
    '2026-12-05': [['ALL']],
    '2026-12-06': [['ALL']],
    '2026-12-07': [['10:30','11:20'],['16:00','17:00'],['17:00','17:50'],['18:00','18:50'],['19:00','20:00']],
    '2026-12-08': [['08:00','08:50'],['11:00','11:50'],['15:00','16:00'],['17:00','18:00']],
    '2026-12-09': [['10:30','11:20'],['13:30','14:30']],
    '2026-12-10': [['07:00','07:50'],['10:30','11:20'],['17:00','18:00'],['18:00','19:00']],
    // 12 月第三、四周：用户提供的时段全部视为忙碌（北京时间）；人名不写入数据，也不显示在学生端
    '2026-12-19': [['07:00','08:00'],['10:30','11:20'],['14:00','15:00'],['17:00','18:00'],['21:00','21:50']],
    '2026-12-20': [['08:00','09:00'],['12:00','13:00'],['21:00','21:50']],
    '2026-12-21': [['10:30','11:20'],['16:00','17:00'],['19:00','20:00']],
    '2026-12-22': [['07:00','07:50'],['08:00','08:50'],['09:30','09:55'],['10:00','11:00'],['13:00','14:00'],['15:00','16:00'],['19:00','20:00']],
    '2026-12-23': [['07:00','08:00'],['08:30','09:30'],['10:30','11:20'],['11:30','12:30'],['13:30','14:30'],['16:00','17:00']],
    '2026-12-24': [['07:00','07:50'],['08:00','09:00'],['09:00','10:00'],['10:30','11:20'],['11:30','12:30']],
    '2026-12-25': [['10:00','11:00'],['11:30','12:30']],
    '2026-12-26': [['10:30','11:20'],['12:00','13:00'],['21:00','21:50']],
    '2026-12-27': [['07:00','08:00'],['12:00','13:00'],['16:00','16:50'],['21:00','21:50']]
  };

  // 仅供旧数据升级识别：此前以人名保存的课程时段（已改为忙碌，不再作为课程写入）
  var LEGACY_NAME_COURSES = [
    { d: '2026-12-01', s: '08:00', e: '08:50' },
    { d: '2026-12-01', s: '11:00', e: '11:50' },
    { d: '2026-12-02', s: '10:30', e: '11:20' },
    { d: '2026-12-03', s: '07:00', e: '07:50' },
    { d: '2026-12-03', s: '10:30', e: '11:20' },
    { d: '2026-12-04', s: '21:00', e: '22:00' },
    { d: '2026-12-07', s: '10:30', e: '11:20' },
    { d: '2026-12-07', s: '17:00', e: '17:50' },
    { d: '2026-12-07', s: '18:00', e: '18:50' },
    { d: '2026-12-08', s: '08:00', e: '08:50' },
    { d: '2026-12-08', s: '11:00', e: '11:50' },
    { d: '2026-12-09', s: '10:30', e: '11:20' },
    { d: '2026-12-10', s: '07:00', e: '07:50' },
    { d: '2026-12-10', s: '10:30', e: '11:20' }
  ];

  function buildSeed() {
    var out = {};
    Object.keys(SEED_UNAVAILABLE).forEach(function (dk) {
      out[dk] = SEED_UNAVAILABLE[dk].map(function (p) {
        if (p[0] === 'ALL') {
          return { id: uid(), start: '00:00', end: '00:00', crossesMidnight: false, allDay: true };
        }
        return { id: uid(), start: p[0], end: p[1], crossesMidnight: false, allDay: false };
      });
    });
    return out;
  }

  function courseSig(c) {
    return (c.date || '') + '|' + (c.start || '') + '|' + (c.end || '') + '|' + (c.studentName || '');
  }

  function rangeSig(u) {
    return u.start + '~' + u.end + '|' + (u.crossesMidnight ? 1 : 0) + '|' + (u.allDay ? 1 : 0);
  }

  // 只有老师明确录入过时间（忙碌 / 可用 / 课程）的日期，才进入课表与打印/PDF。
  // 其余日期保持空白，不生成任何可预约时段，也不显示列。
  function hasEnteredData(dk) {
    if ((state.unavailableByDate[dk] || []).length) return true;
    if ((state.availableByDate[dk] || []).length) return true;
    return state.courses.some(function (c) { return c.date === dk; });
  }

  // ---------- 状态 ----------
  var state = loadState();

  function nextMondayKey(tz) {
    var f = C.formatInZone(Date.now(), tz || TZ.teacher);
    var d = new Date(Date.UTC(f.y, f.m - 1, f.d));
    var day = d.getUTCDay();
    var add = (8 - day) % 7;
    if (add === 0) add = 7;
    d.setUTCDate(d.getUTCDate() + add);
    return d.toISOString().slice(0, 10);
  }

  // PDF/打印范围：自定义优先；未设置时保持原有的「下周一 + 10 天」规则。
  function exportRange(tz) {
    var s = state.settings.pdfStart, e = state.settings.pdfEnd;
    if (s && e && s <= e) {
      return { start: s, end: e, dates: rangeDates(s, e), custom: true };
    }
    var monday = nextMondayKey(tz);
    return { start: monday, end: C.shiftDateKey(monday, 9),
      dates: rangeDates(monday, C.shiftDateKey(monday, 9)), custom: false };
  }

  // 已录入数据（不可用时间 + 课程）覆盖的日期范围，用于默认生成范围。
  function dataCoverage(unavailableByDate, courses) {
    var keys = Object.keys(unavailableByDate || {}).filter(function (k) {
      return (unavailableByDate[k] || []).length > 0;
    });
    (courses || []).forEach(function (c) { if (c.date) keys.push(c.date); });
    var availMap = (typeof state !== 'undefined' && state && state.availableByDate) || {};
    Object.keys(availMap).forEach(function (k) {
      if ((availMap[k] || []).length) keys.push(k);
    });
    keys = keys.filter(function (k, i) { return keys.indexOf(k) === i; });
    keys.sort();
    if (!keys.length) return { start: nextMondayKey(), end: C.shiftDateKey(nextMondayKey(), 6) };
    return { start: keys[0], end: keys[keys.length - 1] };
  }

  // 生成范围内的全部日期（起止含端点），按北京时间。
  function rangeDates(startKey, endKey) {
    var out = [];
    if (!startKey || !endKey || startKey > endKey) return out;
    var cur = startKey, guard = 0;
    while (cur <= endKey && guard < 5000) {
      out.push(cur);
      cur = C.shiftDateKey(cur, 1);
      guard++;
    }
    return out;
  }

  function defaultState() {
    var seed = buildSeed();
    var cover = dataCoverage(seed, []);
    var latestWeek = mondayOf(cover.end);
    return {
      settings: {
        workStart: '07:00', workEnd: '22:00',
        rangeStart: cover.start, rangeEnd: cover.end,
        // PDF/打印范围：留空时沿用「下周一起 10 天」；填写后按指定日期导出
        pdfStart: '', pdfEnd: '',
        weekStart: latestWeek
      },
      courseWeekStart: latestWeek,
      unavailableByDate: seed, // { 'YYYY-MM-DD': [ {id, start, end, crossesMidnight, allDay} ] }
      availableByDate: {},     // { 'YYYY-MM-DD': [ [startUtc, endUtc] ] } 明确录入的可用区间
      courses: [],             // { id, studentName, date, start, end, status, type, note }
      studentView: null,      // { generatedAt, windows, totalSlots, warnings }
      seedVersion: SEED_VERSION,
      ui: {
        courseViewTz: 'teacher',  // teacher | eastern | central | pacific
        studentViewTz: 'eastern', // 学生页当前展示时区：eastern | central | pacific
        activeTab: 'workspace',
        activeWeek: latestWeek,   // 老师工作台 / 课程表管理 / 学生页共用的当前周
        studentGridWeek: latestWeek
      }
    };
  }

  function loadState() {
    var d = defaultState();
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return d;
      var p = JSON.parse(raw);
      // 关键：用原始存储数据判断是否为旧格式。d.settings 自带新 range 字段，
      // 直接 Object.assign 后再判断会永远为「新格式」，导致迁移与旧快照清除失效。
      var isLegacyRange = !(p.settings && p.settings.rangeStart && p.settings.rangeEnd);
      var loaded = {
        settings: Object.assign(d.settings, p.settings || {}),
        courseWeekStart: p.courseWeekStart || d.courseWeekStart,
        unavailableByDate: p.unavailableByDate || {},
        availableByDate: p.availableByDate || {},
        courses: p.courses || [],
        studentView: p.studentView || null,
        seedVersion: p.seedVersion || 0,
        ui: Object.assign(d.ui, p.ui || {})
      };
      // 迁移：旧的 courseViewTz='student' 表示 Eastern；旧的快照没有 windows，渲染时按需还原
      if (loaded.ui.courseViewTz === 'student') loaded.ui.courseViewTz = 'eastern';
      if (!loaded.ui.studentViewTz) loaded.ui.studentViewTz = 'eastern';
      // 种子版本落后时合并新数据；按「日期 + 起止时间」去重，保留用户自行添加/删除的结果。
      if (loaded.seedVersion < SEED_VERSION) {
        var fresh = buildSeed();
        Object.keys(fresh).forEach(function (dk) {
          if (!loaded.unavailableByDate[dk]) loaded.unavailableByDate[dk] = [];
          var seen = loaded.unavailableByDate[dk].map(rangeSig);
          fresh[dk].forEach(function (u) {
            if (seen.indexOf(rangeSig(u)) === -1) {
              loaded.unavailableByDate[dk].push(u);
              seen.push(rangeSig(u));
            }
          });
        });
        // v4 迁移：此前以人名保存的课程全部转为忙碌时段，并从课程表移除（其它课程保留）
        if (loaded.seedVersion < 4) {
          var legacyKeys = {};
          LEGACY_NAME_COURSES.forEach(function (c) { legacyKeys[c.d + '|' + c.s + '|' + c.e] = true; });
          loaded.courses = loaded.courses.filter(function (c) {
            if (!legacyKeys[c.date + '|' + c.start + '|' + (c.end || '')]) return true;
            if (!loaded.unavailableByDate[c.date]) loaded.unavailableByDate[c.date] = [];
            var sig = c.start + '~' + c.end + '|0|0';
            var exists = loaded.unavailableByDate[c.date].some(function (u) { return rangeSig(u) === sig; });
            if (!exists) {
              loaded.unavailableByDate[c.date].push({
                id: uid(), start: c.start, end: c.end, crossesMidnight: false, allDay: false
              });
            }
            return false;
          });
        }
        // 生成范围扩展到覆盖全部已录入日期（只延伸、不收缩用户手动设置的范围）
        var covUpgrade = dataCoverage(loaded.unavailableByDate, loaded.courses);
        if (covUpgrade.start < loaded.settings.rangeStart) loaded.settings.rangeStart = covUpgrade.start;
        if (covUpgrade.end > loaded.settings.rangeEnd) loaded.settings.rangeEnd = covUpgrade.end;
        loaded.seedVersion = SEED_VERSION;
        // 种子数据变更后旧快照已过期，清空以强制重新生成学生页
        loaded.studentView = null;
      }
      // 旧版本只有 weekStart，没有 rangeStart/rangeEnd：迁移为覆盖全部已录入日期。
      if (isLegacyRange) {
        var cov = dataCoverage(loaded.unavailableByDate, loaded.courses);
        loaded.settings.rangeStart = cov.start;
        loaded.settings.rangeEnd = cov.end;
        loaded.settings.weekStart = cov.start;
        loaded.courseWeekStart = cov.start;
        loaded.studentView = null; // 范围变化后强制重新生成
      }
      // 自动清理早于当前年份的陈旧记录（如误落到 2025 年的旧数据）
      var curYear = +C.dateKeyInZone(Date.now(), TZ.teacher).slice(0, 4);
      function isOldYear(k) { return /^\d{4}-\d{2}-\d{2}$/.test(k || '') && +k.slice(0, 4) < curYear; }
      var removedDays = 0;
      Object.keys(loaded.unavailableByDate).forEach(function (k) {
        if (isOldYear(k)) { delete loaded.unavailableByDate[k]; removedDays++; }
      });
      Object.keys(loaded.availableByDate || {}).forEach(function (k) {
        if (isOldYear(k)) delete loaded.availableByDate[k];
      });
      var beforeCourses = loaded.courses.length;
      loaded.courses = loaded.courses.filter(function (c) { return !isOldYear(c.date); });
      removedDays += beforeCourses - loaded.courses.length;

      // 生成范围绝不能被旧年份 / 旧的 12-31 结束日卡住：
      // 1) 去掉早于当前年份的 rangeStart / rangeEnd；
      // 2) 始终向两端扩展到覆盖全部已录入日期（含跨年后的 2027 年数据）。
      var jan1 = curYear + '-01-01';
      var rangeChanged = false;
      if (isOldYear(loaded.settings.rangeStart) || isOldYear(loaded.settings.rangeEnd)) {
        loaded.settings.rangeStart = jan1;
        loaded.settings.rangeEnd = jan1;
        rangeChanged = true;
      }
      var covRange = dataCoverage(loaded.unavailableByDate, loaded.courses);
      // 起点对齐到最早录入日期：保留过旧的起点会让长跨度在 12/31 附近被截断
      if (covRange.start < loaded.settings.rangeStart || loaded.settings.rangeStart < covRange.start) {
        loaded.settings.rangeStart = covRange.start;
        rangeChanged = true;
      }
      if (covRange.end > loaded.settings.rangeEnd) { loaded.settings.rangeEnd = covRange.end; rangeChanged = true; }
      if (removedDays || rangeChanged) loaded.studentView = null;
      if (removedDays) {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(loaded)); } catch (e) {}
        setTimeout(function () {
          if (typeof showToast === 'function') showToast('已清除 ' + removedDays + ' 天早于 ' + curYear + ' 年的旧记录');
        }, 0);
      }

      // 三个课表统一到「最新录入日期所在周」（美国时区比北京时间晚一天，回退一天避免默认落在空周）
      var covAll = dataCoverage(loaded.unavailableByDate, loaded.courses);
      var unifiedWeek = mondayOf(C.shiftDateKey(covAll.end, -1));
      loaded.ui.activeWeek = unifiedWeek;
      loaded.ui.studentGridWeek = unifiedWeek;
      loaded.settings.weekStart = unifiedWeek;
      loaded.courseWeekStart = unifiedWeek;
      // 学生页快照一律丢弃，打开时基于当前录入数据即时重建。
      // 旧快照可能缺少 sourceSig 且携带 2025/12-31 等过期窗口，条件判断清不干净。
      loaded.studentView = null;
      return loaded;
    } catch (e) { return d; }
  }

  // 学生页快照的数据指纹：录入内容或生成范围变化时自动失效重建
  function sourceSig(s) {
    var str = JSON.stringify([
      s.settings.rangeStart, s.settings.rangeEnd, s.settings.workStart, s.settings.workEnd,
      s.unavailableByDate, s.availableByDate, s.courses
    ]);
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36) + ':' + str.length;
  }

  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { showToast('本地存储写入失败，数据可能无法保存', true); }
  }

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(id) { return document.getElementById(id); }
  function weekDates(startKey) {
    var arr = [];
    for (var i = 0; i < 7; i++) arr.push(C.shiftDateKey(startKey, i));
    return arr;
  }

  // ---------- 学生时区：Eastern / Central / Pacific（单页切换，统一数据源） ----------
  // 课程与不可用时间始终以北京时间存储；切换时区只改变展示，不改变数据。
  var STUDENT_TZ = {
    eastern: {
      key: 'eastern', label: 'Eastern Time (US)', zone: TZ.eastern, short: 'ET',
      std: 'EST', dst: 'EDT', stdName: 'Eastern Standard Time', dstName: 'Eastern Daylight Time'
    },
    central: {
      key: 'central', label: 'Central Time (US)', zone: TZ.central, short: 'CT',
      std: 'CST', dst: 'CDT', stdName: 'Central Standard Time', dstName: 'Central Daylight Time'
    },
    pacific: {
      key: 'pacific', label: 'Pacific Time (US)', zone: TZ.pacific, short: 'PT',
      std: 'PST', dst: 'PDT', stdName: 'Pacific Standard Time', dstName: 'Pacific Daylight Time'
    }
  };
  function studentTzKey() {
    var k = state.ui.studentViewTz;
    if (k === 'eastern' || k === 'central' || k === 'pacific') return k;
    return k === 'student' ? 'eastern' : 'eastern';
  }
  function studentTzInfo() { return STUDENT_TZ[studentTzKey()]; }
  function studentTz() { return studentTzInfo().zone; }
  function studentTzLabel() { return studentTzInfo().label; }
  function studentAmbigNote() {
    var i = studentTzInfo();
    return i.std + ' (' + i.stdName + ') or ' + i.dst + ' (' + i.dstName + ')';
  }
  function studentAmbigShort() {
    var i = studentTzInfo();
    return i.std + ' = ' + i.stdName + ', ' + i.dst + ' = ' + i.dstName + '.';
  }
  // 从统一数据源（UTC 连续区间）按指定时区重新分组
  function groupsFor(v, tz) {
    var g = {};
    (v.windows || []).forEach(function (w) {
      var key = C.dateKeyInZone(w.startUtc, tz);
      if (!g[key]) g[key] = [];
      g[key].push(w);
    });
    Object.keys(g).forEach(function (k) {
      g[k].sort(function (a, b) { return a.startUtc - b.startUtc; });
    });
    return g;
  }
  // 兼容旧快照：没有 windows 字段时从 groups 还原并合并
  function ensureWindows(v) {
    if (!v) return v;
    if (!v.windows) {
      var flat = [];
      Object.keys(v.groups || {}).forEach(function (k) {
        (v.groups[k] || []).forEach(function (s) {
          flat.push({ startUtc: s.startUtc, endUtc: s.endUtc });
        });
      });
      flat.sort(function (a, b) { return a.startUtc - b.startUtc; });
      var merged = [];
      flat.forEach(function (s) {
        var last = merged[merged.length - 1];
        if (last && s.startUtc <= last.endUtc) last.endUtc = Math.max(last.endUtc, s.endUtc);
        else merged.push({ startUtc: s.startUtc, endUtc: s.endUtc });
      });
      v.windows = merged;
    }
    return v;
  }

  var toastTimer;
  function showToast(msg, isError) {
    var t = $('toast');
    t.textContent = msg;
    t.className = 'toast show' + (isError ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = 'toast'; }, 2600);
  }

  // ---------- 不可用时间 → UTC 区间 ----------
  function unavailableInterval(dateKey, u) {
    if (u.allDay) {
      var s = C.dateTimeToUtc(dateKey, '00:00', 0, TZ.teacher);
      var e = C.dateTimeToUtc(dateKey, '00:00', 1, TZ.teacher);
      return (s.ok && e.ok) ? [s.utc, e.utc] : null;
    }
    var a = C.dateTimeToUtc(dateKey, u.start, 0, TZ.teacher);
    var b = C.dateTimeToUtc(dateKey, u.end, u.crossesMidnight ? 1 : 0, TZ.teacher);
    if (!a.ok || !b.ok || b.utc <= a.utc) return null;
    return [a.utc, b.utc];
  }

  // ---------- 课程 → UTC 区间（有 end 用精确时长，否则固定 60 分钟） ----------
  var DURATION = 60 * 60000;
  var STEP = 15 * 60000;
  function courseInterval(c) {
    var s = C.dateTimeToUtc(c.date, c.start, 0, TZ.teacher);
    if (!s.ok) return null;
    var endUtc = s.utc + DURATION;
    if (c.end && /^\d\d:\d\d$/.test(c.end)) {
      var e = C.dateTimeToUtc(c.date, c.end, 0, TZ.teacher);
      if (e.ok && e.utc > s.utc) endUtc = e.utc;
    }
    return [s.utc, endUtc];
  }

  // ---------- 生成可安排时间表 ----------
  function generate(silent) {
    // 生成范围始终覆盖全部已录入日期（含跨年后的新日期），避免学生页停在旧的结束日期
    var cov = dataCoverage(state.unavailableByDate, state.courses);
    state.settings.rangeStart = cov.start;
    if (cov.end > state.settings.rangeEnd) state.settings.rangeEnd = cov.end;
    var ws = state.settings.workStart, we = state.settings.workEnd;
    if (!/^\d\d:\d\d$/.test(ws) || !/^\d\d:\d\d$/.test(we)) {
      showToast('工作时间格式无效', true); return;
    }
    var warnings = [], allSlots = [], teacherFree = {};
    var dates = rangeDates(state.settings.rangeStart, state.settings.rangeEnd);
    if (!dates.length) {
      state.studentView = null;
      $('generateWarnings').hidden = true;
      saveState(); renderStudent();
      showToast('生成范围无效：请确认开始日期不晚于结束日期', true);
      return;
    }

    dates.forEach(function (dateKey) {
      // 未录入任何时间的日期：既不生成空闲时段，也不显示任何列（包括打印/PDF）
      if (!hasEnteredData(dateKey)) return;
      var wStart = C.dateTimeToUtc(dateKey, ws, 0, TZ.teacher);
      var wEnd = C.dateTimeToUtc(dateKey, we, 0, TZ.teacher);
      if (!wStart.ok || !wEnd.ok || wEnd.utc <= wStart.utc) {
        warnings.push(dateKey + '：工作时间无效（结束需晚于开始），已跳过');
        return;
      }

      // 若明确录入了可用区间，只在这些区间内计算空闲；否则沿用「工作时间减去忙碌」。
      var explicitAvail = C.mergeIntervals(state.availableByDate[dateKey] || []);
      var free = explicitAvail.length ? explicitAvail : [[wStart.utc, wEnd.utc]];

      // 不可用时间：先合并再扣除；超出工作时间只扣重叠部分
      var list = state.unavailableByDate[dateKey] || [];
      var ivs = [], outside = 0, crossCount = 0;
      list.forEach(function (u) {
        var iv = unavailableInterval(dateKey, u);
        if (!iv) {
          warnings.push(dateKey + '：一条不可用时间无效（结束需晚于开始），已忽略');
          return;
        }
        if (u.crossesMidnight) crossCount++;
        if (iv[1] <= wStart.utc || iv[0] >= wEnd.utc) outside++;
        else if (iv[0] < wStart.utc || iv[1] > wEnd.utc) outside++;
        ivs.push(iv);
      });
      var merged = C.mergeIntervals(ivs);
      if (merged.length < ivs.length) {
        warnings.push(dateKey + '：检测到 ' + (ivs.length - merged.length) + ' 处不可用时间重叠或相接，已自动合并');
      }
      if (outside) {
        warnings.push(dateKey + '：有 ' + outside + ' 条不可用时间超出工作时间，仅扣除了与工作时间的重叠部分');
      }
      if (crossCount) {
        warnings.push(dateKey + '：有 ' + crossCount + ' 条不可用时间跨午夜，结束时间为次日');
      }
      merged.forEach(function (iv) { free = C.subtractInterval(free, iv); });

      // 已安排 / 待确认课程都扣除；课程与忙碌/其他课程冲突要明确提示
      var courseConflictCount = 0;
      state.courses.forEach(function (c) {
        if (c.date !== dateKey) return;
        var iv = courseInterval(c);
        if (iv) {
          if (merged.some(function (m) { return iv[0] < m[1] && m[0] < iv[1]; })) courseConflictCount++;
          free = C.subtractInterval(free, iv);
        } else warnings.push(dateKey + '：课程「' + (c.studentName || '未命名') + '」时间无效，未扣除');
      });
      if (courseConflictCount) {
        warnings.push(dateKey + '：有 ' + courseConflictCount + ' 节课与不可用时间冲突，请检查课程表');
      }

      // 保留北京侧空闲区间，供教师周历网格显示绿色块
      teacherFree[dateKey] = free.map(function (f) { return [f[0], f[1]]; });

      // 候选时段：严格 60 分钟 + 15 分钟步长；不足 60 分钟的空隙不生成。
      // 学生端展示 Eastern 当地全天 24 小时，不再按小时过滤任何可安排时间。
      var daySlots = 0, gaps = 0;
      free.forEach(function (f) {
        var generated = C.generateSlots(f[0], f[1], STEP, DURATION);
        if (!generated.length) gaps++;
        daySlots += generated.length;
        generated.forEach(function (slot) {
          allSlots.push({ startUtc: slot[0], endUtc: slot[1] });
        });
      });
      if (gaps) warnings.push(dateKey + '：有 ' + gaps + ' 段空隙不足 60 分钟，未生成课程时段');
      if (!daySlots) warnings.push(dateKey + '：当天没有可安排的 60 分钟时段');
    });

    // 把 15 分钟步长生成的重叠候选时段合并为连续区间（内部仍按 60 分钟规则校验）。
    // 合并后每个区间 = 一段真正可以安排完整 60 分钟课程的连续空闲时间。
    function mergeRanges(slots) {
      var sorted = slots.slice().sort(function (a, b) { return a.startUtc - b.startUtc; });
      var out = [];
      sorted.forEach(function (s) {
        var last = out[out.length - 1];
        if (last && s.startUtc <= last.endUtc) {
          if (s.endUtc > last.endUtc) last.endUtc = s.endUtc;
        } else {
          out.push({ startUtc: s.startUtc, endUtc: s.endUtc });
        }
      });
      return out;
    }

    // 统一数据源：保存 UTC 连续区间本身，不在生成时绑定某个学生时区。
    // 切换 Eastern / Central 时用 groupsFor() 重新分组，保证两个时区视图天然联动。
    var windows = mergeRanges(allSlots);
    var crossDateCount = 0;
    windows.forEach(function (w) {
      if (C.dateKeyInZone(w.startUtc, TZ.eastern) !== C.dateKeyInZone(w.endUtc, TZ.eastern)) crossDateCount++;
    });
    if (crossDateCount) {
      warnings.push('有 ' + crossDateCount + ' 段可安排时间跨时区当地日期，卡片上已标注结束日期');
    }

    state.studentView = {
      generatedAt: Date.now(),
      windows: windows,
      groups: groupsFor({ windows: windows }, TZ.eastern), // 兼容旧代码读取
      rangeText: C.dateRangeEn(Object.keys(groupsFor({ windows: windows }, TZ.eastern))),
      totalSlots: allSlots.length,
      totalRanges: windows.length,
      teacherFree: teacherFree,
      viewMode: 'ranges',
      sourceSig: sourceSig(state),
      warnings: warnings
    };
    saveState();
    renderStudent();
    renderUnavailable(); // 刷新冲突提示角标

    var wb = $('generateWarnings');
    if (wb) {
      wb.innerHTML = warnings.length
        ? '<strong>⚠ 生成提示（' + warnings.length + ' 条）：</strong><ul>' +
          warnings.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'
        : '';
      wb.hidden = !warnings.length;
    }
    var msg = '已生成 ' + windows.length + ' 段可安排时间（已转换为美国东部 / 中部 / 太平洋时间）';
    $('generateStatus').textContent = msg + ' · 更新于 ' + new Date().toLocaleTimeString('zh-CN', { hour12: false });
    if (!silent) {
      showToast(msg);
      if (warnings.length) showToast(msg + '，但有 ' + warnings.length + ' 条提示，请查看下方列表', true);
    }
  }

  // ---------- 学生页渲染 ----------
  function slotDisplay(slot, tz) {
    tz = tz || studentTz();
    var sf = C.formatInZone(slot.startUtc, tz);
    var ef = C.formatInZone(slot.endUtc, tz);
    var cross = (sf.y !== ef.y || sf.m !== ef.m || sf.d !== ef.d);
    var ab0 = C.tzAbbr(slot.startUtc, tz);
    var ab1 = C.tzAbbr(slot.endUtc, tz);
    return {
      main: C.formatTime12(slot.startUtc, tz) + ' – ' + C.formatTime12(slot.endUtc, tz),
      cross: cross,
      endDate: cross ? (C.MONTH_EN_SHORT[ef.m - 1] + ' ' + ef.d + ', ' + ef.y) : '',
      abbr: (ab0 === ab1 ? ab0 : ab0 + ' → ' + ab1),
      ambiguous: C.isAmbiguousWallTime(slot.startUtc, tz)
    };
  }

  // ---------- 周历网格（学生 / 老师共用） ----------
  var HOUR_H = 40; // 与 styles.css 中 --hour-h 保持一致
  // 学生页与教师页均渲染 Eastern / 北京当地全天 24 小时，不再按小时过滤时段。
  // 凡是由北京时间 07:00–22:00 转换出来的可安排时间，全部展示。

  function mondayOf(dateKey) {
    var d = new Date(Date.UTC(+dateKey.slice(0, 4), +dateKey.slice(5, 7) - 1, +dateKey.slice(8, 10)));
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  }

  // 老师工作台、课程表管理、学生页共用同一个当前周，三处始终对齐
  function setActiveWeek(wk, skipRender) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(wk || '')) return;
    state.ui.activeWeek = wk;
    state.ui.studentGridWeek = wk;
    state.settings.weekStart = wk;
    state.courseWeekStart = wk;
    saveState();
    if (!skipRender) {
      renderUnavailable();
      renderCourses();
      renderStudent();
    }
    updateWeekLabels();
  }

  function localMin(utc, tz) {
    var f = C.formatInZone(utc, tz);
    return f.h * 60 + f.min;
  }
  function localEndMin(utc, tz) {
    // 取终点前一分钟再 +1，使恰好落在当地午夜的终点得到 1440 而非 0
    var f = C.formatInZone(utc - 60000, tz);
    return f.h * 60 + f.min + 1;
  }
  // 把 UTC 区间按指定时区的当地午夜切分，返回 [{key, s, e, utcS, utcE}]，s/e 为当地分钟数
  function splitByDay(a, b, tz) {
    var out = [], cur = a, guard = 0;
    while (cur < b && guard++ < 10) {
      var key = C.dateKeyInZone(cur, tz);
      var next = C.shiftDateKey(key, 1);
      var mid = C.localToUtc(+next.slice(0, 4), +next.slice(5, 7), +next.slice(8, 10), 0, 0, tz);
      var lim = (mid.ok && mid.utc > cur && mid.utc < b) ? mid.utc : b;
      out.push({ key: key, s: localMin(cur, tz), e: localEndMin(lim, tz), utcS: cur, utcE: lim });
      cur = lim;
    }
    return out;
  }

  function buildGrid(dates, blocks, mode, tz, opts) {
    var isStudent = mode === 'student';
    opts = opts || {};
    tz = tz || (isStudent ? studentTz() : TZ.teacher);
    var startH = 0;
    var endH = 24;
    var startMin = startH * 60, endMin = endH * 60;
    var gridHeight = (endH - startH) * HOUR_H;
    var todayKey = C.dateKeyInZone(Date.now(), tz);
    var cols = opts.cols || 7;
    var style = cols === 7 ? '' : ' style="grid-template-columns:62px repeat(' + cols + ', minmax(58px, 1fr));min-width:0"';
    var html = '<div class="week-grid' + (opts.printClass ? ' ' + opts.printClass : '') + '"' +
      ' data-view-tz="' + esc(isStudent ? studentTzKey() : 'teacher') + '"' + style + '>';
    html += '<div class="grid-corner">' + (isStudent ? 'Time (' + studentTzInfo().short + ')' : '时间') + '</div>';
    dates.forEach(function (k) {
      var label = mode === 'student'
        ? C.weekdayEnFromKey(k).slice(0, 3) + ' ' + (+k.slice(8))
        : (+k.slice(8)) + ' ' + C.weekdayCnFromKey(k);
      html += '<div class="grid-dayhead' + (k === todayKey ? ' is-today' : '') + '">' + esc(label) + '</div>';
    });
    html += '<div class="grid-timecol" style="height:' + gridHeight + 'px">';
    for (var h = startH; h < endH; h++) {
      var label = isStudent
        ? (h % 12 || 12) + ':00 ' + (h < 12 ? 'AM' : 'PM')
        : (h < 10 ? '0' + h : h) + ':00';
      html += '<div class="grid-hour">' + label + '</div>';
    }
    html += '</div>';
    dates.forEach(function (k) {
      html += '<div class="grid-daycol" data-date="' + k + '" style="height:' + gridHeight + 'px">';
      (blocks[k] || []).sort(function (a, b) { return a.s - b.s; }).forEach(function (b) {
        var s = Math.max(b.s, startMin), e = Math.min(b.e, endMin);
        if (e <= s) return;
        var top = Math.round((s - startMin) / 60 * HOUR_H);
        var height = Math.max(9, Math.round((e - s) / 60 * HOUR_H) - 1);
        var cls = 'grid-block ' + b.type + (b.extraCls ? ' ' + b.extraCls : '');
        var attrName = b.attrName || 'data-block';
        var attrs = (b.data && !opts.noInteract) ? ' ' + attrName + '="' + esc(b.data) + '"' : '';
        if (b.title) attrs += ' title="' + esc(b.title) + '"';
        html += '<div class="' + cls + '"' + attrs + ' style="top:' + top + 'px;height:' + height + 'px;">' +
          '<span class="blk-time">' + esc(b.label) + '</span>' +
          (b.sub ? '<span class="blk-name">' + esc(b.sub) + '</span>' : '') + '</div>';
      });
      html += '</div>';
    });
    return html + '</div>';
  }

  function studentGridBlocks(v, dates, tz) {
    tz = tz || studentTz();
    var groups = groupsFor(v, tz);
    var blocks = {};
    dates.forEach(function (k) { blocks[k] = []; });
    // 绿色：可预约的连续区间（数据来自已扣除不可用与课程的计算结果）
    Object.keys(groups).forEach(function (k) {
      groups[k].forEach(function (w) {
        splitByDay(w.startUtc, w.endUtc, tz).forEach(function (seg) {
          if (!blocks[seg.key]) return;
          blocks[seg.key].push({
            s: seg.s, e: seg.e, type: 'avail',
            label: C.formatTime12(seg.utcS, tz) + '–' + C.formatTime12(seg.utcE, tz),
            sub: 'Available · 60 min',
            data: seg.utcS + '|' + seg.utcE,
            title: 'Click to book a 60-minute lesson'
          });
        });
      });
    });
    // 黄色：老师不可用时间（仅显示占位，不含内部备注）
    Object.keys(state.unavailableByDate).forEach(function (dk) {
      (state.unavailableByDate[dk] || []).forEach(function (u) {
        var iv = unavailableInterval(dk, u);
        if (!iv) return;
        splitByDay(iv[0], iv[1], tz).forEach(function (seg) {
          if (!blocks[seg.key]) return;
          blocks[seg.key].push({
            s: seg.s, e: seg.e, type: 'busy', label: 'Busy',
            sub: C.formatTime12(seg.utcS, tz) + '–' + C.formatTime12(seg.utcE, tz)
          });
        });
      });
    });
    // 已预约课程也以黄色「忙碌」显示，学生页不出现人名；两个时区视图共享同一数据源
    state.courses.forEach(function (c) {
      var iv = courseInterval(c);
      if (!iv) return;
      splitByDay(iv[0], iv[1], tz).forEach(function (seg) {
        if (!blocks[seg.key]) return;
        blocks[seg.key].push({
          s: seg.s, e: seg.e, type: 'busy', label: 'Busy',
          sub: C.formatTime12(seg.utcS, tz) + '–' + C.formatTime12(seg.utcE, tz)
        });
      });
    });
    return blocks;
  }

  function teacherGridBlocks(dates) {
    var blocks = {};
    dates.forEach(function (k) { blocks[k] = []; });
    var free = (state.studentView && state.studentView.teacherFree) || {};
    Object.keys(free).forEach(function (dk) {
      (free[dk] || []).forEach(function (f) {
        splitByDay(f[0], f[1], TZ.teacher).forEach(function (seg) {
          if (!blocks[seg.key]) return;
          blocks[seg.key].push({
            s: seg.s, e: seg.e, type: 'avail', sub: '可安排 · 点击设忙',
            attrName: 'data-free', data: dk + '|' + seg.utcS + '|' + seg.utcE,
            title: '点击把这段时间设为忙碌',
            label: C.formatTime24(seg.utcS, TZ.teacher) + '-' + C.formatTime24(seg.utcE, TZ.teacher)
          });
        });
      });
    });
    Object.keys(state.unavailableByDate).forEach(function (dk) {
      (state.unavailableByDate[dk] || []).forEach(function (u, ui) {
        var iv = unavailableInterval(dk, u);
        if (!iv) return;
        splitByDay(iv[0], iv[1], TZ.teacher).forEach(function (seg) {
          if (!blocks[seg.key]) return;
          blocks[seg.key].push({
            s: seg.s, e: seg.e, type: 'busy', label: '忙碌 · 点击恢复',
            attrName: 'data-busy', data: dk + '|' + ui,
            title: '点击把这段不可用时间恢复为可用',
            sub: C.formatTime24(seg.utcS, TZ.teacher) + '-' + C.formatTime24(seg.utcE, TZ.teacher)
          });
        });
      });
    });
    // 课程块统一为黄色忙碌；教师端保留姓名以便管理，但不再使用粉 / 蓝色
    state.courses.forEach(function (c) {
      var iv = courseInterval(c);
      if (!iv) return;
      splitByDay(iv[0], iv[1], TZ.teacher).forEach(function (seg) {
        if (!blocks[seg.key]) return;
        blocks[seg.key].push({
          s: seg.s, e: seg.e, type: 'busy', extraCls: 'course', label: '忙碌',
          sub: (c.studentName || '未命名') + (c.status === 'pending' ? ' · 待确认' : '')
        });
      });
    });
    return blocks;
  }

  function renderCourseGrid() {
    var el = $('courseGrid');
    if (!el) return;
    var dates = weekDates(state.courseWeekStart);
    el.innerHTML = buildGrid(dates, teacherGridBlocks(dates), 'teacher');
  }

  // ---------- 预约（学生页） ----------
  var bookingCtx = null;
  function showBookingError(msg) {
    var box = $('bookingError');
    box.textContent = msg; box.hidden = false;
  }
  function openBooking(dataAttr) {
    var parts = String(dataAttr).split('|');
    var ws = +parts[0], we = +parts[1];
    if (!ws || !we || we <= ws) return;
    var tz = studentTz();
    var opts = [], t = ws, guard = 0;
    while (t + DURATION <= we && guard++ < 200) { opts.push(t); t += STEP; }
    if (!opts.length) { showToast('该时段不足 60 分钟，无法预约', true); return; }
    bookingCtx = { windowStart: ws, windowEnd: we };
    $('bookingStart').innerHTML = opts.map(function (u) {
      return '<option value="' + u + '">' + esc(C.dateKeyInZone(u, tz) + ' ' + C.formatTime12(u, tz) + ' ' + C.tzAbbr(u, tz)) + '</option>';
    }).join('');
    $('bookingWindow').textContent = C.dayHeaderEn(C.dateKeyInZone(ws, tz)) + ' · ' +
      C.formatTime12(ws, tz) + ' – ' + C.formatTime12(we, tz) + ' ' + C.tzAbbr(ws, tz) +
      ' · ' + studentTzLabel();
    $('bookingName').value = '';
    $('bookingNote').value = '';
    $('bookingError').hidden = true;
    $('bookingModal').hidden = false;
    $('bookingName').focus();
  }
  function closeBooking() {
    $('bookingModal').hidden = true;
    bookingCtx = null;
  }
  function confirmBooking() {
    var name = $('bookingName').value.trim();
    if (!name) { showBookingError('Please enter your name.'); return; }
    var startUtc = +$('bookingStart').value;
    if (!bookingCtx || !startUtc || startUtc < bookingCtx.windowStart || startUtc + DURATION > bookingCtx.windowEnd) {
      showBookingError('This time is no longer available. Please choose another.'); return;
    }
    var bjKey = C.dateKeyInZone(startUtc, TZ.teacher);
    var newCourse = {
      id: uid(), studentName: name, date: bjKey, start: C.formatTime24(startUtc, TZ.teacher),
      status: 'pending', type: 'regular', note: $('bookingNote').value.trim(),
      source: 'student', bookedAt: Date.now()
    };
    state.courses.push(newCourse);
    setActiveWeek(mondayOf(bjKey), true);
    closeBooking();
    regenerateAll();
    showToast('预约已提交：教师页面已显示，Eastern / Central / Pacific 三个时区视图均已同步');
  }

  // ---------- 教师随时改可用时间 ----------
  function expandRangeTo(dk) {
    if (!dk) return;
    if (dk < state.settings.rangeStart) state.settings.rangeStart = dk;
    if (dk > state.settings.rangeEnd) state.settings.rangeEnd = dk;
  }
  // 任何可用性 / 课程变更后统一重算，保证学生页立即同步
  function regenerateAll() {
    saveState();
    generate(true);
    renderCourses();
    updateWeekLabels();
  }
  function freeBusyBlock(dataAttr) {
    var p = String(dataAttr).split('|');
    var dk = p[0], idx = +p[1];
    var list = state.unavailableByDate[dk];
    if (!list || !list[idx]) return;
    list.splice(idx, 1);
    if (!list.length) delete state.unavailableByDate[dk];
    expandRangeTo(dk);
    setActiveWeek(mondayOf(dk), true);
    regenerateAll();
    showToast('已恢复为可用，学生页面已同步');
  }

  var busyCtx = null;
  function openBusyDialog(dataAttr) {
    var p = String(dataAttr).split('|');
    var dk = p[0], ws = +p[1], we = +p[2];
    if (!dk || !ws || !we) return;
    var opts = [], t = ws, guard = 0;
    while (t + DURATION <= we && guard++ < 200) { opts.push(t); t += STEP; }
    if (!opts.length) { showToast('该区间不足 60 分钟，无法设为忙碌', true); return; }
    busyCtx = { dateKey: dk };
    $('busyStart').innerHTML = opts.map(function (u) {
      return '<option value="' + u + '">' + esc(C.dateKeyInZone(u, TZ.teacher) + ' ' + C.formatTime24(u, TZ.teacher)) + '</option>';
    }).join('');
    $('busyWindow').textContent = dk + ' ' + C.formatTime24(ws, TZ.teacher) + '-' + C.formatTime24(we, TZ.teacher) + '（北京时间）';
    $('busyModal').hidden = false;
  }
  function closeBusy() {
    $('busyModal').hidden = true;
    busyCtx = null;
  }
  function confirmBusy() {
    var t = +$('busyStart').value;
    if (!busyCtx || !t) return;
    var bjKey = C.dateKeyInZone(t, TZ.teacher);
    var endUtc = t + DURATION;
    var entry = {
      id: uid(), start: C.formatTime24(t, TZ.teacher), end: C.formatTime24(endUtc, TZ.teacher),
      crossesMidnight: C.dateKeyInZone(endUtc, TZ.teacher) !== bjKey, allDay: false
    };
    var list = state.unavailableByDate[bjKey] || (state.unavailableByDate[bjKey] = []);
    list.push(entry);
    expandRangeTo(bjKey);
    setActiveWeek(mondayOf(bjKey), true);
    closeBusy();
    regenerateAll();
    showToast('已设为忙碌，学生页面已同步');
  }

  // 学生时区下「有录入内容」的全部日期；未录入日期不进入在线课表与文字视图。
  // studentView 在 loadState() 中无条件重建，因此 v.windows 一定来自当前录入数据。
  function enteredDatesInZone(v, tz) {
    var set = {};
    var groups = groupsFor(v, tz);
    Object.keys(groups).forEach(function (k) { if (groups[k].length) set[k] = true; });
    Object.keys(state.unavailableByDate).forEach(function (dk) {
      (state.unavailableByDate[dk] || []).forEach(function (u) {
        var iv = unavailableInterval(dk, u);
        if (iv) splitByDay(iv[0], iv[1], tz).forEach(function (seg) { set[seg.key] = true; });
      });
    });
    Object.keys(state.availableByDate || {}).forEach(function (dk) {
      (state.availableByDate[dk] || []).forEach(function (iv) {
        splitByDay(iv[0], iv[1], tz).forEach(function (seg) { set[seg.key] = true; });
      });
    });
    state.courses.forEach(function (c) {
      var iv = courseInterval(c);
      if (iv) splitByDay(iv[0], iv[1], tz).forEach(function (seg) { set[seg.key] = true; });
    });
    return Object.keys(set).sort();
  }

  // 已录入日期覆盖的周（周一），用于学生页按周调节
  function weekKeysFromDates(dates) {
    var out = [];
    dates.forEach(function (dk) {
      var wk = mondayOf(dk);
      if (out.indexOf(wk) < 0) out.push(wk);
    });
    return out.sort();
  }
  // 可翻阅的周：已录入的周 + 次年年底之前的未来空周。
  // 空周不会渲染任何未录入日期列，只显示“该周暂无安排”，但允许继续向后调节。
  function navWeeksFromDates(dates) {
    var entered = weekKeysFromDates(dates);
    if (!entered.length) return { entered: [], weeks: [] };
    var weeks = entered.slice();
    var last = entered[entered.length - 1];
    var limit = mondayOf((+last.slice(0, 4) + 1) + '-12-31');
    var cur = last, guard = 0;
    while (cur < limit && guard++ < 60) {
      cur = C.shiftDateKey(cur, 7);
      weeks.push(cur);
    }
    return { entered: entered, weeks: weeks };
  }

  function renderStudent() {
    var el = $('studentTimetable');
    var v = state.studentView;
    if (!v) {
      el.innerHTML = '<div class="empty-state"><h3>No timetable yet</h3>' +
        '<p>Please ask your teacher to generate the available lesson times.</p></div>';
      return;
    }
    ensureWindows(v);
    var tz = studentTz();
    var groups = groupsFor(v, tz);
    var active = enteredDatesInZone(v, tz);
    var rangeText = C.dateRangeEn(active);
    var d = new Date(v.generatedAt);
    var updated = d.toLocaleString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit', hour12: true
    });
    var header = '<h1 class="student-title">Available Lesson Times</h1>' +
      '<p class="student-subtitle">' + esc(studentTzLabel()) + ' · All day · 60-minute lessons</p>' +
      '<p class="student-range">' + esc(rangeText) + '</p>' +
      '<p class="student-updated">Last updated: ' + esc(updated) + '</p>' +
      '<div class="student-divider"></div>';

    // 按周调节：默认停在最新录入周，可继续向后翻阅（空周只提示，不显示未录入日期列）
    var wkInfo = navWeeksFromDates(active);
    var weekKeys = wkInfo.weeks;
    var enteredWeeks = wkInfo.entered;
    var curWeek = state.ui.activeWeek || state.ui.studentGridWeek;
    if (weekKeys.indexOf(curWeek) < 0) {
      curWeek = enteredWeeks.length ? enteredWeeks[enteredWeeks.length - 1] : mondayOf(state.settings.rangeStart);
      state.ui.activeWeek = curWeek;
      state.ui.studentGridWeek = curWeek;
      state.settings.weekStart = curWeek;
      state.courseWeekStart = curWeek;
      saveState();
      if ($('weekStart')) $('weekStart').value = curWeek;
      if ($('courseWeekStart')) $('courseWeekStart').value = curWeek;
    }
    state.ui.studentGridWeek = curWeek;
    var wi = weekKeys.indexOf(curWeek);
    var weekNav = '<div class="grid-nav no-print">' +
      '<button type="button" class="btn btn-ghost btn-mini" data-grid-nav="-1"' + (wi <= 0 ? ' disabled' : '') + '>← Previous week</button>' +
      '<span class="grid-range">' + esc(C.dateRangeEn([curWeek, C.shiftDateKey(curWeek, 6)])) + '</span>' +
      '<button type="button" class="btn btn-ghost btn-mini" data-grid-nav="1"' + (wi < 0 || wi >= weekKeys.length - 1 ? ' disabled' : '') + '>Next week →</button>' +
      '</div>';
    var gridHtml = '';
    if (!active.length) {
      gridHtml = '<p class="no-slots">No dates entered yet.</p>';
    } else {
      var chunk = active.filter(function (dk) { return mondayOf(dk) === curWeek; });
      gridHtml = weekNav + '<div class="week-grid-wrap">' +
        (chunk.length ? buildGrid(chunk, studentGridBlocks(v, chunk, tz), 'student', tz, { cols: chunk.length })
                      : '<p class="no-slots">No dates entered for this week.</p>') +
        '</div>';
    }

    var keys = active;
    var listHtml = '';
    var hasAmbiguous = false;
    keys.forEach(function (k) {
      listHtml += '<div class="day-group"><h3>' + esc(C.dayHeaderEn(k)) + '</h3>';
      var slots = groups[k] || [];
      if (!slots.length) listHtml += '<p class="no-slots">No available times.</p>';
      else {
        listHtml += '<div class="slot-grid">';
        slots.forEach(function (slot) {
          var s = slotDisplay(slot, tz);
          if (s.ambiguous) hasAmbiguous = true;
          listHtml += '<div class="slot-card"><span class="time">' + esc(s.main) +
            (s.cross ? '<span class="cross-note">Ends ' + esc(s.endDate) + '</span>' : '') +
            (s.ambiguous ? '<span class="cross-note">Ambiguous local time — see note</span>' : '') +
            '</span><span class="abbr">' + esc(s.abbr) + '</span></div>';
        });
        listHtml += '</div>';
      }
      listHtml += '<button type="button" class="copy-day-btn" data-copy-day="' + k + '">Copy this day</button></div>';
    });

    var notes = '';
    if (keys.length) {
      notes += '<p class="student-note">Each time above is a continuous window in which a full 60-minute lesson can be arranged. ' +
        'Click a green block to book one of them. Please confirm the exact lesson time with your teacher.</p>';
    }
    if (hasAmbiguous) {
      notes += '<p class="student-note"><strong>Note:</strong> On daylight saving transition days, ' +
        'the same clock time can occur twice. Each time above is labeled ' + esc(studentAmbigNote()) +
        ' so you can tell the two apart. Please confirm the exact time with your teacher.</p>';
    }
    el.innerHTML = header + gridHtml + notes +
      '<details class="text-view no-print"><summary>Text view / copy individual days</summary>' +
      (listHtml || '<p class="no-slots">No available lesson times in this date range.</p>') + '</details>';

    // 同步学生页工具栏的时区按钮高亮
    Array.prototype.forEach.call(document.querySelectorAll('#studentTzToggle .seg'), function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-student-tz') === studentTzKey());
    });
  }

  function weekText() {
    var v = state.studentView;
    if (!v) return '';
    ensureWindows(v);
    var tz = studentTz();
    var groups = groupsFor(v, tz);
    var rangeText = C.dateRangeEn(Object.keys(groups));
    var lines = ['Available Lesson Times', studentTzLabel() + ' · All day · 60-minute lessons', rangeText,
      'Last updated: ' + new Date(v.generatedAt).toLocaleString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
      }), ''];
    Object.keys(groups).sort().forEach(function (k) {
      lines.push(C.dayHeaderEn(k));
      groups[k].forEach(function (slot) {
        var s = slotDisplay(slot, tz);
        lines.push('- ' + s.main + (s.cross ? ' (ends ' + s.endDate + ')' : '') + ' ' + s.abbr +
          (s.ambiguous ? ' [see note]' : ''));
      });
      lines.push('');
    });
    if (lines[lines.length - 1] === '') lines.pop();
    var anyAmbiguous = Object.keys(groups).some(function (k) {
      return groups[k].some(function (slot) { return C.isAmbiguousWallTime(slot.startUtc, tz); });
    });
    if (Object.keys(groups).length) {
      lines.push('', 'Each time above is a continuous window in which a full 60-minute lesson can be arranged. ' +
        'Please confirm the exact lesson time with your teacher.');
    }
    if (anyAmbiguous) {
      lines.push('', 'Note: On daylight saving transition days the same clock time can occur twice. ' +
        studentAmbigShort() + ' Please confirm the exact time with your teacher.');
    }
    return lines.join('\n');
  }

  function dayText(k) {
    var v = state.studentView;
    ensureWindows(v);
    var tz = studentTz();
    var slots = groupsFor(v, tz)[k] || [];
    var lines = [C.dayHeaderEn(k), studentTzLabel() + ' · All day · 60-minute lessons'];
    slots.forEach(function (slot) {
      var s = slotDisplay(slot, tz);
      lines.push('- ' + s.main + (s.cross ? ' (ends ' + s.endDate + ')' : '') + ' ' + s.abbr +
        (s.ambiguous ? ' [see note]' : ''));
    });
    if (slots.length) {
      lines.push('', 'Each time above is a continuous window in which a full 60-minute lesson can be arranged. ' +
        'Please confirm the exact lesson time with your teacher.');
    }
    return lines.join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { showToast('已复制到剪贴板'); })
        .catch(function () { fallbackCopy(text); });
    } else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    showToast(ok ? '已复制到剪贴板' : '复制失败，请手动选择文本', !ok);
  }

  // ---------- 不可用时间 UI ----------
  function renderUnavailable() {
    var grid = $('unavailableGrid');
    var dates = weekDates(state.settings.weekStart);
    var html = '';
    dates.forEach(function (dk, idx) {
      var list = state.unavailableByDate[dk] || [];
      html += '<div class="day-card' + (list.length ? ' has-data' : '') + '" data-date="' + dk + '">' +
        '<div class="day-head"><strong>' + C.weekdayCnFromKey(dk) + '</strong>' +
        '<span class="sub">' + dk.slice(5).replace('-', '/') + '</span></div>' +
        '<label class="allday-row"><input type="checkbox" data-all="' + dk + '"' +
        (list.some(function (u) { return u.allDay; }) ? ' checked' : '') + ' /> 全天不可用</label>' +
        '<div class="ranges" data-ranges="' + dk + '">';

      list.filter(function (u) { return !u.allDay; }).forEach(function (u) {
        html += '<div class="range-row" data-id="' + u.id + '">' +
          '<input type="time" data-field="start" value="' + esc(u.start) + '" />' +
          '<input type="time" data-field="end" value="' + esc(u.end) + '" />' +
          '<button type="button" class="x" data-del="' + u.id + '" title="删除">×</button></div>' +
          '<div class="range-meta"><label><input type="checkbox" data-cross="' + u.id + '"' +
          (u.crossesMidnight ? ' checked' : '') + ' /> 结束于次日（跨午夜）</label></div>';
      });

      html += '</div><div class="day-actions">' +
        '<button type="button" class="btn btn-ghost" data-add="' + dk + '">+ 添加时间段</button>' +
        (idx > 0 ? '<button type="button" class="btn btn-ghost" data-copyprev="' + dk + '">复制上一天</button>' : '') +
        '<button type="button" class="btn btn-ghost" data-copylastweek="' + dk + '">复制上周</button>' +
        '</div></div>';
    });
    grid.innerHTML = html;
  }

  function getList(dk) {
    if (!state.unavailableByDate[dk]) state.unavailableByDate[dk] = [];
    return state.unavailableByDate[dk];
  }

  function bindUnavailableEvents() {
    var grid = $('unavailableGrid');
    grid.addEventListener('click', function (e) {
      var t = e.target;
      var dk;
      if ((dk = t.getAttribute('data-add'))) {
        getList(dk).push({ id: uid(), start: '09:00', end: '10:00', crossesMidnight: false, allDay: false });
        saveState(); renderUnavailable(); return;
      }
      if ((dk = t.getAttribute('data-copyprev'))) {
        var dates = weekDates(state.settings.weekStart);
        var i = dates.indexOf(dk);
        if (i > 0) {
          state.unavailableByDate[dk] = JSON.parse(JSON.stringify(state.unavailableByDate[dates[i - 1]] || []))
            .map(function (u) { u.id = uid(); return u; });
          saveState(); renderUnavailable(); showToast('已复制上一天设置');
        }
        return;
      }
      if ((dk = t.getAttribute('data-copylastweek'))) {
        var src = C.shiftDateKey(dk, -7);
        state.unavailableByDate[dk] = JSON.parse(JSON.stringify(state.unavailableByDate[src] || []))
          .map(function (u) { u.id = uid(); return u; });
        saveState(); renderUnavailable(); showToast('已复制上周同一天设置');
        return;
      }
      var id = t.getAttribute('data-del');
      if (id) {
        Object.keys(state.unavailableByDate).forEach(function (k) {
          state.unavailableByDate[k] = state.unavailableByDate[k].filter(function (u) { return u.id !== id; });
        });
        saveState(); renderUnavailable(); return;
      }
    });
    grid.addEventListener('change', function (e) {
      var t = e.target;
      var allKey = t.getAttribute('data-all');
      if (allKey) {
        var list = getList(allKey);
        if (t.checked) {
          state.unavailableByDate[allKey] = [{ id: uid(), allDay: true, start: '00:00', end: '00:00', crossesMidnight: false }];
        } else {
          state.unavailableByDate[allKey] = list.filter(function (u) { return !u.allDay; });
        }
        saveState(); renderUnavailable(); return;
      }
      var crossId = t.getAttribute('data-cross');
      if (crossId) {
        findUnavailable(crossId).crossesMidnight = t.checked;
        saveState(); return;
      }
      var dk2 = t.getAttribute('data-field');
      if (dk2) {
        var row = t.closest('.range-row');
        var uid2 = row.getAttribute('data-id');
        findUnavailable(uid2)[t.getAttribute('data-field')] = t.value;
        saveState();
        // 校验：不跨午夜时结束必须晚于开始
        var u = findUnavailable(uid2);
        if (!u.crossesMidnight && u.start && u.end && u.end <= u.start) {
          showToast('结束时间必须晚于开始时间（或勾选跨午夜）', true);
        }
      }
    });
  }

  function findUnavailable(id) {
    var found = null;
    Object.keys(state.unavailableByDate).forEach(function (k) {
      state.unavailableByDate[k].forEach(function (u) { if (u.id === id) found = u; });
    });
    return found || {};
  }

  // ---------- 课程冲突 ----------
  function courseConflicts(c) {
    var iv = courseInterval(c);
    var out = [];
    if (!iv) { out.push('课程时间无效'); return out; }
    state.courses.forEach(function (o) {
      if (o.id === c.id) return;
      var oiv = courseInterval(o);
      if (oiv && iv[0] < oiv[1] && oiv[0] < iv[1]) out.push('与课程「' + (o.studentName || '未命名') + '」时间重叠');
    });
    [C.shiftDateKey(c.date, -1), c.date, C.shiftDateKey(c.date, 1)].forEach(function (dk) {
      (state.unavailableByDate[dk] || []).forEach(function (u) {
        var uiv = unavailableInterval(dk, u);
        if (uiv && iv[0] < uiv[1] && uiv[0] < iv[1]) out.push('与 ' + dk + ' 的不可用时间冲突');
      });
    });
    return out;
  }

  function renderCourses() {
    renderCourseGrid();
    var box = $('courseList');
    var dates = weekDates(state.courseWeekStart);
    var set = {};
    dates.forEach(function (d) { set[d] = true; });
    var list = state.courses.filter(function (c) { return set[c.date]; })
      .sort(function (a, b) { return a.date.localeCompare(b.date) || a.start.localeCompare(b.start); });

    if (!list.length) {
      box.innerHTML = '<div class="empty-state"><p>该周暂无课程。添加课程后系统会重新计算可安排时间。</p></div>';
      return;
    }
    var html = '';
    list.forEach(function (c) {
      var iv = courseInterval(c);
      var cv = state.ui.courseViewTz;
      var ctz = STUDENT_TZ[cv] || null;
      var tz = ctz ? ctz.zone : TZ.teacher;
      var tzName = ctz ? ctz.label : '北京时间';
      var timeStr = iv
        ? (C.dateKeyInZone(iv[0], tz) + ' ' +
           (tz === TZ.teacher ? C.formatTime24(iv[0], tz) + '–' + C.formatTime24(iv[1], tz)
                              : C.formatTime12(iv[0], tz) + ' – ' + C.formatTime12(iv[1], tz) + ' ' + C.tzAbbr(iv[0], tz)))
        : '时间无效';
      var conflicts = courseConflicts(c);
      var cls = c.type === 'special' ? 'special' : (c.status === 'pending' ? 'pending' : 'scheduled');
      html += '<div class="course-item ' + cls + '"><div class="course-main">' +
        '<div class="name">' + esc(c.studentName || '未命名学生') + '</div>' +
        '<div class="time">' + esc(timeStr) + ' (' + esc(tzName) + ')</div>' +
        (c.note ? '<div class="note">备注：' + esc(c.note) + '</div>' : '') +
        '<div class="course-badges">' +
        '<span class="badge ' + (c.status === 'pending' ? 'yellow' : 'pink') + '">' +
        (c.status === 'pending' ? '待确认' : '已安排') + '</span>' +
        (c.type === 'special' ? '<span class="badge blue">特殊课程</span>' : '') +
        conflicts.map(function (x) { return '<span class="badge red">⚠ ' + esc(x) + '</span>'; }).join('') +
        '</div></div><div class="course-ops">' +
        '<button type="button" class="btn btn-sm" data-edit="' + c.id + '">编辑</button>' +
        '<button type="button" class="btn btn-sm btn-danger" data-delete="' + c.id + '">删除</button>' +
        '</div></div>';
    });
    box.innerHTML = html;
  }

  function resetCourseForm() {
    $('courseId').value = '';
    $('courseName').value = '';
    $('courseDate').value = '';
    $('courseStart').value = '';
    $('courseEnd').value = '';
    $('courseNote').value = '';
    $('courseStatus').value = 'scheduled';
    $('courseType').value = 'regular';
    $('courseSubmit').textContent = '添加课程';
    $('courseConflictBox').hidden = true;
  }

  function bindCourseEvents() {
    $('courseForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('courseName').value.trim();
      var date = $('courseDate').value;
      var start = $('courseStart').value;
      if (!name || !date || !start) { showToast('请填写学生姓名、日期和开始时间', true); return; }
      var id = $('courseId').value;
      var endVal = $('courseEnd').value;
      if (endVal && endVal <= start) {
        showToast('结束时间必须晚于开始时间', true); return;
      }
      var c = {
        id: id || uid(), studentName: name, date: date, start: start,
        end: endVal || '',
        status: $('courseStatus').value, type: $('courseType').value, note: $('courseNote').value.trim()
      };
      var conflicts = courseConflicts(c);
      if (conflicts.length) {
        var box = $('courseConflictBox');
        box.innerHTML = '<strong>⚠ 检测到时间冲突，仍可保存但请谨慎：</strong><ul>' +
          conflicts.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
        box.hidden = false;
      }
      if (id) {
        state.courses = state.courses.map(function (o) { return o.id === id ? c : o; });
      } else state.courses.push(c);
      expandRangeTo(date);
      resetCourseForm();
      regenerateAll();
      showToast('课程已保存，可安排时间已自动更新');
    });

    $('courseList').addEventListener('click', function (e) {
      var editId = e.target.getAttribute('data-edit');
      if (editId) {
        var c = state.courses.filter(function (o) { return o.id === editId; })[0];
        if (!c) return;
        $('courseId').value = c.id; $('courseName').value = c.studentName;
        $('courseDate').value = c.date; $('courseStart').value = c.start;
        $('courseEnd').value = c.end || '';
        $('courseNote').value = c.note || ''; $('courseStatus').value = c.status;
        $('courseType').value = c.type;
        $('courseSubmit').textContent = '保存修改';
        $('courseForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      var delId = e.target.getAttribute('data-delete');
      if (delId && confirm('确定删除这节课吗？')) {
        state.courses = state.courses.filter(function (o) { return o.id !== delId; });
        regenerateAll();
        showToast('课程已删除，原时段已恢复为可用');
      }
    });

    $('courseReset').addEventListener('click', resetCourseForm);
    $('tzToggle').addEventListener('click', function (e) {
      var seg = e.target.closest('.seg');
      if (!seg) return;
      state.ui.courseViewTz = seg.getAttribute('data-tz');
      Array.prototype.forEach.call($('tzToggle').querySelectorAll('.seg'), function (s) {
        s.classList.toggle('is-active', s === seg);
      });
      saveState(); renderCourses();
    });
  }

  // ---------- 数据管理 ----------
  function bindDataEvents() {
    $('exportBtn').addEventListener('click', function () {
      var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'lesson-time-manager-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
      showToast('数据已导出');
    });
    $('importBtn').addEventListener('click', function () { $('importFile').click(); });
    $('importFile').addEventListener('change', function (e) {
      var file = e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var p = JSON.parse(reader.result);
          if (!p || typeof p !== 'object') throw new Error('bad');
          var s = Object.assign(defaultState().settings, p.settings || {});
          var un = p.unavailableByDate || {};
          var cs = p.courses || [];
          if (!s.rangeStart || !s.rangeEnd) {
            var cov = dataCoverage(un, cs);
            s.rangeStart = cov.start; s.rangeEnd = cov.end;
            s.weekStart = cov.start;
          }
          state = {
            settings: s,
            courseWeekStart: p.courseWeekStart || s.weekStart,
            unavailableByDate: un,
            courses: cs,
            studentView: p.studentView || null,
            seedVersion: p.seedVersion || SEED_VERSION,
            ui: Object.assign(defaultState().ui, p.ui || {})
          };
          saveState(); renderAll();
          showToast('数据导入成功');
        } catch (err) { showToast('导入失败：文件格式不正确', true); }
      };
      reader.readAsText(file);
      e.target.value = '';
    });
    $('clearBtn').addEventListener('click', function () {
      if (!confirm('确定清除所有本地数据吗？此操作不可恢复，建议先导出备份。')) return;
      localStorage.removeItem(STORE_KEY);
      state = defaultState(); saveState(); renderAll();
      showToast('本地数据已清除');
    });
  }

  function renderDiagnostics() {
    var samples = [
      { label: '北京时间（当前）', tz: TZ.teacher },
      { label: '美国东部时间 Eastern（当前）', tz: TZ.eastern },
      { label: '美国中部时间 Central（当前）', tz: TZ.central },
      { label: '美国太平洋时间 Pacific（当前）', tz: TZ.pacific }
    ];
    var html = '';
    samples.forEach(function (s) {
      var f = C.formatInZone(Date.now(), s.tz);
      var val = f.y + '-' + C.pad(f.m) + '-' + C.pad(f.d) + ' ' + C.formatTime24(Date.now(), s.tz);
      var zone = s.tz !== TZ.teacher ? ' ' + C.tzAbbr(Date.now(), s.tz) : '';
      html += '<div class="diag-row"><span class="label">' + esc(s.label) + '</span>' +
        '<span class="val">' + esc(val + zone) + '</span>' +
        '<span class="label">' + esc(s.tz) + '</span></div>';
    });
    // 固定样例：验证 Eastern / Central / Pacific 的冬夏令时换算
    [
      { d: [2026, 11, 23, 7, 0], note: '冬季：北京 07:00 → Eastern 前日 18:00 / Central 前日 17:00 / Pacific 前日 15:00' },
      { d: [2026, 11, 23, 13, 0], note: '关键校验：北京 13:00 → Eastern 当日 00:00' },
      { d: [2026, 11, 23, 14, 0], note: '关键校验：北京 14:00 → Central 当日 00:00' },
      { d: [2026, 11, 23, 15, 0], note: '关键校验：北京 15:00 → Pacific 当日 00:00' },
      { d: [2026, 7, 6, 7, 0], note: '夏季：北京 07:00 → Eastern 前日 19:00 / Central 前日 18:00 / Pacific 前日 16:00' },
      { d: [2026, 7, 6, 12, 0], note: '关键校验：北京 12:00 → Eastern 当日 00:00' },
      { d: [2026, 7, 6, 13, 0], note: '关键校验：北京 13:00 → Central 当日 00:00' },
      { d: [2026, 7, 6, 14, 0], note: '关键校验：北京 14:00 → Pacific 当日 00:00' }
    ].forEach(function (s) {
      var r = C.localToUtc(s.d[0], s.d[1], s.d[2], s.d[3], s.d[4], TZ.teacher);
      if (!r.ok) return;
      var v = 'ET ' + C.dateKeyInZone(r.utc, TZ.eastern) + ' ' + C.formatTime24(r.utc, TZ.eastern) + ' ' + C.tzAbbr(r.utc, TZ.eastern) +
        ' / CT ' + C.dateKeyInZone(r.utc, TZ.central) + ' ' + C.formatTime24(r.utc, TZ.central) + ' ' + C.tzAbbr(r.utc, TZ.central) +
        ' / PT ' + C.dateKeyInZone(r.utc, TZ.pacific) + ' ' + C.formatTime24(r.utc, TZ.pacific) + ' ' + C.tzAbbr(r.utc, TZ.pacific);
      html += '<div class="diag-row"><span class="label">' + esc(s.note) + '</span>' +
        '<span class="val">' + esc(v) + '</span><span class="label">自动换算</span></div>';
    });
    $('tzDiagnostics').innerHTML = html;
  }

  // ---------- Tab & 全局事件 ----------
  function switchTab(name) {
    Array.prototype.forEach.call(document.querySelectorAll('.tab-btn'), function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-tab') === name);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.panel'), function (p) {
      p.classList.toggle('is-active', p.id === 'panel-' + name);
    });
    state.ui.activeTab = name;
    saveState();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------- 粘贴文字自动识别并更新可用时间 ----------
  var pasteResult = null;
  var PASTE_TZ_LABEL = { teacher: '北京时间', eastern: 'Eastern Time (US)', central: 'Central Time (US)', pacific: 'Pacific Time (US)' };

  function fmtMin(m) {
    m = Math.max(0, Math.round(m));
    return C.pad(Math.floor(m / 60) % 24) + ':' + C.pad(m % 60);
  }

  /** UTC 区间 -> 现有格式的不可用记录（按北京日期切分，午夜终点用 crossesMidnight 表示） */
  function intervalsToRecords(intervals) {
    var out = [];
    intervals.forEach(function (iv) {
      splitByDay(iv[0], iv[1], TZ.teacher).forEach(function (seg) {
        var e = seg.e;
        var crosses = e >= 1440;
        var end = fmtMin(e);
        if (crosses) end = '00:00';
        out.push({ id: uid(), start: fmtMin(seg.s), end: end, crossesMidnight: crosses, allDay: false });
      });
    });
    return out;
  }

  /** 根据识别结果计算「每个北京日期最终要写入的忙碌区间」，预览与写入共用 */
  function computePastePlan() {
    if (!pasteResult || !pasteResult.items.length) return null;
    var apply = $('pasteApply').value;
    var byDate = {}, errors = [];

    pasteResult.items.forEach(function (item) {
      if (item.error) { errors.push('第 ' + item.lineNo + ' 行：' + item.error); return; }
      item.segments.forEach(function (seg) {
        if (!byDate[seg.dateKey]) byDate[seg.dateKey] = { busy: [], available: [] };
        byDate[seg.dateKey][item.kind].push([seg.startUtc, seg.endUtc]);
      });
    });

    var plan = [];
    Object.keys(byDate).sort().forEach(function (dk) {
      var busy = C.mergeIntervals(byDate[dk].busy || []);
      var avail = C.mergeIntervals(byDate[dk].available || []);
      // 只写入文字中明确录入的时段；未录入的时间既不推导为忙碌，也不推导为可用。
      var target = busy;
      var allDay = (state.unavailableByDate[dk] || []).filter(function (u) { return u.allDay; });
      if (avail.length) allDay = []; // 明确给出可用时间时，取消该日「全天不可用」

      if (apply === 'append') {
        var existing = [];
        (state.unavailableByDate[dk] || []).forEach(function (u) {
          if (u.allDay) return;
          var iv = unavailableInterval(dk, u);
          if (iv) existing.push(iv);
        });
        existing.forEach(function (iv) {
          var kept = [iv];
          avail.forEach(function (a) {
            var next = [];
            kept.forEach(function (k) { next = next.concat(C.subtractInterval([k], a)); });
            kept = next;
          });
          target = target.concat(kept);
        });
        target = C.mergeIntervals(target);
      }
      plan.push({ dateKey: dk, busy: target, avail: avail, allDay: allDay });
    });
    return { plan: plan, errors: errors, apply: apply };
  }

  function renderPastePreview() {
    var el = $('pastePreview');
    var actions = $('pasteActions');
    if (!pasteResult) { el.hidden = true; actions.hidden = true; return; }

    var calc = computePastePlan();
    var detected = detectPasteSummary();
    var html = '<div class="paste-summary"><strong>识别结果</strong>：' +
      pasteResult.items.length + ' 条时间 · 来源 ' + esc(detected.tz) + ' · 含义 ' + esc(detected.mode) +
      ' · 自动换算为北京时间</div>';

    if (!pasteResult.items.length) {
      html += '<p class="paste-error">没有识别到任何时间，请检查格式（每行需包含日期和时间，或先写一行日期、下面跟时间）。</p>';
    } else {
      html += '<div class="paste-table"><div class="paste-th"><span>原文</span><span>识别结果（源时区 → 北京时间）</span><span>含义</span></div>';
      pasteResult.items.forEach(function (item) {
        var tzTag = item.sourceTz === 'teacher' ? '北京' : (item.sourceTz === 'eastern' ? 'ET' : (item.sourceTz === 'pacific' ? 'PT' : 'CT'));
        var src = (item.sourceDate ? item.sourceDate.slice(5) + ' ' : '') +
          fmtMin(item.startMin) + '–' + fmtMin(item.endMin) +
          '（' + tzTag + '）' + (item.endMin >= 1440 ? ' 次日' : '');
        var to = item.segments.length
          ? item.segments.map(function (s) {
              return s.dateKey.slice(5) + ' ' + s.start + '–' + s.end + (s.crossesMidnight ? '⁺¹' : '');
            }).join(' / ')
          : '<span class="paste-error">' + esc(item.error || '无法换算') + '</span>';
        html += '<div class="paste-tr"><span>' + esc(item.raw) + '</span>' +
          '<span>' + esc(src) + ' → ' + to + '</span>' +
          '<span>' + (item.kind === 'busy' ? '忙碌' : '可用') + '</span></div>';
      });
      html += '</div>';
    }

    if (pasteResult.warnings.length) {
      html += '<div class="paste-error">' + pasteResult.warnings.map(function (w) { return esc(w); }).join('<br>') + '</div>';
    }
    if (calc.errors.length) {
      html += '<div class="paste-error">' + calc.errors.map(function (x) { return esc(x); }).join('<br>') + '</div>';
    }
    if (calc.plan.length) {
      var affected = calc.plan.map(function (p) { return p.dateKey.slice(5); }).join('、');
      var busyCount = calc.plan.reduce(function (n, p) { return n + p.busy.length; }, 0);
      var availCount = calc.plan.reduce(function (n, p) { return n + p.avail.length; }, 0);
      var act = calc.apply === 'replace' ? '替换这些日期的现有设置' : '与现有设置合并';
      html += '<div class="paste-plan">将更新 <strong>' + calc.plan.length + '</strong> 天（' + esc(affected) +
        '）：明确录入的忙碌 ' + busyCount + ' 段' + (availCount ? '、可用 ' + availCount + ' 段' : '') +
        '；未录入的时间不设空闲也不设忙碌，保持原样' + (calc.apply === 'replace' ? '（替换模式会清空该日原有忙碌）' : '') +
        '。学生页会自动重新生成。</div>';
    }
    el.innerHTML = html;
    el.hidden = false;
    actions.hidden = !pasteResult.items.length || !calc.plan.length;
  }

  function detectPasteSummary() {
    var opts = { tz: $('pasteTz').value, mode: $('pasteMode').value };
    if (opts.tz !== 'auto') return { tz: PASTE_TZ_LABEL[opts.tz], mode: opts.mode === 'busy' ? '忙碌' : '可用' };
    if (!pasteResult) return { tz: '自动识别', mode: '自动识别' };
    return {
      tz: PASTE_TZ_LABEL[pasteResult.effectiveTz] || '自动识别',
      mode: pasteResult.effectiveMode === 'busy' ? '忙碌' : '可用'
    };
  }

  function doPasteParse() {
    var text = $('pasteInput').value;
    if (!text.trim()) { showToast('请先粘贴文字', true); return; }
    pasteResult = window.TextParse.parse(text, {
      tz: $('pasteTz').value,
      mode: $('pasteMode').value,
      baseWeekStart: state.ui.activeWeek || state.settings.weekStart
    });
    renderPastePreview();
    if (pasteResult.items.length) showToast('已识别 ' + pasteResult.items.length + ' 条，请核对预览');
    else showToast('未识别到时间，请检查文字格式', true);
  }

  function doPasteApply() {
    var calc = computePastePlan();
    if (!calc || !calc.plan.length) { showToast('没有可写入的数据', true); return; }
    calc.plan.forEach(function (p) {
      var records = intervalsToRecords(p.busy);
      var all = p.allDay.concat(records);
      var seen = {}, unique = [];
      all.forEach(function (u) {
        var sig = rangeSig(u);
        if (seen[sig]) return;
        seen[sig] = 1;
        unique.push(u);
      });
      state.unavailableByDate[p.dateKey] = unique;

      // 明确录入的可用区间也要保存，否则「只录可用时间」的日期会被当作未录入而隐藏
      var availFinal = (p.avail || []).slice();
      p.busy.forEach(function (b) { availFinal = C.subtractInterval(availFinal, b); });
      if (calc.apply === 'replace') {
        state.availableByDate[p.dateKey] = availFinal;
      } else {
        var prevAvail = (state.availableByDate[p.dateKey] || []).slice();
        p.busy.forEach(function (b) { prevAvail = C.subtractInterval(prevAvail, b); });
        state.availableByDate[p.dateKey] = C.mergeIntervals(prevAvail.concat(availFinal));
      }
    });

    // 自动扩大生成范围，确保新录入的日期立即出现在学生页
    var keys = calc.plan.map(function (p) { return p.dateKey; }).sort();
    var min = keys[0], max = keys[keys.length - 1];
    if (min < state.settings.rangeStart) state.settings.rangeStart = min;
    if (max > state.settings.rangeEnd) state.settings.rangeEnd = max;
    if (min < state.settings.weekStart) state.settings.weekStart = mondayOf(min);
    if (min < state.courseWeekStart) state.courseWeekStart = mondayOf(min);
    setActiveWeek(mondayOf(max), true);

    saveState();
    generate(true);
    updateWeekLabels();
    renderUnavailable();
    renderCourses();
    pasteResult = null;
    $('pasteInput').value = '';
    $('pastePreview').hidden = true;
    $('pasteActions').hidden = true;
    showToast('已更新 ' + calc.plan.length + ' 天：仅写入录入时段，未录入时间未改动');
  }

  // ---------- 打印专用视图：未来 10 天，只显示有安排的日期 ----------
  // 导出前把 24 小时网格整体压缩，使一组日期能完整落在一页，避免时间轴跨页断裂。
  // block 的 top/height 是按 HOUR_H=40px 生成的，需按同一比例缩放才能与刻度对齐。
  function applyPrintGridScale(root) {
    // 0.5 → 每小时 20px，24 小时 480px；加上表头与标题区后约 665px，
    // 稳稳小于 A4 横向（297×210mm，8mm 页边距）可用高度约 733px，时间轴不会被截断到下一页。
    var factor = 0.5;
    Array.prototype.forEach.call(root.querySelectorAll('.week-grid'), function (g) {
      g.style.setProperty('--hour-h', Math.round(HOUR_H * factor) + 'px');
      Array.prototype.forEach.call(g.querySelectorAll('.grid-block'), function (b) {
        var top = parseInt(b.style.top, 10);
        var h = parseInt(b.style.height, 10);
        if (!isNaN(top)) b.style.top = Math.round(top * factor) + 'px';
        if (!isNaN(h)) b.style.height = Math.max(7, Math.round(h * factor)) + 'px';
      });
      // buildGrid 给时间列/日期列写了固定内联高度（24×HOUR_H=960px），必须同步缩放，
      // 否则打印时网格仍高 993px，24 小时轴会被截断到下一页。
      Array.prototype.forEach.call(g.querySelectorAll('.grid-timecol, .grid-daycol'), function (c) {
        var ch = parseInt(c.style.height, 10);
        if (!isNaN(ch)) c.style.height = Math.round(ch * factor) + 'px';
      });
    });
  }

  function printableTimetableHtml() {
    var v = state.studentView;
    if (!v) return '<div class="empty-state"><h3>No timetable yet</h3></div>';
    var tz = studentTz();
    var groups = groupsFor(v, tz);
    // 打印范围：默认按学生时区的「下周一」起算 10 天；也可指定起止日期。
    // 只有真正有安排的日期才显示，完全空白的日期不出现在打印版。
    var range = exportRange(tz);
    var courseDates = {};
    state.courses.forEach(function (c) {
      var iv = courseInterval(c);
      if (iv) courseDates[C.dateKeyInZone(iv[0], tz)] = true;
    });
    var active = range.dates.filter(function (dk) {
      // generate() 只为已录入日期生成窗口；未录入日期没有窗口、课程或忙碌记录，自然不出现
      var allDay = (state.unavailableByDate[dk] || []).some(function (u) { return u.allDay; });
      return (groups[dk] || []).length || courseDates[dk] || allDay;
    });
    var updated = new Date(v.generatedAt).toLocaleString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
    });
    var scope = range.custom ? C.dateRangeEn([range.start, range.end]) : 'From next Monday · 10 days';
    var header = '<h1 class="student-title">Available Lesson Times</h1>' +
      '<p class="student-subtitle">' + esc(studentTzLabel()) + ' · ' + esc(scope) + ' · 60-minute lessons</p>' +
      '<p class="student-range">' + esc(active.length ? C.dateRangeEn(active) : 'No dates with lesson times') + '</p>' +
      '<p class="student-updated">Last updated: ' + esc(updated) + '</p>' +
      '<div class="student-divider"></div>';
    if (!active.length) {
      return header + '<p class="no-slots">No lesson times scheduled in this date range.</p>';
    }
    var html = '';
    for (var j = 0; j < active.length; j += 5) {
      var chunk = active.slice(j, j + 5);
      html += '<div class="week-grid-wrap print-grid-wrap">' +
        buildGrid(chunk, studentGridBlocks(v, chunk, tz), 'student', tz,
          { cols: chunk.length, noInteract: true, printClass: 'print-grid' }) + '</div>';
    }
    return header + html;
  }

  // 打印视图写入独立的 #printRoot（屏幕隐藏、仅打印时显示），
  // 不再临时替换学生页 DOM：Chrome 打印预览是非阻塞的，旧的「1.2 秒后恢复在线视图」
  // 会把预览换回 7 列 × 40px 的在线课表，导致时间轴跨页。isDebugPrint 仅供测试覆盖 window.print。
  function buildPrintView() {
    var root = $('printRoot');
    if (!root) return null;
    root.innerHTML = '<div class="card student-sheet print-sheet">' + printableTimetableHtml() + '</div>';
    applyPrintGridScale(root);
    return root;
  }

  function printStudentTimetable() {
    if (!state.studentView) { showToast('请先生成可安排时间表', true); return; }
    if (!buildPrintView()) { showToast('打印区域未就绪，请刷新页面重试', true); return; }
    window.print();
  }

  // 浏览器菜单 / Ctrl+P 直接打印时也确保打印容器是最新的打印版
  window.addEventListener('beforeprint', function () {
    if (state.studentView) buildPrintView();
  });

  // ---------- 老师端一键生成学生时间表 PDF ----------
  function downloadStudentPdf() {
    if (!state.studentView || !$('studentTimetable')) {
      showToast('请先生成可安排时间表', true);
      return;
    }
    if (typeof window.html2canvas !== 'function' || !window.jspdf) {
      showToast('PDF 组件未加载，请使用 Print timetable 后选择「另存为 PDF」', true);
      return;
    }
    var btn = $('downloadPdfBtn');
    var original = btn.textContent;
    btn.textContent = 'Generating…';
    btn.disabled = true;
    var el = $('studentTimetable');
    // 按钮只在学生页，但键盘或其它脚本触发时面板可能未激活；先切过去保证元素有尺寸
    if (!$('panel-student').classList.contains('is-active')) switchTab('student');
    el.innerHTML = printableTimetableHtml(); // 按导出范围（自定义或默认 10 天）只显示有安排的日期
    applyPrintGridScale(el);
    document.body.classList.add('pdf-exporting');

    // 用短定时器等待布局生效；隐藏面板或后台标签页会节流 requestAnimationFrame，
    // 双 rAF 会让按钮一直停在 Generating…。setTimeout 不受该节流影响。
    window.setTimeout(function () {
      var scale = 2;
      window.html2canvas(el, {
        scale: scale, backgroundColor: '#ffffff', useCORS: true, logging: false,
        windowWidth: Math.max(el.scrollWidth, el.clientWidth),
        windowHeight: Math.max(el.scrollHeight, el.clientHeight)
      }).then(function (canvas) {
        var pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
        var pageW = pdf.internal.pageSize.getWidth();
        var pageH = pdf.internal.pageSize.getHeight();
        var margin = 8;
        var imgW = pageW - margin * 2;
        var pxPerMm = canvas.width / imgW;
        var pageHpx = Math.floor((pageH - margin * 2) * pxPerMm);
        // 按日期分组整页导出：第一页含标题与第一组，后续每组一页，时间轴不跨页断裂
        var baseRect = el.getBoundingClientRect();
        var wraps = Array.prototype.slice.call(el.querySelectorAll('.print-grid-wrap'));
        var bounds = wraps.map(function (w) {
          var r = w.getBoundingClientRect();
          return {
            top: Math.max(0, Math.round((r.top - baseRect.top) * scale)),
            bottom: Math.round((r.bottom - baseRect.top) * scale)
          };
        });
        var segments = bounds.length
          ? [{ top: 0, bottom: bounds[0].bottom }].concat(bounds.slice(1))
          : [{ top: 0, bottom: canvas.height }];
        var page = 0;
        segments.forEach(function (seg) {
          var sh = Math.min(canvas.height, seg.bottom) - seg.top;
          if (sh <= 0) return;
          // 兜底：极端情况下单组仍超页时等比缩小，保证整组完整落在一页
          var factor = Math.min(1, pageHpx / sh);
          var w = Math.max(1, Math.round(canvas.width * factor));
          var h = Math.max(1, Math.round(sh * factor));
          var slice = document.createElement('canvas');
          slice.width = w;
          slice.height = h;
          var ctx = slice.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(canvas, 0, seg.top, canvas.width, sh, 0, 0, w, h);
          if (page > 0) pdf.addPage();
          var drawW = w / pxPerMm;
          var drawH = h / pxPerMm;
          pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG',
            margin + (imgW - drawW) / 2, margin, drawW, drawH, undefined, 'FAST');
          page++;
        });
        var filename = 'Available-Lesson-Times-' + studentTzKey() + '.pdf';
        pdf.save(filename);
        showToast('PDF 已生成：' + filename + '（' + page + ' 页）');
      }).catch(function (err) {
        showToast('PDF 生成失败，请改用 Print timetable 后选择「另存为 PDF」', true);
      }).then(function () {
        renderStudent(); // 恢复在线视图，打印范围只影响导出
        document.body.classList.remove('pdf-exporting');
        btn.textContent = original;
        btn.disabled = false;
      });
    }, 30);
  }

  function bindGlobalEvents() {
    $('tabbar').addEventListener('click', function (e) {
      var b = e.target.closest('.tab-btn');
      if (b) switchTab(b.getAttribute('data-tab'));
    });

    $('workStart').addEventListener('change', function () { state.settings.workStart = this.value; saveState(); });
    $('workEnd').addEventListener('change', function () { state.settings.workEnd = this.value; saveState(); });

    function setWeek(delta) {
      setActiveWeek(C.shiftDateKey(state.ui.activeWeek || state.settings.weekStart, delta * 7));
    }
    $('weekPrev').addEventListener('click', function () { setWeek(-1); });
    $('weekNext').addEventListener('click', function () { setWeek(1); });
    $('weekStart').addEventListener('change', function () {
      if (this.value) setActiveWeek(this.value);
    });

    // 生成范围（可跨多周）
    function setRange(start, end, refreshInputs) {
      state.settings.rangeStart = start;
      state.settings.rangeEnd = end;
      setActiveWeek(mondayOf(end), true);
      if (refreshInputs) {
        $('rangeStart').value = start;
        $('rangeEnd').value = end;
      }
      updateWeekLabels();
    }
    // PDF 专用范围：留空即恢复「下周一 + 10 天」默认规则
    $('pdfStart').addEventListener('change', function () {
      state.settings.pdfStart = this.value || '';
      saveState();
    });
    $('pdfEnd').addEventListener('change', function () {
      state.settings.pdfEnd = this.value || '';
      saveState();
    });

    $('rangeStart').addEventListener('change', function () {
      if (this.value) setRange(this.value, state.settings.rangeEnd, false);
    });
    $('rangeEnd').addEventListener('change', function () {
      if (this.value) setRange(state.settings.rangeStart, this.value, false);
    });
    $('rangeAllBtn').addEventListener('click', function () {
      var cov = dataCoverage(state.unavailableByDate, state.courses);
      state.settings.weekStart = cov.start; // 输入界面跳到范围首日所在周
      setRange(cov.start, cov.end, true);
      renderUnavailable();
      showToast('生成范围已设为 ' + cov.start + ' ~ ' + cov.end);
    });
    $('generateBtn').addEventListener('click', function () { generate(); });

    // 粘贴文字识别
    $('pasteParseBtn').addEventListener('click', doPasteParse);
    $('pasteApplyBtn').addEventListener('click', doPasteApply);
    $('pasteClearBtn').addEventListener('click', function () {
      pasteResult = null;
      $('pasteInput').value = '';
      $('pastePreview').hidden = true;
      $('pasteActions').hidden = true;
    });
    ['pasteTz', 'pasteMode', 'pasteApply'].forEach(function (id) {
      $(id).addEventListener('change', function () { if (pasteResult) renderPastePreview(); });
    });

    function setCourseWeek(delta) {
      setActiveWeek(C.shiftDateKey(state.ui.activeWeek || state.courseWeekStart, delta * 7));
    }
    $('courseWeekPrev').addEventListener('click', function () { setCourseWeek(-1); });
    $('courseWeekNext').addEventListener('click', function () { setCourseWeek(1); });
    $('courseWeekStart').addEventListener('change', function () {
      if (this.value) setActiveWeek(this.value);
    });

    $('copyWeekBtn').addEventListener('click', function () {
      if (!state.studentView) { showToast('请先生成时间表', true); return; }
      copyText(weekText());
    });
    $('printBtn').addEventListener('click', printStudentTimetable);
    $('downloadPdfBtn').addEventListener('click', downloadStudentPdf);
    // 学生时区切换：只改变展示，数据源不变，两个时区视图天然联动
    $('studentTzToggle').addEventListener('click', function (e) {
      var seg = e.target.closest('[data-student-tz]');
      if (!seg) return;
      var key = seg.getAttribute('data-student-tz');
      if (key !== 'eastern' && key !== 'central' && key !== 'pacific') return;
      state.ui.studentViewTz = key;
      saveState(); renderStudent();
      showToast('已切换为 ' + STUDENT_TZ[key].label);
    });
    $('studentTimetable').addEventListener('click', function (e) {
      var k = e.target.getAttribute('data-copy-day');
      if (k) { copyText(dayText(k)); return; }
      var nav = e.target.closest('[data-grid-nav]');
      if (nav && !nav.disabled) {
        var sv = state.studentView;
        if (!sv) return;
        ensureWindows(sv);
        var wkInfo = navWeeksFromDates(enteredDatesInZone(sv, studentTz()));
        var weeks = wkInfo.weeks;
        var base = state.ui.activeWeek || state.ui.studentGridWeek;
        if (weeks.indexOf(base) < 0) base = wkInfo.entered.length ? wkInfo.entered[wkInfo.entered.length - 1] : mondayOf(state.settings.rangeStart);
        var wi2 = weeks.indexOf(base);
        var nextWeek = weeks[wi2 + (+nav.getAttribute('data-grid-nav'))];
        if (nextWeek) setActiveWeek(nextWeek);
        return;
      }
      var blk = e.target.closest('.grid-block.avail[data-block]');
      if (blk) openBooking(blk.getAttribute('data-block'));
    });

    $('bookingModal').addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-close-modal')) closeBooking();
    });
    $('bookingConfirm').addEventListener('click', confirmBooking);

    $('courseGrid').addEventListener('click', function (e) {
      var busy = e.target.closest('[data-busy]');
      if (busy) { freeBusyBlock(busy.getAttribute('data-busy')); return; }
      var free = e.target.closest('[data-free]');
      if (free) openBusyDialog(free.getAttribute('data-free'));
    });
    $('busyModal').addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-close-busy')) closeBusy();
    });
    $('busyConfirm').addEventListener('click', confirmBusy);

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!$('bookingModal').hidden) closeBooking();
      if (!$('busyModal').hidden) closeBusy();
    });

    // 多个标签页共用本地数据时，一处预约另一处立即刷新
    window.addEventListener('storage', function (e) {
      if (e.key !== STORE_KEY || !e.newValue) return;
      try {
        state = JSON.parse(e.newValue);
        renderAll();
      } catch (err) { /* 忽略损坏的外部数据 */ }
    });
  }

  function updateWeekLabels() {
    var rs = state.settings.rangeStart, re = state.settings.rangeEnd;
    $('rangeStart').value = rs;
    $('rangeEnd').value = re;
    $('rangeLabel').textContent = rs + ' ~ ' + re;
    var a = weekDates(state.settings.weekStart);
    $('weekRange').textContent = a[0] + ' ~ ' + a[6];
    var b = weekDates(state.courseWeekStart);
    $('courseWeekRange').textContent = b[0] + ' ~ ' + b[6];
  }

  function renderAll() {
    $('workStart').value = state.settings.workStart;
    $('workEnd').value = state.settings.workEnd;
    $('weekStart').value = state.settings.weekStart;
    $('courseWeekStart').value = state.courseWeekStart;
    $('rangeStart').value = state.settings.rangeStart;
    $('rangeEnd').value = state.settings.rangeEnd;
    $('pdfStart').value = state.settings.pdfStart || '';
    $('pdfEnd').value = state.settings.pdfEnd || '';
    Array.prototype.forEach.call($('tzToggle').querySelectorAll('.seg'), function (s) {
      s.classList.toggle('is-active', s.getAttribute('data-tz') === state.ui.courseViewTz);
    });
    updateWeekLabels();
    renderUnavailable();
    // 首次打开（无历史快照）时静默生成默认周，学生页立即可用。
    // 旧格式快照存的是逐条 60 分钟时段，检测到后自动重算为连续区间。
    if (state.studentView && (state.studentView.viewMode !== 'ranges' ||
        (state.studentView.sourceSig && state.studentView.sourceSig !== sourceSig(state)))) state.studentView = null;
    if (!state.studentView) generate(true);
    renderStudent();
    renderCourses();
    renderDiagnostics();
    if (state.ui.activeTab) switchTab(state.ui.activeTab);
  }

  bindUnavailableEvents();
  bindCourseEvents();
  bindDataEvents();
  bindGlobalEvents();
  renderAll();
})();
