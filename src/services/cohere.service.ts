import { Injectable } from "@nestjs/common";
import { CohereClient } from "cohere-ai";
import { LLMProvider, LLMResponse } from "../interfaces/llm-provider.interface";

@Injectable()
export class CohereService implements LLMProvider {
  private cohere: CohereClient;
  private readonly MODEL = "command"; // Using their latest model

  constructor() {
    this.cohere = new CohereClient({
      token: process.env.COHERE_API_KEY,
    });
  }

  async generateCompletion(
    prompt: string,
    maxTokens?: number,
    temperature?: number
  ): Promise<LLMResponse> {
    try {
      const response = await this.cohere.generate({
        model: this.MODEL,
        prompt: prompt,
        maxTokens: maxTokens || 256,
        temperature: temperature || 0.7,
      });

      // Cohere doesn't provide token counts directly, so we estimate
      const estimatedPromptTokens = Math.ceil(prompt.length / 4);
      const estimatedCompletionTokens = Math.ceil(
        response.generations[0].text.length / 4
      );

      return {
        text: response.generations[0].text,
        usage: {
          prompt_tokens: estimatedPromptTokens,
          completion_tokens: estimatedCompletionTokens,
          total_tokens: estimatedPromptTokens + estimatedCompletionTokens,
        },
      };
    } catch (error) {
      console.error("Cohere API Error:", error);
      throw error;
    }
  }

  getModelName(): string {
    return this.MODEL;
  }

  getRates(): { inputRate: number; outputRate: number } {
    return {
      inputRate: 0.0015, // $0.0015 per 1K input tokens
      outputRate: 0.002, // $0.0020 per 1K output tokens
    };
  }
}
