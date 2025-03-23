export const databaseConfig = {
  // MongoDB Atlas free tier connection string (we'll update this with actual connection string)
  uri:
    process.env.MONGODB_URI ||
    'mongodb+srv://<username>:<password>@cluster0.mongodb.net/llm-router?retryWrites=true&w=majority',
  options: {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  },
};
