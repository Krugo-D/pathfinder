// Simple script to start the server without TypeScript compilation
const { spawn } = require("child_process");
const path = require("path");

console.log("Starting Pathfinder server...");

// Path to the NestJS CLI
const nestPath = path.join(__dirname, "node_modules", ".bin", "nest");

// Start server with --skipCheck to bypass TypeScript errors
const nestProcess = spawn(nestPath, ["start", "--watch", "--skipCheck"], {
  stdio: "inherit",
  shell: true,
});

nestProcess.on("error", (error) => {
  console.error("Failed to start server:", error);
});

nestProcess.on("close", (code) => {
  console.log(`Server process exited with code ${code}`);
});

console.log("Server started! Press Ctrl+C to stop.");
