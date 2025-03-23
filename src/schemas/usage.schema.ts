import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UsageDocument = Usage & Document;

@Schema()
export class Usage {
  @Prop({ required: true })
  customerId: string;

  @Prop({ required: true })
  timestamp: Date;

  @Prop({ required: true })
  originalModel: string;

  @Prop({ required: true })
  actualModel: string;

  @Prop({ required: true })
  inputTokens: number;

  @Prop({ required: true })
  outputTokens: number;

  @Prop({ required: true })
  actualCost: number;

  @Prop({ required: true })
  potentialCost: number;

  @Prop({ required: true })
  savings: number;

  @Prop({ type: [{ provider: String, cost: Number }], required: true })
  allProviderCosts: Array<{ provider: string; cost: number }>;
}

export const UsageSchema = SchemaFactory.createForClass(Usage);
