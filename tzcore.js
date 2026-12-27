/*
 * tzcore.js — 时区核心（纯逻辑，无 DOM 依赖）
 * 使用浏览器内置 IANA 时区数据库（Intl.DateTimeFormat），不做固定时差加减。
 * 同时可在 Node.js 中 require，方便自动化测试。
 */
(function (global) {
  'use strict';

  var TZ = {
    teacher: 'Asia/Shanghai',    // 北京时间，无夏令时
    eastern: 'America/New_York', // 美国东部时间 Eastern Time，EST/EDT
    central: 'America/Chicago',  // 美国中部时间 Central Time，CST/CDT
    pacific: 'America/Los_Angeles', // 美国太平洋时间 Pacific Time，PST/PDT
    student: 'America/New_York'  // 兼容旧引用：默认学生时区 = Eastern
  };

  var WEEKDAY_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTH_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'];
  var MONTH_EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WEEKDAY_CN = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  function pad(n) { return String(n).padStart(2, '0'); }

  // Intl.DateTimeFormat 的构造非常昂贵；时区格式化会被大量调用，
  // 按「种类 + 时区」缓存实例，避免每次换算都重新构造。
  var formatterCache = {};
  function getFormatter(kind, locale, timeZone, opts) {
    var key = kind + '|' + locale + '|' + timeZone;
    if (!formatterCache[key]) {
      var full = Object.assign({ timeZone: timeZone }, opts || {});
      formatterCache[key] = new Intl.DateTimeFormat(locale, full);
    }
    return formatterCache[key];
  }

  /** 把 epoch 毫秒格式化为指定时区的本地墙上时间 */
  function formatInZone(epochMs, timeZone) {
    var ms = Math.floor(epochMs / 1000) * 1000;
    var parts = getFormatter('full', 'en-US', timeZone, {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(new Date(ms));
    var o = {};
    for (var i = 0; i < parts.length; i++) o[parts[i].type] = parts[i].value;
    var h = parseInt(o.hour, 10);
    if (h === 24) h = 0; // 某些实现用 24 表示午夜
    return { y: +o.year, m: +o.month, d: +o.day, h: h, min: +o.minute, s: +o.second };
  }

  function dateKeyFromParts(p) { return p.y + '-' + pad(p.m) + '-' + pad(p.d); }

  function dateKeyInZone(epochMs, timeZone) {
    return dateKeyFromParts(formatInZone(epochMs, timeZone));
  }

  /** 指定时刻在给定时区相对 UTC 的偏移量（毫秒） */
  function tzOffsetMs(epochMs, timeZone) {
    var p = formatInZone(epochMs, timeZone);
    var naive = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s);
    return naive - Math.floor(epochMs / 1000) * 1000;
  }

  /**
   * 解析某时区的“本地墙上时间”对应的 UTC 时刻。
   * 返回候选列表：
   *   0 个 → 该本地时间不存在（夏令时跳变缺口）
   *   1 个 → 正常
   *   2 个 → 有歧义（夏令时回拨的重复小时）
   */
  var resolveCache = Object.create(null);
  function resolveLocalTime(y, m, d, h, min, timeZone) {
    var cacheKey = y + '-' + m + '-' + d + ' ' + h + ':' + min + '|' + timeZone;
    if (Object.prototype.hasOwnProperty.call(resolveCache, cacheKey)) return resolveCache[cacheKey];
    var naive = Date.UTC(y, m - 1, d, h, min, 0, 0);
    var offsets = new Set();
    for (var delta = -2 * 86400000; delta <= 2 * 86400000; delta += 3600000) {
      offsets.add(tzOffsetMs(naive + delta, timeZone));
    }
    var out = [];
    offsets.forEach(function (off) {
      var t = naive - off;
      var p = formatInZone(t, timeZone);
      if (p.y === y && p.m === m && p.d === d && p.h === h && p.min === min) {
        if (out.indexOf(t) === -1) out.push(t);
      }
    });
    out.sort(function (a, b) { return a - b; });
    resolveCache[cacheKey] = out;
    return out;
  }

  /**
   * 本地时间 → UTC。严格校验 DST 不存在/重复时间，不静默生成错误时间。
   * 返回 { ok, utc, reason, candidates }
   */
  function localToUtc(y, m, d, h, min, timeZone) {
    var cands = resolveLocalTime(y, m, d, h, min, timeZone);
    if (cands.length === 1) return { ok: true, utc: cands[0] };
    if (cands.length === 0) return { ok: false, reason: 'nonexistent', utc: null, candidates: [] };
    return { ok: false, reason: 'ambiguous', utc: cands[0], candidates: cands };
  }

  /** 由 dateKey + HH:MM + 天数偏移构造 UTC 时刻（用于跨午夜） */
  function dateTimeToUtc(dateKey, hhmm, dayOffset, timeZone) {
    dayOffset = dayOffset || 0;
    var ymd = dateKey.split('-').map(Number);
    var hm = hhmm.split(':').map(Number);
    var base = new Date(Date.UTC(ymd[0], ymd[1] - 1, ymd[2]));
    base.setUTCDate(base.getUTCDate() + dayOffset);
    return localToUtc(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(),
      hm[0], hm[1], timeZone);
  }

  function shiftDateKey(dateKey, days) {
    var d = new Date(dateKey + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }

  /** 12 小时制，如 "8:00 AM" */
  function formatTime12(epochMs, timeZone) {
    return getFormatter('h12', 'en-US', timeZone, {
      hour: 'numeric', minute: '2-digit', hour12: true
    }).format(new Date(epochMs));
  }

  /** 24 小时制，如 "07:00" */
  function formatTime24(epochMs, timeZone) {
    return getFormatter('h24', 'en-GB', timeZone, {
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).format(new Date(epochMs));
  }

  /** EST / EDT */
  function tzAbbr(epochMs, timeZone) {
    var parts = getFormatter('abbr', 'en-US', timeZone, {
      timeZoneName: 'short'
    }).formatToParts(new Date(epochMs));
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].type === 'timeZoneName') return parts[i].value;
    }
    return 'ET';
  }

  function weekdayEnFromKey(dateKey) {
    var ymd = dateKey.split('-').map(Number);
    var d = new Date(Date.UTC(ymd[0], ymd[1] - 1, ymd[2]));
    return WEEKDAY_EN[d.getUTCDay()];
  }

  function weekdayCnFromKey(dateKey) {
    var ymd = dateKey.split('-').map(Number);
    var d = new Date(Date.UTC(ymd[0], ymd[1] - 1, ymd[2]));
    return WEEKDAY_CN[d.getUTCDay()];
  }

  function dayHeaderEn(dateKey) {
    var ymd = dateKey.split('-').map(Number);
    return weekdayEnFromKey(dateKey) + ', ' + MONTH_EN[ymd[1] - 1] + ' ' + ymd[2];
  }

  function dateRangeEn(keys) {
    if (!keys || !keys.length) return '—';
    var sorted = keys.slice().sort();
    var a = sorted[0].split('-').map(Number);
    var b = sorted[sorted.length - 1].split('-').map(Number);
    if (a[0] === b[0]) {
      if (a[1] === b[1] && a[2] === b[2]) return MONTH_EN[a[1] - 1] + ' ' + a[2] + ', ' + a[0];
      return MONTH_EN[a[1] - 1] + ' ' + a[2] + ' – ' + MONTH_EN[b[1] - 1] + ' ' + b[2] + ', ' + a[0];
    }
    return MONTH_EN[a[1] - 1] + ' ' + a[2] + ', ' + a[0] + ' – ' +
      MONTH_EN[b[1] - 1] + ' ' + b[2] + ', ' + b[0];
  }

  /** 合并重叠/相邻区间，输入输出均为 [startMs, endMs] */
  function mergeIntervals(list) {
    var arr = list.slice().sort(function (a, b) { return a[0] - b[0]; });
    var out = [];
    arr.forEach(function (iv) {
      if (!out.length || iv[0] > out[out.length - 1][1]) out.push(iv.slice());
      else out[out.length - 1][1] = Math.max(out[out.length - 1][1], iv[1]);
    });
    return out;
  }

  /** 从区间集合中扣除某区间 */
  function subtractInterval(intervals, cut) {
    var out = [];
    for (var i = 0; i < intervals.length; i++) {
      var s = intervals[i][0], e = intervals[i][1];
      if (cut[1] <= s || cut[0] >= e) { out.push([s, e]); continue; }
      if (cut[0] > s) out.push([s, cut[0]]);
      if (cut[1] < e) out.push([cut[1], e]);
    }
    return out;
  }

  /** 在一段空闲区间内按固定步长生成固定时长候选时段（单位毫秒） */
  function generateSlots(freeStart, freeEnd, stepMs, durationMs) {
    var out = [];
    var t = Math.ceil(freeStart / stepMs) * stepMs;
    while (t + durationMs <= freeEnd) {
      out.push([t, t + durationMs]);
      t += stepMs;
    }
    return out;
  }

  /** 判断某本地墙上时间在时区中是否处于夏令时回拨的重复小时 */
  function isAmbiguousWallTime(epochMs, timeZone) {
    var p = formatInZone(epochMs, timeZone);
    return resolveLocalTime(p.y, p.m, p.d, p.h, p.min, timeZone).length > 1;
  }

  var TZCore = {
    TZ: TZ,
    WEEKDAY_EN: WEEKDAY_EN, WEEKDAY_CN: WEEKDAY_CN,
    MONTH_EN: MONTH_EN, MONTH_EN_SHORT: MONTH_EN_SHORT,
    pad: pad, formatInZone: formatInZone, dateKeyFromParts: dateKeyFromParts,
    dateKeyInZone: dateKeyInZone, tzOffsetMs: tzOffsetMs,
    resolveLocalTime: resolveLocalTime, localToUtc: localToUtc,
    dateTimeToUtc: dateTimeToUtc, shiftDateKey: shiftDateKey,
    formatTime12: formatTime12, formatTime24: formatTime24, tzAbbr: tzAbbr,
    weekdayEnFromKey: weekdayEnFromKey, weekdayCnFromKey: weekdayCnFromKey,
    dayHeaderEn: dayHeaderEn, dateRangeEn: dateRangeEn,
    mergeIntervals: mergeIntervals, subtractInterval: subtractInterval,
    generateSlots: generateSlots, isAmbiguousWallTime: isAmbiguousWallTime
  };

  global.TZCore = TZCore;
  if (typeof module !== 'undefined' && module.exports) module.exports = TZCore;
})(typeof globalThis !== 'undefined' ? globalThis : this);
