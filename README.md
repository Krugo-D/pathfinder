# Pathfinder

> Side project from March 2025. A prototype, not maintained. The dashboard lives in [pathfinder-fe](https://github.com/Krugo-D/pathfinder-fe).

A smart LLM router that optimizes costs and performance by routing requests to the most appropriate AI model.

## Features

- Automatic model selection based on prompt complexity
- Cost optimization with performance tracking
- Business-specific routing with API key authentication
- Support for multiple AI providers

## Getting Started

### Prerequisites

- Node.js 18+
- MongoDB

### Installation

1. Clone the repository
2. Install dependencies:
   ```
   npm install
   ```
3. Configure environment variables in `.env`
4. Seed the database:
   ```
   node scripts/seed-model-registry.js
   ```
5. Start the server:
   ```
   npm run start:dev
   ```

## API Documentation

### Router Endpoint

`POST /route`

Routes requests to the most appropriate model based on prompt complexity.

### Business Routing

`POST /complete`

Customer-specific routing with authentication via API key.

## API Endpoints

- `GET /customers` - List all customers
- `POST /customers/:id/api-key` - Generate new API key for a customer

## Architecture

The Pathfinder router intelligently selects the best LLM provider based on:
- Customer settings and preferences
- Content sensitivity detection
- Task type analysis
- Cost optimization

## Deployment

See deployment instructions for MongoDB Atlas, Render, and Vercel in the documentation.

