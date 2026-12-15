import { z } from "zod";

const safeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith("/")) return !val.startsWith("//");
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "URL must be a relative path or http(s) URL" }
  );

export const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Z]/, "Password must include an uppercase letter")
    .regex(/[a-z]/, "Password must include a lowercase letter")
    .regex(/\d/, "Password must include a number"),
  role: z.enum(["reader", "author"]).optional().default("reader"),
  bio: z.string().trim().max(500).optional().default(""),
});

export const LoginSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(1, "Password is required").max(128),
});

export const UpdateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    bio: z.string().trim().max(500).optional(),
    avatarUrl: safeUrlSchema.optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.bio !== undefined ||
      data.avatarUrl !== undefined,
    { message: "At least one profile field must be provided" }
  );

const CoordinatesSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const CreatePostSchema = z
  .object({
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(140),
    summary: z
      .string()
      .trim()
      .min(10, "Summary must be at least 10 characters")
      .max(400),
    contentMarkdown: z
      .string()
      .trim()
      .min(20, "Story content must be at least 20 characters")
      .max(50000),
    coverImageUrl: safeUrlSchema.optional().default(""),
    country: z.string().trim().min(2).max(80),
    city: z.string().trim().min(2).max(80),
    region: z.string().trim().min(2).max(80),
    coordinates: CoordinatesSchema.optional(),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    budgetTier: z.enum(["budget", "midrange", "luxury"]),
    tags: z.array(z.string().trim().min(1).max(32)).max(10).optional().default([]),
    status: z.enum(["draft", "published", "archived"]).optional().default("draft"),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export const UpdatePostSchema = z.object({
  title: z.string().trim().min(3).max(140).optional(),
  summary: z.string().trim().min(10).max(400).optional(),
  contentMarkdown: z.string().trim().min(20).max(50000).optional(),
  coverImageUrl: safeUrlSchema.optional(),
  country: z.string().trim().min(2).max(80).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  region: z.string().trim().min(2).max(80).optional(),
  coordinates: CoordinatesSchema.nullable().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  budgetTier: z.enum(["budget", "midrange", "luxury"]).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
});

export const ListPostsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(9),
  q: z.string().trim().max(120).optional(),
  country: z.string().trim().max(80).optional(),
  tag: z.string().trim().max(40).optional(),
  budgetTier: z.enum(["budget", "midrange", "luxury"]).optional(),
  authorId: z.string().trim().max(64).optional(),
  status: z.enum(["draft", "published", "archived", "all"]).optional(),
  bookmarked: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const CreateCommentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty")
    .max(2000, "Comment cannot exceed 2000 characters"),
});
