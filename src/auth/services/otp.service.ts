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
    // Initialize email transporter (using a testing account by default)
    this.initializeTransporter();
  }

  private async initializeTransporter() {
    // Check if we have SMTP settings in the environment
    const host = this.configService.get<string>("SMTP_HOST");
    const port = this.configService.get<number>("SMTP_PORT");
    const user = this.configService.get<string>("SMTP_USER");
    const pass = this.configService.get<string>("SMTP_PASS");

    if (host && port && user && pass) {
      // Use provided SMTP settings
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465, // true for 465, false for other ports
        auth: { user, pass },
      });
    } else {
      // Create a test account on Ethereal for development
      try {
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
      } catch (error) {
        this.logger.error("Failed to create test email account", error);
      }
    }
  }

  // Generate a new OTP for the given email
  async generateOtp(email: string): Promise<string> {
    // Generate a 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString();

    // Store the OTP with an expiration time (10 minutes)
    const expires = new Date();
    expires.setMinutes(expires.getMinutes() + 10);
    this.otpStore.set(email, { otp, expires });

    // Send the OTP via email
    await this.sendOtpEmail(email, otp);

    return otp;
  }

  // Verify the OTP for the given email
  async verifyOtp(email: string, otp: string): Promise<boolean> {
    const storedData = this.otpStore.get(email);

    // Check if OTP exists and hasn't expired
    if (!storedData || new Date() > storedData.expires) {
      return false;
    }

    // Verify the OTP
    const isValid = storedData.otp === otp;

    // Remove the OTP after verification (whether successful or not)
    if (isValid) {
      this.otpStore.delete(email);
    }

    return isValid;
  }

  // Send OTP via email
  private async sendOtpEmail(email: string, otp: string): Promise<void> {
    try {
      const info: nodemailer.SentMessageInfo = await this.transporter.sendMail({
        from: '"Pathfinder" <auth@pathfinder.ai>',
        to: email,
        subject: "Your Pathfinder Login Code",
        text: `Your verification code is: ${otp}\nIt will expire in 10 minutes.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <h2 style="color: #4F46E5;">Your Pathfinder Login Code</h2>
            <p>Use the following code to complete your login:</p>
            <div style="background-color: #f4f4f8; padding: 12px 20px; font-size: 24px; font-weight: bold; text-align: center; margin: 20px 0; letter-spacing: 4px; border-radius: 4px;">
              ${otp}
            </div>
            <p>This code will expire in 10 minutes.</p>
            <p style="font-size: 12px; color: #666; margin-top: 30px;">
              If you didn't request this code, you can safely ignore this email.
            </p>
          </div>
        `,
      });

      // For development, log the preview URL to check the email
      if (info.messageId && process.env.NODE_ENV !== "production") {
        this.logger.log(`Email sent: ${info.messageId}`);
        this.logger.log(`Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
      }
    } catch (error) {
      this.logger.error(`Failed to send OTP email to ${email}`, error);
      throw new Error("Failed to send verification email");
    }
  }
}
