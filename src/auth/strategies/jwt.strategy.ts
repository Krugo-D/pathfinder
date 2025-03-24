import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectModel } from "@nestjs/mongoose";
import { PassportStrategy } from "@nestjs/passport";
import { Model } from "mongoose";
import { ExtractJwt, Strategy } from "passport-jwt";
import { User, UserDocument } from "../../schemas/user.schema";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    @InjectModel(User.name) private userModel: Model<UserDocument>
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>("JWT_SECRET") || "test-secret-key",
    });
  }

  async validate(payload: any) {
    try {
      // Extract userId from JWT payload
      const userId = payload.userId || payload.sub;

      if (!userId) {
        throw new UnauthorizedException("Invalid token");
      }

      // Verify user exists
      const user = await this.userModel.findById(userId);

      if (!user) {
        throw new UnauthorizedException("User not found");
      }

      // Return user ID for request context
      return { userId };
    } catch (error) {
      throw new UnauthorizedException("Invalid token");
    }
  }
}
