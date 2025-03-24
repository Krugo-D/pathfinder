import Anthropic from "@anthropic-ai/sdk";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { LLMProvider, LLMResponse } from "../interfaces/llm-provider.interface";

@Injectable()
export class AnthropicService implements LLMProvider {
  private readonly defaultApiKey: string;
  private readonly MODEL = "claude-3-sonnet-20240229";

  constructor(private readonly configService: ConfigService) {
    // Initialize default API key from environment variables
    this.defaultApiKey = process.env.ANTHROPIC_API_KEY || "";
  }

  async generateCompletion(
    prompt: string,
    maxTokens?: number,
    temperature?: number,
    apiKey?: string | null
  ): Promise<LLMResponse> {
    try {
      // Create a client instance with the provided API key or fallback to default
      const anthropic = new Anthropic({
        apiKey: apiKey || this.defaultApiKey,
      });

      const completion = await anthropic.messages.create({
        model: this.MODEL,
        max_tokens: maxTokens || 1024,
        temperature: temperature || 0.7,
        messages: [{ role: "user", content: prompt }],
      });

      // Anthropic provides token counts in the response
      return {
        text: completion.content[0].text,
        usage: {
          prompt_tokens: completion.usage.input_tokens,
          completion_tokens: completion.usage.output_tokens,
          total_tokens:
            completion.usage.input_tokens + completion.usage.output_tokens,
        },
        model: this.MODEL,
      };
    } catch (error) {
      console.error("Anthropic API Error:", error);
      throw error;
    }
  }

  getModelName(): string {
    return this.MODEL;
  }

  getRates(): { inputRate: number; outputRate: number } {
    return {
      inputRate: 0.0015, // $0.0015 per 1K input tokens
      outputRate: 0.0075, // $0.0075 per 1K output tokens
    };
  }
}
