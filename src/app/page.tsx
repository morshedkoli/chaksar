import TreeExplorer from '../components/TreeExplorer';
import DatabaseError from '../components/DatabaseError';
import { listMembers } from '../lib/db/members';

/**
 * The tree is read from MongoDB on every request, so an edit made in the admin
 * area is visible here as soon as the reader loads the page.
 */
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  try {
    const members = await listMembers();
    return <TreeExplorer members={members} />;
  } catch (error) {
    console.error('Could not load the family tree', error);
    return <DatabaseError />;
  }
}
