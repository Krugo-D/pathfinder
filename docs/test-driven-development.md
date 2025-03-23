# Test-Driven Development for LLM Router API

This document outlines how to use Test-Driven Development (TDD) in the LLM Router API project.

## What is TDD?

Test-Driven Development is a software development process that relies on a very short development cycle:

1. Write a test for the function you want to implement
2. Run the test to verify it fails (as the function is not implemented yet)
3. Write the minimum amount of code to make the test pass
4. Refactor the code to meet coding standards and best practices
5. Repeat

## Current Testing Setup

The project already includes:
- Jest as the testing framework
- Test configurations in package.json
- MongoDB memory server for integration tests

## Implementing TDD for New Features

When implementing a new feature, follow these steps:

### 1. Write Unit Tests First

Create or update unit tests in the `src/services/[service-name].spec.ts` file:

```typescript
// Example for router service test
describe('Privacy-aware routing', () => {
  it('should route to Venice when isSensitive flag is true', async () => {
    // Test code here
  });
});
```

### 2. Run the Tests (Expecting Failure)

```bash
npm run test -- router.service
```

Verify that the tests fail as expected.

### 3. Implement the Feature

Update the actual service code to make the tests pass:

```typescript
// Example implementation in router.service.ts
if (request.isSensitive === true || containsSensitiveInfo) {
  chosenProvider = this.veniceService;
}
```

### 4. Run the Tests Again (Expecting Success)

```bash
npm run test -- router.service
```

### 5. Add Integration Tests

Create or update end-to-end tests in the `test/[feature].e2e-spec.ts` file:

```typescript
// Example for router e2e test
it('/router/route (POST) - should route to Venice when isSensitive flag is true', () => {
  // Test code here
});
```

### 6. Run Integration Tests

```bash
npm run test:e2e
```

## Testing Commands

- Run unit tests: `npm run test`
- Run specific unit tests: `npm run test -- [test-name]`
- Run tests in watch mode: `npm run test:watch`
- Run e2e tests: `npm run test:e2e`
- Run test coverage: `npm run test:cov`

## Best Practices

1. **Test Independence**: Each test should be independent and not rely on the state created by previous tests.

2. **Focus on Behavior**: Test the behavior of your code, not the implementation details.

3. **Mock Dependencies**: Use Jest's mocking capabilities to isolate the unit being tested.

4. **Test Edge Cases**: Include tests for edge cases and error conditions.

5. **Keep Tests Small**: Each test should focus on a single aspect of the functionality.

## Testing the Venice Routing Feature

The Venice routing feature has the following tests:

### Unit Tests 
- Test that explicitly flagged sensitive content routes to Venice
- Test that content with API keys routes to Venice
- Test that content with .env file mentions routes to Venice
- Test that content with password-related terms routes to Venice
- Test that code-related content (non-sensitive) routes to Mixtral
- Test that simple questions route to Cohere

### Integration Tests
- Test the complete request/response flow for sensitive content
- Test routing with the explicit isSensitive flag
- Test routing for technical content
- Test routing for simple questions

## Testing Sensitive Pattern Detection

To test the sensitive pattern detection functionality, we've added patterns for:
- API keys and secrets
- .env file mentions
- AWS and OpenAI key formats
- Base64 encoded secrets
- Password and credential mentions

To add a new sensitive pattern:
1. Add the pattern to the SENSITIVE_PATTERNS array in router.service.ts
2. Add a corresponding test in router.service.spec.ts
3. Update the e2e test if necessary 