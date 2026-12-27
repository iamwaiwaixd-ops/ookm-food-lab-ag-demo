// Provider interface（日後接 Manus 內建 AI 用）：
//   analyze({ hash, bytes, exif }) => Promise<{
//     model: string, synthetic: boolean,
//     items: [{ foodId, grams, minG, maxG }],      // 只准回傳 foodId + 克數，唔准回傳營養數字
//     questions: [{ id, text, options:[{label, addFood?:{foodId,grams}, scale?:number}] }]  // 最多 2 條
//   }>
// 失敗請 throw ProviderError(code, message)。
import { FOODS } from './nutrition.js';

export class ProviderError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const MEAL_FOODS = FOODS.filter((f) => !f.tags.includes('extra'));

/** 合成模擬：由相片 hash 決定性地「生成」食物，完全唔睇相、唔連網、零 API。 */
export class MockProvider {
  id = 'mock-synthetic-v1';
  synthetic = true;
  failNext = 0; // 測試用：令下 N 次失敗
  async analyze({ hash }) {
    if (this.failNext > 0) { this.failNext--; throw new ProviderError('MOCK_FAILURE', '合成模擬：刻意失敗（測試用）'); }
    const r = rng(parseInt(hash.slice(0, 8), 16));
    const n = 2 + Math.floor(r() * 3);
    const pool = [...MEAL_FOODS];
    const picked = [];
    while (picked.length < n && pool.length) picked.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    const items = picked.map((f) => {
      const g = Math.round((f.defaultG * (0.7 + r() * 0.6)) / 5) * 5;
      return { foodId: f.id, grams: g, minG: Math.round(g * 0.75), maxG: Math.round(g * 1.25) };
    });
    const qs = [];
    const has = (t) => picked.some((f) => f.tags.includes(t));
    if (has('oil')) qs.push({ id: 'oil', text: '呢餐用油幾多？', options: [
      { label: '少油', addFood: { foodId: 'oil', grams: 3 } }, { label: '一般', addFood: { foodId: 'oil', grams: 8 } }, { label: '多油', addFood: { foodId: 'oil', grams: 15 } }] });
    if (has('sugar')) qs.push({ id: 'sugar', text: '飲品落咗幾多糖？', options: [
      { label: '無糖', addFood: { foodId: 'sugar', grams: 0 } }, { label: '少糖', addFood: { foodId: 'sugar', grams: 5 } }, { label: '正常', addFood: { foodId: 'sugar', grams: 12 } }] });
    if (has('sauce') && qs.length < 2) qs.push({ id: 'sauce', text: '有冇淋醬汁／汁料？', options: [
      { label: '冇', addFood: { foodId: 'sauce', grams: 0 } }, { label: '少少', addFood: { foodId: 'sauce', grams: 20 } }, { label: '好多', addFood: { foodId: 'sauce', grams: 50 } }] });
    if (qs.length < 2 && items.reduce((s, i) => s + i.grams, 0) > 450) qs.push({ id: 'leftover', text: '食剩幾多？', options: [
      { label: '食晒', scale: 1 }, { label: '食咗一半', scale: 0.5 }, { label: '只食少少', scale: 0.25 }] });
    return { model: this.id, synthetic: true, items, questions: qs.slice(0, 2) };
  }
}

/** 預留：Manus 內建 AI。今次刻意唔實作、唔呼叫任何網絡。 */
export class ManusProvider {
  id = 'manus-builtin-ai (未接駁)';
  synthetic = false;
  async analyze() { throw new ProviderError('NOT_CONFIGURED', 'Manus provider 尚未接駁（本原型不呼叫任何 API）'); }
}
