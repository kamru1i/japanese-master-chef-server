<div align="center">

# Japanese Master Chef — Server (REST API)

**A lightweight, security-hardened Express 5 REST API powering the Japanese Master Chef culinary showcase — serving master chef profiles, signature recipes, client reviews, and team data with automated Vercel deployments.**

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=flat-square&logo=node.js&logoColor=fff)](https://nodejs.org/)
[![Express 5](https://img.shields.io/badge/Express-5.3-000000?style=flat-square&logo=express&logoColor=fff)](https://expressjs.com/)
[![CORS](https://img.shields.io/badge/CORS-enabled-0d6efd?style=flat-square)](https://github.com/expressjs/cors)
[![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?style=flat-square&logo=vercel&logoColor=fff)](https://japanese-master-chef-server.vercel.app/)
[![Security Audit](https://img.shields.io/badge/npm%20audit-0%20vulnerabilities-success?style=flat-square)](./package.json)

**[Live API](https://japanese-master-chef-server.vercel.app/)** · **[Live Frontend App](https://japanese-master-chef.web.app/)** · **[Client Repository](https://github.com/kamru1i/japanese-master-chef-client)**

</div>

---

## Project Overview

**Japanese Master Chef — Server** is the companion REST API backend for **[Japanese Master Chef](https://github.com/kamru1i/japanese-master-chef-client)**. Built with **Node.js** and **Express 5**, it provides clean JSON endpoints, HTTP security headers, structured `404` / `500` error handling, and zero-config serverless deployment on **Vercel**.

---

## API Endpoints

| Method | Endpoint | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Health check returning `{ siteName, status, endpoints }` | `200` |
| `GET` | `/allChefData` | Returns all `6` master chefs with nested signature recipes | `200` |
| `GET` | `/allChefData/:id` | Returns a single chef profile and recipes by `chefId` | `200`, `404` |
| `GET` | `/reviews` | Returns all `6` client reviews with ratings | `200` |
| `GET` | `/teams` | Returns all `10` team members | `200` |

### Error Response Example (`404 Not Found`)

```json
{
  "error": "Chef not found"
}
```

---

## Security & Engineering Highlights

- **HTTP Hardening:**
  - `x-powered-by` header disabled to avoid framework fingerprinting
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
- **Resilient Routing:**
  - Trimmed ID lookups with structured `404` JSON responses for unknown chefs and unmatched routes
  - Global Express 5 error handler returning clean `500` JSON without leaking stack traces
  - Exported `app` with `require.main === module` guard for local runs, tests, and Vercel serverless execution
- **Dependency Health:** **`0 vulnerabilities`** (`npm audit` clean on `express@^5.3.0` and `cors@^2.8.6`; built-in `node --watch` replaces `nodemon`)

---

## Project Structure

```text
japanese-master-chef-server/
├── Data/
│   ├── japaneseChef.json   # 6 master chefs & 18 signature recipes
│   ├── ourTeam.json        # 10 team member profiles
│   └── reviews.json        # 6 client review entries
├── index.js                # Express 5 app, security headers & routes
├── package.json            # Dependencies and scripts
├── README.md               # API documentation
└── vercel.json             # Vercel serverless config (@vercel/node)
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
npm run dev   # or: npm start
```

Runs on `http://localhost:5000` by default (override via the `PORT` environment variable).

### Quick Smoke Checks

```bash
curl http://localhost:5000/
curl http://localhost:5000/allChefData
curl http://localhost:5000/allChefData/chef001TakashiSaito
curl http://localhost:5000/reviews
curl http://localhost:5000/teams
```

---

## Deployment

This repository is linked directly to **Vercel** via GitHub integration (`Node.js 22.x`, Fluid Compute). Every push to `main` automatically deploys the updated Express 5 API to production:

- **Primary Production URL:** https://japanese-master-chef-server.vercel.app/
- **Team Alias:** https://japanese-master-chef-server-kamru1i.vercel.app/

---

## Author

**Kamrul Islam** — Full-Stack Web Developer
- GitHub: [@kamru1i](https://github.com/kamru1i)
- Live App: [japanese-master-chef.web.app](https://japanese-master-chef.web.app/)
- Companion Client Repo: [japanese-master-chef-client](https://github.com/kamru1i/japanese-master-chef-client)
