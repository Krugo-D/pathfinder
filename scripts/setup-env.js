const fs = require('fs');
const path = require('path');

// Generate a random string for the database name to avoid conflicts
const dbName = `llm-router-${Math.random().toString(36).substring(7)}`;

// MongoDB Atlas free tier connection string
const mongoUri = `mongodb+srv://test:test@cluster0.mongodb.net/${dbName}?retryWrites=true&w=majority`;

// Create .env file
const envContent = `MONGODB_URI=${mongoUri}
PORT=3000
`;

fs.writeFileSync(path.join(__dirname, '..', '.env'), envContent);

console.log('Environment file created successfully!');
console.log(
  'Please update the MongoDB URI with your actual connection string.',
);
