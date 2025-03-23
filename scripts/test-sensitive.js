const axios = require('axios');

const testRegularPrompt = async () => {
  try {
    const response = await axios.post('http://localhost:3000/router/route', {
      prompt: 'What is the capital of France?',
      originalModel: 'gpt-4',
      isSensitive: false,
    });

    console.log('Regular Prompt Response:');
    console.log('Model Used:', response.data.model);
    console.log('Response:', response.data.response);
    console.log('Cost Savings:', response.data.usage.savings);
  } catch (error) {
    console.error('Error testing regular prompt:');
    if (error.response) {
      console.error('Response data:', error.response.data);
      console.error('Status code:', error.response.status);
    } else if (error.request) {
      console.error('No response received');
    } else {
      console.error('Error details:', error.message);
    }
  }
};

const testSensitivePrompt = async () => {
  try {
    const response = await axios.post('http://localhost:3000/router/route', {
      prompt: 'How do I securely store my API_KEY in my .env file?',
      originalModel: 'gpt-4',
      isSensitive: true, // Explicitly marking as sensitive
    });

    console.log('\nSensitive Prompt Response (explicit flag):');
    console.log('Model Used:', response.data.model);
    console.log('Response:', response.data.response);
    console.log('Cost Savings:', response.data.usage.savings);
  } catch (error) {
    console.error('Error testing sensitive prompt:');
    if (error.response) {
      console.error('Response data:', error.response.data);
      console.error('Status code:', error.response.status);
    } else if (error.request) {
      console.error('No response received');
    } else {
      console.error('Error details:', error.message);
    }
  }
};

const testAutoDetectedSensitivePrompt = async () => {
  try {
    const response = await axios.post('http://localhost:3000/router/route', {
      prompt: 'Is this a valid API key: sk-abcdefghijklmnopqrstuvwxyz123456?',
      originalModel: 'gpt-4',
      // No explicit isSensitive flag, should be auto-detected
    });

    console.log('\nAuto-detected Sensitive Prompt Response:');
    console.log('Model Used:', response.data.model);
    console.log('Response:', response.data.response);
    console.log('Cost Savings:', response.data.usage.savings);
  } catch (error) {
    console.error('Error testing auto-detected sensitive prompt:');
    if (error.response) {
      console.error('Response data:', error.response.data);
      console.error('Status code:', error.response.status);
    } else if (error.request) {
      console.error('No response received');
    } else {
      console.error('Error details:', error.message);
    }
  }
};

const runTests = async () => {
  console.log('Testing Regular Prompt...');
  await testRegularPrompt();

  console.log('\nTesting Explicitly Sensitive Prompt...');
  await testSensitivePrompt();

  console.log('\nTesting Auto-detected Sensitive Prompt...');
  await testAutoDetectedSensitivePrompt();
};

runTests();
