import { Injectable, Logger } from "@nestjs/common";
import { LLMProvider } from "../interfaces/llm-provider.interface";

@Injectable()
export class LocalLLMService implements LLMProvider {
  private readonly logger = new Logger(LocalLLMService.name);

  constructor() {
    this.logger.log("Local LLM service initialized successfully");
  }

  async generateCompletion(
    prompt: string,
    maxTokens: number = 500,
    temperature: number = 0.7
  ): Promise<{ text: string; usage: any }> {
    this.logger.log(
      `Generating response for prompt: ${prompt.substring(0, 50)}...`
    );

    // Simple task detection
    let response = "This is a response from the local LLM service.";

    if (
      prompt.toLowerCase().includes("code") ||
      prompt.toLowerCase().includes("function")
    ) {
      response =
        'function exampleFunction() {\n  // This is a mock code response\n  console.log("Hello world");\n  return true;\n}';
    } else if (
      prompt.toLowerCase().includes("math") ||
      prompt.toLowerCase().includes("calculate")
    ) {
      response =
        "To solve this problem, we need to apply the following steps: 1. Identify the variables. 2. Set up the equations. 3. Solve for the unknown.";
    } else if (
      prompt.toLowerCase().includes("write") ||
      prompt.toLowerCase().includes("essay")
    ) {
      response =
        "Here is a well-structured essay on the topic. Introduction: The main concept is important. Body: There are several key points to consider. Conclusion: In summary, the evidence supports the thesis.";
    }

    // Simulate processing time based on prompt length
    const delay = Math.min(500, prompt.length / 2);
    await new Promise((resolve) => setTimeout(resolve, delay));

    const promptTokens = Math.ceil(prompt.length / 4);
    const completionTokens = Math.ceil(response.length / 4);

    return {
      text: response,
      usage: {
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: promptTokens + completionTokens,
      },
    };
  }

  getModelName(): string {
    return "local-mock-model";
  }

  getRates(): { inputRate: number; outputRate: number } {
    return {
      inputRate: 0, // Free
      outputRate: 0, // Free
    };
  }
}
