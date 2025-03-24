import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { User, UserDocument } from "../schemas/user.schema";

interface CreateUserDto {
  email: string;
  name: string;
  picture?: string;
  googleId?: string;
  emailVerified?: boolean;
}

interface LLMKeyDto {
  provider: string;
  key: string;
}

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  async findByGoogleId(googleId: string): Promise<User | null> {
    return this.userModel.findOne({ googleId }).exec();
  }

  async findById(id: string): Promise<User | null> {
    return this.userModel.findById(id).exec();
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userModel.findOne({ email }).exec();
  }

  async create(createUserDto: CreateUserDto): Promise<User> {
    const newUser = new this.userModel(createUserDto);
    return newUser.save();
  }

  async createOrUpdateWithEmail(email: string, name: string): Promise<User> {
    // Check if user exists by email
    const user = await this.findByEmail(email);

    if (user) {
      // User exists, update emailVerified to true if it's not already
      if (!user.emailVerified) {
        user.emailVerified = true;
        await user.save();
      }
      return user;
    }

    // Create new user with email
    const createUserDto: CreateUserDto = {
      email,
      name: name || email.split("@")[0], // Use part before @ as name if not provided
      emailVerified: true,
    };

    return this.create(createUserDto);
  }

  async addLLMKey(userId: string, keyData: LLMKeyDto): Promise<User> {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new Error("User not found");
    }

    // Check if key for this provider already exists
    const existingKeyIndex = user.llmKeys.findIndex(
      (key) => key.provider === keyData.provider
    );

    if (existingKeyIndex >= 0) {
      // Update existing key
      user.llmKeys[existingKeyIndex].key = keyData.key;
    } else {
      // Add new key
      user.llmKeys.push({
        provider: keyData.provider,
        key: keyData.key,
        lastUsed: null,
      });
    }

    return user.save();
  }

  async removeLLMKey(userId: string, keyId: string): Promise<User> {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new Error("User not found");
    }

    user.llmKeys = user.llmKeys.filter((key) => key._id.toString() !== keyId);

    return user.save();
  }

  async updatePreferredProvider(
    userId: string,
    provider: string
  ): Promise<User> {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new Error("User not found");
    }

    user.preferredProvider = provider;
    return user.save();
  }

  async getUserLLMKeys(userId: string): Promise<any[]> {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new Error("User not found");
    }

    // Return keys without exposing the actual key value
    return user.llmKeys.map((key) => ({
      id: key._id,
      provider: key.provider,
      isConfigured: true,
      created: key.createdAt || new Date(),
      lastUsed: key.lastUsed,
    }));
  }

  async updateKeyLastUsed(userId: string, provider: string): Promise<void> {
    await this.userModel.updateOne(
      { _id: userId, "llmKeys.provider": provider },
      { $set: { "llmKeys.$.lastUsed": new Date() } }
    );
  }

  async getLLMKeyByProvider(
    userId: string,
    provider: string
  ): Promise<string | null> {
    const user = await this.userModel.findById(userId);
    if (!user) {
      return null;
    }

    const providerKey = user.llmKeys.find((key) => key.provider === provider);
    if (!providerKey) {
      return null;
    }

    // Update last used timestamp
    await this.updateKeyLastUsed(userId, provider);

    return providerKey.key;
  }
}
