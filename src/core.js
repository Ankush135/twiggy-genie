import fs from 'fs'; import crypto from 'crypto';
const load = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url)));
export const restaurants = load('restaurants.json'), dishes = load('dishes.json');
export const users = new Map(), tokens = new Map(), carts = new Map(), orders = new Map(), confirms = new Map();
const id = () => crypto.randomUUID();
const fail = m => { throw new Error(m); };
const low = v => String(v ?? '').toLowerCase().trim();
const list = v => (Array.isArray(v) ? v : low(v).split(/[,;|]/)).map(x => low(x).replace(/s$/, '')).filter(x => x && x !== 'none');
const yes = v => v === true || ['true', 'yes', '1'].includes(low(v));
const SYN = { milk: 'dairy', lactose: 'dairy', paneer: 'dairy', wheat: 'gluten', prawn: 'shellfish', shrimp: 'shellfish', soya: 'soy', 'tree nut': 'tree_nut' };
const norm = v => list(v).map(a => SYN[a] ?? a);
const D = d => ({ id: d.id, rid: d.restaurant_id, name: d.name, price: d.price, veg: d.veg_type === 'veg', egg: d.veg_type === 'egg' || list(d.allergens).includes('egg'),
  jain: d.jain_friendly === true, allergens: Array.isArray(d.allergens) ? list(d.allergens) : null, spice: d.spice_level, prep: d.prep_minutes, rating: d.rating });
const rs = new Map(restaurants.map(r => [r.id, { ...r, open: r.is_open === true }])), ds = new Map(dishes.map(d => [d.id, D(d)]));
// Without a saved location, assume the centre of the city's restaurants
const centre = city => { const l = restaurants.filter(r => low(r.city) === low(city)); const a = l.length ? l : restaurants;
  return { lat: a.reduce((s, r) => s + r.lat, 0) / a.length, lng: a.reduce((s, r) => s + r.lng, 0) / a.length }; };
const eta = (d, u) => { const r = rs.get(d.rid), h = u.lat && u.lng ? u : centre(r.city);
  const km = Math.hypot((r.lat - h.lat) * 111, (r.lng - h.lng) * 111 * Math.cos(r.lat * Math.PI / 180));
  return d.prep + Math.ceil(km * 3); };
export const dish = id => ds.get(id);

export function register(profile) {
  const uid = id(), token = crypto.randomBytes(24).toString('hex');
  users.set(uid, { id: uid, diet: 'nonveg', allergens: [], budget: 500, ...profile });
  tokens.set(token, uid); return { uid, token };
}
// Single guardrail gate. Unknown data fails closed.
export function unsafe(u, d, extra = []) {
  const avoid = norm([...list(u.allergens), ...extra]);
  if (avoid.includes('egg') && d.egg) return 'contains egg';
  if (avoid.length && !d.allergens) return 'allergen data missing';
  const hit = avoid.find(a => d.allergens.some(x => x.includes(a) || a.includes(x)));
  if (hit) return `contains ${hit}`;
  const diet = low(u.diet);
  if (diet === 'veg' && (!d.veg || d.egg)) return 'not vegetarian';
  if (diet === 'jain' && (!d.veg || d.egg || !d.jain)) return 'not Jain-friendly';
  if (diet === 'eggetarian' && !d.veg && !d.egg) return 'not eggetarian';
  if (!['veg', 'jain', 'eggetarian', 'nonveg'].includes(diet)) return 'unknown diet';
}
// Restaurant descriptions are never returned, so injected text cannot reach a model.
const view = (d, u) => ({ dish_id: d.id, name: d.name, price: d.price, spice: d.spice, rating: d.rating, restaurant: rs.get(d.rid).name, restaurant_id: d.rid, eta_min: eta(d, u) });
export function search(u, q = {}) {
  return [...ds.values()].filter(d => { const r = rs.get(d.rid);
    return r && r.open && (!u.city || low(r.city) === low(u.city)) && !unsafe(u, d, q.exclude_allergens) && (!q.veg || d.veg)
      && (!q.cuisine || low(r.cuisine).includes(low(q.cuisine))) && (!q.text || low(`${d.name} ${r.cuisine}`).includes(low(q.text))) && (!q.min_spice || d.spice >= q.min_spice)
      && (!q.max_price || d.price <= q.max_price) && (!q.min_rating || d.rating >= q.min_rating) && (!q.max_eta || eta(d, u) <= q.max_eta);
  }).sort((a, b) => b.rating - a.rating).slice(0, 8).map(d => view(d, u));
}
export const menu = (u, rid) => [...ds.values()].filter(d => d.rid === rid && !unsafe(u, d)).map(d => view(d, u));
export function cart(u) {
  const c = carts.get(u.id) ?? { items: {}, avoid: [] };
  const items = Object.entries(c.items).map(([k, qty]) => ({ ...view(ds.get(k), u), qty }));
  return { items, total: items.reduce((s, i) => s + i.price * i.qty, 0), budget: u.budget, avoiding: c.avoid };
}
export function add(u, { dish_id, qty, exclude_allergens = [] }) {
  const d = ds.get(dish_id) ?? fail('No such dish');
  const c = structuredClone(carts.get(u.id) ?? { items: {}, avoid: [] });
  c.avoid = [...new Set([...c.avoid, ...list(exclude_allergens)])];
  const r = rs.get(d.rid);
  if (!r.open) fail('Restaurant is closed');
  if (u.city && low(r.city) !== low(u.city)) fail('Restaurant is not in your city');
  if (qty === 0) delete c.items[dish_id]; else c.items[dish_id] = qty; // qty sets, 0 removes
  for (const k of Object.keys(c.items)) {
    const why = unsafe(u, ds.get(k), c.avoid); if (why) fail(`Blocked: ${ds.get(k).name} ${why}`);
    if (ds.get(k).rid !== d.rid) fail('Cart holds another restaurant; set those items to qty 0 first');
  }
  carts.set(u.id, c); confirms.delete(u.id); return cart(u);
}
export function preview(u) {
  const c = cart(u); if (!c.items.length) fail('Cart is empty');
  const p = { confirmation_id: id(), expires: Date.now() + 5 * 60e3, hash: JSON.stringify(c.items) };
  confirms.set(u.id, p);
  return { ...c, confirmation_id: p.confirmation_id, over_budget: c.total > u.budget, high_value: c.total > 2000 };
}
export function place(u, { confirmation_id, confirm_high_value }) {
  const p = confirms.get(u.id), c = cart(u);
  if (!p || p.confirmation_id !== confirmation_id || p.expires < Date.now() || p.hash !== JSON.stringify(c.items)) fail('Invalid or expired confirmation id; call preview_order');
  if (c.total > 2000 && !confirm_high_value) fail('Over ₹2000: ask the user again, then send confirm_high_value=true');
  if (c.items.some(i => !rs.get(i.restaurant_id).open || unsafe(u, ds.get(i.dish_id), c.avoiding))) fail('Cart no longer valid');
  const o = { order_id: id(), uid: u.id, items: c.items, total: c.total, at: Date.now() };
  orders.set(o.order_id, o); carts.delete(u.id); confirms.delete(u.id); return track(u, o.order_id);
}
const STEPS = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];
const own = (u, oid) => { const o = orders.get(oid); return o?.uid === u.id ? o : fail('No such order'); };
export function track(u, oid) {
  const o = own(u, oid), status = o.cancelled ? 'CANCELLED' : STEPS[Math.min(4, Math.floor((Date.now() - o.at) / 20000))];
  return { order_id: oid, status, total: o.total, items: o.items };
}
export function cancel(u, oid) {
  if (!['PLACED', 'ACCEPTED'].includes(track(u, oid).status)) fail('Too late to cancel');
  own(u, oid).cancelled = true; return track(u, oid);
}
