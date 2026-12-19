import type { CookieOptions, NextFunction, Request, Response } from "express";
import type { AppConfig } from "../config/env.js";
import type { AuthService } from "../services/auth.service.js";
import {
  LoginSchema,
  RegisterSchema,
  UpdateProfileSchema,
} from "../validators/schemas.js";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import { Errors } from "../utils/errors.js";

export const REFRESH_COOKIE_NAME = "travelhub_rt";

function buildRefreshCookieOptions(
  req: Request,
  expiresAt: Date
): CookieOptions {
  const isHttps =
    req.secure || req.headers["x-forwarded-proto"] === "https";

  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? "none" : "lax",
    ...(isHttps ? { partitioned: true } : {}),
    path: "/api/auth",
    expires: expiresAt,
  };
}

function buildClearCookieOptions(req: Request): CookieOptions {
  const isHttps =
    req.secure || req.headers["x-forwarded-proto"] === "https";

  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? "none" : "lax",
    ...(isHttps ? { partitioned: true } : {}),
    path: "/api/auth",
  };
}

export function createAuthController(
  authService: AuthService,
  _config: AppConfig
) {
  return {
    async register(req: Request, res: Response, next: NextFunction) {
      try {
        const input = RegisterSchema.parse(req.body);
        const session = await authService.register(input);
        res.cookie(
          REFRESH_COOKIE_NAME,
          session.refreshToken,
          buildRefreshCookieOptions(req, session.refreshExpiresAt)
        );
        res.status(201).json({
          success: true,
          data: {
            user: session.user,
            accessToken: session.accessToken,
          },
        });
      } catch (error) {
        next(error);
      }
    },

    async login(req: Request, res: Response, next: NextFunction) {
      try {
        const input = LoginSchema.parse(req.body);
        const session = await authService.login(input);
        res.cookie(
          REFRESH_COOKIE_NAME,
          session.refreshToken,
          buildRefreshCookieOptions(req, session.refreshExpiresAt)
        );
        res.status(200).json({
          success: true,
          data: {
            user: session.user,
            accessToken: session.accessToken,
          },
        });
      } catch (error) {
        next(error);
      }
    },

    async refresh(req: Request, res: Response, next: NextFunction) {
      try {
        const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as
          | string
          | undefined;
        const session = await authService.refresh(rawToken);
        res.cookie(
          REFRESH_COOKIE_NAME,
          session.refreshToken,
          buildRefreshCookieOptions(req, session.refreshExpiresAt)
        );
        res.status(200).json({
          success: true,
          data: {
            user: session.user,
            accessToken: session.accessToken,
          },
        });
      } catch (error) {
        res.clearCookie(REFRESH_COOKIE_NAME, buildClearCookieOptions(req));
        next(error);
      }
    },

    async logout(req: Request, res: Response, next: NextFunction) {
      try {
        const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as
          | string
          | undefined;
        await authService.logout(rawToken);
        res.clearCookie(REFRESH_COOKIE_NAME, buildClearCookieOptions(req));
        res.status(200).json({
          success: true,
          data: { loggedOut: true },
        });
      } catch (error) {
        next(error);
      }
    },

    async me(req: AuthenticatedRequest, res: Response, next: NextFunction) {
      try {
        if (!req.actor) {
          throw Errors.unauthorized();
        }
        const user = await authService.getMe(req.actor.userId);
        res.status(200).json({
          success: true,
          data: { user },
        });
      } catch (error) {
        next(error);
      }
    },

    async updateMe(
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ) {
      try {
        if (!req.actor) {
          throw Errors.unauthorized();
        }
        const input = UpdateProfileSchema.parse(req.body);
        const user = await authService.updateMe(req.actor.userId, input);
        res.status(200).json({
          success: true,
          data: { user },
        });
      } catch (error) {
        next(error);
      }
    },

    async uploadAvatar(
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ) {
      try {
        if (!req.actor) {
          throw Errors.unauthorized();
        }
        if (!req.file) {
          throw Errors.validation("Image file is required");
        }
        res.status(201).json({
          success: true,
          data: {
            url: `/images/${req.file.filename}`,
          },
        });
      } catch (error) {
        next(error);
      }
    },
  };
}
