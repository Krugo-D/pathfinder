// Interactive test script for authentication endpoints
const axios = require("axios");
const readline = require("readline");

const API_URL = "http://localhost:3000";
const email = "test@example.com";
let authToken = null;

// Create readline interface
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

// Promise wrapper for readline question
function question(query) {
  return new Promise((resolve) => {
    rl.question(query, resolve);
  });
}

async function testAuthFlow() {
  console.log("🔑 Interactive Authentication Test");
  console.log("----------------------------------");

  try {
    // Step 1: Request OTP
    console.log(`\n1. Requesting OTP for ${email}...`);
    const otpResponse = await axios.post(`${API_URL}/auth/email/request-otp`, {
      email,
    });
    console.log("✅ OTP request successful:", otpResponse.data);

    // In development, check your server logs to find the OTP code that was generated
    console.log("\n⚠️ Check your server logs for the OTP code.");
    console.log(
      'Look for a line like: "Preview URL: https://ethereal.email/message/..."'
    );

    // Get OTP from user input
    const otpCode = await question("\nEnter the OTP from the server logs: ");

    // Step 2: Verify OTP
    console.log(`\n2. Verifying OTP: ${otpCode}...`);
    const verifyResponse = await axios.post(`${API_URL}/auth/email/verify`, {
      email,
      otp: otpCode,
      name: "Test User",
    });

    console.log("✅ OTP verification successful");
    console.log("📝 User details:", verifyResponse.data.user);

    // Save the token
    authToken = verifyResponse.data.token;
    console.log("🔐 Auth token received");

    // Step 3: Get user profile with token
    console.log("\n3. Getting user profile with token...");
    const userResponse = await axios.get(`${API_URL}/auth/user`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });

    console.log("✅ User profile fetched successfully");
    console.log("👤 User profile:", userResponse.data);

    console.log("\n🎉 Authentication testing completed successfully!");
  } catch (error) {
    console.error(
      "❌ Error testing auth flow:",
      error.response?.data || error.message
    );
  } finally {
    rl.close();
  }
}

// Run the test
testAuthFlow();
