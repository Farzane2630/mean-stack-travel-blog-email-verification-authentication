import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { Errors } from "../utils/errors.js";

export const UPLOAD_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "travelhub-images")
    : path.resolve(process.cwd(), "backend/images");

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/avif": ".avif",
};

const ALLOWED_MIME_TYPES = new Set(Object.keys(MIME_TO_EXT));

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    if (!fs.existsSync(UPLOAD_DIR)) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    }
    cb(null, UPLOAD_DIR);
  },
  filename(_req, file, cb) {
    // Derive extension strictly from allowlisted MIME type, never untrusted filename
    const safeExt = MIME_TO_EXT[file.mimetype] ?? ".jpg";
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${safeExt}`);
  },
});

export const imageUpload = multer({
  storage,
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(Errors.validation("Only JPEG, PNG, WebP, and AVIF images are allowed"));
      return;
    }
    cb(null, true);
  },
});

/**
 * Inspects leading file bytes (magic numbers) to confirm the uploaded file is
 * genuinely a supported raster image matching its declared MIME type.
 */
export function hasValidImageSignature(
  buffer: Buffer,
  mimeType: string
): boolean {
  if (buffer.length < 12) return false;

  switch (mimeType) {
    case "image/jpeg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/png":
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case "image/webp":
      return (
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "image/avif": {
      if (buffer.subarray(4, 8).toString("ascii") !== "ftyp") {
        return false;
      }
      const brand = buffer.subarray(8, 12).toString("ascii");
      return (
        brand === "avif" ||
        brand === "avis" ||
        brand === "mif1" ||
        brand === "msf1"
      );
    }
    default:
      return false;
  }
}

export function verifyUploadedImageSignature(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const file = req.file;
  if (!file) {
    next();
    return;
  }

  let header: Buffer;
  let fd: number | undefined;
  try {
    fd = fs.openSync(file.path, "r");
    header = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, header, 0, 16, 0);
    header = header.subarray(0, bytesRead);
  } catch {
    safeUnlink(file.path);
    next(Errors.validation("Unable to verify uploaded image file"));
    return;
  } finally {
    if (fd !== undefined) {
      fs.closeSync(fd);
    }
  }

  if (!hasValidImageSignature(header, file.mimetype)) {
    safeUnlink(file.path);
    next(
      Errors.validation(
        "File content does not match a valid JPEG, PNG, WebP, or AVIF image"
      )
    );
    return;
  }

  next();
}

function safeUnlink(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // ignore cleanup error
  }
}
