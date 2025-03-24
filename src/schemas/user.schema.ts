import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import * as crypto from "crypto";
import { Document, SaveOptions, Types } from "mongoose";

export type UserDocument = User & Document;

@Schema({ timestamps: true })
export class LLMKey {
  _id?: Types.ObjectId;

  @Prop({ required: true })
  provider: string;

  @Prop({ required: true, set: encryptApiKey, get: decryptApiKey })
  key: string;

  @Prop({ type: Date, default: null })
  lastUsed: Date | null;

  @Prop({ type: Date })
  createdAt?: Date;
}

export const LLMKeySchema = SchemaFactory.createForClass(LLMKey);

@Schema({ timestamps: true })
export class User {
  _id?: Types.ObjectId;

  @Prop({ required: true, unique: true })
  email: string;

  @Prop({ required: true })
  name: string;

  @Prop()
  picture: string;

  @Prop({ unique: true, sparse: true })
  googleId: string;

  @Prop({ default: false })
  emailVerified: boolean;

  @Prop()
  preferredProvider: string;

  @Prop({ type: [LLMKeySchema], default: [] })
  llmKeys: LLMKey[];

  // Add methods from Document interface that we use
  save?(options?: SaveOptions): Promise<this>;
}

export const UserSchema = SchemaFactory.createForClass(User);

// Encryption functions for API keys
function encryptApiKey(key: string): string {
  if (!key) return key;

  try {
    const algorithm = "aes-256-ctr";
    const secretKey =
      process.env.API_KEY_ENCRYPTION_SECRET ||
      "default-secret-key-change-in-production";
    const iv = crypto.randomBytes(16);

    const cipher = crypto.createCipheriv(algorithm, secretKey, iv);
    const encrypted = Buffer.concat([cipher.update(key), cipher.final()]);

    return `${iv.toString("hex")}:${encrypted.toString("hex")}`;
  } catch (error) {
    console.error("Error encrypting API key:", error);
    return key;
  }
}

function decryptApiKey(encryptedKey: string): string {
  if (!encryptedKey || !encryptedKey.includes(":")) return encryptedKey;

  try {
    const algorithm = "aes-256-ctr";
    const secretKey =
      process.env.API_KEY_ENCRYPTION_SECRET ||
      "default-secret-key-change-in-production";

    const [ivHex, encryptedHex] = encryptedKey.split(":");
    const iv = Buffer.from(ivHex, "hex");
    const encryptedText = Buffer.from(encryptedHex, "hex");

    const decipher = crypto.createDecipheriv(algorithm, secretKey, iv);
    const decrypted = Buffer.concat([
      decipher.update(encryptedText),
      decipher.final(),
    ]);

    return decrypted.toString();
  } catch (error) {
    console.error("Error decrypting API key:", error);
    return encryptedKey;
  }
}
