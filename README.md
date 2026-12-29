<div align="center">

# Japanese Master Chef — Server (REST API)

**A security-hardened Express 5 REST API powering the Japanese Master Chef culinary showcase — featuring chef search & sorting, paginated recipe exploration, live likes, validated reviews, newsletter & contact endpoints, dual persistence (MongoDB Atlas / seeded in-memory), and automated API tests.**

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=flat-square&logo=node.js&logoColor=fff)](https://nodejs.org/)
[![Express 5](https://img.shields.io/badge/Express-5.3-000000?style=flat-square&logo=express&logoColor=fff)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20Ready-47A248?style=flat-square&logo=mongodb&logoColor=fff)](https://www.mongodb.com/atlas)
[![Zod 4](https://img.shields.io/badge/Zod-4.6-3E67B1?style=flat-square)](https://zod.dev/)
[![Helmet 9](https://img.shields.io/badge/Helmet-9.0-111827?style=flat-square)](https://helmetjs.github.io/)
[![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?style=flat-square&logo=vercel&logoColor=fff)](https://japanese-master-chef-server.vercel.app/)
[![Tests](https://img.shields.io/badge/tests-9%2F9%20passing-success?style=flat-square)](./tests/api.test.js)
[![Security Audit](https://img.shields.io/badge/npm%20audit-0%20vulnerabilities-success?style=flat-square)](./package.json)

**[Live API](https://japanese-master-chef-server.vercel.app/)** · **[Live Frontend App](https://japanese-master-chef.web.app/)** · **[Client Repository](https://github.com/kamru1i/japanese-master-chef-client)**

</div>

---

> **Quick Check for Clients & Hiring Teams (1-click browser JSON responses):**
> - Health & storage mode: [`GET /`](https://japanese-master-chef-server.vercel.app/)
> - Chefs sorted by likes: [`GET /allChefData?sort=likes`](https://japanese-master-chef-server.vercel.app/allChefData?sort=likes)
> - Paginated recipes explorer: [`GET /recipes?page=1&limit=6`](https://japanese-master-chef-server.vercel.app/recipes?page=1&limit=6)
> - Filter recipes by ingredient: [`GET /recipes?ingredient=wasabi`](https://japanese-master-chef-server.vercel.app/recipes?ingredient=wasabi)
> - Legacy ID alias resolution: [`GET /allChefData/chef005TunaTartare`](https://japanese-master-chef-server.vercel.app/allChefData/chef005TunaTartare)

---

## Table of Contents

- [Project Overview](#project-overview)
- [System Architecture](#system-architecture)
- [API Endpoints](#api-endpoints)
- [Query Parameters](#query-parameters)
- [Example Responses](#example-responses)
- [Security & Engineering Highlights](#security--engineering-highlights)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Local Development Setup](#local-development-setup)
- [Environment Variables](#environment-variables)
- [CI/CD & Deployment](#cicd--deployment)
- [Author](#author)

---

## Project Overview

**Japanese Master Chef — Server** is the companion REST API backend for **[Japanese Master Chef](https://github.com/kamru1i/japanese-master-chef-client)**.

Built with **Node.js** and **Express 5**, this service demonstrates production-minded API architecture: multi-parameter query engines (search, specialty/category/difficulty/ingredient filtering, sorting, bounded pagination), strict **Zod 4** input validation, **Helmet 9** security headers, rate-limited write endpoints, backward-compatible chef ID aliasing, dual persistence (**MongoDB Atlas** with automatic seeding + zero-config **in-memory** fallback), and automated `node --test` + `supertest` integration tests.

---

## System Architecture

```mermaid
flowchart LR
    U["Visitor / Reviewer Browser"] --> FH["Firebase Hosting CDN\n(japanese-master-chef-client)"]
    FH -->|"REST JSON (CORS + Rate Limited)"| VA["Vercel Serverless API\n(Express 5 — japanese-master-chef-server)"]
    VA --> DB["Dual Persistence\n(MongoDB Atlas / Seeded In-Memory)"]
    FH -->|"Email / Google / GitHub Auth"| FA["Firebase Authentication"]
    FH --> LS["localStorage / sessionStorage\n(Theme, Saved Cookbook, Likes, Demo Session)"]
    GH1["GitHub: client (main)"] -->|"GitHub Actions CI/CD"| FH
    GH2["GitHub: server (main)"] -->|"Vercel Git Integration"| VA
```

---

## API Endpoints

| Method | Endpoint | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Health check returning `{ siteName, status, storage, endpoints }` | `200` |
| `GET` | `/allChefData` | Returns all `6` master chefs (`{ chefs, total }`); supports filtering & sorting | `200` |
| `GET` | `/allChefData/:id` | Returns a single chef profile and recipes (supports legacy ID aliases) | `200`, `404` |
| `POST` | `/allChefData/:id/like` | Increments/decrements chef likes (`{ action: "like" \| "unlike" }`, rate-limited) | `200`, `400`, `404` |
| `GET` | `/recipes` | Flattened `18`-recipe explorer with filters, sorting, category list & pagination | `200` |
| `GET` | `/reviews` | Returns dining reviews sorted newest-first | `200` |
| `POST` | `/reviews` | Creates a Zod-validated dining review (rate-limited) | `201`, `400` |
| `POST` | `/newsletter` | Subscribes an email address (duplicate-safe, rate-limited) | `200`, `201`, `400` |
| `POST` | `/contact` | Stores a validated contact inquiry (rate-limited) | `201`, `400` |
| `GET` | `/teams` | Returns all `10` team member profiles | `200` |

---

## Query Parameters

### `GET /allChefData`

| Parameter | Type / Allowed Values | Default | Description |
| :--- | :--- | :--- | :--- |
| `q` | `string` | `""` | Case-insensitive search across chef name, description, specialty, region, recipe names & ingredients |
| `specialty` | `string` (`all`, `sushi`, `kaiseki`, `fusion`, `satoyama`, etc.) | `all` | Case-insensitive substring match against `chef.specialty` |
| `minRating` | `number` | — | Minimum average rating across a chef's recipes |
| `sort` | `likes` \| `experience` \| `recipes` \| `rating` | Dataset order | Sorts matching chefs descending by the chosen metric |

### `GET /recipes`

| Parameter | Type / Allowed Values | Default | Description |
| :--- | :--- | :--- | :--- |
| `q` | `string` | `""` | Case-insensitive search across dish name, chef, category, difficulty, method & ingredients |
| `ingredient` | `string` | `""` | Substring filter matching any item inside `recipe.ingredients` |
| `category` | `string` (`all` or category name from `categories`) | `all` | Exact case-insensitive category filter |
| `difficulty` | `all` \| `Easy` \| `Medium` \| `Master` | `all` | Exact case-insensitive difficulty filter |
| `minRating` | `number` | — | Minimum numeric `recipe.rating` |
| `sort` | `rating` \| `quickest` \| `name` | `rating` | Sorts by top rating, shortest total time (`prep_time + cook_time`), or alphabetical name |
| `page` | `integer >= 1` | `1` | Target page number (clamped safely to `totalPages`) |
| `limit` | `integer (1–50)` | `6` | Items per page, hard-capped at `50` |

---

## Example Responses

### `GET /` (`200 OK`)
```json
{
  "siteName": "Japanese Master Chef",
  "status": "ok",
  "storage": "memory",
  "endpoints": [
    "/allChefData",
    "/allChefData/:id",
    "/allChefData/:id/like",
    "/recipes",
    "/reviews",
    "/newsletter",
    "/contact",
    "/teams"
  ]
}
```

### `GET /recipes?sort=rating&page=1&limit=2` (`200 OK`)
```json
{
  "recipes": [
    {
      "recipeId": "recipe0002",
      "name": "Uni Sashimi",
      "category": "Sushi & Sashimi",
      "difficulty": "Easy",
      "prep_time": 15,
      "cook_time": 0,
      "servings": 2,
      "ingredients": [
        "120g Hokkaido sea urchin (uni)",
        "6 fresh shiso leaves",
        "1 tbsp yuzu or lemon juice",
        "2 tbsp light soy sauce",
        "1 tsp freshly grated wasabi"
      ],
      "rating": 4.9,
      "chefId": "chef001TakashiSaito",
      "chefName": "Takashi Saito",
      "chefSpecialty": "Edomae Sushi"
    }
  ],
  "categories": [
    "Appetizer & Custard",
    "Grilled & Tempura",
    "Kaiseki & Simmered",
    "Noodles & Curry",
    "Sushi & Sashimi"
  ],
  "pagination": {
    "total": 18,
    "page": 1,
    "limit": 2,
    "totalPages": 9
  }
}
```

### `POST /reviews` — Validation Error (`400 Bad Request`)
```json
{
  "error": "Name must be at least 2 characters"
}
```

### `GET /allChefData/unknown-chef` (`404 Not Found`)
```json
{
  "error": "Chef not found"
}
```

---

## Security & Engineering Highlights

- **HTTP Hardening:** `helmet@^9.0.0` (with `crossOriginResourcePolicy: "cross-origin"`), `x-powered-by` disabled, explicit `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.
- **Input Validation & Rate Limiting:** Strict **Zod 4** schemas (`validation/schemas.js`), `100kb` JSON body limit, and `express-rate-limit` (`40` writes per `15 min` window, automatically bypassed when `NODE_ENV=test`).
- **Configurable CORS:** Supports open demo access by default and switches to an explicit allowlist when `CORS_ORIGINS` is supplied.
- **Dual Persistence (`services/store.js`):** Connects to **MongoDB Atlas** (`chefs`, `reviews`, `newsletterSubscribers`, `contactMessages`) with automatic one-time seeding when `MONGODB_URI` or `DB_USER`/`DB_PASS` is configured; seamlessly falls back to a clean in-memory seeded store otherwise.
- **Backward Compatibility:** `LEGACY_CHEF_ID_MAP` cleanly resolves legacy IDs (`chef005TunaTartare` → `chef005JiroOno`, `chef006MatchaTiramisu` → `chef006YoshihiroNarisawa`).
- **Automated Testing & Hygiene:** `npm test` runs `node --test` + `supertest` — **`9/9` tests passing** (`274ms`); `npm audit` reports **`0 vulnerabilities`**.

---

## Tech Stack

- **Runtime & Framework:** Node.js `>=20.0.0` (deployed on `22.x`), Express `5.3.0`, CORS `2.8.6`
- **Security & Validation:** Helmet `9.0.0`, `express-rate-limit 8.7.6`, Zod `4.6.7`
- **Database & Config:** MongoDB Node Driver `8.0.0` (Atlas-ready + in-memory fallback), `dotenv 18.0.10`
- **Testing & Hosting:** Node native test runner (`node --test`), `supertest 7.3.2`, Vercel Serverless (`@vercel/node`)

---

## Project Structure

```text
japanese-master-chef-server/
├── Data/
│   ├── japaneseChef.json   # 6 authentic master chefs & 18 enriched signature recipes
│   ├── ourTeam.json        # 10 team member profiles
│   └── reviews.json        # 6 curated client reviews
├── services/
│   └── store.js            # Dual persistence store (MongoDB Atlas + in-memory fallback)
├── tests/
│   └── api.test.js         # Automated node:test + supertest API test suite (9 tests)
├── validation/
│   └── schemas.js          # Zod 4 schemas & error formatter for write endpoints
├── .env.example            # Optional environment variable template
├── index.js                # Express 5 app, middleware, query engine & route handlers
├── package.json            # Dependencies and scripts
├── README.md               # API documentation
└── vercel.json             # Vercel serverless routing config (@vercel/node)
```

---

## Local Development Setup

### Prerequisites
- [Node.js](https://nodejs.org/) v20+ (recommended: Node.js 22+)
- npm

### Steps

```bash
git clone https://github.com/kamru1i/japanese-master-chef-server.git
cd japanese-master-chef-server
npm install
cp .env.example .env   # Optional: set MONGODB_URI for Atlas persistence
npm test               # Run all 9 automated API tests
npm run dev            # Start with built-in node --watch on http://localhost:5000
```

---

## Environment Variables

| Variable | Required | Description / Example |
| :--- | :--- | :--- |
| `PORT` | No | Local port override (default `5000`) |
| `MONGODB_URI` | Optional | Full MongoDB Atlas connection string (enables `"mongodb"` mode) |
| `DB_USER` | Optional | Alternative Atlas username (used with `DB_PASS` & `DB_HOST`) |
| `DB_PASS` | Optional | Alternative Atlas password |
| `DB_HOST` | No | Atlas cluster host (default `cluster0.towmtg1.mongodb.net`) |
| `DB_NAME` | No | Target database name (default `japaneseMasterChef`) |
| `CORS_ORIGINS` | No | Comma-separated extra allowed CORS origins |

---

## CI/CD & Deployment

This repository is linked directly to **Vercel** via GitHub integration (`Node.js 22.x`, Fluid Compute). Every push to `main` automatically builds and deploys the updated Express 5 serverless function to production:

- **Primary Production URL:** https://japanese-master-chef-server.vercel.app/
- **Team Alias:** https://japanese-master-chef-server-kamru1i.vercel.app/

> Add `MONGODB_URI` (or `DB_USER` + `DB_PASS`) in **Vercel Dashboard → Settings → Environment Variables** and redeploy to switch `storage` from `"memory"` to `"mongodb"`.

---

## Author

**Kamrul Islam** — Full-Stack Web Developer
- GitHub: [@kamru1i](https://github.com/kamru1i)
- Live API: [japanese-master-chef-server.vercel.app](https://japanese-master-chef-server.vercel.app/)
- Companion Client Repo: [japanese-master-chef-client](https://github.com/kamru1i/japanese-master-chef-client)
