import { FOODS, NUTRITION_VERSION } from './nutrition.js';

const byId = Object.fromEntries(FOODS.map((f) => [f.id, f]));
export const foodById = (id) => byId[id];
export const round1 = (n) => Math.round(n * 10) / 10;
const clone = (x) => JSON.parse(JSON.stringify(x));

export function itemNutrition(item, grams = item.grams) {
  const f = byId[item.foodId];
  if (!f) throw new Error('UNKNOWN_FOOD ' + item.foodId);
  const k = grams / 100;
  return { kcal: f.kcal * k, p: f.p * k, c: f.c * k, f: f.f * k };
}

export function totalsOf(items) {
  const t = { kcal: 0, p: 0, c: 0, f: 0, kcalMin: 0, kcalMax: 0 };
  for (const it of items) {
    const n = itemNutrition(it);
    t.kcal += n.kcal; t.p += n.p; t.c += n.c; t.f += n.f;
    t.kcalMin += itemNutrition(it, it.minG ?? it.grams).kcal;
    t.kcalMax += itemNutrition(it, it.maxG ?? it.grams).kcal;
  }
  for (const k of Object.keys(t)) t[k] = round1(t[k]);
  return t;
}
export const mealTotals = (meal) => totalsOf(meal.items);

export function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function dayTotals(meals, ts) {
  const k = dayKey(ts);
  return totalsOf(meals.filter((m) => dayKey(m.createdAt) === k).flatMap((m) => m.items));
}

export function buildMeal({ hash, result, now }) {
  const items = result.items.map((i) => ({ foodId: i.foodId, grams: i.grams, minG: i.minG, maxG: i.maxG, source: 'estimate' }));
  return {
    id: 'meal_' + hash, hash, createdAt: now, model: result.model, synthetic: !!result.synthetic,
    nutritionVersion: NUTRITION_VERSION,
    original: clone(items), items: clone(items),
    questions: clone(result.questions || []).slice(0, 2), answers: {},
    revisions: [{ rev: 0, at: now, note: '原始估計', items: clone(items) }],
  };
}

function revise(meal, items, note, now) {
  return { ...meal, items, revisions: [...meal.revisions, { rev: meal.revisions.length, at: now, note, items: clone(items) }] };
}
const userItem = (foodId, grams) => ({ foodId, grams, minG: grams, maxG: grams, source: 'user' });

export function editGrams(meal, idx, grams, now = Date.now()) {
  const g = Math.max(0, Number(grams) || 0);
  const items = clone(meal.items);
  items[idx] = { ...items[idx], grams: g, minG: g, maxG: g, source: 'user' };
  return revise(meal, items, `改克數：${byId[items[idx].foodId].name} ${g}g`, now);
}
export function changeFood(meal, idx, foodId, now = Date.now()) {
  const items = clone(meal.items);
  items[idx] = userItem(foodId, items[idx].grams);
  return revise(meal, items, `改食物：${byId[foodId].name}`, now);
}
export function addItem(meal, foodId, grams, now = Date.now()) {
  const g = grams ?? byId[foodId].defaultG;
  return revise(meal, [...clone(meal.items), userItem(foodId, g)], `加項目：${byId[foodId].name} ${g}g`, now);
}
export function removeItem(meal, idx, now = Date.now()) {
  const items = clone(meal.items);
  const [gone] = items.splice(idx, 1);
  return revise(meal, items, `刪項目：${byId[gone.foodId].name}`, now);
}
export function pendingQuestions(meal) {
  return meal.questions.filter((q) => !(q.id in meal.answers)).slice(0, 2);
}
export function applyAnswer(meal, qid, optIdx, now = Date.now()) {
  const q = meal.questions.find((x) => x.id === qid);
  if (!q || qid in meal.answers) return meal;
  const opt = q.options[optIdx];
  let items = clone(meal.items);
  if (opt.addFood) items.push({ foodId: opt.addFood.foodId, grams: opt.addFood.grams, minG: opt.addFood.grams, maxG: opt.addFood.grams, source: 'answer' });
  if (opt.scale != null) items = items.map((i) => i.source === 'answer' ? i : ({ ...i, grams: round1(i.grams * opt.scale), minG: round1(i.minG * opt.scale), maxG: round1(i.maxG * opt.scale) }));
  const m = revise(meal, items, `回答「${q.text}」→ ${opt.label}`, now);
  return { ...m, answers: { ...meal.answers, [qid]: optIdx } };
}
