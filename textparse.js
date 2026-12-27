/*
 * textparse.js — 把老师粘贴的文字解析为「日期 + 时间区间」
 * 独立纯逻辑模块，可在浏览器与 Node 中使用；时区换算复用 tzcore.js。
 *
 * API: TextParse.parse(text, options) -> {
 *   items: [{ raw, lineNo, sourceDate, sourceTz, startMin, endMin, kind,
 *             segments: [{ dateKey, start, end, crossesMidnight }], error }],
 *   detectedTz, detectedMode, effectiveTz, effectiveMode, warnings
 * }
 */
(function (global) {
  'use strict';

  var C = (typeof module !== 'undefined' && module.exports)
    ? require('./tzcore.js')
    : global.TZCore;

  var MONTHS = {
    january: 1, jan: 1, february: 2, feb: 2, march: 3, mar: 3, april: 4, apr: 4,
    may: 5, june: 6, jun: 6, july: 7, jul: 7, august: 8, aug: 8,
    september: 9, sep: 9, sept: 9, october: 10, oct: 10,
    november: 11, nov: 11, december: 12, dec: 12
  };
  var WEEKDAYS = {
    sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2,
    wednesday: 3, wed: 3, thursday: 4, thu: 4, thur: 4, thurs: 4,
    friday: 5, fri: 5, saturday: 6, sat: 6
  };
  var CN_WEEKDAYS = { '日': 0, '天': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6 };
  var MONTH_WORDS = Object.keys(MONTHS).join('|');
  var WEEK_WORDS = Object.keys(WEEKDAYS).join('|');
  var SEP = '[-\\u2013\\u2014~\\uFF5E\\u81F3\\u5230]'; // - – — ~ ～ 至 到
  var TZ_ZONE = { teacher: C.TZ.teacher, eastern: C.TZ.eastern, central: C.TZ.central, pacific: C.TZ.pacific };

  function pad(n) { return String(n).padStart(2, '0'); }

  function validDate(y, m, d) {
    if (!(y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return y + '-' + pad(m) + '-' + pad(d);
  }

  function mondayOfKey(key) {
    var dt = new Date(key + 'T00:00:00Z');
    dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7));
    return dt.toISOString().slice(0, 10);
  }

  function detectTzInText(text) {
    var explicit = detectExplicitTzInText(text);
    if (explicit) return explicit;
    if (/[\u4e00-\u9fa5]/.test(text)) return 'teacher';
    return 'eastern';
  }

  /** 只返回显式写出的时区标记，没有则返回 null（避免把普通中文行误判为 Eastern） */
  function detectExplicitTzInText(text) {
    if (/北京时间|中国时间|Asia\/Shanghai/i.test(text)) return 'teacher';
    if (/\b(EST|EDT|ET)\b|Eastern|美国东部/i.test(text)) return 'eastern';
    if (/\b(CST|CDT|CT)\b|Central|美国中部/i.test(text)) return 'central';
    if (/\b(PST|PDT|PT)\b|Pacific|太平洋/i.test(text)) return 'pacific';
    return null;
  }

  function detectModeInText(text) {
    if (/不可用|没空|unavailable/i.test(text)) return 'busy';
    // 标题性的「可用时间 / Available Lesson Times」优先于零散的“忙碌”标记
    if (/可用时间|可用时段|available lesson times|available times/i.test(text)) return 'available';
    if (/忙碌|占用|\bbusy\b|\bblocked\b|\boccupied\b/i.test(text)) return 'busy';
    if (/可用|空闲|有空|\bfree\b|\bopen\b/i.test(text)) return 'available';
    return null;
  }

  function weekdayToDate(baseWeekStart, wd) {
    var dt = new Date(mondayOfKey(baseWeekStart) + 'T00:00:00Z');
    dt.setUTCDate(dt.getUTCDate() + (wd === 0 ? 6 : wd - 1));
    return dt.toISOString().slice(0, 10);
  }

  /** 从一行中提取第一个日期，并返回被消耗的文本片段 */
  function extractDate(line, baseYear, currentDate, baseWeekStart, yearForMonth) {
    var m, key;
    var ym = yearForMonth || function () { return baseYear; };

    m = line.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (m && (key = validDate(+m[1], +m[2], +m[3]))) return { text: m[0], dateKey: key };

    m = line.match(/(?:^|[^\d])(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?=$|[^\d])/);
    if (m && (key = validDate(+m[3], +m[1], +m[2]))) return { text: m[0].trim(), dateKey: key };

    m = line.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/);
    if (m && (key = validDate(ym(+m[1]), +m[1], +m[2]))) return { text: m[0], dateKey: key };

    m = line.match(new RegExp('\\b(' + MONTH_WORDS + ')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?', 'i'));
    if (m && (key = validDate(+(m[3] || ym(MONTHS[m[1].toLowerCase()])), MONTHS[m[1].toLowerCase()], +m[2]))) {
      return { text: m[0], dateKey: key };
    }

    m = line.match(/(?:^|[^\d])(\d{1,2})[\/\-](\d{1,2})(?=$|[^\d])/);
    if (m && (key = validDate(ym(+m[1]), +m[1], +m[2]))) return { text: m[0].trim(), dateKey: key };

    m = line.match(/(?:^|[^\d])(\d{1,2})\s*[日号](?=$|[^\d])/);
    if (m) {
      // 仅写「20日」时，优先沿用已解析日期或调用方给定的基准周；
      // 否则才回退到今天，避免历史清单在不同月份解析成不同日期。
      var refKey = currentDate || baseWeekStart || C.dateKeyInZone(Date.now(), C.TZ.teacher);
      key = validDate(+refKey.slice(0, 4), +refKey.slice(5, 7), +m[1]);
      if (key) return { text: m[0].trim(), dateKey: key };
    }
    return null;
  }

  function extractWeekday(line) {
    var m = line.match(new RegExp('\\b(' + WEEK_WORDS + ')\\b', 'i'));
    if (m) return { text: m[0], wd: WEEKDAYS[m[1].toLowerCase()] };
    m = line.match(/星期([日天一二三四五六])|周([日天一二三四五六])/);
    if (m) return { text: m[0], wd: CN_WEEKDAYS[m[1] || m[2]] };
    return null;
  }

  function toMinutes(h, min, mer) {
    h = +h; min = min ? +min : 0;
    if (mer) {
      mer = mer.toLowerCase().replace(/\./g, '');
      if (mer === 'pm' && h < 12) h += 12;
      if (mer === 'am' && h === 12) h = 0;
    }
    return h * 60 + min;
  }

  /** 提取一行中所有时间对（分钟相对源时区当日零点，跨午夜则 endMin > 1440） */
  function extractTimePairs(line) {
    var out = [], m;
    var re12 = new RegExp('(\\d{1,2})(?::(\\d{2}))?\\s*(a\\.?m\\.?|p\\.?m\\.?)?\\s*(?:' + SEP + '|to)\\s*(\\d{1,2})(?::(\\d{2}))?\\s*(a\\.?m\\.?|p\\.?m\\.?)?', 'gi');
    while ((m = re12.exec(line)) !== null) {
      // 必须含分钟或 AM/PM，否则像 "2026-11-24" 里的 "26-11" 会被误当成时间
      if (m[2] == null && !m[3] && m[5] == null && !m[6]) continue;
      var mer1 = m[3], mer2 = m[6] || mer1;
      var s = toMinutes(m[1], m[2], mer1);
      var e = toMinutes(m[4], m[5], mer2);
      if (e <= s) e += 1440;
      out.push({ startMin: s, endMin: e, text: m[0] });
    }
    var rest = line.replace(re12, ' ');
    var re24 = new RegExp('(\\d{1,2}):(\\d{2})\\s*(?:' + SEP + '|to)\\s*(\\d{1,2}):(\\d{2})', 'gi');
    while ((m = re24.exec(rest)) !== null) {
      var s2 = toMinutes(m[1], m[2], null), e2 = toMinutes(m[3], m[4], null);
      if (e2 <= s2) e2 += 1440;
      out.push({ startMin: s2, endMin: e2, text: m[0] });
    }
    out.sort(function (a, b) { return line.indexOf(a.text) - line.indexOf(b.text); });
    return out;
  }

  /** 源时区本地区间 -> 北京时间区间（按北京日期切分） */
  function toTeacherSegments(dateKey, startMin, endMin, tzKey) {
    var zone = TZ_ZONE[tzKey] || C.TZ.eastern;
    var sDay = Math.floor(startMin / 1440), sMin = startMin % 1440;
    var eDay = Math.floor(endMin / 1440), eMin = endMin % 1440;
    var sr = C.dateTimeToUtc(dateKey, pad(Math.floor(sMin / 60)) + ':' + pad(sMin % 60), sDay, zone);
    var er = C.dateTimeToUtc(dateKey, pad(Math.floor(eMin / 60)) + ':' + pad(eMin % 60), eDay, zone);
    if (!sr.ok) return { error: sr.reason === 'nonexistent' ? '开始时间因夏令时跳变不存在' : '开始时间处于夏令时重复的小时，请避开' };
    if (!er.ok) return { error: er.reason === 'nonexistent' ? '结束时间因夏令时跳变不存在' : '结束时间处于夏令时重复的小时，请避开' };
    if (er.utc <= sr.utc) return { error: '结束时间必须晚于开始时间' };

    var segs = [], cursor = sr.utc, guard = 0;
    while (cursor < er.utc && guard++ < 10) {
      var ck = C.dateKeyInZone(cursor, C.TZ.teacher);
      var next = C.dateTimeToUtc(ck, '00:00', 1, C.TZ.teacher);
      var boundary = next.ok ? next.utc : er.utc;
      var segEnd = Math.min(er.utc, boundary);
      var startHm = C.formatTime24(cursor, C.TZ.teacher);
      var endHm = C.formatTime24(segEnd, C.TZ.teacher);
      segs.push({
        dateKey: ck, start: startHm, end: endHm,
        crossesMidnight: endHm === '00:00' && segEnd === boundary,
        startUtc: cursor, endUtc: segEnd
      });
      cursor = segEnd;
    }
    return { segments: segs };
  }

  function parse(text, options) {
    options = options || {};
    var nowKey = C.dateKeyInZone(Date.now(), C.TZ.teacher);
    var baseYear = options.baseYear || +nowKey.slice(0, 4);
    var curMonth = +nowKey.slice(5, 7);
    // 跨年推断：12 月粘贴「1月2日」应归到下一年，1 月粘贴「12月28日」应归到上一年
    function yearForMonth(m) {
      if (options.baseYear) return baseYear;
      if (m < curMonth - 6) return baseYear + 1;
      if (m > curMonth + 6) return baseYear - 1;
      return baseYear;
    }
    var baseWeekStart = options.baseWeekStart || mondayOfKey(nowKey);
    var textTz = detectTzInText(text || '');
    var textMode = detectModeInText(text || '');
    var tzKey = options.tz && options.tz !== 'auto' ? options.tz : textTz;
    var mode = options.mode && options.mode !== 'auto' ? options.mode : (textMode || 'available');
    if (!TZ_ZONE[tzKey]) tzKey = 'eastern';
    if (mode !== 'available' && mode !== 'busy') mode = 'available';

    var items = [], warnings = [], currentDate = null;
    var lines = String(text || '').split(/\r?\n/);

    lines.forEach(function (rawLine, idx) {
      var line = rawLine.trim();
      if (!line) return;
      // 只去掉列表符号 / 编号，不能去掉日期或时间的开头数字
      var work = line.replace(/^(?:[-*•·、)\]]+|\d+[.、)])\s*/, '');

      var d = extractDate(work, baseYear, currentDate, baseWeekStart, yearForMonth);
      if (d) {
        currentDate = d.dateKey;
        work = work.replace(d.text, ' ');
      } else {
        var wd = extractWeekday(work);
        if (wd !== null && wd !== undefined) {
          currentDate = weekdayToDate(baseWeekStart, wd.wd);
          work = work.replace(wd.text, ' ');
        }
      }

      var lineTz = detectExplicitTzInText(work);
      // 显式标记优先；纯中文行按北京时间处理；其余跟随全文时区
      var itemTz = lineTz || (/[\u4e00-\u9fa5]/.test(work) ? 'teacher' : tzKey);
      var kind = detectModeInText(work) || mode;
      var pairs = extractTimePairs(work);

      if (!pairs.length) {
        if (work.indexOf(':') !== -1) {
          warnings.push('第 ' + (idx + 1) + ' 行未能识别时间：' + line.slice(0, 60));
        }
        return;
      }
      if (!currentDate) {
        warnings.push('第 ' + (idx + 1) + ' 行缺少日期，已跳过：' + line.slice(0, 60));
        return;
      }

      pairs.forEach(function (p) {
        var item = {
          raw: line, lineNo: idx + 1,
          sourceDate: currentDate, sourceTz: itemTz,
          startMin: p.startMin, endMin: p.endMin, kind: kind,
          segments: [], error: null
        };
        var r = toTeacherSegments(currentDate, p.startMin, p.endMin, itemTz);
        if (r.error) item.error = r.error;
        else item.segments = r.segments;
        items.push(item);
      });
    });

    return {
      items: items, detectedTz: textTz, detectedMode: textMode || 'available',
      effectiveTz: tzKey, effectiveMode: mode, warnings: warnings
    };
  }

  var API = {
    parse: parse, detectTzInText: detectTzInText, detectModeInText: detectModeInText,
    extractTimePairs: extractTimePairs, toTeacherSegments: toTeacherSegments
  };
  global.TextParse = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
