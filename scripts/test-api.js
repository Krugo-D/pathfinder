const axios = require("axios");

const testSimplePrompt = async () => {
  try {
    const response = await axios.post("http://localhost:3000/router/route", {
      prompt: "What is 2+2?",
      originalModel: "gpt-4",
    });

    console.log("Simple Prompt Response:", response.data);
    console.log("Model Used:", response.data.model);
    console.log("Cost Savings:", response.data.usage.savings);
  } catch (error) {
    console.error("Error testing simple prompt:");
    if (error.response) {
      console.error("Response data:", error.response.data);
      console.error("Status code:", error.response.status);
    } else if (error.request) {
      console.error("No response received");
      console.error("Request details:", error.request);
    } else {
      console.error("Error details:", error.message);
    }
  }
};

const testComplexPrompt = async () => {
  try {
    const response = await axios.post("http://localhost:3000/router/route", {
      prompt:
        "```python\ndef fibonacci(n):\n    if n <= 1:\n        return n\n    return fibonacci(n-1) + fibonacci(n-2)\n```\nOptimize this recursive fibonacci implementation to use dynamic programming.",
      originalModel: "gpt-4",
    });

    console.log("\nComplex Prompt Response:", response.data);
    console.log("Model Used:", response.data.model);
    console.log("Cost Savings:", response.data.usage.savings);
  } catch (error) {
    console.error("Error testing complex prompt:");
    if (error.response) {
      console.error("Response data:", error.response.data);
      console.error("Status code:", error.response.status);
    } else if (error.request) {
      console.error("No response received");
      console.error("Request details:", error.request);
    } else {
      console.error("Error details:", error.message);
    }
  }
};

const runTests = async () => {
  console.log("Testing Simple Prompt...");
  await testSimplePrompt();

  console.log("\nTesting Complex Prompt...");
  await testComplexPrompt();
};

runTests();
