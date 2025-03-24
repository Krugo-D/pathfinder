import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import OpenAI from "openai";
import { LLMProvider } from "../interfaces/llm-provider.interface";

@Injectable()
export class OpenAIService implements LLMProvider {
  private readonly logger = new Logger(OpenAIService.name);
  private readonly defaultApiKey: string;

  constructor(private readonly configService: ConfigService) {
    // Initialize default API key from environment variables
    this.defaultApiKey = this.configService.get<string>("OPENAI_API_KEY") || "";
    if (!this.defaultApiKey) {
      this.logger.warn("OpenAI default API key not provided");
    } else {
      this.logger.log("OpenAI service initialized with default API key");
    }
  }

  async generateCompletion(
    prompt: string,
    maxTokens?: number,
    temperature?: number,
    model?: string,
    apiKey?: string | null
  ): Promise<{ text: string; usage: any; model?: string }> {
    // Use provided API key or fallback to default
    const key = apiKey || this.defaultApiKey;

    if (!key) {
      this.logger.warn("No OpenAI API key available, returning mock response");
      return {
        text: "OpenAI service is not configured. This is a mock response.",
        usage: {
          prompt_tokens: prompt.length / 4, // Rough estimation
          completion_tokens: 20,
          total_tokens: prompt.length / 4 + 20,
        },
        model: model,
      };
    }

    try {
      // Create a new OpenAI client instance with the API key
      const openai = new OpenAI({ apiKey: key });

      // Set default model if not provided
      const useModel = model || "gpt-3.5-turbo";

      const completion = await openai.chat.completions.create({
        model: useModel,
        messages: [{ role: "user", content: prompt }],
        max_tokens: maxTokens,
        temperature,
      });

      return {
        text: completion.choices[0]?.message?.content || "",
        usage: completion.usage,
        model: completion.model,
      };
    } catch (error: any) {
      this.logger.error(
        `Error calling OpenAI API: ${error?.message || "Unknown error"}`
      );
      throw new Error(
        `Failed to generate completion: ${error?.message || "Unknown error"}`
      );
    }
  }

  getModelName(): string {
    return "gpt-3.5-turbo";
  }

  getRates(): { inputRate: number; outputRate: number } {
    return {
      inputRate: 0.0015, // $0.0015 per 1K tokens
      outputRate: 0.002, // $0.002 per 1K tokens
    };
  }
}
