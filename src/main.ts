import { Logger, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { join } from "path";
import { AppModule } from "./app.module";

async function bootstrap() {
  const logger = new Logger("Bootstrap");

  // Create app with Express adapter
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ["error", "warn", "log"],
  });

  // Enable CORS
  app.enableCors({
    origin: [
      "http://localhost:3001", // Frontend dev server
      "http://localhost:5173", // Vite default port
      "https://pathfinder-chat.vercel.app", // Production frontend
    ],
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "X-API-KEY",
    ],
  });

  // Serve static files from public folder
  app.useStaticAssets(join(__dirname, "..", "public"));

  // Add global validation pipe
  app.useGlobalPipes(new ValidationPipe());

  // Add global prefix if needed
  // app.setGlobalPrefix('api');

  // Configure Swagger documentation
  const config = new DocumentBuilder()
    .setTitle("Pathfinder API")
    .setDescription("Intelligent LLM Router API")
    .setVersion("1.0")
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("api", app, document);

  const port = process.env.PORT || 3000;
  await app.listen(port);
  logger.log(`Application is running on: http://localhost:${port}`);
}
bootstrap();
