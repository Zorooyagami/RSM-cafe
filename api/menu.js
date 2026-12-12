// Vercel serverless function: GET returns the menu, PUT saves it (needs the admin password).
// Storage: Upstash Redis (free). Add it in Vercel → Storage → "Upstash for Redis" and connect it to this project.
// Set an environment variable ADMIN_PASSWORD in Vercel → Settings → Environment Variables.

const DEFAULT_MENU = {
  info: { name: 'R&M Café', tag: 'Yummy drinks & snacks, made with love', open: true },
  items: [
    ['Beverages', 'Tea', 1, 0], ['Beverages', 'Coffee', 1, 0], ['Beverages', 'Water', 0, 0],
    ['Beverages', 'Lemonade', 1, 1], ['Beverages', 'Americano', 0, 0], ['Beverages', 'Espresso', 0, 0],
    ['Beverages', 'Mocha', 0, 0], ['Beverages', 'Latte', 0, 0], ['Beverages', 'Cappuccino', 0, 0],
    ['Beverages', 'Milk (flavoured)', 0, 1], ['Beverages', 'Creatine', 0, 0],
    ['Snacks', 'Dip-Dip', 1, 0], ['Snacks', 'Salami Sandwich', 1, 1], ['Snacks', 'Fried Salami', 1, 0],
    ['Snacks', 'Croissant', 0, 1],
    ['Eats', 'Pasta', 0, 1], ['Eats', 'Toast', 0, 0], ['Eats', 'Biscuits', 0, 0],
    ['Eats', 'Fried Egg', 0, 0], ['Eats', 'Masala Boiled Egg', 0, 0]
  ].map(([cat, name, chef, slow], n) => ({
    id: 'd' + n, name, cat, price: 0, desc: '', chef: !!chef, slow: !!slow, avail: true, order: n
  }))
};

const KEY = 'rm-cafe-menu';
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(cmd) {
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd)
  });
  const d = await r.json();
  if (!r.ok || d.error) throw new Error(d.error || 'Redis error ' + r.status);
  return d.result;
}

// Keep only the fields we expect, so nothing odd gets stored.
const str = (v, max) => String(v ?? '').slice(0, max);
function clean(body) {
  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 300).map(i => ({
    id: str(i.id, 40) || 'i' + Math.random().toString(36).slice(2),
    name: str(i.name, 60).trim() || 'Untitled',
    cat: str(i.cat, 30).trim() || 'Other',
    price: i.price === null || i.price === '' || isNaN(Number(i.price)) ? null : Math.max(0, Number(i.price)),
    desc: str(i.desc, 140).trim(),
    chef: !!i.chef, slow: !!i.slow, avail: i.avail !== false,
    order: Number(i.order) || 0
  }));
  const inf = body.info || {};
  return { info: { name: str(inf.name, 40).trim() || 'R&M Café', tag: str(inf.tag, 80).trim(), open: inf.open !== false }, items };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOKEN) {
    return res.status(500).json({ error: 'Database not connected. Add Upstash Redis to this Vercel project.' });
  }
  const pw = process.env.ADMIN_PASSWORD;
  const isAdmin = !!pw && req.headers['x-admin-key'] === pw;

  try {
    if (req.method === 'GET') {
      const raw = await redis(['GET', KEY]);
      return res.status(200).json(raw ? JSON.parse(raw) : DEFAULT_MENU);
    }
    if (req.method === 'POST' && req.query.check) {
      return isAdmin ? res.status(200).json({ ok: true }) : res.status(401).json({ error: 'Wrong password' });
    }
    if (req.method === 'PUT') {
      if (!isAdmin) return res.status(401).json({ error: 'Wrong password' });
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const menu = clean(body);
      await redis(['SET', KEY, JSON.stringify(menu)]);
      return res.status(200).json(menu);
    }
    res.setHeader('Allow', 'GET, PUT, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    return res.status(500).json({ error: 'Server error' });
  }
};
