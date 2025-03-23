import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type ModelDocument = Model & Document;

@Schema()
export class Model {
  @Prop({ required: true })
  modelId: string;

  @Prop({ required: true })
  provider: string;

  @Prop({ required: true, default: true })
  active: boolean;

  @Prop()
  description: string;

  @Prop({ type: Object, default: {} })
  capabilities: {
    contentTypes?: string[];
    maxTokens?: number;
    streaming?: boolean;
  };

  @Prop({ type: Object, default: {} })
  pricing: {
    inputCostPer1kTokens: number;
    outputCostPer1kTokens: number;
    currency: string;
  };

  @Prop({ type: Object, default: {} })
  benchmarks: Record<string, number>;

  @Prop({ default: Date.now })
  createdAt: Date;

  @Prop({ default: Date.now })
  updatedAt: Date;
}

export const ModelSchema = SchemaFactory.createForClass(Model);
