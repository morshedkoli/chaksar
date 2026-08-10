'use server';

import { revalidatePath } from 'next/cache';
import { getSession } from '../../lib/auth/session';
import {
  listMembers,
  createMember,
  updateMember,
  deleteMember,
  replaceAllMembers,
  normalizeMember,
} from '../../lib/db/members';
import type { FamilyMember } from '../../lib/types';

/**
 * Write access to the family tree.
 *
 * Every action is a public POST endpoint whatever the UI does, so each one
 * checks the session itself rather than trusting that the admin page rendered.
 * On success they return the whole tree, which is small enough to send in full
 * and saves the client a second round trip to see its own edit.
 */

export interface MemberResult {
  ok: boolean;
  members: FamilyMember[];
  error?: string;
}

async function requireSession(): Promise<string> {
  const session = await getSession();
  if (!session) throw new Error('unauthorized');
  return session.username;
}

/** Runs a write, then hands back the fresh tree and refreshes the public page. */
async function withTree(
  write: () => Promise<void>,
  fallback: FamilyMember[] = []
): Promise<MemberResult> {
  try {
    await requireSession();
  } catch {
    return { ok: false, members: fallback, error: 'সেশন শেষ হয়ে গেছে। আবার প্রবেশ করুন।' };
  }

  try {
    await write();
  } catch (error) {
    console.error('Family tree write failed', error);
    return {
      ok: false,
      members: await safeList(fallback),
      error: 'তথ্য সংরক্ষণ করা যায়নি। ডেটাবেসের সংযোগ দেখে আবার চেষ্টা করুন।',
    };
  }

  // The reader-facing tree is a separate route, so it needs its own refresh.
  revalidatePath('/');
  revalidatePath('/admin');

  return { ok: true, members: await safeList(fallback) };
}

/** Reading the tree back must never turn a successful write into a crash. */
async function safeList(fallback: FamilyMember[]): Promise<FamilyMember[]> {
  try {
    return await listMembers();
  } catch (error) {
    console.error('Could not read the family tree back', error);
    return fallback;
  }
}

type MemberFields = Omit<FamilyMember, 'id' | 'createdAt'>;

/**
 * Validates one member submitted by the client. The form checks the same rules,
 * but the action is reachable without it, so the rules are enforced here too.
 */
function cleanFields(values: MemberFields): MemberFields {
  const normalized = normalizeMember({ ...values, id: 'placeholder' }, 0);
  return {
    name: normalized.name,
    gender: normalized.gender,
    status: normalized.status,
    birthYear: normalized.birthYear,
    deathYear: normalized.deathYear,
    parentId: normalized.parentId,
    spouseName: normalized.spouseName,
    relationTitle: normalized.relationTitle,
    bio: normalized.bio,
    avatarUrl: normalized.avatarUrl,
    generation: normalized.generation,
  };
}

export async function addMemberAction(
  values: MemberFields,
  current: FamilyMember[]
): Promise<MemberResult> {
  let fields: MemberFields;
  try {
    fields = cleanFields(values);
  } catch {
    return { ok: false, members: current, error: 'সদস্যের নাম লেখা আবশ্যক।' };
  }

  return withTree(async () => {
    await createMember(fields);
  }, current);
}

export async function updateMemberAction(
  id: string,
  values: MemberFields,
  current: FamilyMember[]
): Promise<MemberResult> {
  let fields: MemberFields;
  try {
    fields = cleanFields(values);
  } catch {
    return { ok: false, members: current, error: 'সদস্যের নাম লেখা আবশ্যক।' };
  }

  return withTree(async () => {
    await updateMember(id, fields);
  }, current);
}

export async function deleteMemberAction(
  id: string,
  current: FamilyMember[]
): Promise<MemberResult> {
  return withTree(async () => {
    await deleteMember(id);
  }, current);
}

/** Import from a backup file: the payload is untrusted and validated per record. */
export async function replaceAllAction(
  raw: unknown,
  current: FamilyMember[]
): Promise<MemberResult> {
  if (!Array.isArray(raw)) {
    return { ok: false, members: current, error: 'ফাইলটিতে সদস্যদের একটি তালিকা থাকতে হবে।' };
  }

  let parsed: FamilyMember[];
  try {
    parsed = raw.map(normalizeMember);
  } catch (error) {
    return {
      ok: false,
      members: current,
      error: error instanceof Error ? error.message : 'ফাইলটি পড়া যায়নি।',
    };
  }

  // Duplicate ids would collide on `_id` and abort the insert halfway.
  if (new Set(parsed.map((m) => m.id)).size !== parsed.length) {
    return { ok: false, members: current, error: 'ফাইলে একই আইডি একাধিকবার আছে।' };
  }

  return withTree(async () => {
    await replaceAllMembers(parsed);
  }, current);
}
