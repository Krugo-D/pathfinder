import { Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { User, UserDocument } from "../schemas/user.schema";
import { OtpService } from "./services/otp.service";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private jwtService: JwtService,
    private otpService: OtpService
  ) {}

  /**
   * Send a login OTP to the user's email
   */
  async sendLoginOtp(email: string): Promise<boolean> {
    // Generate OTP
    const otp = await this.otpService.generateOtp(email);

    // Send OTP via email
    const sent = await this.otpService.sendOtpEmail(email, otp);

    if (!sent) {
      this.logger.error(`Failed to send OTP email to ${email}`);
      throw new Error("Failed to send verification code");
    }

    return true;
  }

  /**
   * Verify OTP and login the user
   */
  async verifyOtpAndLogin(
    email: string,
    otp: string,
    name?: string
  ): Promise<{
    success: boolean;
    message?: string;
    token?: string;
    user?: any;
  }> {
    // Verify OTP
    const isValid = this.otpService.verifyOtp(email, otp);

    if (!isValid) {
      return {
        success: false,
        message: "Invalid or expired verification code",
      };
    }

    // Find or create user
    let user = await this.userModel.findOne({ email: email.toLowerCase() });

    // Create new user if not found
    if (!user) {
      user = await this.userModel.create({
        email: email.toLowerCase(),
        name: name || email.split("@")[0], // Use part of email as name if not provided
        emailVerified: true,
      });
    } else if (!user.emailVerified) {
      // Update email verification status
      user.emailVerified = true;
      if (user.save) {
        await user.save();
      }
    }

    // Generate JWT token
    const token = this.generateToken(user);

    return {
      success: true,
      token,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        picture: user.picture,
      },
    };
  }

  /**
   * Simple login functionality without OTP verification
   * Finds or creates a user with the given email and generates a token
   */
  async simpleLogin(
    email: string,
    name?: string
  ): Promise<{
    token: string;
    user: any;
  }> {
    // Find or create user
    let user = await this.userModel.findOne({ email: email.toLowerCase() });

    // Create new user if not found
    if (!user) {
      try {
        // Create a new user using the model directly as a constructor
        user = new this.userModel({
          email: email.toLowerCase(),
          name: name || email.split("@")[0], // Use part of email as name if not provided
          emailVerified: true,
        });

        // Save the new user to the database
        await user.save();

        this.logger.log(`Created new user for email: ${email}`);
      } catch (error) {
        this.logger.error(`Error creating user: ${error.message}`);
        throw new Error(`Failed to create user: ${error.message}`);
      }
    }

    // Generate JWT token
    const token = this.generateToken(user);

    return {
      token,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        picture: user.picture,
        llmKeys: user.llmKeys || [],
      },
    };
  }

  /**
   * Generate JWT token for a user
   */
  generateToken(user: UserDocument): string {
    const payload = {
      userId: user._id,
      email: user.email,
    };

    return this.jwtService.sign(payload);
  }

  /**
   * Get user profile by ID
   */
  async getUserProfile(userId?: string): Promise<any> {
    if (!userId) {
      throw new UnauthorizedException("User ID is required");
    }

    const user = await this.userModel.findById(userId);

    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    return {
      id: user._id,
      email: user.email,
      name: user.name,
      picture: user.picture,
      emailVerified: user.emailVerified,
      preferredProvider: user.preferredProvider,
      llmKeys: user.llmKeys?.length || 0,
    };
  }
}
