import {
  Body,
  Controller,
  HttpException,
  HttpStatus,
  Post,
} from "@nestjs/common";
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

// New DTO for simplified login
class SimpleLoginDto {
  email: string;
  name?: string;
}

@Controller("auth/email")
export class EmailAuthController {
  constructor(private readonly authService: AuthService) {}

  // New simplified login endpoint
  @Post("simple-login")
  async simpleLogin(@Body() { email, name }: SimpleLoginDto) {
    try {
      // Validate email
      if (!email || !this.isValidEmail(email)) {
        throw new HttpException("Invalid email format", HttpStatus.BAD_REQUEST);
      }

      // Create or find user and generate token
      const result = await this.authService.simpleLogin(email, name);

      return {
        success: true,
        token: result.token,
        user: result.user,
      };
    } catch (error) {
      throw new HttpException(
        error.message || "Error during login",
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Post("request-otp")
  async requestOtp(@Body() { email }: RequestOtpDto) {
    try {
      // Validate email
      if (!email || !this.isValidEmail(email)) {
        throw new HttpException("Invalid email format", HttpStatus.BAD_REQUEST);
      }

      // Send OTP to email
      await this.authService.sendLoginOtp(email);

      return {
        success: true,
        message: "Verification code sent to your email",
      };
    } catch (error) {
      throw new HttpException(
        error.message || "Error sending verification code",
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Post("verify-otp")
  async verifyOtp(@Body() { email, otp, name }: VerifyOtpDto) {
    try {
      // Validate inputs
      if (!email || !this.isValidEmail(email)) {
        throw new HttpException("Invalid email format", HttpStatus.BAD_REQUEST);
      }

      if (!otp) {
        throw new HttpException(
          "Verification code is required",
          HttpStatus.BAD_REQUEST
        );
      }

      // Verify OTP and login user
      const result = await this.authService.verifyOtpAndLogin(email, otp, name);

      if (!result.success) {
        throw new HttpException(
          result.message || "Invalid verification code",
          HttpStatus.BAD_REQUEST
        );
      }

      return {
        success: true,
        token: result.token,
        user: result.user,
      };
    } catch (error) {
      throw new HttpException(
        error.message || "Error verifying code",
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  // Helper method to validate email format
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
}
