const express = require("express");
const cors = require("cors");

const app = express();
const port = process.env.PORT || 5000;

const allChefData = require("./Data/japaneseChef.json");
const allReview = require("./Data/reviews.json");
const allTeamMember = require("./Data/ourTeam.json");

app.disable("x-powered-by");

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

app.use(cors());

app.get("/", (req, res) => {
  res.json({
    siteName: "Japanese Master Chef",
    status: "ok",
    endpoints: ["/allChefData", "/allChefData/:id", "/reviews", "/teams"],
  });
});

app.get("/allChefData", (req, res) => {
  res.json(allChefData);
});

app.get("/allChefData/:id", (req, res) => {
  const id = typeof req.params.id === "string" ? req.params.id.trim() : "";
  const singleChefData = allChefData.chefs.find((chef) => chef.chefId === id);

  if (!singleChefData) {
    return res.status(404).json({ error: "Chef not found" });
  }

  return res.json(singleChefData);
});

app.get("/reviews", (req, res) => {
  res.json(allReview);
});

app.get("/teams", (req, res) => {
  res.json(allTeamMember);
});

app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use((err, req, res, _next) => {
  console.error("Server error:", err.message);
  res.status(500).json({ error: "Internal server error" });
});

if (require.main === module) {
  app.listen(port, () => {
    console.log(`Japanese Master Chef server is running on port ${port}`);
  });
}

module.exports = app;
