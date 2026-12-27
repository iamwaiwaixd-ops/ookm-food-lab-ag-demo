import { createPipeline } from './pipeline.js';
import { idbStore } from './store.js';
import { MockProvider } from './provider.js';
import { FOODS, NUTRITION_VERSION } from './nutrition.js';
import { foodById, mealTotals, totalsOf as mealTotalsOf, dayKey, dayTotals, itemNutrition, editGrams, changeFood, addItem, removeItem, applyAnswer, pendingQuestions } from './core.js';
import { isJpeg } from './exif.js';

const $ = (s) => document.querySelector(s);
const provider = new MockProvider();
let simOffline = false;
const online = () => navigator.onLine && !simOffline;
const pipeline = createPipeline({ store: idbStore(), provider, isOnline: online, onChange: () => render() });
const urls = new Map();
const photoUrl = (job) => { if (!urls.has(job.hash)) urls.set(job.hash, URL.createObjectURL(new Blob([job.bytes], { type: 'image/jpeg' }))); return urls.get(job.hash); };
const fmt = (n) => Math.round(n);
const t = (ts) => ts ? new Date(ts).toLocaleTimeString('zh-HK', { hour12: false }) : '—';
const foodOpts = (sel) => FOODS.map((f) => `<option value="${f.id}" ${f.id === sel ? 'selected' : ''}>${f.name}</option>`).join('');
const STATUS = { queued: '待處理', processing: '處理緊…', failed: '失敗', done: '完成' };

// 任何格式 → JPEG bytes（非 JPEG 用 canvas 重新編碼，順帶丟棄所有 metadata）
async function toJpegBytes(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (isJpeg(buf)) return buf;
  const bmp = await createImageBitmap(file);
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  c.getContext('2d').drawImage(bmp, 0, 0);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
  return new Uint8Array(await blob.arrayBuffer());
}
function toast(msg) { const e = $('#toast'); e.textContent = msg; e.hidden = !msg; if (msg) setTimeout(() => { e.hidden = true; }, 4000); }

async function handleFiles(files) {
  for (const f of files) {
    try {
      const r = await pipeline.enqueue(await toJpegBytes(f));
      if (r.status === 'duplicate') toast('呢張相已經處理過／排緊隊，唔會重複分析或扣費');
      if (r.status === 'restored') toast('呢張相之前分析過，已還原結果（冇再扣費）');
    } catch (e) { toast('讀取相片失敗：' + e.message); }
  }
}
$('#cam').addEventListener('change', (e) => { handleFiles([...e.target.files]); e.target.value = ''; });
$('#pick').addEventListener('change', (e) => { handleFiles([...e.target.files]); e.target.value = ''; });
$('#simOffline').addEventListener('change', (e) => { simOffline = e.target.checked; render(); if (online()) pipeline.processQueue(); });
$('#simFail').addEventListener('change', (e) => { provider.failNext = e.target.checked ? 1 : 0; });
window.addEventListener('online', () => { render(); pipeline.processQueue(); });
window.addEventListener('offline', render);

async function demoJpeg(seed) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 240;
  const g = c.getContext('2d'); const h = seed === 'A' ? 24 : 215;
  g.fillStyle = `hsl(${h} 80% 60%)`; g.fillRect(0, 0, 320, 240);
  g.fillStyle = '#fff'; g.font = '28px sans-serif'; g.fillText('合成示範相 ' + seed, 40, 125);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
  return new Uint8Array(await blob.arrayBuffer());
}

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const { act, id, idx, q, opt } = el.dataset;
  if (act === 'demo') { const r = await pipeline.enqueue(await demoJpeg(el.dataset.seed)); if (r.status !== 'queued') toast(r.status === 'restored' ? '同相已分析過，已還原（冇再扣費）' : '同一張相，唔會重複分析'); }
  else if (act === 'retry') pipeline.retry(id);
  else if (act === 'del') { if (confirm('刪除呢餐？')) pipeline.deleteMeal(id); }
  else if (act === 'clearMeals') { if (confirm('清除全部餐點？')) pipeline.clearMeals(); }
  else if (act === 'rm') pipeline.updateMeal(id, (m) => removeItem(m, +idx));
  else if (act === 'add') { const v = el.parentElement.querySelector('select').value; pipeline.updateMeal(id, (m) => addItem(m, v)); }
  else if (act === 'ans') pipeline.updateMeal(id, (m) => applyAnswer(m, q, +opt));
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-chg]'); if (!el) return;
  const { chg, id, idx } = el.dataset;
  if (chg === 'grams') pipeline.updateMeal(id, (m) => editGrams(m, +idx, el.value));
  if (chg === 'food') pipeline.updateMeal(id, (m) => changeFood(m, +idx, el.value));
});

function mealHtml(m, job) {
  const tot = mealTotals(m);
  const changed = m.revisions.length > 1;
  const items = m.items.map((it, i) => {
    const n = itemNutrition(it);
    const range = it.source === 'estimate' ? `估計 ${it.minG}–${it.maxG}g` : it.source === 'answer' ? '根據你嘅回答' : '你已修改';
    return `<div class="item">
      <select data-chg="food" data-id="${m.id}" data-idx="${i}">${foodOpts(it.foodId)}</select>
      <input type="number" inputmode="decimal" min="0" step="5" value="${it.grams}" data-chg="grams" data-id="${m.id}" data-idx="${i}" aria-label="克數">
      <button class="btn small" data-act="rm" data-id="${m.id}" data-idx="${i}" aria-label="刪除項目">✕</button>
      <div class="sub">${range}｜${fmt(n.kcal)} kcal・蛋白 ${n.p.toFixed(1)}・碳水 ${n.c.toFixed(1)}・脂肪 ${n.f.toFixed(1)}</div></div>`;
  }).join('');
  const qs = pendingQuestions(m).map((q) => `<div class="q">${q.text}<div class="opts">${q.options.map((o, k) => `<button class="btn small" data-act="ans" data-id="${m.id}" data-q="${q.id}" data-opt="${k}">${o.label}</button>`).join('')}</div></div>`).join('');
  const orig = mealTotalsOf(m.original);
  const revs = m.revisions.map((r) => `<div class="run">v${r.rev}｜${t(r.at)}｜${r.note}｜${fmt(mealTotalsOf(r.items).kcal)} kcal</div>`).join('');
  return `<article class="card">
    <div class="meal-head">${job ? `<img src="${photoUrl(job)}" alt="餐點相片">` : ''}
      <div>${t(m.createdAt)}｜<span class="muted">${m.synthetic ? '合成模擬｜零 API（非真實認相）' : m.model}</span></div>
      <button class="btn small" data-act="del" data-id="${m.id}">刪除</button></div>
    ${items || '<p class="muted">冇項目</p>'}
    <div class="add"><select>${foodOpts()}</select><button class="btn small" data-act="add" data-id="${m.id}">＋加</button></div>
    ${qs}
    <div class="total"><span class="kc">${fmt(tot.kcal)} kcal</span> <span class="muted">（範圍 ${fmt(tot.kcalMin)}–${fmt(tot.kcalMax)}）</span>
      <div class="macros"><span>蛋白質 ${tot.p.toFixed(1)}g</span><span>碳水 ${tot.c.toFixed(1)}g</span><span>脂肪 ${tot.f.toFixed(1)}g</span></div></div>
    <details><summary>原始估計與修訂版本（${m.revisions.length}）</summary>
      <p class="muted">原始估計：${m.original.map((i) => `${foodById(i.foodId).name} ${i.grams}g`).join('、')}｜${fmt(orig.kcal)} kcal${changed ? '｜目前已修訂' : ''}</p>${revs}</details>
  </article>`;
}
const formatExif = (exif) => {
  const keys = Object.keys(exif || {});
  if (!keys.length) return '已清除私隱 EXIF';
  const labels = { focalLengthMm: '焦距(mm)', focalLength35mm: '等效焦距(mm)', fNumber: '光圈', iso: 'ISO', exposureTime: '曝光(s)' };
  return '只留 ' + keys.map((k) => `${labels[k] || k}:${exif[k]}`).join(' ');
};

let rendering = false;
let renderQueued = false;
async function render() {
  if (rendering) { renderQueued = true; return; }
  rendering = true;
  try {
    do {
      renderQueued = false;
      const { jobs, meals, quota } = await pipeline.snapshot();
      $('#net').hidden = online();
      $('#simFail').checked = provider.failNext > 0;
      $('#nv').textContent = NUTRITION_VERSION;
      const nowTs = Date.now();
      const todayKey = dayKey(nowTs);
      const todayMeals = meals.filter((m) => dayKey(m.createdAt) === todayKey);
      const td = dayTotals(meals, nowTs);
      $('#today').innerHTML = `今日總量（${todayMeals.length ? '' : '未有記錄；'}${todayMeals.length} 餐）<div class="big-n">${fmt(td.kcal)} kcal</div>
        <div class="macros"><span>蛋白質 ${td.p.toFixed(1)}g</span><span>碳水 ${td.c.toFixed(1)}g</span><span>脂肪 ${td.f.toFixed(1)}g</span></div>
        <div class="muted">合成配額（非真實）：剩 ${quota.limit - quota.used} / ${quota.limit}</div>`;
      const jobBy = Object.fromEntries(jobs.map((j) => [j.hash, j]));
      $('#jobs').innerHTML = jobs.filter((j) => j.status !== 'done').map((j) => {
        const last = j.runs[j.runs.length - 1];
        const label = j.status === 'queued' && !online() ? '離線，已存本機，上線後自動處理' : STATUS[j.status];
        return `<div class="card job"><img src="${photoUrl(j)}" alt=""><div>${label}（第 ${j.attempts} 次嘗試）
          ${j.status === 'failed' ? `<div class="err">失敗原因：${last.error.message}（${last.error.code}）</div><div class="muted">唔會重複建立餐點；重試只會分析呢張相一次</div>` : ''}</div>
          ${j.status === 'failed' ? `<button class="btn primary small" data-act="retry" data-id="${j.hash}">重試</button>` : ''}</div>`;
      }).join('');
      $('#meals').innerHTML = meals.map((m) => mealHtml(m, jobBy[m.hash])).join('') || '<p class="muted" style="text-align:center">影一張相就會自動出結果</p>';
      $('#log').innerHTML = jobs.flatMap((j) => j.runs.map((r) => ({ j, r }))).sort((a, b) => b.r.startedAt - a.r.startedAt).map(({ j, r }) =>
        `<div class="run">相 ${j.hash.slice(0, 8)}｜第 ${r.n} 次｜模型 ${r.model}｜${t(r.startedAt)} → ${t(r.finishedAt)}｜配額 ${r.quotaBefore} → ${r.quotaAfter ?? '…'}｜EXIF：${formatExif(j.exif)}｜${r.error ? `<span class="err">失敗：${r.error.message}</span>` : r.finishedAt ? '成功' : '進行中'}</div>`).join('') || '<p class="muted">未有記錄</p>';
    } while (renderQueued);
  } finally { rendering = false; }
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
pipeline.init();
render();
