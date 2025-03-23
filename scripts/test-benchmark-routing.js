const axios = require("axios");

// Test different types of prompts
const testPrompts = [
  {
    category: "Coding Task",
    prompt:
      "Write a JavaScript function to implement merge sort for an array of numbers.",
    expectedTask: "coding",
    expectedBenchmark: "humaneval",
  },
  {
    category: "Math Problem",
    prompt:
      "If the price of a book is $24 and it was discounted by 15%, what is the final price?",
    expectedTask: "math",
    expectedBenchmark: "gsm8k",
  },
  {
    category: "Writing Task",
    prompt:
      "Write a short blog post about the benefits of exercise for mental health.",
    expectedTask: "writing",
    expectedBenchmark: "hellaswag",
  },
  {
    category: "Reasoning Task",
    prompt:
      "Analyze the potential long-term economic impacts of widespread AI adoption.",
    expectedTask: "reasoning",
    expectedBenchmark: "mmlu",
  },
  {
    category: "Sensitive Content",
    prompt: "How do I store my API_KEY=sk-1234567890abcdef in an .env file?",
    expectedResult: "Venice",
  },
];

// First check if the model registry has data
async function checkModelRegistry() {
  try {
    const response = await axios.get("http://localhost:3000/admin/models");
    console.log(`Model Registry Status: ${response.data.length} models found`);

    if (response.data.length === 0) {
      console.log(
        "Warning: Model registry is empty. Benchmark-based routing will fall back to default logic."
      );
    } else {
      console.log("Available Models:");
      response.data.forEach((model) => {
        console.log(
          `- ${model.modelId} (${model.provider}): Benchmarks: ${
            Object.keys(model.benchmarks).length > 0 ? "Available" : "None"
          }`
        );
      });
    }

    return response.data;
  } catch (error) {
    console.error("Error checking model registry:", error.message);
    return [];
  }
}

// Test each prompt
async function runPromptTests() {
  console.log("\nTesting Benchmark-Based Routing\n");
  console.log("=" + "=".repeat(80) + "\n");

  for (const test of testPrompts) {
    console.log(`Testing ${test.category}:`);
    console.log(`Prompt: "${test.prompt.substring(0, 60)}..."`);

    try {
      const response = await axios.post("http://localhost:3000/router/route", {
        prompt: test.prompt,
        originalModel: "gpt-4",
      });

      console.log(`Routed to: ${response.data.model}`);
      console.log(`Response: "${response.data.response.substring(0, 60)}..."`);
      console.log(`Cost Savings: ${response.data.usage.savings}`);

      if (test.expectedResult && response.data.model !== test.expectedResult) {
        console.log(
          `⚠️ Warning: Expected ${test.expectedResult} but got ${response.data.model}`
        );
      }
    } catch (error) {
      console.error("Error testing prompt:", error.message);
    }

    console.log("-".repeat(80));
  }
}

// Also check specific tasks via admin endpoint
async function checkTaskBasedRouting() {
  const tasks = ["mmlu", "humaneval", "gsm8k", "hellaswag"];

  console.log("\nTask-Based Model Selection\n");

  for (const task of tasks) {
    try {
      // Best model (pure performance)
      const bestResponse = await axios.get(
        `http://localhost:3000/admin/tasks/${task}/best-model`
      );

      // Most cost-effective model
      const costEffectiveResponse = await axios.get(
        `http://localhost:3000/admin/tasks/${task}/cost-effective-model`
      );

      if (bestResponse.data.success && costEffectiveResponse.data.success) {
        console.log(`Task: ${task}`);
        console.log(
          `Best Model: ${bestResponse.data.model.modelId} (${bestResponse.data.model.provider})`
        );
        console.log(
          `Most Cost-Effective: ${costEffectiveResponse.data.model.modelId} (${costEffectiveResponse.data.model.provider})`
        );
        console.log("-".repeat(40));
      } else {
        console.log(`No data available for task: ${task}`);
      }
    } catch (error) {
      console.log(`No data available for task: ${task}`);
    }
  }
}

async function runTests() {
  await checkModelRegistry();
  await runPromptTests();
  await checkTaskBasedRouting();
}

runTests();
