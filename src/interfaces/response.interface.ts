import { Usage } from '../schemas/usage.schema';

export interface RouterResponse {
  model: 'gpt-4' | 'gpt-3.5-turbo';
  usage: Usage;
  response: string;
}
