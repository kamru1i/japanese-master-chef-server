const crypto = require("crypto");
const { MongoClient, ServerApiVersion } = require("mongodb");

const seedChefData = require("../Data/japaneseChef.json");
const seedReviews = require("../Data/reviews.json");
const seedTeams = require("../Data/ourTeam.json");

const LEGACY_CHEF_ID_MAP = {
  chef005TunaTartare: "chef005JiroOno",
  chef006MatchaTiramisu: "chef006YoshihiroNarisawa",
};

function resolveChefId(rawId) {
  const trimmed = typeof rawId === "string" ? rawId.trim() : "";
  return LEGACY_CHEF_ID_MAP[trimmed] || trimmed;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function getMongoUri() {
  if (process.env.MONGODB_URI && process.env.MONGODB_URI.trim()) {
    return process.env.MONGODB_URI.trim();
  }
  const dbUser = process.env.DB_USER?.trim();
  const dbPass = process.env.DB_PASS?.trim();
  const dbHost = process.env.DB_HOST?.trim() || "cluster0.towmtg1.mongodb.net";
  if (dbUser && dbPass) {
    return `mongodb+srv://${encodeURIComponent(dbUser)}:${encodeURIComponent(
      dbPass
    )}@${dbHost}/?retryWrites=true&w=majority`;
  }
  return null;
}

function createMemoryStore() {
  const chefs = clone(seedChefData.chefs);
  const reviews = clone(seedReviews);
  const teams = clone(seedTeams);
  const newsletter = new Map();
  const contacts = [];

  return {
    mode: "memory",
    async listChefs() {
      return clone(chefs);
    },
    async getChefById(id) {
      const targetId = resolveChefId(id);
      const found = chefs.find((chef) => chef.chefId === targetId);
      return found ? clone(found) : null;
    },
    async toggleChefLike(id, action = "like") {
      const targetId = resolveChefId(id);
      const chef = chefs.find((item) => item.chefId === targetId);
      if (!chef) return null;
      const delta = action === "unlike" ? -1 : 1;
      chef.likes = Math.max(0, Number(chef.likes || 0) + delta);
      return { chefId: chef.chefId, likes: chef.likes, action };
    },
    async listReviews() {
      return clone(reviews).sort(
        (a, b) =>
          (Date.parse(b.createdAt || "") || 0) -
          (Date.parse(a.createdAt || "") || 0)
      );
    },
    async createReview(payload) {
      const record = {
        id: crypto.randomUUID(),
        name: payload.name,
        designation: payload.designation || "Food Enthusiast",
        chefName: payload.chefName || "Japanese Master Chef",
        review: payload.review,
        rating: Number(payload.rating),
        createdAt: new Date().toISOString(),
      };
      reviews.unshift(record);
      return clone(record);
    },
    async subscribeNewsletter(email) {
      if (newsletter.has(email)) {
        return { email, alreadySubscribed: true };
      }
      const record = {
        id: crypto.randomUUID(),
        email,
        createdAt: new Date().toISOString(),
      };
      newsletter.set(email, record);
      return { email, alreadySubscribed: false, id: record.id };
    },
    async createContactMessage(payload) {
      const record = {
        id: crypto.randomUUID(),
        name: payload.name,
        email: payload.email,
        number: payload.number,
        message: payload.message,
        createdAt: new Date().toISOString(),
      };
      contacts.push(record);
      return { id: record.id, createdAt: record.createdAt };
    },
    async listTeams() {
      return clone(teams);
    },
  };
}

let mongoCollectionsPromise = null;
let defaultMemoryStore = createMemoryStore();
let customStore = null;

async function getMongoCollections() {
  if (!mongoCollectionsPromise) {
    const uri = getMongoUri();
    const dbName = process.env.DB_NAME?.trim() || "japaneseMasterChef";
    const client = new MongoClient(uri, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
    });

    mongoCollectionsPromise = client
      .connect()
      .then(async (connectedClient) => {
        const db = connectedClient.db(dbName);
        const chefs = db.collection("chefs");
        const reviews = db.collection("reviews");
        const newsletterSubscribers = db.collection("newsletterSubscribers");
        const contactMessages = db.collection("contactMessages");

        if ((await chefs.countDocuments()) === 0) {
          await chefs.insertMany(clone(seedChefData.chefs));
        }
        if ((await reviews.countDocuments()) === 0) {
          await reviews.insertMany(clone(seedReviews));
        }

        return { chefs, reviews, newsletterSubscribers, contactMessages };
      })
      .catch((error) => {
        mongoCollectionsPromise = null;
        throw error;
      });
  }

  return mongoCollectionsPromise;
}

function createMongoStore() {
  return {
    mode: "mongodb",
    async listChefs() {
      const { chefs } = await getMongoCollections();
      return chefs.find({}, { projection: { _id: 0 } }).toArray();
    },
    async getChefById(id) {
      const { chefs } = await getMongoCollections();
      const targetId = resolveChefId(id);
      return chefs.findOne({ chefId: targetId }, { projection: { _id: 0 } });
    },
    async toggleChefLike(id, action = "like") {
      const { chefs } = await getMongoCollections();
      const targetId = resolveChefId(id);
      const delta = action === "unlike" ? -1 : 1;
      const result = await chefs.findOneAndUpdate(
        { chefId: targetId },
        { $inc: { likes: delta } },
        { returnDocument: "after", projection: { _id: 0, chefId: 1, likes: 1 } }
      );
      if (!result) return null;
      const safeLikes = Math.max(0, Number(result.likes || 0));
      if (safeLikes !== result.likes) {
        await chefs.updateOne({ chefId: targetId }, { $set: { likes: safeLikes } });
      }
      return { chefId: result.chefId, likes: safeLikes, action };
    },
    async listReviews() {
      const { reviews } = await getMongoCollections();
      return reviews
        .find({}, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .toArray();
    },
    async createReview(payload) {
      const { reviews } = await getMongoCollections();
      const record = {
        id: crypto.randomUUID(),
        name: payload.name,
        designation: payload.designation || "Food Enthusiast",
        chefName: payload.chefName || "Japanese Master Chef",
        review: payload.review,
        rating: Number(payload.rating),
        createdAt: new Date().toISOString(),
      };
      await reviews.insertOne({ ...record });
      return record;
    },
    async subscribeNewsletter(email) {
      const { newsletterSubscribers } = await getMongoCollections();
      const existing = await newsletterSubscribers.findOne({ email });
      if (existing) {
        return { email, alreadySubscribed: true };
      }
      const record = {
        id: crypto.randomUUID(),
        email,
        createdAt: new Date().toISOString(),
      };
      await newsletterSubscribers.insertOne({ ...record });
      return { email, alreadySubscribed: false, id: record.id };
    },
    async createContactMessage(payload) {
      const { contactMessages } = await getMongoCollections();
      const record = {
        id: crypto.randomUUID(),
        name: payload.name,
        email: payload.email,
        number: payload.number,
        message: payload.message,
        createdAt: new Date().toISOString(),
      };
      await contactMessages.insertOne({ ...record });
      return { id: record.id, createdAt: record.createdAt };
    },
    async listTeams() {
      return clone(seedTeams);
    },
  };
}

function getStore() {
  if (customStore) return customStore;
  if (getMongoUri() && process.env.NODE_ENV !== "test") {
    return createMongoStore();
  }
  return defaultMemoryStore;
}

function setStore(store) {
  customStore = store;
}

function resetStore() {
  customStore = null;
  defaultMemoryStore = createMemoryStore();
}

module.exports = {
  LEGACY_CHEF_ID_MAP,
  resolveChefId,
  createMemoryStore,
  getStore,
  setStore,
  resetStore,
};
