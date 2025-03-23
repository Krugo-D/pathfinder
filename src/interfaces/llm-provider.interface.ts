export interface LLMResponse {
  text: string;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface LLMProvider {
  generateCompletion(
    prompt: string,
    maxTokens?: number,
    temperature?: number
  ): Promise<LLMResponse>;

  getModelName(): string;

  getRates(): {
    inputRate: number; // Cost per 1K input tokens
    outputRate: number; // Cost per 1K output tokens
  };
}
