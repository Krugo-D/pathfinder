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
        if (typeof user.save === "function") {
          await user.save();
        } else {
          await this.userModel.updateOne(
            { _id: user._id },
            { $set: { emailVerified: true } }
          );
        }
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

    user.llmKeys = user.llmKeys.filter((key) => {
      if (!key._id) return true;
      return key._id.toString() !== keyId;
    });

    if (typeof user.save === "function") {
      return user.save();
    } else {
      await this.userModel.updateOne(
        { _id: userId },
        { $set: { llmKeys: user.llmKeys } }
      );
      return user;
    }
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

  // Update a user's information
  async updateUser(userId: string, updateData: Partial<User>): Promise<User> {
    try {
      const user = await this.findById(userId);
      if (!user) {
        throw new Error(`User with ID ${userId} not found`);
      }

      // Update the user properties
      Object.assign(user, updateData);

      // Save the changes
      if (user.save) {
        await user.save();
      } else {
        // Fallback if save method is not available
        await this.userModel.updateOne({ _id: userId }, updateData);
      }

      return user;
    } catch (error: any) {
      throw new Error(`Failed to update user: ${error.message}`);
    }
  }

  // Delete an LLM key
  async deleteLLMKey(userId: string, keyId: string): Promise<void> {
    const user = await this.findById(userId);
    if (!user) {
      throw new Error(`User with ID ${userId} not found`);
    }

    // Filter out the key to be deleted, checking for undefined _id
    user.llmKeys = user.llmKeys.filter((key) => {
      if (!key._id) return true;
      return key._id.toString() !== keyId;
    });

    // Save the changes
    if (user.save) {
      await user.save();
    } else {
      await this.userModel.updateOne(
        { _id: userId },
        { $set: { llmKeys: user.llmKeys } }
      );
    }
  }

  // Fix updateUserProfileWithProvider method
  async updateUserProfileWithProvider(
    userId: string,
    provider: string,
    profileData: {
      email?: string;
      name?: string;
      picture?: string;
      id?: string;
    }
  ): Promise<User> {
    const user = await this.findById(userId);
    if (!user) {
      throw new Error(`User with ID ${userId} not found`);
    }

    // Update user data
    if (profileData.email) user.email = profileData.email;
    if (profileData.name) user.name = profileData.name;
    if (profileData.picture) user.picture = profileData.picture;

    // Update provider-specific IDs
    if (provider === "google" && profileData.id) {
      user.googleId = profileData.id;
    }

    // Save the user
    if (user.save) {
      await user.save();
    } else {
      await this.userModel.updateOne({ _id: userId }, user);
    }

    return user;
  }

  async getLLMKey(userId: string, keyId: string): Promise<string> {
    const user = await this.findById(userId);
    if (!user) {
      throw new Error(`User with ID ${userId} not found`);
    }

    // Find the key by ID with proper type checking
    const providerKey = user.llmKeys.find((key) => {
      // Handle case where key._id might be undefined
      if (!key._id) return false;
      return key._id.toString() === keyId;
    });

    if (!providerKey) {
      throw new Error(`LLM key with ID ${keyId} not found`);
    }

    return providerKey.key;
  }
}
