# Benchmark-Based Routing System

This document outlines the intelligent routing system implemented in our LLM Router API, which leverages model benchmarks to optimally route queries to the most appropriate model.

## Overview

The system routes user queries based on:

1. Task identification (code, math, writing, reasoning)
2. Benchmark performance on relevant tasks
3. Cost-effectiveness calculations
4. Sensitivity detection

## Components

### Model Registry

The Model Registry is a MongoDB-backed service that:

- Maintains a catalog of available models
- Stores benchmark scores for each model on various tasks
- Tracks pricing information for cost calculations
- Monitors model activity status

### Task Detection

The system automatically identifies the type of task in a user's query:

- **humaneval** - Programming and coding tasks
- **gsm8k** - Mathematical problems and calculations
- **hellaswag** - Creative writing and text generation
- **mmlu** - Complex reasoning and explanation tasks

### Benchmark-Based Selection

For each identified task type, models are selected based on:

1. **Pure Performance** - The model with the highest score on the relevant benchmark
2. **Cost Effectiveness** - Models that offer the best performance-to-cost ratio

### Sensitivity Detection

For queries containing sensitive information (like API keys, personal data, etc.), the system routes to the Venice AI provider which prioritizes privacy.

## Implementation

### Data Model

- **Model Schema** - Stores model information, capabilities, pricing, and benchmark scores
- **ModelBenchmark Schema** - Stores detailed benchmark results with timestamps

### Routing Logic

1. Analyze the incoming prompt for task type and sensitivity
2. For sensitive content, route to Venice
3. For identified tasks, find the best cost-effective model
4. Default to original model if no better alternative is found

### Dashboard

The system provides a dashboard with:
- Total models registered
- Active model count
- Benchmark distribution
- Model distribution by provider
- Recent benchmark results

## Usage

### Admin API Endpoints

- `GET /admin/models` - List all registered models
- `POST /admin/models` - Register a new model
- `PUT /admin/models/:id` - Update model information
- `PUT /admin/models/:id/active` - Enable/disable a model
- `GET /admin/tasks/:task/best-model` - Find best model for a task
- `GET /admin/tasks/:task/cost-effective-model` - Find most cost-effective model for a task
- `GET /admin/dashboard` - Get dashboard statistics

### Router Endpoint

- `POST /router/route` - Route a prompt to the optimal model

Example request:
```json
{
  "prompt": "Write a function to calculate the Fibonacci sequence",
  "originalModel": "gpt-4"
}
```

Example response:
```json
{
  "model": "gpt-3.5-turbo",
  "response": "Here's a function to calculate...",
  "usage": {
    "promptTokens": 8,
    "completionTokens": 45,
    "totalTokens": 53,
    "originalCost": 0.00306,
    "actualCost": 0.0001275,
    "savings": 0.0029325
  },
  "reason": "Task identified as humaneval, routing to cost-effective model"
}
```

## Testing

Use the `test-benchmark-routing.js` script to verify routing functionality with different types of queries. 