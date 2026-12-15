import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { AppError, type ErrorCode } from "../utils/errors.js";

function formatZodDetails(error: ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "root";
    if (!details[key]) details[key] = [];
    details[key].push(issue.message);
  }
  return details;
}

export function createErrorHandler(isProduction: boolean) {
  return (
    err: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction
  ): void => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        success: false,
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      });
      return;
    }

    if (err instanceof ZodError) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR" satisfies ErrorCode,
          message: "Request validation failed",
          details: formatZodDetails(err),
        },
      });
      return;
    }

    if (err instanceof multer.MulterError) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR" satisfies ErrorCode,
          message:
            err.code === "LIMIT_FILE_SIZE"
              ? "Uploaded file exceeds 5 MB limit"
              : err.message,
        },
      });
      return;
    }

    if (typeof err === "object" && err !== null && "code" in err) {
      const maybeMongoCode = (err as { code?: number }).code;
      if (maybeMongoCode === 11000) {
        res.status(409).json({
          success: false,
          error: {
            code: "CONFLICT" satisfies ErrorCode,
            message: "A record with this unique value already exists",
          },
        });
        return;
      }
    }

    if (!isProduction) {
      console.error("[API Error]", err);
    }

    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR" satisfies ErrorCode,
        message: isProduction
          ? "An unexpected error occurred"
          : err instanceof Error
            ? err.message
            : "An unexpected error occurred",
      },
    });
  };
}
