/**
 * Convert Japan Standard Time and Discord timestamps without using the host time zone.
 * MIT License. Exposed as window.TokiTag in a browser and as a CommonJS module in Node.
 */
(function (root, makeLibrary) {
  'use strict';
  const library = makeLibrary();
  if (typeof module === 'object' && module.exports) module.exports = library;
  else root.TokiTag = library;
})(globalThis, function () {
  'use strict';

  const JST = 9 * 3600;
  const last = Date.UTC(2101, 0, 1) / 1000 - JST - 1;
  const styles = Object.freeze(['F', 'f', 's', 'S', 'D', 'd', 't', 'T', 'R']);
  const pad = n => String(n).padStart(2, '0');

  function validate(seconds) {
    if (!Number.isSafeInteger(seconds) || seconds < 0 || seconds > last) {
      throw new RangeError('日本時間の1970年1月1日 09:00 から2100年12月31日までを指定してください。');
    }
    return seconds;
  }

  function toJst(seconds) {
    const date = new Date((validate(seconds) + JST) * 1000);
    const iso = date.toISOString();
    return { date: iso.slice(0, 10), time: iso.slice(11, 19) };
  }

  function fromJst(date, time) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        typeof time !== 'string' || !/^\d{2}:\d{2}(:\d{2})?$/.test(time)) {
      throw new RangeError('日付と時刻を両方入力してください。');
    }
    const [year, month, day] = date.split('-').map(Number);
    const [hour, minute, second = 0] = time.split(':').map(Number);
    const seconds = Date.UTC(year, month - 1, day, hour, minute, second) / 1000 - JST;
    // Date.UTC silently carries an out-of-range day or time into the next month or day.
    const check = toJst(seconds);
    if (check.date !== date || check.time !== (time.length === 5 ? time + ':00' : time)) {
      throw new RangeError('日付と時刻が正しいか確認してください。');
    }
    return seconds;
  }

  function tag(seconds, style = 'f') {
    if (!styles.includes(style)) throw new RangeError('未対応の表示形式です。');
    return '<t:' + validate(seconds) + ':' + style + '>';
  }

  function announcement(seconds) {
    return tag(seconds, 'F') + ' (' + tag(seconds, 'R') + ')';
  }

  function parse(input) {
    if (typeof input !== 'string') throw new TypeError('読み込む文字列を指定してください。');
    const s = input.trim();
    const pair = /^<t:(\d{1,10}):F> \(<t:\1:R>\)$/.exec(s);
    if (pair) return { seconds: validate(Number(pair[1])), style: 'pair' };
    if (/^\d{1,10}$/.test(s)) return { seconds: validate(Number(s)), style: 'f' };
    const single = /^<t:(\d{1,10})(?::([A-Za-z]))?>$/.exec(s);
    if (single && (!single[2] || styles.includes(single[2]))) {
      return { seconds: validate(Number(single[1])), style: single[2] || 'f' };
    }
    throw new RangeError('Discordの日時タグまたはUnix秒を入力してください。ミリ秒は使えません。');
  }

  // A Japanese approximation. Discord determines the final phrasing on each device.
  function relative(seconds, now = Math.floor(Date.now() / 1000)) {
    if (!Number.isSafeInteger(now)) throw new TypeError('現在時刻をUnix秒で指定してください。');
    const difference = validate(seconds) - now;
    const size = Math.abs(difference);
    if (!size) return 'たった今';
    const units = [[31536000, '年'], [2592000, 'か月'], [86400, '日'],
      [3600, '時間'], [60, '分'], [1, '秒']];
    const [unit, suffix] = units.find(([unit]) => size >= unit);
    return Math.floor(size / unit) + suffix + (difference > 0 ? '後' : '前');
  }

  function preview(seconds, style, zone = 'Asia/Tokyo', now) {
    const instant = new Date(validate(seconds) * 1000);
    if (style === 'R') return relative(seconds, now);
    if (!styles.includes(style)) throw new RangeError('未対応の表示形式です。');
    const fields = new Intl.DateTimeFormat('ja-JP', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric',
      day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit'
    }).formatToParts(instant);
    const p = Object.fromEntries(fields.map(({type, value}) => [type, value]));
    const shortDate = p.year + '/' + pad(p.month) + '/' + pad(p.day);
    const longDate = p.year + '年' + Number(p.month) + '月' + Number(p.day) + '日';
    const time = pad(p.hour) + ':' + pad(p.minute);
    const precise = time + ':' + pad(p.second);
    return {
      t: time, T: precise, d: shortDate, D: longDate,
      f: longDate + ' ' + time, F: longDate + '（' + p.weekday + '）' + time,
      s: shortDate + ' ' + time, S: shortDate + ' ' + precise
    }[style];
  }

  return Object.freeze({ styles, toJst, fromJst, tag, announcement, parse, relative, preview });
});
