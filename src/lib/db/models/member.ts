import mongoose, { Schema, type Model } from 'mongoose';
import type { FamilyMember, Gender, LifeStatus } from '../../types';

/**
 * Every family member lives in one collection.
 *
 * The app's own `id` is the source of truth for relationships (`parentId`
 * points at it), so it is stored as the document `_id`. Mongo's ObjectId is
 * never used — that keeps ids stable across an export/import round trip, and
 * gives the uniqueness guarantee for free.
 *
 * `createdAt` is an ISO string rather than a Date: it is handed straight to the
 * client, where a Date would have to be serialised anyway, and it keeps
 * exported backups readable.
 */

/** Shape on disk: the app's `id` mapped onto `_id`. */
export type MemberDoc = Omit<FamilyMember, 'id'> & { _id: string };

const GENDERS: Gender[] = ['male', 'female', 'other'];
const STATUSES: LifeStatus[] = ['alive', 'deceased'];

const memberSchema = new Schema<MemberDoc>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    gender: { type: String, enum: GENDERS, default: 'male' },
    status: { type: String, enum: STATUSES, default: 'alive' },
    birthYear: { type: String },
    deathYear: { type: String },
    // `null` means "no parent" — a root of the tree.
    parentId: { type: String, default: null, index: true },
    spouseName: { type: String },
    relationTitle: { type: String },
    bio: { type: String },
    avatarUrl: { type: String },
    generation: { type: Number, default: 0, min: 0 },
    createdAt: { type: String, required: true },
  },
  {
    collection: 'members',
    versionKey: false,
    // Documents are read with `.lean()` and mapped by hand, so Mongoose's `id`
    // virtual would only be a second, shadowing copy of `_id`.
    id: false,
    // Mongoose would otherwise generate an ObjectId for a missing `_id`.
    _id: false,
  }
);

// The tree is always read oldest generation first; this serves that sort.
memberSchema.index({ generation: 1, createdAt: 1 });

/**
 * Model registration is guarded because Next re-evaluates this module on every
 * edit in development, and registering the same model name twice throws.
 */
export const MemberModel: Model<MemberDoc> =
  (mongoose.models.Member as Model<MemberDoc> | undefined) ??
  mongoose.model<MemberDoc>('Member', memberSchema);
