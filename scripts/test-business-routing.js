const axios = require("axios");

const API_URL = "http://localhost:3000";

// Test different API keys from our seed script
const testApiKeys = [
  {
    apiKey: "acme-123456",
    name: "ACME Corporation",
    prompt: "Generate a summary of quarterly financial results",
  },
  {
    apiKey: "finance-789012",
    name: "Finance Plus Inc.",
    prompt: "What are the best practices for secure password management?",
  },
  {
    apiKey: "tech-345678",
    name: "Tech Innovators LLC",
    prompt: "Explain how machine learning can improve customer service",
  },
  {
    apiKey: "invalid-key",
    name: "Invalid Key Test",
    prompt: "This should fail with authentication error",
  },
];

async function testBusinessRouting() {
  console.log("Testing business routing endpoint with different API keys\n");

  for (const test of testApiKeys) {
    console.log(`Testing with ${test.name} (API Key: ${test.apiKey})`);
    console.log(`Prompt: "${test.prompt}"`);

    try {
      const response = await axios.post(`${API_URL}/router/complete`, {
        prompt: test.prompt,
        apiKey: test.apiKey,
      });

      console.log("Response:");
      console.log("  Model Used:", response.data.model);
      console.log("  Tokens Used:", response.data.tokenUsage);
      console.log("  Estimated Cost:", response.data.cost);
      if (response.data.potentialSavings) {
        console.log("  Potential Savings:", response.data.potentialSavings);
      }
      console.log(
        "  Response Text:",
        response.data.response.substring(0, 100) + "..."
      );
    } catch (error) {
      console.error(
        "Error:",
        error.response ? error.response.data : error.message
      );
    }

    console.log("\n----------------------------\n");
  }
}

// Run the tests
testBusinessRouting().catch(console.error);
