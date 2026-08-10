import mongoose, { Schema, type Model } from 'mongoose';

/**
 * Admin accounts.
 *
 * The username is the document `_id`, which makes it unique without a separate
 * index and makes every lookup a primary-key hit. Only the scrypt hash of the
 * password is kept — see `lib/auth/password.ts`.
 */

export interface UserDoc {
  _id: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

const userSchema = new Schema<UserDoc>(
  {
    _id: { type: String, required: true },
    passwordHash: { type: String, required: true },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  {
    collection: 'users',
    versionKey: false,
    id: false,
    _id: false,
  }
);

/** Guarded for the same reason as the member model — see `models/member.ts`. */
export const UserModel: Model<UserDoc> =
  (mongoose.models.User as Model<UserDoc> | undefined) ??
  mongoose.model<UserDoc>('User', userSchema);
