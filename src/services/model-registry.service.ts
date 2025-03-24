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

  // New method for routing analysis with provider selection
  async analyzePrompt(
    prompt: string,
    userContext?: string
  ): Promise<{
    provider: string;
    model: string;
    confidence: number;
    explanation: string;
  }> {
    // Check if the prompt contains sensitive content
    const containsSensitiveInfo = this.checkForSensitiveInfo(prompt);
    if (containsSensitiveInfo) {
      return {
        provider: "openai", // Default to OpenAI for sensitive info
        model: "gpt-4",
        confidence: 0.9,
        explanation: "Contains sensitive information, using most secure model",
      };
    }

    // Detect task type
    const taskType = this.detectTaskType(prompt);

    // Match task to provider capabilities
    if (taskType) {
      switch (taskType) {
        case "humaneval":
          // Code-related task - OpenAI is good at this
          return {
            provider: "openai",
            model: "gpt-4",
            confidence: 0.85,
            explanation: "Code-related task detected, routing to OpenAI GPT-4",
          };

        case "gsm8k":
          // Math-related task - Claude is good at this
          return {
            provider: "anthropic",
            model: "claude-3-opus",
            confidence: 0.8,
            explanation: "Math problem detected, routing to Anthropic Claude-3",
          };

        case "hellaswag":
          // Creative writing task - varies based on specific patterns
          if (
            prompt.toLowerCase().includes("creative") ||
            prompt.toLowerCase().includes("fiction")
          ) {
            return {
              provider: "anthropic",
              model: "claude-3-sonnet",
              confidence: 0.75,
              explanation:
                "Creative writing task, routing to Anthropic Claude-3 Sonnet",
            };
          }
          return {
            provider: "openai",
            model: "gpt-3.5-turbo",
            confidence: 0.7,
            explanation:
              "General writing task, routing to cost-effective OpenAI model",
          };

        case "mmlu":
          // Knowledge-heavy task - GPT-4 tends to perform best
          return {
            provider: "openai",
            model: "gpt-4",
            confidence: 0.9,
            explanation:
              "Knowledge-intensive task detected, routing to OpenAI GPT-4",
          };

        default:
          // Unknown task type
          break;
      }
    }

    // Analyze for special keywords that might inform provider choice
    if (
      prompt.toLowerCase().includes("creative") ||
      prompt.toLowerCase().includes("story") ||
      prompt.toLowerCase().includes("imaginative")
    ) {
      return {
        provider: "anthropic",
        model: "claude-3-sonnet",
        confidence: 0.65,
        explanation: "Creative content requested, routing to Anthropic Claude",
      };
    }

    // Check for programming/code tasks that weren't caught by taskType
    if (
      prompt.toLowerCase().includes("code") ||
      prompt.toLowerCase().includes("function") ||
      prompt.toLowerCase().includes("program") ||
      prompt.toLowerCase().includes("debug")
    ) {
      return {
        provider: "openai",
        model: "gpt-4",
        confidence: 0.8,
        explanation: "Programming task detected, routing to OpenAI GPT-4",
      };
    }

    // Default to the most versatile model if no specific pattern is matched
    return {
      provider: "openai",
      model: "gpt-3.5-turbo",
      confidence: 0.6,
      explanation:
        "No specific pattern detected, using versatile default model",
    };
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
