import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { MongooseModule } from "@nestjs/mongoose";
import { AuthModule } from "./auth/auth.module";
import { AppController } from "./controllers/app.controller";
import { CustomerController } from "./controllers/customer.controller";
import { RouterController } from "./controllers/router.controller";
import { Customer, CustomerSchema } from "./schemas/customer.schema";
import {
  ModelBenchmark,
  ModelBenchmarkSchema,
} from "./schemas/model-benchmark.schema";
import { Model, ModelSchema } from "./schemas/model.schema";
import { Usage, UsageSchema } from "./schemas/usage.schema";
import { User, UserSchema } from "./schemas/user.schema";
import { AnthropicService } from "./services/anthropic.service";
import { AppService } from "./services/app.service";
import { CohereService } from "./services/cohere.service";
import { CustomerService } from "./services/customer.service";
import { HuggingFaceService } from "./services/huggingface.service";
import { LocalLLMService } from "./services/local-llm.service";
import { ModelRegistryService } from "./services/model-registry.service";
import { OpenAIService } from "./services/openai.service";
import { RouterService } from "./services/router.service";
import { TokenCounterService } from "./services/token-counter.service";
import { VeniceService } from "./services/venice.service";
import { UsersModule } from "./users/users.module";

@Module({
  imports: [
    ConfigModule.forRoot(),
    MongooseModule.forRoot(
      process.env.MONGODB_URI || "mongodb://localhost/pathfinder"
    ),
    MongooseModule.forFeature([
      { name: Model.name, schema: ModelSchema },
      { name: ModelBenchmark.name, schema: ModelBenchmarkSchema },
      { name: Customer.name, schema: CustomerSchema },
      { name: Usage.name, schema: UsageSchema },
      { name: User.name, schema: UserSchema },
    ]),
    AuthModule,
    UsersModule,
  ],
  controllers: [AppController, RouterController, CustomerController],
  providers: [
    AppService,
    OpenAIService,
    TokenCounterService,
    VeniceService,
    ModelRegistryService,
    RouterService,
    CustomerService,
    HuggingFaceService,
    LocalLLMService,
    AnthropicService,
    CohereService,
  ],
})
export class AppModule {}
