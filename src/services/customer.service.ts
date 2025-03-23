import { Injectable, Logger } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import * as crypto from "crypto";
import { Model as MongooseModel } from "mongoose";
import {
  CustomerDocument,
  Customer as CustomerModel,
} from "../schemas/customer.schema";
import { Usage, UsageDocument } from "../schemas/usage.schema";

export interface CustomerSettings {
  defaultModel?: string;
  allowedModels?: string[];
  sensitiveDataPolicy?: "strict" | "moderate" | "permissive";
  costLimitPerMonth?: number;
}

export interface CustomerUsage {
  requestCount: number;
  tokensUsed: number;
  costIncurred: number;
}

export interface Customer {
  customerId: string;
  name: string;
  email: string;
  apiKey: string;
  active: boolean;
  settings: CustomerSettings;
  usage: CustomerUsage;
}

@Injectable()
export class CustomerService {
  private readonly logger = new Logger(CustomerService.name);

  constructor(
    @InjectModel(CustomerModel.name)
    private customerModel: MongooseModel<CustomerDocument>,
    @InjectModel(Usage.name) private usageModel: MongooseModel<UsageDocument>
  ) {}

  async findAll(): Promise<CustomerDocument[]> {
    return this.customerModel.find().exec();
  }

  async findOne(customerId: string): Promise<CustomerDocument | null> {
    return this.customerModel.findOne({ customerId }).exec();
  }

  async findByApiKey(apiKey: string): Promise<CustomerDocument | null> {
    if (!apiKey) {
      return null;
    }

    return this.customerModel.findOne({ apiKey, active: true }).exec();
  }

  async create(customerData: any): Promise<CustomerDocument> {
    const newCustomer = new this.customerModel({
      ...customerData,
      createdAt: new Date(),
      updatedAt: new Date(),
      usage: {
        totalCost: 0,
        totalSavings: 0,
        totalRequests: 0,
        totalTokens: 0,
      },
      active: true,
    });

    return newCustomer.save();
  }

  async update(
    customerId: string,
    customerData: any
  ): Promise<CustomerDocument | null> {
    const updateData = {
      ...customerData,
      updatedAt: new Date(),
    };

    return this.customerModel
      .findOneAndUpdate({ customerId }, { $set: updateData }, { new: true })
      .exec();
  }

  async delete(customerId: string): Promise<boolean> {
    const result = await this.customerModel.deleteOne({ customerId }).exec();
    return result.deletedCount > 0;
  }

  async getUsageStats(
    customerId: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<any> {
    const query: any = { customerId };

    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) {
        query.timestamp.$gte = startDate;
      }
      if (endDate) {
        query.timestamp.$lte = endDate;
      }
    }

    const usageRecords = await this.usageModel.find(query).exec();

    return {
      totalRequests: usageRecords.length,
      totalCost: usageRecords.reduce(
        (sum, record) => sum + record.actualCost,
        0
      ),
      totalSavings: usageRecords.reduce(
        (sum, record) => sum + record.savings,
        0
      ),
      byModel: this.aggregateByModel(usageRecords),
      usageRecords: usageRecords,
    };
  }

  async generateApiKey(customerId: string): Promise<string> {
    const apiKey = `${customerId.slice(0, 8)}-${crypto.randomBytes(6).toString("hex")}`;

    await this.customerModel
      .updateOne(
        { customerId },
        {
          $set: {
            apiKey,
            updatedAt: new Date(),
          },
        }
      )
      .exec();

    return apiKey;
  }

  async validateApiKey(apiKey: string): Promise<boolean> {
    const customer = await this.findByApiKey(apiKey);
    return !!customer;
  }

  async updateUsage(
    customerId: string,
    tokensUsed: number,
    cost: number,
    savings: number = 0
  ): Promise<void> {
    this.logger.log(
      `Updating usage for customer ${customerId}: tokens=${tokensUsed}, cost=${cost}, savings=${savings}`
    );

    await this.customerModel
      .updateOne(
        { customerId },
        {
          $inc: {
            "usage.totalRequests": 1,
            "usage.totalTokens": tokensUsed,
            "usage.totalCost": cost,
            "usage.totalSavings": savings,
          },
        }
      )
      .exec();
  }

  private aggregateByModel(usageRecords: UsageDocument[]): Record<string, any> {
    const byModel: Record<string, any> = {};

    usageRecords.forEach((record) => {
      if (!byModel[record.actualModel]) {
        byModel[record.actualModel] = {
          count: 0,
          cost: 0,
          savings: 0,
          inputTokens: 0,
          outputTokens: 0,
        };
      }

      byModel[record.actualModel].count++;
      byModel[record.actualModel].cost += record.actualCost;
      byModel[record.actualModel].savings += record.savings;
      byModel[record.actualModel].inputTokens += record.inputTokens;
      byModel[record.actualModel].outputTokens += record.outputTokens;
    });

    return byModel;
  }
}
