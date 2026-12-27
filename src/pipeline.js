import { sanitizeJpeg } from './exif.js';
import { buildMeal } from './core.js';
import { foodById } from './core.js';

export async function sha256Hex(bytes) {
  const d = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function createPipeline({ store, provider, now = () => Date.now(), isOnline = () => true, onChange = () => {} }) {
  let running = false;
  const emit = () => onChange();
  const getQuota = async () => (await store.get('meta', 'quota')) || { limit: 100, used: 0, synthetic: true };

  async function init() { // 中途關頁：processing 改返 queued
    for (const j of await store.all('jobs')) if (j.status === 'processing') { j.status = 'queued'; await store.put('jobs', j.hash, j); }
    emit();
    return processQueue();
  }

  /** bytes 必須係 JPEG（App 層會將其他格式轉 JPEG）。 */
  async function enqueue(rawBytes) {
    const { bytes, exif } = sanitizeJpeg(rawBytes); // 先清私隱，原始 bytes 永不落地
    const hash = await sha256Hex(bytes);
    const job = await store.get('jobs', hash);
    if (job) {
      const meal = await store.get('meals', 'meal_' + hash);
      const led = await store.get('ledger', hash);
      if (!meal && led && job.status === 'done') { // 已刪除嘅餐，同一張相：由 ledger 還原，唔再分析、唔再扣
        await store.put('meals', 'meal_' + hash, buildMeal({ hash, result: led.result, now: now() }));
        emit(); return { status: 'restored', hash };
      }
      emit(); return { status: 'duplicate', hash };
    }
    await store.put('jobs', hash, { hash, status: 'queued', attempts: 0, createdAt: now(), bytes, exif, runs: [] });
    emit();
    await processQueue();
    return { status: 'queued', hash };
  }

  async function processQueue() {
    if (running || !isOnline()) return;
    running = true;
    try {
      for (;;) {
        const next = (await store.all('jobs')).filter((j) => j.status === 'queued').sort((a, b) => a.createdAt - b.createdAt)[0];
        if (!next) break;
        await processJob(next);
      }
    } finally { running = false; emit(); }
  }

  async function processJob(job) {
    const quota = await getQuota();
    const run = { n: job.attempts + 1, model: provider.id, startedAt: now(), finishedAt: null, quotaBefore: quota.limit - quota.used, quotaAfter: null, error: null };
    job.attempts++; job.status = 'processing'; job.runs.push(run);
    await store.put('jobs', job.hash, job); emit();
    try {
      const result = await provider.analyze({ hash: job.hash, bytes: job.bytes, exif: job.exif });
      for (const i of result.items) if (!foodById(i.foodId)) throw Object.assign(new Error('provider 回傳未知食物 ' + i.foodId), { code: 'UNKNOWN_FOOD' });
      const led = await store.get('ledger', job.hash);
      if (!led) { quota.used++; await store.put('meta', 'quota', quota); await store.put('ledger', job.hash, { result, at: now() }); }
      if (!(await store.get('meals', 'meal_' + job.hash))) await store.put('meals', 'meal_' + job.hash, buildMeal({ hash: job.hash, result, now: now() }));
      job.status = 'done'; run.quotaAfter = quota.limit - quota.used;
    } catch (e) {
      job.status = 'failed'; run.error = { code: e.code || 'ERROR', message: e.message }; run.quotaAfter = quota.limit - quota.used;
    }
    run.finishedAt = now();
    await store.put('jobs', job.hash, job); emit();
  }

  async function retry(hash) {
    const j = await store.get('jobs', hash);
    if (j && j.status === 'failed') { j.status = 'queued'; await store.put('jobs', hash, j); emit(); await processQueue(); }
  }
  async function updateMeal(id, fn) {
    const m = await store.get('meals', id);
    if (m) { await store.put('meals', id, fn(m)); emit(); }
  }
  async function deleteMeal(id) { await store.del('meals', id); emit(); }
  async function clearMeals() { for (const m of await store.all('meals')) await store.del('meals', m.id); emit(); }
  async function snapshot() {
    return {
      jobs: (await store.all('jobs')).sort((a, b) => b.createdAt - a.createdAt),
      meals: (await store.all('meals')).sort((a, b) => b.createdAt - a.createdAt),
      quota: await getQuota(),
    };
  }
  return { init, enqueue, processQueue, retry, updateMeal, deleteMeal, clearMeals, snapshot };
}
