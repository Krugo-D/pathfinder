import {
  Body,
  Controller,
  Headers,
  Post,
  UnauthorizedException,
} from "@nestjs/common";
import { CustomerService } from "../services/customer.service";
import { ModelRegistryService } from "../services/model-registry.service";
import { OpenAIService } from "../services/openai.service";
import { RouterService } from "../services/router.service";
import { TokenCounterService } from "../services/token-counter.service";
import { VeniceService } from "../services/venice.service";

interface RouterRequest {
  prompt: string;
  originalModel: string;
  maxTokens?: number;
  temperature?: number;
  isSensitive?: boolean;
}

interface RouterResponse {
  model: string;
  response: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    originalCost: number;
    actualCost: number;
    savings: number;
  };
  reason?: string;
}

@Controller("router")
export class RouterController {
  constructor(
    private readonly openaiService: OpenAIService,
    private readonly tokenCounterService: TokenCounterService,
    private readonly veniceService: VeniceService,
    private readonly modelRegistryService: ModelRegistryService,
    private readonly routerService: RouterService,
    private readonly customerService: CustomerService
  ) {}

  @Post("route")
  async routeRequest(@Body() request: RouterRequest): Promise<RouterResponse> {
    const { prompt, originalModel } = request;

    // Analyze the prompt using the model registry to determine best model
    const routingDecision = await this.modelRegistryService.getModelForPrompt(
      prompt,
      originalModel
    );

    // Count tokens for cost analysis
    const promptTokens = this.tokenCounterService.countTokens(prompt);

    let response: string;
    let completionTokens: number;
    let originalCost: number;
    let actualCost: number;

    // Route to appropriate service based on model decision
    if (routingDecision.model.toLowerCase() === "venice") {
      const veniceResponse =
        await this.veniceService.generateCompletion(prompt);
      response = veniceResponse.text;
      completionTokens = this.tokenCounterService.countTokens(response);

      // Calculate costs
      originalCost = this.calculateCost(
        promptTokens,
        completionTokens,
        originalModel
      );
      actualCost = this.calculateCost(promptTokens, completionTokens, "venice");
    } else {
      // Default to OpenAI
      const openaiResponse = await this.openaiService.generateCompletion(
        prompt,
        undefined,
        undefined,
        originalModel === "gpt-4" ? "gpt-3.5-turbo" : originalModel
      );
      response = openaiResponse.text;
      completionTokens = this.tokenCounterService.countTokens(response);

      // Calculate costs
      originalCost = this.calculateCost(
        promptTokens,
        completionTokens,
        originalModel
      );
      actualCost = this.calculateCost(
        promptTokens,
        completionTokens,
        originalModel === "gpt-4" ? "gpt-3.5-turbo" : originalModel
      );
    }

    const totalTokens = promptTokens + completionTokens;
    const savings = originalCost - actualCost;

    return {
      model: routingDecision.model,
      response,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens,
        originalCost,
        actualCost,
        savings,
      },
      reason: routingDecision.reason,
    };
  }

  @Post("complete")
  async businessRouteRequest(
    @Headers("x-api-key") apiKey: string,
    @Body() request: RouterRequest
  ): Promise<any> {
    // Authenticate the business by API key
    if (!apiKey) {
      throw new UnauthorizedException("API key is required");
    }

    const customer = await this.customerService.findByApiKey(apiKey);
    if (!customer) {
      throw new UnauthorizedException("Invalid API key");
    }

    // Apply business-specific settings
    const { prompt, maxTokens, temperature } = request;
    let { originalModel, isSensitive } = request;

    // Use default model from customer settings if not specified
    if (!originalModel && customer.settings?.defaultModel) {
      originalModel = customer.settings.defaultModel;
    } else if (!originalModel) {
      originalModel = "gpt-3.5-turbo"; // fallback default
    }

    // If the customer has privacy sensitive setting, enforce it
    if (customer.settings?.privacySensitive) {
      isSensitive = true;
    }

    // Enforce allowed models restriction
    if (
      customer.settings?.allowedModels &&
      customer.settings.allowedModels.length > 0 &&
      !customer.settings.allowedModels.includes(originalModel)
    ) {
      originalModel = customer.settings.allowedModels[0];
    }

    // Use the router service to route the request
    const result = await this.routerService.routeRequest({
      prompt,
      maxTokens,
      temperature,
      originalModel,
      isSensitive,
    });

    // Add customerId to the result for tracking purposes
    return {
      ...result,
      customer: customer.customerId,
    };
  }

  private calculateCost(
    promptTokens: number,
    completionTokens: number,
    model: string
  ): number {
    // Simplified cost calculation based on model
    const costs: Record<string, { inputRate: number; outputRate: number }> = {
      "gpt-4": { inputRate: 0.03, outputRate: 0.06 },
      "gpt-3.5-turbo": { inputRate: 0.0015, outputRate: 0.002 },
      venice: { inputRate: 0.0003, outputRate: 0.0006 },
    };

    const modelCosts = costs[model.toLowerCase()] || costs["gpt-3.5-turbo"];

    return (
      (promptTokens / 1000) * modelCosts.inputRate +
      (completionTokens / 1000) * modelCosts.outputRate
    );
  }
}
