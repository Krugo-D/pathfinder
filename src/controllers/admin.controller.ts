import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ModelBenchmark } from '../schemas/model-benchmark.schema';
import { Model } from '../schemas/model.schema';
import { ModelRegistryService } from '../services/model-registry.service';

@Controller('admin')
export class AdminController {
  constructor(private readonly modelRegistryService: ModelRegistryService) {}

  // Model Registry Endpoints
  @Get('models')
  async getAllModels(): Promise<Model[]> {
    return this.modelRegistryService.findAll();
  }

  @Get('models/:id')
  async getModelById(@Param('id') modelId: string): Promise<Model | null> {
    return this.modelRegistryService.findById(modelId);
  }

  @Post('models')
  async createModel(@Body() model: Model): Promise<Model> {
    return this.modelRegistryService.create(model);
  }

  @Put('models/:id')
  async updateModel(
    @Param('id') modelId: string,
    @Body() model: Partial<Model>,
  ): Promise<Model | null> {
    return this.modelRegistryService.update(modelId, model);
  }

  @Put('models/:id/active')
  async updateModelStatus(
    @Param('id') modelId: string,
    @Body('active') active: boolean,
  ): Promise<Model | null> {
    return this.modelRegistryService.updateModelStatus(modelId, active);
  }

  @Delete('models/:id')
  async deleteModel(
    @Param('id') modelId: string,
  ): Promise<{ deleted: boolean }> {
    const result = await this.modelRegistryService.delete(modelId);
    return { deleted: result };
  }

  // Benchmark Results Endpoints
  @Post('benchmarks')
  async addBenchmarkResult(
    @Body() benchmark: ModelBenchmark,
  ): Promise<ModelBenchmark> {
    return this.modelRegistryService.addBenchmarkResult(benchmark);
  }

  @Get('benchmarks')
  async getAllBenchmarks(): Promise<ModelBenchmark[]> {
    return this.modelRegistryService.getAllBenchmarks();
  }

  @Get('models/:id/benchmarks')
  async getModelBenchmarks(
    @Param('id') modelId: string,
  ): Promise<ModelBenchmark[]> {
    return this.modelRegistryService.getModelBenchmarks(modelId);
  }

  // Task-based model selection endpoints
  @Get('tasks/:task/best-model')
  async getBestModelForTask(
    @Param('task') task: string,
  ): Promise<{ success: boolean; model: Model | null; score: number }> {
    const model = await this.modelRegistryService.getBestModelForTask(task);
    if (model) {
      return {
        success: true,
        model: model.model,
        score: model.score,
      };
    }
    return { success: false, model: null, score: 0 };
  }

  @Get('tasks/:task/cost-effective-model')
  async getCostEffectiveModelForTask(
    @Param('task') task: string,
    @Query('threshold') threshold: number = 0.9,
  ): Promise<{
    success: boolean;
    model: Model | null;
    score: number;
    costEffectiveness: number;
  }> {
    const model =
      await this.modelRegistryService.getMostCostEffectiveModelForTask(
        task,
        threshold,
      );
    if (model) {
      return {
        success: true,
        model: model.model,
        score: model.score,
        costEffectiveness: model.costEffectiveness,
      };
    }
    return { success: false, model: null, score: 0, costEffectiveness: 0 };
  }

  // Dashboard data endpoint
  @Get('dashboard')
  async getDashboardData(): Promise<{
    totalModels: number;
    activeModels: number;
    benchmarkCounts: Record<string, number>;
    modelsByProvider: Record<string, number>;
    recentBenchmarks: ModelBenchmark[];
  }> {
    const models = await this.modelRegistryService.findAll();
    const benchmarks = await this.modelRegistryService.getAllBenchmarks();

    // Count benchmarks by type
    const benchmarkCounts: Record<string, number> = {};
    benchmarks.forEach((b) => {
      benchmarkCounts[b.benchmarkType] =
        (benchmarkCounts[b.benchmarkType] || 0) + 1;
    });

    // Count models by provider
    const modelsByProvider: Record<string, number> = {};
    models.forEach((m) => {
      modelsByProvider[m.provider] = (modelsByProvider[m.provider] || 0) + 1;
    });

    return {
      totalModels: models.length,
      activeModels: models.filter((m) => m.active).length,
      benchmarkCounts,
      modelsByProvider,
      recentBenchmarks: benchmarks.slice(0, 5), // Get 5 most recent benchmarks
    };
  }
}
