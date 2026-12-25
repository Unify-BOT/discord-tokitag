'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { fromJst, toJst, tag, parse, styles, preview, relative, announcement } = require('./tokitag.js');

test('UTC epoch and Japan midnight', () => {
  assert.equal(fromJst('1970-01-01', '09:00'), 0);
  assert.equal(fromJst('2027-01-01', '00:00'), 1798729200);
  assert.deepEqual(toJst(1798729200), { date: '2027-01-01', time: '00:00:00' });
});
test('round trips, including a leap day and the last supported second', () => {
  for (const date of ['2000-02-29', '2028-02-29', '2100-12-31']) {
    assert.deepEqual(toJst(fromJst(date, '23:59:59')), { date, time: '23:59:59' });
  }
});
test('rejects impossible days and times instead of silently rolling over', () => {
  for (const date of ['2027-02-29', '2100-02-29', '2024-04-31', '2026-00-09', '']) {
    assert.throws(() => fromJst(date, '10:15'), RangeError);
  }
  for (const time of ['12:60', '12:30:60', '24:00', '9:7', '']) {
    assert.throws(() => fromJst('2027-04-30', time), RangeError);
  }
});
test('rejects out-of-range, non-integer and millisecond values', () => {
  for (const n of [-1, NaN, Infinity, 1.2, 1798729200000, '123', null]) {
    assert.throws(() => tag(n), RangeError);
  }
  assert.throws(() => fromJst('2101-01-01', '00:00'));
});
test('nine styles and announcement round trips', () => {
  assert.equal(new Set(styles).size, 9);
  for (const style of styles) {
    const s = tag(1798729200, style);
    assert.equal(s, '<t:1798729200:' + style + '>');
    assert.deepEqual(parse(s), { seconds: 1798729200, style });
    assert.ok(preview(1798729200, style));
  }
  assert.equal(announcement(60), '<t:60:F> (<t:60:R>)');
  assert.deepEqual(parse(announcement(60)), { seconds: 60, style: 'pair' });
  assert.equal(parse(' <t:0> ').style, 'f');
  assert.equal(parse('1798729200').seconds, 1798729200);
});
test('malformed tags and mismatched timestamps cannot be imported', () => {
  for (const bad of ['<t:42:x>', '<t:1:F> (<t:2:R>)', 'x<t:23>', '<t:12:>', '1.1', '1798729200000', '']) {
    assert.throws(() => parse(bad));
  }
  assert.throws(() => tag(0, 'x'));
});
test('date rollover and DST-aware preview', () => {
  assert.equal(preview(1798729200, 'S'), '2027/01/01 00:00:00');
  assert.equal(preview(1798729200, 'S', 'America/Los_Angeles'), '2026/12/31 07:00:00');
  assert.equal(preview(fromJst('2026-07-01', '12:30'), 't', 'Europe/London'), '04:30');
  assert.equal(preview(fromJst('2026-01-01', '12:30'), 't', 'Europe/London'), '03:30');
});
test('relative time uses a caller-supplied clock', () => {
  assert.equal(relative(30, 30), 'たった今');
  assert.equal(relative(60, 120), '1分前');
  assert.equal(relative(3720, 120), '1時間後');
});
