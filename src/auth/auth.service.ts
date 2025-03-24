import { Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { User } from "../schemas/user.schema";
import { UsersService } from "../users/users.service";
import { OtpService } from "./services/otp.service";

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly otpService: OtpService
  ) {}

  async validateGoogleUser(profile: any): Promise<User> {
    const { email, name, picture, id } = profile;

    // Check if user exists
    let user = await this.usersService.findByEmail(email);

    if (!user) {
      // Create new user if doesn't exist
      user = await this.usersService.create({
        email,
        name,
        picture,
        googleId: id,
        emailVerified: true, // Google users are verified
      });
    } else if (!user.googleId) {
      // If user exists but doesn't have a googleId, update it
      user.googleId = id;
      await user.save();
    }

    return user;
  }

  async login(user: User) {
    const payload = { email: user.email, sub: user._id };
    return {
      token: this.jwtService.sign(payload),
      user: this.formatUserResponse(user),
    };
  }

  async getUserProfile(userId: string) {
    const user = await this.usersService.findById(userId);
    if (!user) {
      return null;
    }

    return this.formatUserResponse(user);
  }

  // Email OTP authentication methods
  async sendLoginOtp(email: string): Promise<{ success: boolean }> {
    // Generate and send OTP
    await this.otpService.generateOtp(email);
    return { success: true };
  }

  async verifyOtpAndLogin(email: string, otp: string, name?: string) {
    // Verify OTP
    const isValid = this.otpService.verifyOtp(email, otp);

    if (!isValid) {
      return { success: false, message: "Invalid or expired code" };
    }

    // Create or update user
    const user = await this.usersService.createOrUpdateWithEmail(email, name);

    // Generate JWT token
    return {
      success: true,
      ...(await this.login(user)),
    };
  }

  // Helper method to format user response
  private formatUserResponse(user: User) {
    return {
      id: user._id,
      email: user.email,
      name: user.name,
      picture: user.picture,
      preferredProvider: user.preferredProvider,
    };
  }
}
