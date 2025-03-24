import { Controller, Get, Req, Res, UseGuards } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { Response } from "express";
import { AuthService } from "./auth.service";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get("google/url")
  async getGoogleAuthURL() {
    const clientID = process.env.GOOGLE_CLIENT_ID;
    const redirectURI =
      process.env.GOOGLE_CALLBACK_URL ||
      "http://localhost:3000/auth/google/callback";

    // Generate the URL for Google OAuth login
    const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientID}&redirect_uri=${redirectURI}&response_type=code&scope=email%20profile&access_type=offline`;

    return { url };
  }

  @Get("google")
  @UseGuards(AuthGuard("google"))
  googleAuth() {
    // Initiates the Google OAuth2 login flow
  }

  @Get("google/callback")
  @UseGuards(AuthGuard("google"))
  async googleAuthCallback(@Req() req, @Res() res: Response) {
    const { token, user } = await this.authService.login(req.user);

    // For production
    if (process.env.NODE_ENV === "production") {
      // Set JWT token in a secure HTTP-only cookie
      res.cookie("auth_token", token, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      // Redirect to the frontend app with success message
      res.redirect(`${process.env.FRONTEND_URL}/auth-success`);
    } else {
      // For local development, send a message to the parent window
      const script = `
        <script>
          window.opener.postMessage(
            { type: 'auth_success', token: '${token}', user: ${JSON.stringify(user)} }, 
            '${process.env.FRONTEND_URL || "http://localhost:5173"}'
          );
        </script>
      `;
      res.send(script);
    }
  }

  @Get("user")
  @UseGuards(JwtAuthGuard)
  async getUser(@Req() req) {
    const user = await this.authService.getUserProfile(req.user.userId);
    return user;
  }

  @Get("logout")
  logout(@Res() res: Response) {
    res.clearCookie("auth_token");
    return { success: true };
  }
}
