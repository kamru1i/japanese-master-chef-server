const { describe, it, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

process.env.NODE_ENV = "test";

const app = require("../index");
const { createMemoryStore } = require("../services/store");

beforeEach(() => {
  app.setStore(createMemoryStore());
});

describe("Japanese Master Chef API", () => {
  it("GET / returns health metadata and security headers", async () => {
    const res = await request(app).get("/");
    assert.equal(res.status, 200);
    assert.equal(res.body.status, "ok");
    assert.equal(res.body.siteName, "Japanese Master Chef");
    assert.equal(res.body.storage, "memory");
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.equal(res.headers["x-frame-options"], "DENY");
    assert.equal(res.headers["referrer-policy"], "strict-origin-when-cross-origin");
    assert.equal(res.headers["x-powered-by"], undefined);
  });

  it("GET /allChefData supports search, specialty, minRating, and sorting", async () => {
    const allRes = await request(app).get("/allChefData");
    assert.equal(allRes.status, 200);
    assert.equal(allRes.body.chefs.length, 6);
    assert.equal(allRes.body.total, 6);

    const searchRes = await request(app).get("/allChefData?q=jiro");
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.chefs.length, 1);
    assert.equal(searchRes.body.chefs[0].name, "Jiro Ono");

    const specialtyRes = await request(app).get("/allChefData?specialty=kaiseki");
    assert.equal(specialtyRes.status, 200);
    assert.equal(specialtyRes.body.chefs.length, 1);
    assert.equal(specialtyRes.body.chefs[0].chefId, "chef002YoshihiroMurata");

    const sortLikesRes = await request(app).get("/allChefData?sort=likes");
    assert.equal(sortLikesRes.status, 200);
    assert.ok(sortLikesRes.body.chefs[0].likes >= sortLikesRes.body.chefs[1].likes);
    assert.equal(sortLikesRes.body.chefs[0].chefId, "chef005JiroOno");

    const sortExpRes = await request(app).get("/allChefData?sort=experience");
    assert.equal(sortExpRes.body.chefs[0].experience_years, 65);

    const sortRecipesRes = await request(app).get("/allChefData?sort=recipes");
    assert.equal(sortRecipesRes.body.chefs[0].num_recipes, 100);

    const sortRatingRes = await request(app).get("/allChefData?sort=rating&minRating=4.7");
    assert.equal(sortRatingRes.status, 200);
    assert.ok(sortRatingRes.body.chefs.length >= 2);
  });

  it("GET /allChefData/:id resolves valid, legacy alias, and 404 IDs", async () => {
    const validRes = await request(app).get("/allChefData/chef001TakashiSaito");
    assert.equal(validRes.status, 200);
    assert.equal(validRes.body.name, "Takashi Saito");

    const legacyRes = await request(app).get("/allChefData/chef005TunaTartare");
    assert.equal(legacyRes.status, 200);
    assert.equal(legacyRes.body.chefId, "chef005JiroOno");
    assert.equal(legacyRes.body.name, "Jiro Ono");

    const missingRes = await request(app).get("/allChefData/unknown-chef");
    assert.equal(missingRes.status, 404);
    assert.deepEqual(missingRes.body, { error: "Chef not found" });
  });

  it("POST /allChefData/:id/like toggles likes and validates input", async () => {
    const before = await request(app).get("/allChefData/chef001TakashiSaito");
    const likeRes = await request(app)
      .post("/allChefData/chef001TakashiSaito/like")
      .send({ action: "like" });
    assert.equal(likeRes.status, 200);
    assert.equal(likeRes.body.likes, before.body.likes + 1);

    const unlikeRes = await request(app)
      .post("/allChefData/chef001TakashiSaito/like")
      .send({ action: "unlike" });
    assert.equal(unlikeRes.status, 200);
    assert.equal(unlikeRes.body.likes, before.body.likes);

    const badRes = await request(app)
      .post("/allChefData/chef001TakashiSaito/like")
      .send({ action: "invalid" });
    assert.equal(badRes.status, 400);

    const missingRes = await request(app)
      .post("/allChefData/nope/like")
      .send({ action: "like" });
    assert.equal(missingRes.status, 404);
  });

  it("GET /recipes filters, sorts, and paginates all chef recipes", async () => {
    const page1 = await request(app).get("/recipes?page=1&limit=6");
    assert.equal(page1.status, 200);
    assert.equal(page1.body.recipes.length, 6);
    assert.equal(page1.body.pagination.total, 18);
    assert.equal(page1.body.pagination.totalPages, 3);
    assert.ok(Array.isArray(page1.body.categories));
    assert.ok(page1.body.categories.length >= 4);

    const ingRes = await request(app).get("/recipes?ingredient=wasabi");
    assert.equal(ingRes.status, 200);
    assert.ok(ingRes.body.recipes.length >= 1);

    const catRes = await request(app).get(
      "/recipes?category=Sushi%20%26%20Sashimi&difficulty=Master&minRating=4.7"
    );
    assert.equal(catRes.status, 200);
    assert.ok(catRes.body.recipes.length >= 1);
    assert.ok(
      catRes.body.recipes.every((r) => r.difficulty === "Master" && r.rating >= 4.7)
    );

    const quickRes = await request(app).get("/recipes?sort=quickest&limit=5");
    assert.equal(quickRes.status, 200);
    const t0 = quickRes.body.recipes[0].prep_time + quickRes.body.recipes[0].cook_time;
    const t1 = quickRes.body.recipes[1].prep_time + quickRes.body.recipes[1].cook_time;
    assert.ok(t0 <= t1);
  });

  it("GET /reviews and POST /reviews persist valid reviews and reject invalid input", async () => {
    const initial = await request(app).get("/reviews");
    assert.equal(initial.status, 200);
    assert.equal(initial.body.length, 6);

    const invalid = await request(app)
      .post("/reviews")
      .send({ name: "A", review: "short", rating: 8 });
    assert.equal(invalid.status, 400);

    const created = await request(app).post("/reviews").send({
      name: "Kenji Reviewer",
      designation: "Sushi Lover",
      chefName: "Jiro Ono",
      review: "Unbelievable attention to rice temperature and fresh seafood quality.",
      rating: 5,
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.name, "Kenji Reviewer");

    const updated = await request(app).get("/reviews");
    assert.equal(updated.body.length, 7);
    assert.equal(updated.body[0].name, "Kenji Reviewer");
  });

  it("POST /newsletter creates, detects duplicates, and validates email", async () => {
    const bad = await request(app)
      .post("/newsletter")
      .send({ email: "not-an-email" });
    assert.equal(bad.status, 400);

    const first = await request(app)
      .post("/newsletter")
      .send({ email: "chef.fan@example.com" });
    assert.equal(first.status, 201);
    assert.equal(first.body.alreadySubscribed, false);

    const dup = await request(app)
      .post("/newsletter")
      .send({ email: "chef.fan@example.com" });
    assert.equal(dup.status, 200);
    assert.equal(dup.body.alreadySubscribed, true);
  });

  it("POST /contact validates and stores contact messages", async () => {
    const bad = await request(app).post("/contact").send({ name: "X" });
    assert.equal(bad.status, 400);

    const ok = await request(app).post("/contact").send({
      name: "Amina Rahman",
      email: "amina@example.com",
      number: "+8801700000000",
      message: "Hello! I would love to inquire about a private dining workshop.",
    });
    assert.equal(ok.status, 201);
    assert.ok(ok.body.id);
  });

  it("GET /teams returns team members and unknown routes return 404", async () => {
    const teamsRes = await request(app).get("/teams");
    assert.equal(teamsRes.status, 200);
    assert.equal(teamsRes.body.length, 10);

    const notFound = await request(app).get("/does-not-exist");
    assert.equal(notFound.status, 404);
    assert.deepEqual(notFound.body, { error: "Route not found" });
  });
});
