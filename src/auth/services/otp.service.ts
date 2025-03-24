import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as crypto from "crypto";
import * as nodemailer from "nodemailer";

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);
  private otpStore: Map<string, { otp: string; expires: Date }> = new Map();
  private transporter: nodemailer.Transporter;

  constructor(private readonly configService: ConfigService) {
    // For development, use Ethereal for testing emails
    this.setupEmailTransport();
  }

  private async setupEmailTransport() {
    if (process.env.NODE_ENV === "production") {
      // Production email setup (e.g., SMTP service)
      this.transporter = nodemailer.createTransport({
        host: this.configService.get<string>("SMTP_HOST"),
        port: parseInt(this.configService.get<string>("SMTP_PORT") || "587"),
        secure: this.configService.get<string>("SMTP_SECURE") === "true",
        auth: {
          user: this.configService.get<string>("SMTP_USER"),
          pass: this.configService.get<string>("SMTP_PASS"),
        },
      });
    } else {
      // Development email setup (Ethereal)
      const testAccount = await nodemailer.createTestAccount();
      this.transporter = nodemailer.createTransport({
        host: "smtp.ethereal.email",
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
      this.logger.log(`Using test email account: ${testAccount.user}`);
    }
  }

  /**
   * Generate and store a new OTP for the given email
   */
  async generateOtp(email: string): Promise<string> {
    // Generate a 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString();

    // Store OTP with expiration (15 minutes)
    const expires = new Date();
    expires.setMinutes(expires.getMinutes() + 15);

    this.otpStore.set(email.toLowerCase(), { otp, expires });

    return otp;
  }

  /**
   * Verify the provided OTP for the given email
   */
  verifyOtp(email: string, providedOtp: string): boolean {
    const normalizedEmail = email.toLowerCase();
    const storedData = this.otpStore.get(normalizedEmail);

    // Check if OTP exists and is valid
    if (!storedData) {
      return false;
    }

    // Check if OTP has expired
    if (new Date() > storedData.expires) {
      this.otpStore.delete(normalizedEmail);
      return false;
    }

    // Check if OTP matches
    const isValid = storedData.otp === providedOtp;

    // Remove OTP after verification (one-time use only)
    if (isValid) {
      this.otpStore.delete(normalizedEmail);
    }

    return isValid;
  }

  /**
   * Send OTP email to the user
   */
  async sendOtpEmail(email: string, otp: string): Promise<boolean> {
    try {
      const mailOptions = {
        from: '"Pathfinder AI" <auth@pathfinder.ai>',
        to: email,
        subject: "Your Verification Code",
        text: `Your verification code is: ${otp}. It will expire in 15 minutes.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h1 style="color: #4f46e5;">Pathfinder AI</h1>
            <p>Your verification code is:</p>
            <h2 style="font-size: 32px; font-weight: bold; letter-spacing: 5px; margin: 20px 0; padding: 10px; background-color: #f3f4f6; text-align: center; border-radius: 5px;">${otp}</h2>
            <p>This code will expire in 15 minutes. If you didn't request this code, you can ignore this email.</p>
          </div>
        `,
      };

      const info = await this.transporter.sendMail(mailOptions);
      this.logger.log(`Email sent: ${info.messageId}`);

      // For development, log preview URL
      if (process.env.NODE_ENV !== "production") {
        this.logger.log(`Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
      }

      return true;
    } catch (error) {
      this.logger.error(`Failed to send email: ${error.message}`);
      return false;
    }
  }
}
