# Pathfinder Developer Guide

This guide explains how to run the Pathfinder backend and frontend servers for development.

## Prerequisites

Make sure you have:
1. Node.js v18+ installed
2. MongoDB running
3. API keys for LLM providers

## Backend Setup

1. Install dependencies:
   ```
   cd /Users/krugo/Code/pathfinder
   npm install
   ```

2. Configure environment variables:
   - Copy `.env.example` to `.env`
   - Add MongoDB URI
   - Add JWT_SECRET
   - Add LLM provider API keys

3. Run the backend server:
   ```
   # Regular start with TypeScript checking
   npm run start:dev
   
   # Start without TypeScript checking (if you have TS errors)
   npm run start:nocheck
   ```

   The backend will be available at http://localhost:3000.

## Frontend Setup

1. Install dependencies:
   ```
   cd /Users/krugo/Code/pathfinder-fe
   npm install
   ```

2. Configure environment variables:
   - Create `.env` file with:
     ```
     VITE_API_URL=http://localhost:3000
     ```

3. Run the frontend server:
   ```
   npm run dev
   ```

   The frontend will be available at http://localhost:3001.

## Testing Email OTP Authentication

1. Start both servers
2. Go to http://localhost:3001/login
3. Enter your email address
4. Check backend console logs for the OTP code
   - Look for "Preview URL:" and open it to see the email with OTP code
5. Enter the OTP code in the login form
6. After successful authentication, you'll be redirected to the chat page

## Troubleshooting

1. CORS errors
   - Make sure both servers are running
   - Verify the backend CORS settings include your frontend URL

2. Authentication errors
   - Verify JWT_SECRET is set in .env
   - Check the MongoDB connection

3. TypeScript errors
   - Use the `npm run start:nocheck` script if TS errors prevent server start
   - Fix TypeScript errors one by one for a long-term solution 