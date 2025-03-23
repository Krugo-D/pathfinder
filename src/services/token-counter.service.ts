import { Injectable } from '@nestjs/common';
import { encode } from 'gpt-tokenizer';

@Injectable()
export class TokenCounterService {
  /**
   * Count tokens in a text using GPT tokenizer
   */
  countTokens(text: string): number {
    if (!text) return 0;
    const tokens = encode(text);
    return tokens.length;
  }

  /**
   * Estimate cost of tokens for different models
   */
  estimateCost(
    promptTokens: number,
    completionTokens: number,
    model: string,
  ): number {
    const costs: Record<string, { input: number; output: number }> = {
      'gpt-4': { input: 0.03, output: 0.06 },
      'gpt-3.5-turbo': { input: 0.0015, output: 0.002 },
      venice: { input: 0.0003, output: 0.0006 },
    };

    const modelCosts = costs[model.toLowerCase()] || costs['gpt-3.5-turbo'];

    return (
      (promptTokens / 1000) * modelCosts.input +
      (completionTokens / 1000) * modelCosts.output
    );
  }
}
