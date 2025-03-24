import {
  Body,
  Controller,
  HttpException,
  HttpStatus,
  Post,
  Res,
} from "@nestjs/common";
import { Response } from "express";
import { AuthService } from "./auth.service";

// DTOs
class RequestOtpDto {
  email: string;
}

class VerifyOtpDto {
  email: string;
  otp: string;
  name?: string;
}

@Controller("auth/email")
export class EmailAuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("request-otp")
  async requestOtp(@Body() { email }: RequestOtpDto) {
    if (!email || !email.includes("@")) {
      throw new HttpException(
        "Valid email is required",
        HttpStatus.BAD_REQUEST
      );
    }

    try {
      await this.authService.sendLoginOtp(email);
      return { success: true, message: "Verification code sent" };
    } catch (error) {
      throw new HttpException(
        "Failed to send verification code",
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Post("verify")
  async verifyOtp(
    @Body() { email, otp, name }: VerifyOtpDto,
    @Res({ passthrough: true }) res: Response
  ) {
    if (!email || !otp) {
      throw new HttpException(
        "Email and verification code are required",
        HttpStatus.BAD_REQUEST
      );
    }

    const result = await this.authService.verifyOtpAndLogin(email, otp, name);

    if (!result.success) {
      throw new HttpException(
        result.message || "Authentication failed",
        HttpStatus.UNAUTHORIZED
      );
    }

    // Set JWT token as HTTP-only cookie in production
    if (process.env.NODE_ENV === "production" && result.token) {
      res.cookie("auth_token", result.token, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });
    }

    return {
      success: true,
      token: result.token,
      user: result.user,
    };
  }
}
