import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RouterController } from '../controllers/router.controller';
import {
  ModelBenchmark,
  ModelBenchmarkSchema,
} from '../schemas/model-benchmark.schema';
import { Model, ModelSchema } from '../schemas/model.schema';
import { ModelRegistryService } from '../services/model-registry.service';
import { OpenAIService } from '../services/openai.service';
import { TokenCounterService } from '../services/token-counter.service';
import { VeniceService } from '../services/venice.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Model.name, schema: ModelSchema },
      { name: ModelBenchmark.name, schema: ModelBenchmarkSchema },
    ]),
  ],
  controllers: [RouterController],
  providers: [
    OpenAIService,
    TokenCounterService,
    VeniceService,
    ModelRegistryService,
  ],
  exports: [
    OpenAIService,
    TokenCounterService,
    VeniceService,
    ModelRegistryService,
  ],
})
export class RouterModule {}
