import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import * as mongoose from "mongoose";
import { Document } from "mongoose";
import { Model } from "./model.schema";

export type ModelBenchmarkDocument = ModelBenchmark & Document;

@Schema()
export class ModelBenchmark {
  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: "Model", required: true })
  modelId: string;

  @Prop({ required: true })
  benchmarkType: string;

  @Prop({ required: true })
  score: number;

  @Prop({ type: mongoose.Schema.Types.Mixed })
  details: Record<string, any>;

  @Prop({ default: Date.now })
  runDate: Date;

  @Prop()
  model: Model;
}

export const ModelBenchmarkSchema =
  SchemaFactory.createForClass(ModelBenchmark);
