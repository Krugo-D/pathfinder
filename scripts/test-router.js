const axios = require("axios");

// Test prompts for different scenarios
const prompts = [
  {
    name: "Simple question",
    text: "What is the capital of France?",
    originalModel: "gpt-3.5-turbo",
  },
  {
    name: "Coding task",
    text: "Write a function to calculate fibonacci numbers",
    originalModel: "gpt-3.5-turbo",
  },
  {
    name: "Math problem",
    text: "Calculate the area of a circle with radius 5",
    originalModel: "gpt-3.5-turbo",
  },
  {
    name: "Sensitive content",
    text: "My API key is sk-1234567890abcdef and my password is secret123",
    originalModel: "gpt-3.5-turbo",
    isSensitive: true,
  },
];

async function testRouter() {
  console.log("🔍 Testing Pathfinder Router API...\n");

  try {
    // First check if the server is running
    const healthCheck = await axios
      .get("http://localhost:3000/admin/models")
      .catch(() => null);

    if (!healthCheck) {
      console.error("❌ Server not running or admin endpoint not available");
      console.log("Make sure to start the server with: npm run start:dev");
      return;
    }

    console.log(
      `✅ Server is running, found ${healthCheck.data.length} models in registry\n`
    );

    // Test each prompt
    for (const prompt of prompts) {
      console.log(`\n🧪 Testing prompt: ${prompt.name}`);
      console.log(
        `Input: "${prompt.text.substring(0, 50)}${prompt.text.length > 50 ? "..." : ""}"`
      );

      try {
        const response = await axios.post(
          "http://localhost:3000/router/complete",
          {
            prompt: prompt.text,
            maxTokens: 100,
            temperature: 0.7,
            originalModel: prompt.originalModel,
            isSensitive: prompt.isSensitive,
          }
        );

        console.log(`✅ Routed to: ${response.data.model}`);
        console.log(
          `Response: "${response.data.response.substring(0, 100)}${response.data.response.length > 100 ? "..." : ""}"`
        );
        console.log(
          `Tokens: ${response.data.usage.inputTokens} input, ${response.data.usage.outputTokens} output`
        );
        console.log(`Savings: $${response.data.usage.savings.toFixed(6)}`);
      } catch (error) {
        console.error(`❌ Error testing prompt: ${error.message}`);
        if (error.response) {
          console.error(
            `Server responded with status ${error.response.status}`
          );
          console.error(error.response.data);
        }
      }
    }

    console.log("\n✨ Router testing complete!");
  } catch (error) {
    console.error("❌ Error during testing:", error.message);
  }
}

testRouter();
