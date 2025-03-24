import {
  Body,
  Controller,
  Headers,
  InternalServerErrorException,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { Request as ExpressRequest } from "express";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { AnthropicService } from "../services/anthropic.service";
import { CustomerService } from "../services/customer.service";
import { ModelRegistryService } from "../services/model-registry.service";
import { OpenAIService } from "../services/openai.service";
import { RouterService } from "../services/router.service";
import { TokenCounterService } from "../services/token-counter.service";
import { VeniceService } from "../services/venice.service";
import { UsersService } from "../users/users.service";

interface RouterRequest {
  prompt: string;
  userContext?: string;
  options?: {
    maxTokens?: number;
    temperature?: number;
    stream?: boolean;
    preferredProvider?: string;
    apiKey?: string;
  };
}

// Define the interface for the router result we want to use in controllers
interface RouterResult {
  model: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  response: string;
  cost: number;
}

// Define the legacy request interface with proper properties
interface LegacyRouterRequest {
  prompt: string;
  userContext?: string;
  options?: any;
  apiKey?: string;
  maxTokens?: number;
  temperature?: number;
  originalModel?: string;
  isSensitive?: boolean;
}

// Define the legacy response interface with appropriate fields
interface LegacyRouterResponse {
  result: string;
  model: string;
  tokens: {
    prompt: number;
    completion: number;
    total: number;
  };
  cost: number;
  customerId?: string;
}

interface RouteResponse {
  result: string;
  model: string;
  tokens: {
    prompt: number;
    completion: number;
    total: number;
  };
  cost: number;
  routingData?: {
    selectedModel: string;
    confidence: number;
    reasoning: string;
  };
}

// Define a type-safe extended Request type that includes user property
interface TypedRequest extends ExpressRequest {
  user?: {
    userId?: string;
  };
}

@Controller()
export class RouterController {
  constructor(
    private readonly openaiService: OpenAIService,
    private readonly tokenCounterService: TokenCounterService,
    private readonly veniceService: VeniceService,
    private readonly modelRegistryService: ModelRegistryService,
    private readonly routerService: RouterService,
    private readonly customerService: CustomerService,
    private readonly usersService: UsersService,
    private readonly anthropicService: AnthropicService
  ) {}

  @Post("route")
  @UseGuards(JwtAuthGuard)
  async userRouteRequest(
    @Req() req: TypedRequest,
    @Body() request: RouterRequest
  ): Promise<RouteResponse> {
    const userId = req.user?.userId;
    if (!userId) {
      throw new UnauthorizedException("User ID is required");
    }

    const { prompt, userContext, options } = request;
    const preferredProvider = options?.preferredProvider;

    // Default response structure
    const responseData: RouteResponse = {
      result: "",
      model: "",
      tokens: {
        prompt: 0,
        completion: 0,
        total: 0,
      },
      cost: 0,
    };

    try {
      // Count prompt tokens
      const promptTokens = this.tokenCounterService.countTokens(prompt);
      responseData.tokens.prompt = promptTokens;

      // Determine the best model for this prompt
      const routingResult = await this.modelRegistryService.analyzePrompt(
        prompt,
        userContext
      );

      // If user has a preferred provider, try to use it
      let selectedProvider = routingResult.provider;
      if (preferredProvider) {
        // Check if user has the preferred provider key
        const hasKey = await this.usersService.getLLMKeyByProvider(
          userId,
          preferredProvider
        );
        if (hasKey) {
          selectedProvider = preferredProvider;
        }
      }

      // Get the API key for the selected provider
      const apiKey = await this.usersService.getLLMKeyByProvider(
        userId,
        selectedProvider
      );

      // If no API key for the selected provider, try to fall back to another provider
      if (!apiKey) {
        // Check for any available API keys
        const userKeys = await this.usersService.getUserLLMKeys(userId);
        if (userKeys.length === 0) {
          throw new UnauthorizedException(
            "No API keys configured. Please add an API key in your settings."
          );
        }

        // Use the first available provider
        selectedProvider = userKeys[0].provider;
        const fallbackKey = await this.usersService.getLLMKeyByProvider(
          userId,
          selectedProvider
        );

        if (!fallbackKey) {
          throw new UnauthorizedException(
            "Unable to access API keys. Please contact support."
          );
        }
      }

      // Generate completion based on the selected provider
      let result = "";
      let completionTokens = 0;
      let modelName = "";

      if (selectedProvider === "openai") {
        const openAIResponse = await this.openaiService.generateCompletion(
          prompt,
          options?.maxTokens,
          options?.temperature,
          routingResult.model,
          apiKey
        );
        result = openAIResponse.text;
        modelName = openAIResponse.model || routingResult.model;
      } else if (selectedProvider === "anthropic") {
        const anthropicResponse =
          await this.anthropicService.generateCompletion(
            prompt,
            options?.maxTokens,
            options?.temperature,
            apiKey
          );
        result = anthropicResponse.text;
        modelName = anthropicResponse.model || "claude-3";
      } else if (selectedProvider === "google") {
        // Implement Google model integration
        result = "Google model integration is coming soon.";
        modelName = "gemini-pro";
      } else {
        throw new Error(`Unsupported provider: ${selectedProvider}`);
      }

      // Count completion tokens
      completionTokens = this.tokenCounterService.countTokens(result);

      // Update response data
      responseData.result = result;
      responseData.model = modelName;
      responseData.tokens.completion = completionTokens;
      responseData.tokens.total = promptTokens + completionTokens;
      responseData.cost = this.calculateCost(
        promptTokens,
        completionTokens,
        modelName
      );
      responseData.routingData = {
        selectedModel: modelName,
        confidence: routingResult.confidence || 0.8,
        reasoning:
          routingResult.explanation || "Selected based on content analysis",
      };

      return responseData;
    } catch (error) {
      // Log the error
      console.error("Error routing request:", error);
      throw error;
    }
  }

  @Post("router/complete")
  async businessRouteRequest(
    @Headers("x-api-key") apiKey: string,
    @Body() request: LegacyRouterRequest
  ): Promise<LegacyRouterResponse> {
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
    const serviceResult = await this.routerService.routeRequest({
      prompt,
      maxTokens,
      temperature,
      originalModel,
      isSensitive,
    });

    // Create a proper RouterResult object with correct data shape
    const routerResult: RouterResult = {
      model: serviceResult.model,
      usage: {
        promptTokens: serviceResult.usage.inputTokens,
        completionTokens: serviceResult.usage.outputTokens,
        totalTokens:
          serviceResult.usage.inputTokens + serviceResult.usage.outputTokens,
      },
      response: serviceResult.response,
      cost: serviceResult.usage.actualCost,
    };

    // Convert the router result to the legacy format
    const response: LegacyRouterResponse = {
      result: routerResult.response,
      model: routerResult.model,
      tokens: {
        prompt: routerResult.usage.promptTokens,
        completion: routerResult.usage.completionTokens,
        total: routerResult.usage.totalTokens,
      },
      cost: routerResult.cost,
      customerId: customer.customerId,
    };

    return response;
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
      "claude-3-opus": { inputRate: 0.015, outputRate: 0.075 },
      "claude-3-sonnet": { inputRate: 0.003, outputRate: 0.015 },
      venice: { inputRate: 0.0003, outputRate: 0.0006 },
    };

    const modelCosts = costs[model.toLowerCase()] || costs["gpt-3.5-turbo"];

    return (
      (promptTokens / 1000) * modelCosts.inputRate +
      (completionTokens / 1000) * modelCosts.outputRate
    );
  }

  // Update the method signature to use the typed request
  @Post("/api/route")
  async legacyRoutePrompt(
    @Body() request: LegacyRouterRequest,
    @Req() req: TypedRequest
  ): Promise<LegacyRouterResponse> {
    try {
      const { prompt } = request;
      const userContext = request.userContext;
      const options = request.options || {};
      let apiKey = request.apiKey || undefined;

      // Legacy auth - try to get API key from the Authorization header
      if (!apiKey && req.headers && "authorization" in req.headers) {
        const authHeader = req.headers.authorization;
        if (
          typeof authHeader === "string" &&
          authHeader.startsWith("Bearer ")
        ) {
          apiKey = authHeader.slice(7).trim() || undefined;
        }
      }

      // Convert input to new format
      const routeRequest: RouterRequest = {
        prompt,
        userContext,
        options: {
          ...options,
          apiKey,
        },
      };

      // Process the request using our new router
      const response = await this.userRouteRequest(req, routeRequest);

      // Get customer ID from the request
      const customerId = req.user?.userId || "anonymous";

      // Return response with customer ID
      return {
        ...response,
        customerId,
      };
    } catch (error) {
      // Handle errors
      console.error("Legacy router error:", error);
      throw new InternalServerErrorException("Error routing prompt");
    }
  }
}
