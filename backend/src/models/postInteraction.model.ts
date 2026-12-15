import mongoose, { Document, Schema } from "mongoose";

export type InteractionType = "like" | "bookmark";

export interface IPostInteraction extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  postId: mongoose.Types.ObjectId;
  type: InteractionType;
  createdAt: Date;
}

const postInteractionSchema = new Schema<IPostInteraction>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    postId: {
      type: Schema.Types.ObjectId,
      ref: "TravelPost",
      required: true,
    },
    type: {
      type: String,
      enum: ["like", "bookmark"],
      required: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

postInteractionSchema.index({ userId: 1, postId: 1, type: 1 }, { unique: true });
postInteractionSchema.index({ postId: 1, type: 1 });

export const PostInteractionModel = mongoose.model<IPostInteraction>(
  "PostInteraction",
  postInteractionSchema
);
