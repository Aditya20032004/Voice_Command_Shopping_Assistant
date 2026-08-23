const fs = require('fs/promises')
const path = require('path')

const OUTPUT_PATH = path.join(process.cwd(), 'data', 'seasonal-items.json')
const SOURCE_URLS = [
  'https://world.openfoodfacts.org/category/fresh-fruits.json',
  'https://world.openfoodfacts.org/category/fresh-vegetables.json',
]

const fallbackItems = [
  { name: 'Mango', category: 'produce', months: [4, 5, 6, 7], note: 'peak season', stock: 1 },
  { name: 'Banana', category: 'produce', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'year-round staple', stock: 12 },
  { name: 'Apple', category: 'produce', months: [8, 9, 10, 11], note: 'best late summer to fall', stock: 3 },
  { name: 'Orange', category: 'produce', months: [11, 12, 1, 2, 3], note: 'winter citrus', stock: 0 },
  { name: 'Strawberry', category: 'produce', months: [2, 3, 4, 5], note: 'spring favorite', stock: 2 },
  { name: 'Grapes', category: 'produce', months: [7, 8, 9, 10], note: 'late summer harvest', stock: 4 },
  { name: 'Tomato', category: 'produce', months: [6, 7, 8, 9], note: 'summer produce', stock: 5 },
  { name: 'Cucumber', category: 'produce', months: [5, 6, 7, 8, 9], note: 'warm-weather crop', stock: 3 },
  { name: 'Carrot', category: 'produce', months: [1, 2, 3, 10, 11, 12], note: 'cool-season vegetable', stock: 8 },
  { name: 'Spinach', category: 'produce', months: [2, 3, 4, 10, 11], note: 'cool-season greens', stock: 2 },
  { name: 'Potato', category: 'produce', months: [7, 8, 9, 10], note: 'main harvest season', stock: 7 },
  { name: 'Broccoli', category: 'produce', months: [3, 4, 5, 10, 11], note: 'best in cooler months', stock: 1 },
  { name: 'Milk', category: 'dairy', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'everyday essential', stock: 6 },
  { name: 'Yogurt', category: 'dairy', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'fridge staple', stock: 3 },
  { name: 'Cheese', category: 'dairy', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'year-round staple', stock: 4 },
  { name: 'Butter', category: 'dairy', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'baking and cooking staple', stock: 2 },
  { name: 'Bread', category: 'pantry', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'daily staple', stock: 10 },
  { name: 'Rice', category: 'pantry', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'pantry essential', stock: 12 },
  { name: 'Pasta', category: 'pantry', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'quick dinner staple', stock: 8 },
  { name: 'Oats', category: 'pantry', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'breakfast staple', stock: 6 },
  { name: 'Chips', category: 'snacks', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'easy grab-and-go snack', stock: 5 },
  { name: 'Nuts', category: 'snacks', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'protein-rich snack', stock: 2 },
  { name: 'Coffee', category: 'beverages', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'year-round beverage', stock: 7 },
  { name: 'Tea', category: 'beverages', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'daily beverage', stock: 6 },
  { name: 'Water Bottle', category: 'beverages', months: [4, 5, 6, 7, 8, 9], note: 'summer hydration pick', stock: 1 },
  { name: 'Soap', category: 'household', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'household essential', stock: 4 },
]

const fruitMonthMap = {
  mango: { months: [4, 5, 6, 7], note: 'peak season' },
  banana: { months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'year-round staple' },
  apple: { months: [8, 9, 10, 11], note: 'best late summer to fall' },
  orange: { months: [11, 12, 1, 2, 3], note: 'winter citrus' },
  strawberry: { months: [2, 3, 4, 5], note: 'spring favorite' },
  grapes: { months: [7, 8, 9, 10], note: 'late summer harvest' },
  watermelon: { months: [5, 6, 7, 8, 9], note: 'summer refreshment' },
  pineapple: { months: [3, 4, 5, 6, 7], note: 'warm-weather fruit' },
  pear: { months: [9, 10, 11, 12], note: 'autumn harvest' },
  peach: { months: [6, 7, 8], note: 'summer stone fruit' },
  tomato: { months: [6, 7, 8, 9], note: 'summer produce' },
  cucumber: { months: [5, 6, 7, 8, 9], note: 'warm-weather crop' },
  carrot: { months: [1, 2, 3, 10, 11, 12], note: 'cool-season vegetable' },
  spinach: { months: [2, 3, 4, 10, 11], note: 'cool-season greens' },
  potato: { months: [7, 8, 9, 10], note: 'main harvest season' },
  broccoli: { months: [3, 4, 5, 10, 11], note: 'best in cooler months' },
  cauliflower: { months: [3, 4, 5, 10, 11], note: 'cool-season vegetable' },
  lettuce: { months: [3, 4, 5, 10, 11], note: 'best in mild weather' },
  onion: { months: [7, 8, 9, 10], note: 'late summer harvest' },
  garlic: { months: [6, 7, 8], note: 'summer harvest' },
}

function normalizeName(name) {
  return String(name || '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\b(organic|fresh|whole|raw|ripe|frozen|sliced|diced)\b/gi, '')
    .replace(/[^a-zA-Z\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function deriveStock(category, months) {
  const currentMonth = new Date().getMonth() + 1
  const inSeason = Array.isArray(months) && months.includes(currentMonth)
  if (category === 'produce') return inSeason ? 5 : 1
  if (category === 'dairy') return 4
  if (category === 'pantry') return 8
  if (category === 'snacks') return 4
  if (category === 'beverages') return 5
  if (category === 'household') return 6
  return 3
}

function pickMonths(name, fallbackMonths) {
  const key = normalizeName(name).toLowerCase()
  const match = fruitMonthMap[key]
  if (match) return match
  return { months: fallbackMonths, note: 'seasonal recommendation' }
}

async function fetchJson(url) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 7000)
  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) return null
    return await response.json()
  } catch (error) {
    return null
  } finally {
    clearTimeout(timeout)
  }
}

function extractProducts(payload) {
  const products = payload && Array.isArray(payload.products) ? payload.products : []
  return products
    .map((product) => normalizeName(product.product_name || product.generic_name || product.abbreviated_product_name))
    .filter(Boolean)
}

function mergeItems(remoteNames) {
  const seasonal = []
  const seen = new Set()
  const fallbackProduce = fallbackItems.filter((item) => item.category === 'produce')

  for (const name of remoteNames) {
    const normalized = normalizeName(name)
    const key = normalized.toLowerCase()
    if (!normalized || seen.has(key)) continue
    const fallback = fruitMonthMap[key]
    const months = fallback ? fallback.months : [4, 5, 6, 7]
    const note = fallback ? fallback.note : 'seasonal recommendation'
    seasonal.push({ name: normalized, category: 'produce', months, note, stock: deriveStock('produce', months) })
    seen.add(key)
    if (seasonal.length >= 12) break
  }

  for (const item of fallbackProduce) {
    if (seasonal.length >= 20) break
    const key = item.name.toLowerCase()
    if (seen.has(key)) continue
    seasonal.push(item)
    seen.add(key)
  }

  return seasonal
    .concat(fallbackItems.filter((item) => item.category !== 'produce'))
    .slice(0, 24)
}

async function main() {
  const datasets = await Promise.all(SOURCE_URLS.map(fetchJson))
  const remoteNames = datasets.flatMap(extractProducts)
  const merged = mergeItems(remoteNames)

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true })
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(merged, null, 2) + '\n', 'utf8')

  const sourceLabel = remoteNames.length > 0 ? 'remote + fallback seed' : 'fallback seed only'
  console.log(`Wrote ${merged.length} seasonal items to ${OUTPUT_PATH} (${sourceLabel}).`)
}

main().catch(async (error) => {
  try {
    await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true })
    await fs.writeFile(OUTPUT_PATH, JSON.stringify(fallbackItems, null, 2) + '\n', 'utf8')
    console.log(`Network fetch failed; wrote fallback seasonal dataset to ${OUTPUT_PATH}.`)
  } catch (writeError) {
    console.error('Failed to write dataset file:', writeError)
    process.exitCode = 1
    return
  }

  if (error) {
    console.log(`Fetch error: ${error.message}`)
  }
})
