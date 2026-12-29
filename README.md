<div align="center">

# Japanese Master Chef — Server (REST API)

**A security-hardened Express 5 REST API powering the Japanese Master Chef culinary showcase — featuring chef search & sorting, paginated recipes explorer, live likes, reviews, newsletter & contact endpoints, optional MongoDB Atlas persistence, and automated API tests.**

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=flat-square&logo=node.js&logoColor=fff)](https://nodejs.org/)
[![Express 5](https://img.shields.io/badge/Express-5.3-000000?style=flat-square&logo=express&logoColor=fff)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20Ready-47A248?style=flat-square&logo=mongodb&logoColor=fff)](https://www.mongodb.com/atlas)
[![Zod 4](https://img.shields.io/badge/Zod-4.6-3E67B1?style=flat-square)](https://zod.dev/)
[![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?style=flat-square&logo=vercel&logoColor=fff)](https://japanese-master-chef-server.vercel.app/)
[![Security Audit](https://img.shields.io/badge/npm%20audit-0%20vulnerabilities-success?style=flat-square)](./package.json)

**[Live API](https://japanese-master-chef-server.vercel.app/)** · **[Live Frontend App](https://japanese-master-chef.web.app/)** · **[Client Repository](https://github.com/kamru1i/japanese-master-chef-client)**

</div>

---

## Quick Check (1-click JSON endpoints)

- Health & storage mode: [`GET /`](https://japanese-master-chef-server.vercel.app/)
- Chefs sorted by likes: [`GET /allChefData?sort=likes`](https://japanese-master-chef-server.vercel.app/allChefData?sort=likes)
- Paginated recipes explorer: [`GET /recipes?page=1&limit=6`](https://japanese-master-chef-server.vercel.app/recipes?page=1&limit=6)
- Filter recipes by ingredient: [`GET /recipes?ingredient=wasabi`](https://japanese-master-chef-server.vercel.app/recipes?ingredient=wasabi)
- Legacy ID alias resolution: [`GET /allChefData/chef005TunaTartare`](https://japanese-master-chef-server.vercel.app/allChefData/chef005TunaTartare)

---

## API Endpoints

| Method | Endpoint | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Health check returning `{ siteName, status, storage, endpoints }` | `200` |
| `GET` | `/allChefData` | List all 6 master chefs with `q`, `specialty`, `minRating`, `sort` | `200` |
| `GET` | `/allChefData/:id` | Single chef profile & recipes (supports legacy ID aliases) | `200`, `404` |
| `POST` | `/allChefData/:id/like` | Toggle chef like (`{ action: "like" \| "unlike" }`, rate-limited) | `200`, `400`, `404` |
| `GET` | `/recipes` | Flattened 18-recipe explorer with `q`, `ingredient`, `category`, `difficulty`, `minRating`, `sort`, `page`, `limit` | `200` |
| `GET` | `/reviews` | List dining reviews (newest first) | `200` |
| `POST` | `/reviews` | Submit a validated dining review (rate-limited) | `201`, `400` |
| `POST` | `/newsletter` | Subscribe email (duplicate-safe, rate-limited) | `200`, `201`, `400` |
| `POST` | `/contact` | Submit contact inquiry (validated, rate-limited) | `201`, `400` |
| `GET` | `/teams` | List all 10 team members | `200` |

---

## Query Parameters

### `GET /allChefData`
- `q` — case-insensitive search across chef name, description, specialty, region, recipe names & ingredients
- `specialty` — substring filter (`sushi`, `kaiseki`, `fusion`, `satoyama`)
- `minRating` — minimum average recipe rating
- `sort` — `likes` | `experience` | `recipes` | `rating`

### `GET /recipes`
- `q` — search dish name, chef, category, difficulty, ingredients, or method
- `ingredient` — ingredient substring filter (e.g. `wasabi`, `miso`, `mackerel`)
- `category` — exact category filter (returned dynamically in `categories`)
- `difficulty` — `Easy` | `Medium` | `Master`
- `minRating` — minimum numeric recipe rating
- `sort` — `rating` | `quickest` | `name`
- `page` (>= 1) & `limit` (1–50, default `6`)

---

## Dual Persistence (MongoDB Atlas + In-Memory Fallback)

The API seamlessly supports **MongoDB Atlas** (`collections: chefs, reviews, newsletterSubscribers, contactMessages`) with automatic seeding on first connection. When MongoDB env vars are not set, it automatically falls back to a clean in-memory seeded store so local runs, automated tests, and demos always work out of the box.

| Env Variable | Required | Description |
| :--- | :--- | :--- |
| `PORT` | No | Local server port (default `5000`) |
| `MONGODB_URI` | Optional | Full MongoDB Atlas connection string (enables persistent mode) |
| `DB_USER` / `DB_PASS` / `DB_HOST` | Optional | Alternative Atlas credentials (`cluster0.towmtg1.mongodb.net`) |
| `DB_NAME` | No | Database name (default `japaneseMasterChef`) |
| `CORS_ORIGINS` | No | Comma-separated extra allowed CORS origins |

---

## Security & Testing

- **Helmet 9** security headers + explicit `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`
- **express-rate-limit 8** on all write endpoints (`POST /like`, `/reviews`, `/newsletter`, `/contact`)
- **Zod 4** strict schema validation + `100kb` JSON body limit
- **Automated Test Suite:** `npm test` runs `node --test` + `supertest` covering all endpoints, filtering, pagination, aliases, validation errors, and persistence.

---

## Local Development

```bash
git clone https://github.com/kamru1i/japanese-master-chef-server.git
cd japanese-master-chef-server
npm install
cp .env.example .env   # Optional: add MONGODB_URI for Atlas persistence
npm test               # Run automated API test suite
npm run dev            # Start with Node --watch on http://localhost:5000
```

---

## Deployment

Connected directly to **Vercel** via GitHub integration (`Node.js 22.x`, Fluid Compute). Every push to `main` automatically deploys to:

- **Primary Production URL:** https://japanese-master-chef-server.vercel.app/
- **Team Alias:** https://japanese-master-chef-server-kamru1i.vercel.app/

> Add `MONGODB_URI` (or `DB_USER` + `DB_PASS`) in **Vercel Dashboard → Settings → Environment Variables** and redeploy to switch `storage` from `"memory"` to `"mongodb"`.

---

## Author

**Kamrul Islam** — Full-Stack Web Developer
- GitHub: [@kamru1i](https://github.com/kamru1i)
- Live App: [japanese-master-chef.web.app](https://japanese-master-chef.web.app/)
- Companion Client Repo: [japanese-master-chef-client](https://github.com/kamru1i/japanese-master-chef-client)
