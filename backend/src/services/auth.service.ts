import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { AppConfig } from "../config/env.js";
import type { DataRepository, PublicAuthor, UserRecord } from "../repositories/types.js";
import { Errors } from "../utils/errors.js";

const BCRYPT_ROUNDS = 12;

export interface AccessTokenPayload {
  sub: string;
  role: UserRecord["role"];
  name: string;
}

export interface AuthSessionResult {
  user: PublicAuthor & { email: string; createdAt: Date; updatedAt: Date };
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function toSafeUser(user: UserRecord) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export class AuthService {
  constructor(
    private readonly repo: DataRepository,
    private readonly config: AppConfig
  ) {}

  private signAccessToken(user: UserRecord): string {
    const payload: AccessTokenPayload = {
      sub: user.id,
      role: user.role,
      name: user.name,
    };
    return jwt.sign(payload, this.config.jwtAccessSecret, {
      expiresIn: this.config.jwtAccessExpiresIn as jwt.SignOptions["expiresIn"],
    });
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    try {
      const decoded = jwt.verify(token, this.config.jwtAccessSecret);
      if (typeof decoded === "string" || !decoded.sub) {
        throw Errors.unauthorized("Invalid access token");
      }
      return decoded as unknown as AccessTokenPayload;
    } catch {
      throw Errors.unauthorized("Invalid or expired access token");
    }
  }

  private async issueSession(
    user: UserRecord,
    existingFamilyId?: string
  ): Promise<AuthSessionResult> {
    const rawRefreshToken = crypto.randomBytes(48).toString("base64url");
    const familyId = existingFamilyId ?? crypto.randomUUID();
    const refreshExpiresAt = new Date(
      Date.now() + this.config.jwtRefreshExpiresDays * 24 * 60 * 60 * 1000
    );

    await this.repo.createRefreshToken({
      userId: user.id,
      tokenHash: hashToken(rawRefreshToken),
      familyId,
      expiresAt: refreshExpiresAt,
    });

    return {
      user: toSafeUser(user),
      accessToken: this.signAccessToken(user),
      refreshToken: rawRefreshToken,
      refreshExpiresAt,
    };
  }

  async register(input: {
    name: string;
    email: string;
    password: string;
    role: "reader" | "author";
    bio?: string;
  }): Promise<AuthSessionResult> {
    const existing = await this.repo.findUserByEmail(input.email);
    if (existing) {
      throw Errors.conflict("An account with this email already exists");
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const user = await this.repo.createUser({
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
      bio: input.bio ?? "",
      avatarUrl: "/images/user.avif",
    });

    return this.issueSession(user);
  }

  async login(input: {
    email: string;
    password: string;
  }): Promise<AuthSessionResult> {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user) {
      throw Errors.unauthorized("Invalid email or password");
    }

    const passwordMatches = await bcrypt.compare(
      input.password,
      user.passwordHash
    );
    if (!passwordMatches) {
      throw Errors.unauthorized("Invalid email or password");
    }

    return this.issueSession(user);
  }

  async refresh(rawRefreshToken: string | undefined): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw Errors.unauthorized("Refresh token is missing");
    }

    const tokenHash = hashToken(rawRefreshToken);
    const stored = await this.repo.findRefreshTokenByHash(tokenHash);
    if (!stored) {
      throw Errors.unauthorized("Invalid refresh token");
    }

    // Reuse detection: if a revoked token is presented again, revoke its entire family
    if (stored.revokedAt) {
      await this.repo.revokeRefreshTokenFamily(stored.familyId);
      throw Errors.unauthorized("Refresh token reuse detected; session revoked");
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      await this.repo.revokeRefreshToken(stored.id);
      throw Errors.unauthorized("Refresh token expired");
    }

    const user = await this.repo.findUserById(stored.userId);
    if (!user) {
      await this.repo.revokeRefreshTokenFamily(stored.familyId);
      throw Errors.unauthorized("User account no longer exists");
    }

    await this.repo.revokeRefreshToken(stored.id);
    return this.issueSession(user, stored.familyId);
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;
    const stored = await this.repo.findRefreshTokenByHash(
      hashToken(rawRefreshToken)
    );
    if (stored) {
      await this.repo.revokeRefreshToken(stored.id);
    }
  }

  async getMe(userId: string) {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw Errors.notFound("User not found");
    }
    return toSafeUser(user);
  }

  async updateMe(
    userId: string,
    input: { name?: string; bio?: string; avatarUrl?: string }
  ) {
    const updated = await this.repo.updateUser(userId, input);
    if (!updated) {
      throw Errors.notFound("User not found");
    }
    return toSafeUser(updated);
  }
}
