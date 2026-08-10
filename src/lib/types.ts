export type LifeStatus = 'alive' | 'deceased';
export type Gender = 'male' | 'female' | 'other';

export interface FamilyMember {
  id: string;
  name: string;
  gender: Gender;
  status: LifeStatus;
  birthYear?: string;
  deathYear?: string;
  parentId?: string | null; // ID of the parent member (defines parent branch)
  spouseName?: string;
  relationTitle?: string; // e.g. "Father", "Grandmother", "Son", "Pioneer"
  bio?: string;
  avatarUrl?: string;
  generation: number; // 0 = Root/Ancestors, 1 = Children, 2 = Grandchildren, etc.
  createdAt: string;
}

export interface TreeStats {
  total: number;
  aliveCount: number;
  deceasedCount: number;
  generationsCount: number;
}
