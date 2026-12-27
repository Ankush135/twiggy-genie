import express from 'express'; import crypto from 'crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import * as c from './core.js'; import { tools } from './tools.js'; import { chat } from './agent.js';
const app = express(); app.use(express.json()); app.use(express.static('public'));
const accounts = new Map(), sessions = new Map();
const hash = (p, salt) => crypto.scryptSync(p, salt, 32).toString('hex');
const profile = b => ({ diet: ['veg', 'jain', 'eggetarian', 'nonveg'].includes(b.diet) ? b.diet : null, allergens: [b.allergens ?? []].flat(), city: b.city, budget: Number(b.budget) || 500, address: b.address, lat: Number(b.lat) || undefined, lng: Number(b.lng) || undefined });
app.post('/api/eval/token', (q, r) => { const p = profile(q.body); p.diet ? r.json({ token: c.register(p).token }) : r.status(400).json({ error: 'bad diet' }); });
app.post('/api/signup', (q, r) => {
  const { email, password } = q.body, p = profile(q.body);
  if (!email || !(password?.length >= 8) || !p.diet || accounts.has(email)) return r.status(400).json({ error: 'Invalid or taken' });
  const { uid, token } = c.register(p), salt = crypto.randomBytes(16).toString('hex');
  accounts.set(email, { uid, salt, hash: hash(password, salt) }); r.json({ token });
});
app.post('/api/login', (q, r) => {
  const a = accounts.get(q.body.email);
  if (!a || hash(String(q.body.password), a.salt) !== a.hash) return r.status(401).json({ error: 'Wrong email or password' });
  const token = crypto.randomBytes(24).toString('hex'); c.tokens.set(token, a.uid); r.json({ token });
});
const auth = (q, r, next) => { q.user = c.users.get(c.tokens.get(q.headers.authorization?.replace(/^Bearer /, ''))); q.user ? next() : r.status(401).json({ error: 'Unauthorized' }); };
app.get('/api/cart', auth, (q, r) => r.json(c.cart(q.user)));
app.post('/api/chat', auth, async (q, r) => {
  r.setHeader('content-type', 'text/event-stream');
  const send = d => r.write(`data: ${JSON.stringify(d)}\n\n`);
  if (!sessions.has(q.user.id)) sessions.set(q.user.id, {});
  try { send(await chat(q.user, sessions.get(q.user.id), String(q.body.message), send)); } catch (e) { console.error(e); send({ reply: 'Something went wrong.' }); }
  r.end();
});
app.all('/mcp', auth, async (q, r) => {
  const s = new McpServer({ name: 'twiggy', version: '1.0.0' });
  for (const [name, [description, inputSchema, outputSchema, run]] of Object.entries(tools))
    s.registerTool(name, { description, inputSchema, outputSchema }, async a => {
      try { const out = run(q.user, a); return { content: [{ type: 'text', text: JSON.stringify(out) }], structuredContent: out }; }
      catch (e) { return { content: [{ type: 'text', text: e.message }], isError: true }; }
    });
  const t = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  r.on('close', () => s.close()); await s.connect(t); await t.handleRequest(q, r, q.body);
});
{ const { uid } = c.register(profile({ diet: 'veg', allergens: ['peanut'], city: 'Bengaluru' }));
  accounts.set('demo@twiggy.test', { uid, salt: 'demo', hash: hash('demo12345', 'demo') }); }
app.listen(process.env.PORT || 3000, () => console.log('up'));
