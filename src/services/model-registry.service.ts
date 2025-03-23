import { Injectable, Logger } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model as MongooseModel } from "mongoose";
import {
  ModelBenchmark,
  ModelBenchmarkDocument,
} from "../schemas/model-benchmark.schema";
import { Model, ModelDocument } from "../schemas/model.schema";

@Injectable()
export class ModelRegistryService {
  private readonly logger = new Logger(ModelRegistryService.name);

  constructor(
    @InjectModel(Model.name) private modelModel: MongooseModel<ModelDocument>,
    @InjectModel(ModelBenchmark.name)
    private benchmarkModel: MongooseModel<ModelBenchmarkDocument>
  ) {}

  // Model CRUD operations
  async findAll(): Promise<Model[]> {
    return this.modelModel.find().exec();
  }

  async findById(modelId: string): Promise<Model | null> {
    return this.modelModel.findOne({ modelId }).exec();
  }

  async create(model: Model): Promise<Model> {
    const newModel = new this.modelModel(model);
    return newModel.save();
  }

  async update(
    modelId: string,
    modelData: Partial<Model>
  ): Promise<Model | null> {
    return this.modelModel
      .findOneAndUpdate({ modelId }, modelData, { new: true })
      .exec();
  }

  async updateModelStatus(
    modelId: string,
    active: boolean
  ): Promise<Model | null> {
    return this.modelModel
      .findOneAndUpdate({ modelId }, { active }, { new: true })
      .exec();
  }

  async delete(modelId: string): Promise<boolean> {
    const result = await this.modelModel.deleteOne({ modelId }).exec();
    return result.deletedCount > 0;
  }

  // Benchmark operations
  async addBenchmarkResult(benchmark: ModelBenchmark): Promise<ModelBenchmark> {
    const model = await this.findById(benchmark.modelId.toString());
    if (!model) {
      throw new Error(`Model with ID ${benchmark.modelId} not found`);
    }

    // Update the model's benchmark scores
    const benchmarkUpdates: Record<string, number> = {
      ...model.benchmarks,
      [benchmark.benchmarkType]: benchmark.score,
    };

    await this.update(model.modelId, { benchmarks: benchmarkUpdates });

    // Create a new benchmark record
    const newBenchmark = new this.benchmarkModel({
      ...benchmark,
      model,
    });
    return newBenchmark.save();
  }

  async getAllBenchmarks(): Promise<ModelBenchmark[]> {
    return this.benchmarkModel.find().populate("model").exec();
  }

  async getModelBenchmarks(modelId: string): Promise<ModelBenchmark[]> {
    return this.benchmarkModel.find({ modelId }).populate("model").exec();
  }

  // Task-based model selection
  async getBestModelForTask(
    task: string
  ): Promise<{ model: Model; score: number } | null> {
    const models = await this.modelModel.find({ active: true }).exec();

    let bestModel: Model | null = null;
    let bestScore = -1;

    for (const model of models) {
      const score = model.benchmarks[task] || 0;
      if (score > bestScore) {
        bestScore = score;
        bestModel = model;
      }
    }

    if (!bestModel) return null;

    return {
      model: bestModel,
      score: bestScore,
    };
  }

  async getMostCostEffectiveModelForTask(
    task: string,
    threshold: number = 0.9
  ): Promise<{
    model: Model;
    score: number;
    costEffectiveness: number;
  } | null> {
    const bestModelResult = await this.getBestModelForTask(task);
    if (!bestModelResult) return null;

    const bestScore = bestModelResult.score;
    const thresholdScore = bestScore * threshold;

    const models = await this.modelModel
      .find({
        active: true,
        [`benchmarks.${task}`]: { $gte: thresholdScore },
      })
      .exec();

    if (models.length === 0) return null;

    let mostCostEffectiveModel: Model | null = null;
    let bestCostEffectiveness = -1;
    let modelScore = 0;

    for (const model of models) {
      const score = model.benchmarks[task] || 0;
      const totalCost =
        model.pricing.inputCostPer1kTokens +
        model.pricing.outputCostPer1kTokens;

      if (totalCost === 0) continue; // Skip if pricing data is missing

      const costEffectiveness = score / totalCost;

      if (costEffectiveness > bestCostEffectiveness) {
        bestCostEffectiveness = costEffectiveness;
        mostCostEffectiveModel = model;
        modelScore = score;
      }
    }

    if (!mostCostEffectiveModel) return null;

    return {
      model: mostCostEffectiveModel,
      score: modelScore,
      costEffectiveness: bestCostEffectiveness,
    };
  }

  // Backwards compatibility for router.service.ts
  async getMostCostEffectiveModel(task: string): Promise<any> {
    return this.getMostCostEffectiveModelForTask(task);
  }

  // Benchmark detection for routing
  async getModelForPrompt(
    prompt: string,
    originalModel: string
  ): Promise<{ model: string; reason: string }> {
    // Check if the prompt contains sensitive content
    const containsSensitiveInfo = this.checkForSensitiveInfo(prompt);
    if (containsSensitiveInfo) {
      return { model: "Venice", reason: "Contains sensitive information" };
    }

    // Detect task type
    const taskType = this.detectTaskType(prompt);

    if (taskType) {
      // Get the best cost-effective model for the task
      const modelResult = await this.getMostCostEffectiveModelForTask(taskType);

      if (modelResult) {
        return {
          model: modelResult.model.modelId,
          reason: `Task identified as ${taskType}, routing to cost-effective model`,
        };
      }
    }

    // Default to the original model if no better alternative found
    return { model: originalModel, reason: "No better alternative found" };
  }

  private checkForSensitiveInfo(prompt: string): boolean {
    // Simple regex check for potential sensitive information
    const sensitivePatterns = [
      /\bapi[._-]?key\b/i,
      /\bpassword\b/i,
      /\bsecret\b/i,
      /\btoken\b/i,
      /\baccess[._-]?key\b/i,
      /\bcredit[._-]?card\b/i,
      /\bsocial[._-]?security\b/i,
      /\bssn\b/i,
      /sk-[a-zA-Z0-9]{24,}/i, // OpenAI key pattern
    ];

    return sensitivePatterns.some((pattern) => pattern.test(prompt));
  }

  private detectTaskType(prompt: string): string | null {
    const taskDetectors: Record<string, RegExp[]> = {
      humaneval: [
        /\bfunction\b/i,
        /\bclass\b/i,
        /\bconst\b/i,
        /\bvar\b/i,
        /\blet\b/i,
        /\bcode\b/i,
        /\bprogram\b/i,
        /\balgorithm\b/i,
      ],
      gsm8k: [
        /\bcalculate\b/i,
        /\bmath\b/i,
        /\bequation\b/i,
        /\bproblem\b/i,
        /\bsolve\b/i,
        /\bpercent\b/i,
        /\btotal\b/i,
        /\bsum\b/i,
        /\bdivide\b/i,
        /\bmultiply\b/i,
        /\badd\b/i,
        /\bsubtract\b/i,
      ],
      hellaswag: [
        /\bwrite\b/i,
        /\bessay\b/i,
        /\bstory\b/i,
        /\bnarrative\b/i,
        /\bblog\b/i,
        /\barticle\b/i,
        /\bpost\b/i,
        /\bdescribe\b/i,
      ],
      mmlu: [
        /\bexplain\b/i,
        /\banalysis\b/i,
        /\bimpact\b/i,
        /\bcause\b/i,
        /\beffect\b/i,
        /\brelation\b/i,
        /\bcompare\b/i,
        /\bcontrast\b/i,
        /\bsignificance\b/i,
      ],
    };

    for (const [task, patterns] of Object.entries(taskDetectors)) {
      if (patterns.some((pattern) => pattern.test(prompt))) {
        return task;
      }
    }

    return null;
  }
}
