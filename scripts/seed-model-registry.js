/**
 * Seed script to populate the Model Registry with initial models and benchmark data
 *
 * Run with: node scripts/seed-model-registry.js
 */
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

// Check for .env file and load environment variables
const envPath = path.resolve(__dirname, "../.env");
if (fs.existsSync(envPath)) {
  require("dotenv").config({ path: envPath });
}

// Model schemas
const Model = mongoose.model(
  "Model",
  new mongoose.Schema({
    modelId: { type: String, required: true },
    provider: { type: String, required: true },
    active: { type: Boolean, default: true },
    description: String,
    capabilities: {
      contentTypes: [String],
      maxTokens: Number,
      streaming: Boolean,
    },
    pricing: {
      inputCostPer1kTokens: Number,
      outputCostPer1kTokens: Number,
      currency: String,
    },
    benchmarks: {
      type: Map,
      of: Number,
      default: {},
    },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  })
);

const ModelBenchmark = mongoose.model(
  "ModelBenchmark",
  new mongoose.Schema({
    modelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Model",
      required: true,
    },
    benchmarkType: { type: String, required: true },
    score: { type: Number, required: true },
    details: mongoose.Schema.Types.Mixed,
    runDate: { type: Date, default: Date.now },
    model: { type: mongoose.Schema.Types.ObjectId, ref: "Model" },
  })
);

// Add Customer schema
const Customer = mongoose.model(
  "Customer",
  new mongoose.Schema({
    customerId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    email: String,
    apiKey: String,
    active: { type: Boolean, default: true },
    settings: {
      defaultModel: String,
      costLimit: Number,
      allowedModels: [String],
      privacySensitive: Boolean,
    },
    usage: {
      totalCost: { type: Number, default: 0 },
      totalSavings: { type: Number, default: 0 },
      totalRequests: { type: Number, default: 0 },
      totalTokens: { type: Number, default: 0 },
    },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  })
);

// Sample model data
const models = [
  {
    modelId: "local-mock-model",
    provider: "local",
    description: "Mock LLM for testing (free)",
    active: true,
    capabilities: {
      contentTypes: ["text"],
      maxTokens: 1000,
      streaming: false,
    },
    pricing: {
      inputCostPer1kTokens: 0,
      outputCostPer1kTokens: 0,
      currency: "USD",
    },
    benchmarks: {
      humaneval: 0.5,
      gsm8k: 0.45,
      hellaswag: 0.65,
      mmlu: 0.4,
    },
  },
  {
    modelId: "mistralai/Mixtral-8x7B-Instruct-v0.1",
    provider: "huggingface",
    description: "Mixtral 8x7B Instruct from Mistral AI (open weights)",
    active: true,
    capabilities: {
      contentTypes: ["text"],
      maxTokens: 1024,
      streaming: false,
    },
    pricing: {
      inputCostPer1kTokens: 0,
      outputCostPer1kTokens: 0,
      currency: "USD",
    },
    benchmarks: {
      humaneval: 0.75,
      gsm8k: 0.65,
      hellaswag: 0.7,
      mmlu: 0.72,
    },
  },
  {
    modelId: "venice",
    provider: "venice",
    description: "Privacy-focused model for sensitive content",
    active: true,
    capabilities: {
      contentTypes: ["text"],
      maxTokens: 1024,
      streaming: false,
    },
    pricing: {
      inputCostPer1kTokens: 0.0003,
      outputCostPer1kTokens: 0.0006,
      currency: "USD",
    },
    benchmarks: {
      humaneval: 0.65,
      gsm8k: 0.55,
      hellaswag: 0.68,
      mmlu: 0.6,
    },
  },
];

// Sample customer data
const customers = [
  {
    customerId: "acme-corp",
    name: "ACME Corporation",
    email: "admin@acmecorp.example",
    apiKey: "path-acme1234567890",
    active: true,
    settings: {
      defaultModel: "local-mock-model",
      costLimit: 100,
      allowedModels: [
        "local-mock-model",
        "mistralai/Mixtral-8x7B-Instruct-v0.1",
      ],
      privacySensitive: false,
    },
  },
  {
    customerId: "finance-plus",
    name: "Finance Plus Inc.",
    email: "tech@financeplus.example",
    apiKey: "path-finance1234567890",
    active: true,
    settings: {
      defaultModel: "venice",
      costLimit: 500,
      allowedModels: ["venice"],
      privacySensitive: true,
    },
  },
  {
    customerId: "tech-innovators",
    name: "Tech Innovators LLC",
    email: "developers@techinnovators.example",
    apiKey: "path-techinnovators1234567890",
    active: true,
    settings: {
      defaultModel: "mistralai/Mixtral-8x7B-Instruct-v0.1",
      costLimit: 1000,
      allowedModels: [
        "local-mock-model",
        "mistralai/Mixtral-8x7B-Instruct-v0.1",
        "venice",
      ],
      privacySensitive: false,
    },
  },
];

async function seedDatabase() {
  try {
    // Connect to MongoDB
    console.log("Connecting to MongoDB...");
    const mongoUri =
      process.env.MONGODB_URI || "mongodb://localhost:27017/pathfinder";
    await mongoose.connect(mongoUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log("Connected to MongoDB successfully");

    // Clear existing data
    console.log("Clearing existing data...");
    await Model.deleteMany({});
    await ModelBenchmark.deleteMany({});
    await Customer.deleteMany({});

    // Insert models
    console.log("Inserting model data...");
    const createdModels = await Model.insertMany(models);
    console.log(`Inserted ${createdModels.length} models`);

    // Create benchmark records
    const benchmarks = [];
    for (const model of createdModels) {
      for (const [benchmarkType, score] of Object.entries(
        model.benchmarks.toJSON()
      )) {
        benchmarks.push({
          modelId: model._id,
          benchmarkType,
          score,
          details: { source: "Seed data" },
          model: model._id,
        });
      }
    }

    const createdBenchmarks = await ModelBenchmark.insertMany(benchmarks);
    console.log(`Created ${createdBenchmarks.length} benchmark records`);

    // Insert customers
    console.log("Inserting customer data...");
    const createdCustomers = await Customer.insertMany(customers);
    console.log(`Inserted ${createdCustomers.length} customers`);

    console.log("Database seeding completed successfully!");
  } catch (error) {
    console.error("Error seeding database:", error);
  } finally {
    // Close connection
    await mongoose.connection.close();
    console.log("MongoDB connection closed");
  }
}

// Run the seeding function
seedDatabase();
