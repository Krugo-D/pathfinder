# Authentication Testing

This folder contains simple test scripts to verify that the email OTP authentication flow is working correctly.

## Prerequisites

1. Make sure the backend server is running:
   ```
   npm run start:dev
   ```

2. Make sure MongoDB is connected (check the server logs)

## Running the Tests

### Interactive Test

The interactive test will guide you through the process and allow you to enter the OTP manually:

```
node test-auth-interactive.js
```

When the script requests an OTP:
1. Check your server console logs
2. Look for lines like: `Email sent: <message ID>` and `Preview URL: https://ethereal.email/message/...`
3. Click the URL or copy it to your browser to see the email with OTP
4. Copy the OTP from the email and paste it into the script prompt

### Non-Interactive Test

This test uses a hardcoded OTP which you'll need to update in the script:

1. First run the request part of the flow
2. Get the OTP from the server logs
3. Edit `test-auth.js` and update the `otpCode` variable with the actual OTP
4. Run the script:
```
node test-auth.js
```

## Next Steps

Once the authentication is working:

1. Start the frontend application:
   ```
   cd /Users/krugo/Code/pathfinder-fe
   npm run dev
   ```

2. Navigate to the login page
3. Use the same email OTP flow to log in
4. After successful login, you should be redirected to the chat page

## Troubleshooting

- If you get CORS errors, make sure both servers are running and the frontend is pointing to the correct backend URL
- If OTP verification fails, check that the JWT_SECRET is properly set in the .env file
- Check MongoDB connection if user creation fails 