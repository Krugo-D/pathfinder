import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Document } from "mongoose";

export type CustomerDocument = Customer & Document;

@Schema()
export class Customer {
  @Prop({ required: true, unique: true })
  customerId: string;

  @Prop({ required: true })
  name: string;

  @Prop()
  email: string;

  @Prop()
  apiKey: string;

  @Prop({ default: true })
  active: boolean;

  @Prop({ type: Object, default: {} })
  settings: {
    defaultModel?: string;
    costLimit?: number;
    allowedModels?: string[];
    privacySensitive?: boolean;
  };

  @Prop({ type: Object, default: {} })
  usage: {
    totalCost: number;
    totalSavings: number;
    totalRequests: number;
    totalTokens: number;
  };

  @Prop({ default: Date.now })
  createdAt: Date;

  @Prop({ default: Date.now })
  updatedAt: Date;
}

export const CustomerSchema = SchemaFactory.createForClass(Customer);
