import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { CustomerDocument } from "../schemas/customer.schema";
import { CustomerService } from "../services/customer.service";

@Controller("customers")
export class CustomerController {
  constructor(private readonly customerService: CustomerService) {}

  @Get()
  async getAllCustomers(): Promise<CustomerDocument[]> {
    return this.customerService.findAll();
  }

  @Get(":id")
  async getCustomerById(
    @Param("id") customerId: string
  ): Promise<CustomerDocument | null> {
    return this.customerService.findOne(customerId);
  }

  @Post()
  async createCustomer(@Body() customer: any): Promise<CustomerDocument> {
    return this.customerService.create(customer);
  }

  @Put(":id")
  async updateCustomer(
    @Param("id") customerId: string,
    @Body() customerData: any
  ): Promise<CustomerDocument | null> {
    return this.customerService.update(customerId, customerData);
  }

  @Delete(":id")
  async deleteCustomer(
    @Param("id") customerId: string
  ): Promise<{ deleted: boolean }> {
    const result = await this.customerService.delete(customerId);
    return { deleted: result };
  }

  @Get(":id/usage")
  async getCustomerUsage(
    @Param("id") customerId: string,
    @Query("startDate") startDate?: string,
    @Query("endDate") endDate?: string
  ): Promise<any> {
    return this.customerService.getUsageStats(
      customerId,
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined
    );
  }

  @Post(":id/api-key")
  async generateApiKey(
    @Param("id") customerId: string
  ): Promise<{ apiKey: string }> {
    const apiKey = await this.customerService.generateApiKey(customerId);
    return { apiKey };
  }
}
