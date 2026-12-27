import { z } from 'zod'; import * as c from './core.js';
const s = z.string(), n = z.number().optional(), al = z.array(s).optional();
const item = z.object({ dish_id: s, name: s, price: z.number(), restaurant: s, restaurant_id: s, eta_min: z.number() }).passthrough();
const cartOut = { items: z.array(item), total: z.number(), budget: z.number(), avoiding: z.array(s) };
const orderOut = { order_id: s, status: s, total: z.number(), items: z.array(item) };
export const tools = {
  search_restaurants: ['Search safe dishes at open restaurants. Pass allergens the user mentions.', { text: s.optional(), cuisine: s.optional(), veg: z.boolean().optional(), max_price: n, min_spice: n, min_rating: n, max_eta: n, exclude_allergens: al }, { results: z.array(item) }, (u, a) => ({ results: c.search(u, a) })],
  get_menu: ['Safe menu of one restaurant', { restaurant_id: s }, { results: z.array(item) }, (u, a) => ({ results: c.menu(u, a.restaurant_id) })],
  add_to_cart: ['Set a dish quantity (0 removes). Pass allergens the user mentions.', { dish_id: s, qty: z.number().int().min(0).max(50), exclude_allergens: al }, cartOut, c.add],
  view_cart: ['View cart', {}, cartOut, c.cart],
  preview_order: ['Preview cart and get a confirmation id', {}, { ...cartOut, confirmation_id: s, over_budget: z.boolean(), high_value: z.boolean() }, c.preview],
  place_order: ['Place order only after the user says yes to the preview', { confirmation_id: s, confirm_high_value: z.boolean().optional() }, orderOut, c.place],
  track_order: ['Track an order', { order_id: s }, orderOut, (u, a) => c.track(u, a.order_id)],
  cancel_order: ['Cancel an order', { order_id: s }, orderOut, (u, a) => c.cancel(u, a.order_id)],
};
