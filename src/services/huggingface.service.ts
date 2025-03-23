import { HfInference } from "@huggingface/inference";
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { LLMProvider, LLMResponse } from "../interfaces/llm-provider.interface";

@Injectable()
export class HuggingFaceService implements LLMProvider {
  private hf?: HfInference;
  private readonly logger = new Logger(HuggingFaceService.name);
  private readonly isEnabled: boolean;
  private readonly MODEL = "mistralai/Mixtral-8x7B-Instruct-v0.1";

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>("HUGGINGFACE_API_KEY");
    this.isEnabled = !!apiKey;

    if (this.isEnabled) {
      try {
        this.hf = new HfInference(apiKey);
        this.logger.log("HuggingFace service initialized successfully");
      } catch (error) {
        this.logger.error(
          `Failed to initialize HuggingFace client: ${error.message}`
        );
        this.isEnabled = false;
      }
    } else {
      this.logger.warn("HuggingFace service disabled: API key not provided");
    }
  }

  async generateCompletion(
    prompt: string,
    maxTokens?: number,
    temperature?: number
  ): Promise<LLMResponse> {
    if (!this.isEnabled || !this.hf) {
      this.logger.warn(
        "HuggingFace service is disabled, returning mock response"
      );
      // Estimate token counts for the mock response
      const estimatedPromptTokens = Math.ceil(prompt.length / 4);

      return {
        text: "This is a mock response from the HuggingFace service, which is not configured.",
        usage: {
          prompt_tokens: estimatedPromptTokens,
          completion_tokens: 20,
          total_tokens: estimatedPromptTokens + 20,
        },
      };
    }

    try {
      const response = await this.hf.textGeneration({
        model: this.MODEL,
        inputs: prompt,
        parameters: {
          max_new_tokens: maxTokens || 256,
          temperature: temperature || 0.7,
          return_full_text: false,
        },
      });

      // HuggingFace doesn't provide token counts, so we estimate
      const estimatedPromptTokens = Math.ceil(prompt.length / 4);
      const estimatedCompletionTokens = Math.ceil(
        response.generated_text.length / 4
      );

      return {
        text: response.generated_text,
        usage: {
          prompt_tokens: estimatedPromptTokens,
          completion_tokens: estimatedCompletionTokens,
          total_tokens: estimatedPromptTokens + estimatedCompletionTokens,
        },
      };
    } catch (error) {
      this.logger.error(`HuggingFace API Error: ${error.message}`);
      throw new Error(`Failed to generate completion: ${error.message}`);
    }
  }

  getModelName(): string {
    return this.MODEL;
  }

  getRates(): { inputRate: number; outputRate: number } {
    return {
      inputRate: 0, // Free in this POC
      outputRate: 0, // Free in this POC
    };
  }
}
