import type { NextFunction, Request, Response } from "express";
import type { UserRole } from "../models/user.model.js";
import type { AuthService } from "../services/auth.service.js";
import type { AuthActor } from "../services/post.service.js";
import { Errors } from "../utils/errors.js";

export interface AuthenticatedRequest extends Request {
  actor?: AuthActor;
}

export function createAuthMiddleware(authService: AuthService) {
  function extractBearerToken(req: Request): string | null {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) return null;
    const token = header.slice(7).trim();
    return token && token !== "null" && token !== "undefined" ? token : null;
  }

  function optionalAuth(
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ): void {
    const token = extractBearerToken(req);
    if (!token) {
      next();
      return;
    }

    try {
      const payload = authService.verifyAccessToken(token);
      req.actor = { userId: payload.sub, role: payload.role };
    } catch {
      // Optional auth ignores stale/expired tokens on public read routes
    }
    next();
  }

  function requireAuth(
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ): void {
    const token = extractBearerToken(req);
    if (!token) {
      next(Errors.unauthorized("Authentication required"));
      return;
    }

    try {
      const payload = authService.verifyAccessToken(token);
      req.actor = { userId: payload.sub, role: payload.role };
      next();
    } catch (error) {
      next(error);
    }
  }

  function requireRole(...allowedRoles: UserRole[]) {
    return (
      req: AuthenticatedRequest,
      _res: Response,
      next: NextFunction
    ): void => {
      if (!req.actor) {
        next(Errors.unauthorized("Authentication required"));
        return;
      }
      if (!allowedRoles.includes(req.actor.role)) {
        next(Errors.forbidden("Insufficient role permissions"));
        return;
      }
      next();
    };
  }

  return { optionalAuth, requireAuth, requireRole };
}

export function verifyCookieCsrf(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const origin = req.headers.origin;
  const host = (req.headers["x-forwarded-host"] || req.headers.host) as
    | string
    | undefined;
  const xRequestedWith = req.headers["x-requested-with"];

  if (xRequestedWith === "XMLHttpRequest") {
    next();
    return;
  }

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through to rejection
    }
    next(Errors.forbidden("Cross-origin request rejected"));
    return;
  }

  // Same-origin non-browser clients without Origin header
  next();
}
