const axios = require("axios");

const API_URL = "http://localhost:3000";

// Test different API keys from our actual database
const customers = [
  {
    name: "ACME Corporation",
    apiKey: "path-acme1234567890",
    prompt: "Explain quantum computing in simple terms",
    details: "Uses local-mock-model by default, has restricted model access",
  },
  {
    name: "Finance Plus Inc.",
    apiKey: "path-finance1234567890",
    prompt: "What are the best practices for securing financial data?",
    details: "Uses Venice model by default, privacy sensitive = true",
  },
  {
    name: "Tech Innovators LLC",
    apiKey: "path-techinnovators1234567890",
    prompt: "Compare different machine learning frameworks",
    details: "Has access to all models, uses Mixtral by default",
  },
];

async function testCustomers() {
  console.log("=== Pathfinder Customer-Specific Routing Test ===\n");

  for (const customer of customers) {
    console.log(`\n=== Testing ${customer.name} ===`);
    console.log(`Details: ${customer.details}`);
    console.log(`Prompt: "${customer.prompt}"`);

    try {
      console.log("Sending request...");

      const response = await axios.post(
        `${API_URL}/router/complete`,
        { prompt: customer.prompt },
        {
          headers: {
            "Content-Type": "application/json",
            "x-api-key": customer.apiKey,
          },
        }
      );

      console.log("\nResponse:");
      console.log(`Status: ${response.status}`);
      console.log(`Model Used: ${response.data.model}`);
      console.log(`Customer ID: ${response.data.customer}`);

      // Display usage data
      if (response.data.usage) {
        console.log("\nUsage:");
        console.log(`Input Tokens: ${response.data.usage.inputTokens}`);
        console.log(`Output Tokens: ${response.data.usage.outputTokens}`);
        console.log(
          `Actual Cost: $${response.data.usage.actualCost.toFixed(6)}`
        );

        if (response.data.usage.savings > 0) {
          console.log(`Savings: $${response.data.usage.savings.toFixed(6)}`);
        }
      }

      // Show truncated response text
      const responseText = response.data.response;
      console.log("\nResponse Text (truncated):");
      console.log(
        responseText.length > 100
          ? responseText.substring(0, 100) + "..."
          : responseText
      );
    } catch (error) {
      console.error("Error:");
      if (error.response) {
        console.error(`Status: ${error.response.status}`);
        console.error("Response:", error.response.data);
      } else {
        console.error(error.message);
      }
    }

    console.log("\n" + "=".repeat(50));
  }
}

testCustomers().catch(console.error);
