'use client';

import { useCallback, useRef, useState, useTransition } from 'react';
import { FamilyMember } from './types';
import {
  addMemberAction,
  updateMemberAction,
  deleteMemberAction,
  replaceAllAction,
  type MemberResult,
} from '../app/actions/members';

/**
 * Client-side view of the family tree, backed by MongoDB.
 *
 * The server component renders the current tree and hands it in as
 * `initialMembers`, so the first paint already has data — no loading flash and
 * no fetch on mount. Each mutation calls a Server Action that writes to Mongo
 * and returns the whole tree back, which then becomes the new state. That keeps
 * the client from having to replay the server's own rules (re-parenting on
 * delete, id generation) to guess the result.
 */

export interface FamilyStore {
  members: FamilyMember[];
  /** True while a write is in flight, so callers can disable their controls. */
  isSaving: boolean;
  /** Message from the last failed write, or null. */
  error: string | null;
  clearError: () => void;
  /** Each write resolves to whether it reached the database. */
  addMember: (member: Omit<FamilyMember, 'id' | 'createdAt'>) => Promise<boolean>;
  updateMember: (
    id: string,
    values: Omit<FamilyMember, 'id' | 'createdAt'>
  ) => Promise<boolean>;
  deleteMember: (id: string) => Promise<boolean>;
  replaceAll: (raw: unknown) => Promise<boolean>;
}

export function useFamilyStore(initialMembers: FamilyMember[]): FamilyStore {
  const [members, setMembersState] = useState<FamilyMember[]>(initialMembers);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, startTransition] = useTransition();

  // Mirrors `members` so a queued write can read the latest tree without the
  // callback capturing a stale render's copy.
  const latest = useRef(initialMembers);
  const setMembers = useCallback((next: FamilyMember[]) => {
    latest.current = next;
    setMembersState(next);
  }, []);

  /*
   * Server Actions are dispatched one at a time per client, so writes queued in
   * quick succession still apply in order — the second sees what the first
   * wrote. The current tree travels with each call as the fallback to show if
   * the write fails.
   */
  const run = useCallback(
    (write: (current: FamilyMember[]) => Promise<MemberResult>): Promise<boolean> => {
      setError(null);
      return new Promise<boolean>((resolve) => {
        startTransition(async () => {
          try {
            const result = await write(latest.current);
            setMembers(result.members);
            if (!result.ok) setError(result.error ?? 'কাজটি সম্পন্ন করা যায়নি।');
            resolve(result.ok);
          } catch (cause) {
            console.error('Family tree action failed', cause);
            setError('সার্ভারের সঙ্গে যোগাযোগ করা যায়নি। আবার চেষ্টা করুন।');
            resolve(false);
          }
        });
      });
    },
    [setMembers]
  );

  const addMember = useCallback(
    (member: Omit<FamilyMember, 'id' | 'createdAt'>) =>
      run((current) => addMemberAction(member, current)),
    [run]
  );

  const updateMember = useCallback(
    (id: string, values: Omit<FamilyMember, 'id' | 'createdAt'>) =>
      run((current) => updateMemberAction(id, values, current)),
    [run]
  );

  const deleteMember = useCallback(
    (id: string) => run((current) => deleteMemberAction(id, current)),
    [run]
  );

  const replaceAll = useCallback(
    (raw: unknown) => run((current) => replaceAllAction(raw, current)),
    [run]
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    members,
    isSaving,
    error,
    clearError,
    addMember,
    updateMember,
    deleteMember,
    replaceAll,
  };
}

/** Generation derived from the chosen parent, so the field is never stale. */
export function generationFor(members: FamilyMember[], parentId: string | null): number {
  if (!parentId) return 0;
  const parent = members.find((m) => m.id === parentId);
  return parent ? parent.generation + 1 : 0;
}

/** Ids that cannot be a member's parent: itself and all of its descendants. */
export function invalidParentIds(members: FamilyMember[], memberId: string | null): Set<string> {
  const blocked = new Set<string>();
  if (!memberId) return blocked;

  blocked.add(memberId);
  let grew = true;
  while (grew) {
    grew = false;
    members.forEach((m) => {
      if (m.parentId && blocked.has(m.parentId) && !blocked.has(m.id)) {
        blocked.add(m.id);
        grew = true;
      }
    });
  }
  return blocked;
}
