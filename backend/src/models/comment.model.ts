import mongoose, { Document, Schema } from "mongoose";

export type CommentStatus = "visible" | "flagged" | "hidden";

export interface IComment extends Document {
  _id: mongoose.Types.ObjectId;
  postId: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  body: string;
  status: CommentStatus;
  createdAt: Date;
  updatedAt: Date;
}

const commentSchema = new Schema<IComment>(
  {
    postId: {
      type: Schema.Types.ObjectId,
      ref: "TravelPost",
      required: true,
      index: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: ["visible", "flagged", "hidden"],
      default: "visible",
      required: true,
    },
  },
  { timestamps: true }
);

commentSchema.index({ postId: 1, status: 1, createdAt: -1 });

export const CommentModel = mongoose.model<IComment>("Comment", commentSchema);
