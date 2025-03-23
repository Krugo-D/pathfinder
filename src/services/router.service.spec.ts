import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Usage } from '../schemas/usage.schema';
import { AnthropicService } from './anthropic.service';
import { CohereService } from './cohere.service';
import { HuggingFaceService } from './huggingface.service';
import { RouterService } from './router.service';
import { VeniceService } from './venice.service';

// Mock response from LLM providers
const mockCompletion = {
  text: 'Test response',
  usage: {
    prompt_tokens: 10,
    completion_tokens: 20,
    total_tokens: 30,
  },
};

// Mock implementations for the LLM providers
const createMockProvider = (name: string) => {
  return {
    generateCompletion: jest.fn().mockResolvedValue(mockCompletion),
    getModelName: jest.fn().mockReturnValue(name),
    getRates: jest.fn().mockReturnValue({ input: 0.0001, output: 0.0002 }),
  };
};

describe('RouterService', () => {
  let service: RouterService;
  let cohereService: CohereService;
  let huggingfaceService: HuggingFaceService;
  let veniceService: VeniceService;

  beforeEach(async () => {
    const mockModel = {
      create: jest.fn().mockImplementation((dto) => ({
        ...dto,
        save: jest.fn().mockResolvedValue(dto),
      })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RouterService,
        {
          provide: getModelToken(Usage.name),
          useValue: mockModel,
        },
        {
          provide: AnthropicService,
          useValue: createMockProvider('Claude'),
        },
        {
          provide: CohereService,
          useValue: createMockProvider('Cohere'),
        },
        {
          provide: HuggingFaceService,
          useValue: createMockProvider('Mixtral-8x7B-Instruct-v0.1'),
        },
        {
          provide: VeniceService,
          useValue: createMockProvider('Venice'),
        },
      ],
    }).compile();

    service = module.get<RouterService>(RouterService);
    cohereService = module.get<CohereService>(CohereService);
    huggingfaceService = module.get<HuggingFaceService>(HuggingFaceService);
    veniceService = module.get<VeniceService>(VeniceService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('Privacy-aware routing', () => {
    it('should route to Venice when isSensitive flag is true', async () => {
      const request = {
        prompt: 'What is the capital of France?',
        originalModel: 'gpt-4',
        isSensitive: true,
      };

      await service.routeRequest(request);

      expect(veniceService.generateCompletion).toHaveBeenCalledWith(
        request.prompt,
        undefined,
        undefined,
      );
    });

    it('should route to Venice when detecting API key pattern', async () => {
      const request = {
        prompt: 'Is this a valid API key: sk-abcdefghijklmnopqrstuvwxyz123456?',
        originalModel: 'gpt-4',
      };

      await service.routeRequest(request);

      expect(veniceService.generateCompletion).toHaveBeenCalledWith(
        request.prompt,
        undefined,
        undefined,
      );
    });

    it('should route to Venice when detecting .env file mentions', async () => {
      const request = {
        prompt: 'How do I securely store secrets in my .env file?',
        originalModel: 'gpt-4',
      };

      await service.routeRequest(request);

      expect(veniceService.generateCompletion).toHaveBeenCalledWith(
        request.prompt,
        undefined,
        undefined,
      );
    });

    it('should route to Venice when detecting password-related content', async () => {
      const request = {
        prompt: 'How to store API_KEY and password securely?',
        originalModel: 'gpt-4',
      };

      await service.routeRequest(request);

      expect(veniceService.generateCompletion).toHaveBeenCalledWith(
        request.prompt,
        undefined,
        undefined,
      );
    });

    it('should route to Mixtral for code-related content that is not sensitive', async () => {
      const request = {
        prompt: 'Write a function to calculate fibonacci numbers',
        originalModel: 'gpt-4',
      };

      await service.routeRequest(request);

      expect(huggingfaceService.generateCompletion).toHaveBeenCalledWith(
        request.prompt,
        undefined,
        undefined,
      );
    });

    it('should route to Cohere for simple non-sensitive questions', async () => {
      const request = {
        prompt: 'What is the weather like today?',
        originalModel: 'gpt-4',
      };

      await service.routeRequest(request);

      expect(cohereService.generateCompletion).toHaveBeenCalledWith(
        request.prompt,
        undefined,
        undefined,
      );
    });
  });
});
