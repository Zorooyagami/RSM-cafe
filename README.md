# R&M Café website

- `index.html` is the menu everyone sees. No sign-in needed.
- `index.html#admin` is the admin page (password protected): add, edit, remove items, change prices, mark sold out.
- `api/menu.js` is a small Vercel function that saves the menu.

## Put it on Vercel (about 5 minutes)

1. Push this folder to a GitHub repo (or run `npx vercel` inside it).
2. In Vercel, **Add New → Project** and import the repo. No framework and no build settings are needed.
3. **Storage → Create → Upstash for Redis** (free plan), then connect it to this project.
   This adds the database keys automatically.
4. **Settings → Environment Variables**: add `ADMIN_PASSWORD` = a password the kids will remember.
5. **Redeploy** so the new settings take effect.

Open `your-site.vercel.app` for the menu, and `your-site.vercel.app/#admin` for the admin page
(there's also a small link at the bottom of the menu).

All prices start at ₹0. Set the real prices from the admin page.
# RSM-cafe
