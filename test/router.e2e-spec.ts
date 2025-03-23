import { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import * as request from 'supertest';
import { Usage } from '../src/schemas/usage.schema';
import { CohereService } from '../src/services/cohere.service';
import { HuggingFaceService } from '../src/services/huggingface.service';
import { VeniceService } from '../src/services/venice.service';
import { AppModule } from './../src/app.module';
import { RouterResponse } from './../src/interfaces/response.interface';

// Mock response from LLM providers
const mockCompletion = {
  text: 'Test response',
  usage: {
    prompt_tokens: 10,
    completion_tokens: 20,
    total_tokens: 30,
  },
};

describe('RouterController (e2e)', () => {
  let app: INestApplication;
  let mongod: MongoMemoryServer;
  let cohereService: CohereService;
  let huggingfaceService: HuggingFaceService;
  let veniceService: VeniceService;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongod.getUri();
  });

  beforeEach(async () => {
    // Create a mock for the LLM providers
    const mockProviderFactory = (name: string) => {
      return {
        generateCompletion: jest.fn().mockResolvedValue(mockCompletion),
        getModelName: jest.fn().mockReturnValue(name),
        getRates: jest.fn().mockReturnValue({ input: 0.0001, output: 0.0002 }),
      };
    };

    // Create a mock for the MongoDB model
    const mockModel = {
      create: jest.fn().mockImplementation((dto) => ({
        ...dto,
        save: jest.fn().mockResolvedValue(dto),
      })),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(getModelToken(Usage.name))
      .useValue(mockModel)
      .overrideProvider(CohereService)
      .useValue(mockProviderFactory('Cohere'))
      .overrideProvider(HuggingFaceService)
      .useValue(mockProviderFactory('Mixtral-8x7B-Instruct-v0.1'))
      .overrideProvider(VeniceService)
      .useValue(mockProviderFactory('Venice'))
      .compile();

    app = moduleFixture.createNestApplication();
    cohereService = moduleFixture.get<CohereService>(CohereService);
    huggingfaceService =
      moduleFixture.get<HuggingFaceService>(HuggingFaceService);
    veniceService = moduleFixture.get<VeniceService>(VeniceService);

    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await mongod.stop();
  });

  it('/router/route (POST) - should route a simple prompt to Cohere', () => {
    return request(app.getHttpServer())
      .post('/router/route')
      .send({
        prompt: 'What is 2+2?',
        originalModel: 'gpt-4',
      })
      .expect(201)
      .expect((res) => {
        const response = res.body as RouterResponse;
        expect(response.model).toBe('Cohere');
        expect(response.usage.savings).toBeGreaterThanOrEqual(0);
      });
  });

  it('/router/route (POST) - should route a complex prompt to Mixtral', () => {
    return request(app.getHttpServer())
      .post('/router/route')
      .send({
        prompt:
          '```python\ndef fibonacci(n):\n    if n <= 1:\n        return n\n    return fibonacci(n-1) + fibonacci(n-2)\n```\nOptimize this recursive fibonacci implementation to use dynamic programming.',
        originalModel: 'gpt-4',
      })
      .expect(201)
      .expect((res) => {
        const response = res.body as RouterResponse;
        expect(response.model).toBe('Mixtral-8x7B-Instruct-v0.1');
      });
  });

  it('/router/route (POST) - should route to Venice for sensitive content', () => {
    return request(app.getHttpServer())
      .post('/router/route')
      .send({
        prompt: 'Is this a valid API key: sk-abcdefghijklmnopqrstuvwxyz123456?',
        originalModel: 'gpt-4',
      })
      .expect(201)
      .expect((res) => {
        expect(res.body.model).toEqual('Venice');
        expect(veniceService.generateCompletion).toHaveBeenCalled();
      });
  });

  it('/router/route (POST) - should route to Venice when isSensitive flag is true', () => {
    return request(app.getHttpServer())
      .post('/router/route')
      .send({
        prompt: 'What is the capital of France?',
        originalModel: 'gpt-4',
        isSensitive: true,
      })
      .expect(201)
      .expect((res) => {
        expect(res.body.model).toEqual('Venice');
        expect(veniceService.generateCompletion).toHaveBeenCalled();
      });
  });

  it('/router/route (POST) - should route to HuggingFace for technical content', () => {
    return request(app.getHttpServer())
      .post('/router/route')
      .send({
        prompt: 'Write a function to calculate fibonacci numbers',
        originalModel: 'gpt-4',
      })
      .expect(201)
      .expect((res) => {
        expect(res.body.model).toEqual('Mixtral-8x7B-Instruct-v0.1');
        expect(huggingfaceService.generateCompletion).toHaveBeenCalled();
      });
  });

  it('/router/route (POST) - should route to Cohere for simple questions', () => {
    return request(app.getHttpServer())
      .post('/router/route')
      .send({
        prompt: 'What is the weather like today?',
        originalModel: 'gpt-4',
      })
      .expect(201)
      .expect((res) => {
        expect(res.body.model).toEqual('Cohere');
        expect(cohereService.generateCompletion).toHaveBeenCalled();
      });
  });
});
