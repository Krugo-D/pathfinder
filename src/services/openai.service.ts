import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import OpenAI from "openai";
import { LLMProvider } from "../interfaces/llm-provider.interface";

@Injectable()
export class OpenAIService implements LLMProvider {
  private readonly openai?: OpenAI;
  private readonly logger = new Logger(OpenAIService.name);
  private readonly isEnabled: boolean;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>("OPENAI_API_KEY");
    this.isEnabled = !!apiKey;

    if (this.isEnabled) {
      try {
        this.openai = new OpenAI({ apiKey });
        this.logger.log("OpenAI service initialized successfully");
      } catch (error) {
        this.logger.error(
          `Failed to initialize OpenAI client: ${error.message}`
        );
        this.isEnabled = false;
      }
    } else {
      this.logger.warn("OpenAI service disabled: API key not provided");
    }
  }

  async generateCompletion(
    prompt: string,
    maxTokens: number = 500,
    temperature: number = 0.7,
    model: string = "gpt-3.5-turbo"
  ): Promise<{ text: string; usage: any }> {
    if (!this.isEnabled || !this.openai) {
      this.logger.warn("OpenAI service is disabled, returning mock response");
      return {
        text: "OpenAI service is not configured. This is a mock response.",
        usage: {
          prompt_tokens: prompt.length / 4, // Rough estimation
          completion_tokens: 20,
          total_tokens: prompt.length / 4 + 20,
        },
      };
    }

    try {
      const completion = await this.openai.chat.completions.create({
        model,
        messages: [{ role: "user", content: prompt }],
        max_tokens: maxTokens,
        temperature,
      });

      return {
        text: completion.choices[0]?.message?.content || "",
        usage: completion.usage,
      };
    } catch (error) {
      this.logger.error(`Error calling OpenAI API: ${error.message}`);
      throw new Error(`Failed to generate completion: ${error.message}`);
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
