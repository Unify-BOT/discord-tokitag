'use strict';

const get = id => document.getElementById(id);
const fields = [get('date'), get('time')];
const now = () => Math.floor(Date.now() / 1000);
const names = {
  F: '曜日つき日時', f: '年月日と時刻', s: '短い日時', S: '秒つき日時',
  D: '年月日', d: '短い日付', t: '時刻', T: '秒つき時刻', R: '残り時間・経過時間'
};
let eventTime;
let resetStatus;
function status(text) {
  clearTimeout(resetStatus);
  get('status').textContent = text;
  resetStatus = setTimeout(() => { get('status').textContent = ''; }, 1800);
}

async function copy(text) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    status('コピーしました');
  } catch {
    get('selection').value = text;
    get('manual').showModal();
    get('selection').select();
  }
}

const rows = TokiTag.styles.map(style => {
  const row = document.createElement('div');
  row.className = 'item';
  row.innerHTML = '<strong></strong><span></span><code></code>' +
    '<button><svg aria-hidden="true" class="icon"><use href="#copy"/></svg><span>コピー</span></button>';
  const [name, example, code, button] = row.children;
  name.textContent = names[style];
  button.setAttribute('aria-label', names[style] + 'をコピー');
  button.addEventListener('click', () => copy(code.textContent));
  get('list').append(row);
  return { style, example, code, button };
});

function refreshRelative() {
  if (eventTime === null) return;
  const label = TokiTag.relative(eventTime);
  get('relative').textContent = label;
  rows.find(row => row.style === 'R').example.textContent = label;
}

function render() {
  const city = get('city');
  get('viewZone').textContent = city.selectedOptions[0].text + 'での表示例';
  try {
    eventTime = TokiTag.fromJst(fields[0].value, fields[1].value);
    get('invalid').textContent = '';
  } catch (error) {
    get('invalid').textContent = error.message;
    eventTime = null;
  }
  const valid = eventTime !== null;
  get('full').textContent = valid ? TokiTag.preview(eventTime, 'F', city.value) : '—';
  get('relative').textContent = valid ? TokiTag.relative(eventTime) : '';
  get('combined').textContent = valid ? TokiTag.announcement(eventTime) : '';
  get('copyAll').disabled = !valid;
  for (const row of rows) {
    row.example.textContent = valid ? TokiTag.preview(eventTime, row.style, city.value) : '—';
    row.code.textContent = valid ? TokiTag.tag(eventTime, row.style) : '';
    row.button.disabled = !valid;
  }
}

function setTime(seconds) {
  const { date, time } = TokiTag.toJst(seconds);
  fields[0].value = date;
  fields[1].value = time;
  render();
}

fields.forEach(field => field.addEventListener('input', render));
get('city').addEventListener('change', render);
get('copyAll').addEventListener('click', () => copy(get('combined').textContent));
for (const button of document.querySelectorAll('[data-add]')) {
  button.addEventListener('click', () => setTime(now() + Number(button.dataset.add)));
}
for (const button of document.querySelectorAll('[data-day]')) {
  button.addEventListener('click', () => {
    const day = TokiTag.toJst(now() + Number(button.dataset.day) * 86400).date;
    setTime(TokiTag.fromJst(day, '21:00'));
  });
}

get('help').addEventListener('click', () => get('guide').showModal());
get('import').addEventListener('click', () => {
  get('parseError').textContent = '';
  get('raw').value = '';
  get('reader').showModal();
});
get('cancel').addEventListener('click', () => get('reader').close());
get('parse').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const parsed = TokiTag.parse(get('raw').value);
    setTime(parsed.seconds);
    get('reader').close();
    status('日本時間に変換しました');
  } catch (error) {
    get('parseError').textContent = error.message;
  }
});

setTime((Math.floor(now() / 3600) + 1) * 3600);
setInterval(refreshRelative, 1000);
