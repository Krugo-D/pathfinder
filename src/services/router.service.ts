import { Injectable, Logger } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { LLMProvider } from "../interfaces/llm-provider.interface";
import { Usage, UsageDocument } from "../schemas/usage.schema";
import { HuggingFaceService } from "./huggingface.service";
import { LocalLLMService } from "./local-llm.service";
import { ModelRegistryService } from "./model-registry.service";
import { VeniceService } from "./venice.service";

@Injectable()
export class RouterService {
  private providers: LLMProvider[];
  private readonly logger = new Logger(RouterService.name);

  // Patterns that might indicate sensitive content
  private readonly SENSITIVE_PATTERNS = [
    /\b(api[_-]?key|secret[_-]?key|access[_-]?token|auth[_-]?token|password|credential|mnemonic|private[_-]?key)\b/i,
    /\.env\b/i,
    /\bAKIA[0-9A-Z]{16}\b/, // AWS key pattern
    /\bsk-[a-zA-Z0-9]{32,}\b/, // OpenAI key pattern
    /\b[a-zA-Z0-9+/]{40}\b/, // Base64 encoded secrets
  ];

  // Patterns for different types of tasks
  private readonly TASK_PATTERNS = {
    coding:
      /\b(code|function|programming|algorithm|implementation|debug)\b|```/i,
    math: /\b(math|equation|calculate|computation|solve|arithmetic|algebra|calculus)\b/i,
    writing:
      /\b(write|essay|article|blog|creative|story|narrative|summarize)\b/i,
    reasoning:
      /\b(reasoning|logic|argument|explain|why|how|analyze|consider)\b/i,
  };

  constructor(
    @InjectModel(Usage.name) private usageModel: Model<UsageDocument>,
    private huggingfaceService: HuggingFaceService,
    private localLLMService: LocalLLMService,
    private veniceService: VeniceService,
    private modelRegistryService: ModelRegistryService
  ) {
    this.providers = [
      this.localLLMService,
      this.huggingfaceService,
      this.veniceService,
    ];
    this.logger.log(
      "Router service initialized with providers: " +
        this.providers.map((p) => p.getModelName()).join(", ")
    );
  }

  async routeRequest(request: {
    prompt: string;
    maxTokens?: number;
    temperature?: number;
    originalModel: string;
    isSensitive?: boolean;
  }) {
    // Check if content contains sensitive information patterns
    const containsSensitiveInfo = this.containsSensitiveInformation(
      request.prompt
    );

    // Choose provider based on prompt characteristics
    let chosenProvider: LLMProvider;

    // If client explicitly marked content as sensitive or we detected sensitive patterns,
    // route to Venice AI for privacy-focused processing
    if (request.isSensitive === true || containsSensitiveInfo) {
      chosenProvider = this.veniceService;
    }
    // Otherwise use intelligent routing based on task and benchmarks
    else {
      const detectedTask = this.detectTask(request.prompt);

      if (detectedTask) {
        // Map our detected task to benchmark tasks
        const benchmarkTask = this.mapToBenchmarkTask(detectedTask);

        if (benchmarkTask) {
          // Get the most cost-effective model for this task based on benchmarks
          const bestModel =
            await this.modelRegistryService.getMostCostEffectiveModelForTask(
              benchmarkTask
            );

          if (bestModel) {
            // Select the provider based on the model's provider
            chosenProvider = this.selectProviderByName(
              bestModel.model.provider
            );
          } else {
            // Fallback to default logic if no benchmark data available
            chosenProvider = this.selectProviderByDefaultLogic(request.prompt);
          }
        } else {
          // Fallback to default logic if task doesn't map to benchmarks
          chosenProvider = this.selectProviderByDefaultLogic(request.prompt);
        }
      } else {
        // Fallback to default logic if no task detected
        chosenProvider = this.selectProviderByDefaultLogic(request.prompt);
      }
    }

    // Make the actual API call
    const completion = await chosenProvider.generateCompletion(
      request.prompt,
      request.maxTokens,
      request.temperature
    );

    // Calculate potential costs for all providers
    const potentialCosts = await Promise.all(
      this.providers.map((provider) => {
        const rates = provider.getRates();
        return {
          provider: provider.getModelName(),
          cost: this.calculateCost(
            rates,
            completion.usage.prompt_tokens,
            completion.usage.completion_tokens
          ),
        };
      })
    );

    // Find the most expensive option for comparison
    const maxCost = Math.max(...potentialCosts.map((p) => p.cost));
    const actualCost = potentialCosts.find(
      (p) => p.provider === chosenProvider.getModelName()
    )!.cost;

    // Track usage
    const usage = await this.trackUsage({
      customerId: "test-customer", // In real impl, get from auth
      originalModel: request.originalModel,
      actualModel: chosenProvider.getModelName(),
      inputTokens: completion.usage.prompt_tokens,
      outputTokens: completion.usage.completion_tokens,
      actualCost,
      potentialCost: maxCost,
      savings: maxCost - actualCost,
      allProviderCosts: potentialCosts,
    });

    return {
      model: chosenProvider.getModelName(),
      usage,
      response: completion.text,
    };
  }

  /**
   * Select a provider based on the provider name from benchmark data
   */
  private selectProviderByName(providerName: string): LLMProvider {
    switch (providerName.toLowerCase()) {
      case "local":
        return this.localLLMService;
      case "huggingface":
      case "mistral":
        return this.huggingfaceService;
      case "venice":
        return this.veniceService;
      default:
        this.logger.log(`Unknown provider '${providerName}', using local LLM`);
        return this.localLLMService; // Default fallback
    }
  }

  /**
   * Fallback to our original routing logic
   */
  private selectProviderByDefaultLogic(prompt: string): LLMProvider {
    const wordCount = prompt.split(/\s+/).length;
    const containsCodeMarkers = prompt.includes("```");
    const containsTechnicalTerms =
      /\b(code|function|api|database|algorithm)\b/i.test(prompt);

    if (wordCount > 100 || containsCodeMarkers || containsTechnicalTerms) {
      return this.huggingfaceService;
    } else {
      return this.localLLMService;
    }
  }

  /**
   * Detect the type of task from the prompt
   */
  private detectTask(prompt: string): string | null {
    for (const [task, pattern] of Object.entries(this.TASK_PATTERNS)) {
      if (pattern.test(prompt)) {
        return task;
      }
    }
    return null;
  }

  /**
   * Map our internal task types to benchmark task names
   */
  private mapToBenchmarkTask(task: string): string | null {
    const taskMapping: Record<string, string> = {
      coding: "humaneval",
      math: "gsm8k",
      reasoning: "mmlu",
      writing: "hellaswag",
    };

    return taskMapping[task] || null;
  }

  // Helper method to detect sensitive information patterns
  private containsSensitiveInformation(text: string): boolean {
    return this.SENSITIVE_PATTERNS.some((pattern) => pattern.test(text));
  }

  private async trackUsage({
    customerId,
    originalModel,
    actualModel,
    inputTokens,
    outputTokens,
    actualCost,
    potentialCost,
    savings,
    allProviderCosts,
  }: {
    customerId: string;
    originalModel: string;
    actualModel: string;
    inputTokens: number;
    outputTokens: number;
    actualCost: number;
    potentialCost: number;
    savings: number;
    allProviderCosts: Array<{ provider: string; cost: number }>;
  }) {
    const usage = await this.usageModel.create({
      customerId,
      timestamp: new Date(),
      originalModel,
      actualModel,
      inputTokens,
      outputTokens,
      actualCost,
      potentialCost,
      savings,
      allProviderCosts,
    });

    return usage;
  }

  private calculateCost(
    rates: { inputRate: number; outputRate: number },
    inputTokens: number,
    outputTokens: number
  ): number {
    const inputCost = (inputTokens / 1000) * rates.inputRate;
    const outputCost = (outputTokens / 1000) * rates.outputRate;
    return inputCost + outputCost;
  }
}
