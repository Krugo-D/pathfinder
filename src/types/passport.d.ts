// Type definitions for missing passport modules

declare module "passport-google-oauth20" {
  import express from "express";
  import passport from "passport";

  export interface StrategyOptions {
    clientID: string;
    clientSecret: string;
    callbackURL: string;
    scope?: string[];
  }

  export interface VerifyCallback {
    (error: any, user?: any, info?: any): void;
  }

  export class Strategy extends passport.Strategy {
    name: string;
    constructor(
      options: StrategyOptions,
      verify: (
        accessToken: string,
        refreshToken: string,
        profile: any,
        done: VerifyCallback
      ) => void
    );
    authenticate(req: express.Request, options?: any): void;
  }
}

declare module "passport-jwt" {
  import express from "express";
  import passport from "passport";

  export interface StrategyOptions {
    secretOrKey: string;
    jwtFromRequest: (req: express.Request) => string | null;
    issuer?: string;
    audience?: string;
    algorithms?: string[];
    ignoreExpiration?: boolean;
    passReqToCallback?: boolean;
  }

  export interface VerifyCallback {
    (error: any, user?: any, info?: any): void;
  }

  export class Strategy extends passport.Strategy {
    name: string;
    constructor(
      options: StrategyOptions,
      verify: (payload: any, done: VerifyCallback) => void
    );
    authenticate(req: express.Request, options?: any): void;
  }

  export namespace ExtractJwt {
    function fromAuthHeaderAsBearerToken(): (
      req: express.Request
    ) => string | null;
    function fromHeader(
      header: string
    ): (req: express.Request) => string | null;
    function fromBodyField(
      field: string
    ): (req: express.Request) => string | null;
    function fromUrlQueryParameter(
      param: string
    ): (req: express.Request) => string | null;
  }
}
