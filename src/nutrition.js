// 固定、可版本化營養表（每 100g）。AI／Mock 只可提供 foodId + 克數，營養數字一律由此表計算。
// 數值為原型用途之概約值，非官方食物成分表；正式版須由營養師審核後升版。
export const NUTRITION_VERSION = '2026.12.1-proto';

// tags: oil=烹調用油不確定, sauce=醬汁不確定, sugar=飲品糖量不確定; extra=只作補充項（不會被辨識出）
export const FOODS = [
  { id: 'rice', name: '白飯', kcal: 130, p: 2.7, c: 28, f: 0.3, defaultG: 200, tags: [] },
  { id: 'friedrice', name: '炒飯', kcal: 163, p: 4.5, c: 24, f: 5.5, defaultG: 250, tags: ['oil'] },
  { id: 'noodlesoup', name: '湯麵', kcal: 110, p: 4, c: 20, f: 1.5, defaultG: 300, tags: [] },
  { id: 'friednoodle', name: '炒麵', kcal: 175, p: 5, c: 25, f: 6, defaultG: 250, tags: ['oil'] },
  { id: 'charsiu', name: '叉燒', kcal: 235, p: 20, c: 10, f: 13, defaultG: 80, tags: ['sauce'] },
  { id: 'friedchicken', name: '炸雞扒', kcal: 260, p: 18, c: 12, f: 15, defaultG: 120, tags: ['oil'] },
  { id: 'friedegg', name: '煎蛋', kcal: 196, p: 13.6, c: 0.8, f: 15, defaultG: 50, tags: ['oil'] },
  { id: 'veg', name: '炒青菜', kcal: 45, p: 2, c: 4, f: 2.5, defaultG: 100, tags: ['oil'] },
  { id: 'broccoli', name: '西蘭花（白灼）', kcal: 35, p: 2.8, c: 7, f: 0.4, defaultG: 80, tags: [] },
  { id: 'bread', name: '白麵包', kcal: 265, p: 9, c: 49, f: 3.2, defaultG: 60, tags: [] },
  { id: 'curry', name: '咖喱雞', kcal: 140, p: 10, c: 6, f: 8, defaultG: 150, tags: ['sauce'] },
  { id: 'fish', name: '蒸魚柳', kcal: 110, p: 22, c: 0, f: 2, defaultG: 100, tags: [] },
  { id: 'fries', name: '薯條', kcal: 312, p: 3.4, c: 41, f: 15, defaultG: 100, tags: ['oil'] },
  { id: 'burger', name: '漢堡', kcal: 250, p: 13, c: 30, f: 9, defaultG: 150, tags: [] },
  { id: 'milktea', name: '奶茶', kcal: 50, p: 1.5, c: 8, f: 1.5, defaultG: 250, tags: ['sugar'] },
  { id: 'lemontea', name: '檸檬茶', kcal: 40, p: 0, c: 10, f: 0, defaultG: 300, tags: ['sugar'] },
  { id: 'milk', name: '牛奶', kcal: 62, p: 3.3, c: 4.8, f: 3.3, defaultG: 250, tags: [] },
  { id: 'apple', name: '蘋果', kcal: 52, p: 0.3, c: 14, f: 0.2, defaultG: 150, tags: [] },
  { id: 'banana', name: '香蕉', kcal: 89, p: 1.1, c: 23, f: 0.3, defaultG: 120, tags: [] },
  { id: 'oil', name: '食油（額外）', kcal: 884, p: 0, c: 0, f: 100, defaultG: 8, tags: ['extra'] },
  { id: 'sugar', name: '砂糖（額外）', kcal: 387, p: 0, c: 100, f: 0, defaultG: 8, tags: ['extra'] },
  { id: 'sauce', name: '醬汁（額外）', kcal: 120, p: 1.5, c: 18, f: 5, defaultG: 20, tags: ['extra'] },
];
