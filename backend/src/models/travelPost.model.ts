import mongoose, { Document, Schema } from "mongoose";

export type BudgetTier = "budget" | "midrange" | "luxury";
export type PostStatus = "draft" | "published" | "archived";

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface ITravelPost extends Document {
  _id: mongoose.Types.ObjectId;
  title: string;
  slug: string;
  summary: string;
  contentMarkdown: string;
  coverImageUrl: string;
  authorId: mongoose.Types.ObjectId;
  country: string;
  city: string;
  region: string;
  coordinates?: Coordinates;
  startDate: Date;
  endDate: Date;
  durationDays: number;
  budgetTier: BudgetTier;
  tags: string[];
  status: PostStatus;
  publishedAt: Date | null;
  readTimeMinutes: number;
  likesCount: number;
  bookmarksCount: number;
  viewsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const coordinatesSchema = new Schema<Coordinates>(
  {
    lat: { type: Number, required: true, min: -90, max: 90 },
    lng: { type: Number, required: true, min: -180, max: 180 },
  },
  { _id: false }
);

const travelPostSchema = new Schema<ITravelPost>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 140,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 400,
    },
    contentMarkdown: {
      type: String,
      required: true,
    },
    coverImageUrl: {
      type: String,
      default: "",
      trim: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    country: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    region: {
      type: String,
      required: true,
      trim: true,
    },
    coordinates: {
      type: coordinatesSchema,
      required: false,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    durationDays: {
      type: Number,
      required: true,
      min: 1,
    },
    budgetTier: {
      type: String,
      enum: ["budget", "midrange", "luxury"],
      required: true,
      index: true,
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
      required: true,
      index: true,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    readTimeMinutes: {
      type: Number,
      required: true,
      min: 1,
    },
    likesCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    bookmarksCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    viewsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

travelPostSchema.index({ status: 1, publishedAt: -1 });
travelPostSchema.index({ authorId: 1, status: 1, updatedAt: -1 });
travelPostSchema.index({
  title: "text",
  summary: "text",
  country: "text",
  city: "text",
  tags: "text",
});

export const TravelPostModel = mongoose.model<ITravelPost>(
  "TravelPost",
  travelPostSchema
);
