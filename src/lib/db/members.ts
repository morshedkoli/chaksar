import 'server-only';
import { connectToDatabase } from './mongoose';
import { MemberModel, type MemberDoc } from './models/member';
import type { FamilyMember, Gender, LifeStatus } from '../types';

/**
 * Family tree reads and writes, on top of the Mongoose `Member` model.
 *
 * The document shape and the reasoning behind it live in `models/member.ts`.
 */

function toMember(doc: MemberDoc): FamilyMember {
  const { _id, ...rest } = doc;
  return { ...rest, id: _id };
}

function toDoc(member: FamilyMember): MemberDoc {
  const { id, ...rest } = member;
  return { ...rest, _id: id };
}

/**
 * Normalises one record from an untrusted source (an imported backup file).
 * Anything missing or of the wrong type falls back to a safe default rather
 * than reaching the database.
 */
export function normalizeMember(raw: unknown, index: number): FamilyMember {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error(`Record ${index + 1} is not an object.`);
  }
  const record = raw as Record<string, unknown>;

  const id = typeof record.id === 'string' ? record.id.trim() : '';
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  if (!id) throw new Error(`Record ${index + 1} has no id.`);
  if (!name) throw new Error(`Record ${index + 1} has no name.`);

  const gender: Gender =
    record.gender === 'female' || record.gender === 'other' ? record.gender : 'male';
  const status: LifeStatus = record.status === 'deceased' ? 'deceased' : 'alive';
  const text = (value: unknown) =>
    typeof value === 'string' && value.trim() ? value.trim() : undefined;

  return {
    id,
    name,
    gender,
    status,
    birthYear: text(record.birthYear),
    deathYear: text(record.deathYear),
    parentId: typeof record.parentId === 'string' && record.parentId ? record.parentId : null,
    spouseName: text(record.spouseName),
    relationTitle: text(record.relationTitle),
    bio: text(record.bio),
    avatarUrl: text(record.avatarUrl),
    generation:
      typeof record.generation === 'number' && Number.isFinite(record.generation)
        ? Math.max(0, Math.trunc(record.generation))
        : 0,
    createdAt: text(record.createdAt) ?? new Date().toISOString(),
  };
}

/** All members, oldest generation first. */
export async function listMembers(): Promise<FamilyMember[]> {
  await connectToDatabase();

  const docs = await MemberModel.find({})
    .sort({ generation: 1, createdAt: 1 })
    .lean<MemberDoc[]>()
    .exec();

  return docs.map(toMember);
}

export async function createMember(
  values: Omit<FamilyMember, 'id' | 'createdAt'>
): Promise<FamilyMember> {
  await connectToDatabase();

  const member: FamilyMember = {
    ...values,
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };

  await MemberModel.create(toDoc(member));
  return member;
}

export async function updateMember(
  id: string,
  changes: Partial<Omit<FamilyMember, 'id' | 'createdAt'>>
): Promise<void> {
  await connectToDatabase();

  // Mongoose drops `undefined` values from `$set`, so a field the admin cleared
  // has to be removed explicitly — otherwise the old value would survive the
  // edit. `id` and `createdAt` are stripped by the type, so a caller cannot
  // rewrite a member's identity through an edit.
  const set: Record<string, unknown> = {};
  const unset: Record<string, ''> = {};

  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) {
      unset[key] = '';
    } else {
      set[key] = value;
    }
  }

  const update: Record<string, unknown> = {};
  if (Object.keys(set).length > 0) update.$set = set;
  if (Object.keys(unset).length > 0) update.$unset = unset;
  if (Object.keys(update).length === 0) return;

  await MemberModel.updateOne({ _id: id }, update).exec();
}

/**
 * Removes a member and re-parents their children onto the member's own parent,
 * so deleting someone mid-tree never orphans the branch below them.
 */
export async function deleteMember(id: string): Promise<void> {
  await connectToDatabase();

  const doc = await MemberModel.findById(id).lean<MemberDoc | null>().exec();
  if (!doc) return;

  const newParent = doc.parentId ?? null;
  await MemberModel.updateMany({ parentId: id }, { $set: { parentId: newParent } }).exec();
  await MemberModel.deleteOne({ _id: id }).exec();
}

/** Replaces the whole tree — used by backup import. */
export async function replaceAllMembers(next: FamilyMember[]): Promise<void> {
  await connectToDatabase();

  await MemberModel.deleteMany({}).exec();
  if (next.length > 0) {
    await MemberModel.insertMany(next.map(toDoc));
  }
}
