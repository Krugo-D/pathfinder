import {
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Request } from "express";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { UsersService } from "./users.service";

// Define a type for request with user
interface AuthenticatedRequest extends Request {
  user?: {
    userId?: string;
  };
}

@Controller("user")
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get("me")
  async getCurrentUser(@Req() req: AuthenticatedRequest) {
    try {
      const user = await this.usersService.findById(req.user.userId);
      if (!user) {
        throw new HttpException("User not found", HttpStatus.NOT_FOUND);
      }

      return {
        id: user._id,
        email: user.email,
        name: user.name,
        picture: user.picture,
        preferredProvider: user.preferredProvider,
      };
    } catch (error) {
      throw new HttpException(
        error.message || "Failed to get user",
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get("llm-keys")
  async getUserLLMKeys(@Req() req: AuthenticatedRequest) {
    try {
      const keys = await this.usersService.getUserLLMKeys(req.user.userId);
      return keys;
    } catch (error) {
      throw new HttpException(
        error.message || "Failed to get LLM keys",
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Post("llm-keys")
  async addLLMKey(
    @Req() req: AuthenticatedRequest,
    @Body() body: { provider: string; key: string }
  ) {
    try {
      if (!body.provider || !body.key) {
        throw new HttpException(
          "Provider and key are required",
          HttpStatus.BAD_REQUEST
        );
      }

      await this.usersService.addLLMKey(req.user.userId, {
        provider: body.provider,
        key: body.key,
      });

      // Return the updated list without the key values
      return this.usersService.getUserLLMKeys(req.user.userId);
    } catch (error) {
      throw new HttpException(
        error.message || "Failed to add LLM key",
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Delete("llm-keys/:id")
  async deleteLLMKey(
    @Req() req: AuthenticatedRequest,
    @Param("id") keyId: string
  ) {
    try {
      await this.usersService.removeLLMKey(req.user.userId, keyId);
      return { success: true };
    } catch (error) {
      throw new HttpException(
        error.message || "Failed to delete LLM key",
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Put("preferred-provider")
  async updatePreferredProvider(
    @Req() req: AuthenticatedRequest,
    @Body() body: { provider: string }
  ) {
    try {
      if (!body.provider) {
        throw new HttpException("Provider is required", HttpStatus.BAD_REQUEST);
      }

      await this.usersService.updatePreferredProvider(
        req.user.userId,
        body.provider
      );

      return { success: true };
    } catch (error) {
      throw new HttpException(
        error.message || "Failed to update preferred provider",
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }
}
