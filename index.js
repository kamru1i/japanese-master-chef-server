const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
require("dotenv").config({ quiet: true });

const { getStore, setStore, resetStore } = require("./services/store");
const {
  likeSchema,
  reviewSchema,
  newsletterSchema,
  contactSchema,
  formatZodError,
} = require("./validation/schemas");

const app = express();
const port = process.env.PORT || 5000;

app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

const extraOrigins = String(process.env.CORS_ORIGINS || "")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

app.use(
  cors(
    extraOrigins.length > 0
      ? {
          origin: [
            "https://japanese-master-chef.web.app",
            "https://japanese-master-chef.firebaseapp.com",
            "http://localhost:5173",
            "http://localhost:4173",
            ...extraOrigins,
          ],
        }
      : undefined
  )
);

app.use(express.json({ limit: "100kb" }));

const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
  message: { error: "Too many submissions, please try again later." },
});

function getAverageRating(chef) {
  const recipes = Array.isArray(chef?.recipes) ? chef.recipes : [];
  if (recipes.length === 0) return 0;
  const sum = recipes.reduce((acc, item) => acc + (Number(item.rating) || 0), 0);
  return sum / recipes.length;
}

function filterAndSortChefs(chefs, query = {}) {
  let result = chefs.slice();

  const search =
    typeof query.q === "string" ? query.q.trim().toLowerCase() : "";
  if (search) {
    result = result.filter((chef) => {
      const chefText = [chef.name, chef.description, chef.specialty, chef.region]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (chefText.includes(search)) return true;
      return (chef.recipes || []).some((recipe) => {
        const ingredients = (recipe.ingredients || []).join(" ");
        return `${recipe.name || ""} ${ingredients}`
          .toLowerCase()
          .includes(search);
      });
    });
  }

  const specialty =
    typeof query.specialty === "string"
      ? query.specialty.trim().toLowerCase()
      : "";
  if (specialty && specialty !== "all") {
    result = result.filter((chef) =>
      String(chef.specialty || "").toLowerCase().includes(specialty)
    );
  }

  if (query.minRating !== undefined && query.minRating !== "") {
    const minRating = Number(query.minRating);
    if (Number.isFinite(minRating) && minRating > 0) {
      result = result.filter((chef) => getAverageRating(chef) >= minRating);
    }
  }

  const sort = typeof query.sort === "string" ? query.sort.toLowerCase() : "";
  if (sort === "likes") {
    result.sort((a, b) => (Number(b.likes) || 0) - (Number(a.likes) || 0));
  } else if (sort === "experience") {
    result.sort(
      (a, b) =>
        (Number(b.experience_years) || 0) - (Number(a.experience_years) || 0)
    );
  } else if (sort === "recipes") {
    result.sort(
      (a, b) => (Number(b.num_recipes) || 0) - (Number(a.num_recipes) || 0)
    );
  } else if (sort === "rating") {
    result.sort((a, b) => getAverageRating(b) - getAverageRating(a));
  }

  return result;
}

function flattenAndQueryRecipes(chefs, query = {}) {
  const allRecipes = [];
  const categorySet = new Set();

  chefs.forEach((chef) => {
    (chef.recipes || []).forEach((recipe) => {
      if (recipe.category) {
        categorySet.add(recipe.category);
      }
      allRecipes.push({
        ...recipe,
        chefId: chef.chefId,
        chefName: chef.name,
        chefPicture: chef.picture,
        chefSpecialty: chef.specialty || "",
      });
    });
  });

  let result = allRecipes.slice();

  const search =
    typeof query.q === "string" ? query.q.trim().toLowerCase() : "";
  if (search) {
    result = result.filter((recipe) => {
      const hay = [
        recipe.name,
        recipe.chefName,
        recipe.category,
        recipe.difficulty,
        recipe.cooking_method,
        ...(recipe.ingredients || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(search);
    });
  }

  const ingredient =
    typeof query.ingredient === "string"
      ? query.ingredient.trim().toLowerCase()
      : "";
  if (ingredient) {
    result = result.filter((recipe) =>
      (recipe.ingredients || []).some((item) =>
        item.toLowerCase().includes(ingredient)
      )
    );
  }

  const category =
    typeof query.category === "string" ? query.category.trim().toLowerCase() : "";
  if (category && category !== "all") {
    result = result.filter(
      (recipe) => String(recipe.category || "").toLowerCase() === category
    );
  }

  const difficulty =
    typeof query.difficulty === "string"
      ? query.difficulty.trim().toLowerCase()
      : "";
  if (difficulty && difficulty !== "all") {
    result = result.filter(
      (recipe) => String(recipe.difficulty || "").toLowerCase() === difficulty
    );
  }

  if (query.minRating !== undefined && query.minRating !== "") {
    const minRating = Number(query.minRating);
    if (Number.isFinite(minRating) && minRating > 0) {
      result = result.filter((recipe) => (Number(recipe.rating) || 0) >= minRating);
    }
  }

  const sort = typeof query.sort === "string" ? query.sort.toLowerCase() : "";
  if (sort === "quickest") {
    result.sort(
      (a, b) =>
        (Number(a.prep_time) || 0) +
        (Number(a.cook_time) || 0) -
        ((Number(b.prep_time) || 0) + (Number(b.cook_time) || 0))
    );
  } else if (sort === "name") {
    result.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  } else {
    result.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
  }

  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(50, rawLimit) : 6;
  const total = result.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;

  return {
    recipes: result.slice(start, start + limit),
    categories: Array.from(categorySet).sort(),
    pagination: {
      total,
      page: safePage,
      limit,
      totalPages,
    },
  };
}

app.get("/", (req, res) => {
  const store = getStore();
  res.json({
    siteName: "Japanese Master Chef",
    status: "ok",
    storage: store.mode,
    endpoints: [
      "/allChefData",
      "/allChefData/:id",
      "/allChefData/:id/like",
      "/recipes",
      "/reviews",
      "/newsletter",
      "/contact",
      "/teams",
    ],
  });
});

app.get("/allChefData", async (req, res, next) => {
  try {
    const chefs = await getStore().listChefs();
    const filtered = filterAndSortChefs(chefs, req.query);
    res.json({ chefs: filtered, total: filtered.length });
  } catch (err) {
    next(err);
  }
});

app.get("/allChefData/:id", async (req, res, next) => {
  try {
    const chef = await getStore().getChefById(req.params.id);
    if (!chef) {
      return res.status(404).json({ error: "Chef not found" });
    }
    return res.json(chef);
  } catch (err) {
    return next(err);
  }
});

app.post("/allChefData/:id/like", writeLimiter, async (req, res, next) => {
  try {
    const parsed = likeSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error) });
    }
    const result = await getStore().toggleChefLike(
      req.params.id,
      parsed.data.action
    );
    if (!result) {
      return res.status(404).json({ error: "Chef not found" });
    }
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

app.get("/recipes", async (req, res, next) => {
  try {
    const chefs = await getStore().listChefs();
    res.json(flattenAndQueryRecipes(chefs, req.query));
  } catch (err) {
    next(err);
  }
});

app.get("/reviews", async (req, res, next) => {
  try {
    const reviews = await getStore().listReviews();
    res.json(reviews);
  } catch (err) {
    next(err);
  }
});

app.post("/reviews", writeLimiter, async (req, res, next) => {
  try {
    const parsed = reviewSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error) });
    }
    const created = await getStore().createReview(parsed.data);
    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

app.post("/newsletter", writeLimiter, async (req, res, next) => {
  try {
    const parsed = newsletterSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error) });
    }
    const result = await getStore().subscribeNewsletter(parsed.data.email);
    return res.status(result.alreadySubscribed ? 200 : 201).json({
      ...result,
      message: result.alreadySubscribed
        ? "This email is already subscribed to our newsletter."
        : "Subscribed successfully! Welcome to Japanese Master Chef.",
    });
  } catch (err) {
    return next(err);
  }
});

app.post("/contact", writeLimiter, async (req, res, next) => {
  try {
    const parsed = contactSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error) });
    }
    const result = await getStore().createContactMessage(parsed.data);
    return res.status(201).json({
      ...result,
      message: "Message received! Our culinary team will get back to you soon.",
    });
  } catch (err) {
    return next(err);
  }
});

app.get("/teams", async (req, res, next) => {
  try {
    const teams = await getStore().listTeams();
    res.json(teams);
  } catch (err) {
    next(err);
  }
});

app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use((err, req, res, _next) => {
  console.error("Server error:", err.message);
  res.status(err.statusCode || 500).json({
    error: err.statusCode === 500 || !err.statusCode ? "Internal server error" : err.message,
  });
});

app.setStore = setStore;
app.resetStore = resetStore;

if (require.main === module) {
  app.listen(port, () => {
    console.log(`Japanese Master Chef server is running on port ${port}`);
  });
}

module.exports = app;
