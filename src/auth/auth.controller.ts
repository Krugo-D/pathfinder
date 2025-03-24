import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import { Request } from "express";
import { AuthService } from "./auth.service";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";

// Define a type for request with user
interface AuthenticatedRequest extends Request {
  user?: {
    userId?: string;
  };
}

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get("user")
  @UseGuards(JwtAuthGuard)
  async getUser(@Req() req: AuthenticatedRequest) {
    const user = await this.authService.getUserProfile(req.user?.userId);
    return user;
  }
}
