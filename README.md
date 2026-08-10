# দৌলতপাড়া (Doulatpara)

A living family tree. Every member of the family renders as a branch on an
animated, hand-drawn tree — leafy and green while alive, bare and grey once
they've passed — grown from a MongoDB-backed record of names, relationships,
and memories. Built with Next.js and rendered entirely in Bengali.

## Features

- **Animated tree canvas** — an organic, procedurally-grown SVG tree (trunk,
  roots, branches, foliage) built from each member's place in the family,
  with pan, zoom, and a growth-reveal animation on load.
- **Two views** — the tree itself, and a flat generation-by-generation list
  for quickly scanning or searching the whole family.
- **Member details** — a side panel showing life dates, relation, bio,
  parent, and children, with quick navigation between relatives.
- **Admin area** (`/admin`) — authenticated member management: add, edit,
  and delete members (deleting someone re-parents their children rather than
  orphaning them), plus JSON export/import for backups.
- **Session auth** — a signed, `httpOnly` cookie (HMAC-SHA256, no external
  session store), gated by proxy middleware in front of `/admin`.
- **Responsive** — usable from a phone up through a wide desktop screen.

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, Turbopack, Server Actions)
- [React 19](https://react.dev)
- [MongoDB](https://www.mongodb.com) via [Mongoose](https://mongoosejs.com)
- [Tailwind CSS 4](https://tailwindcss.com)
- TypeScript

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure the environment

Copy the example file and fill it in:

```bash
cp .env.example .env.local
```

| Variable       | Required | Description                                                                                                                 |
| -------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`  | Yes      | Connection string for any MongoDB deployment — Atlas, or a local `mongod` at `mongodb://localhost:27017/familytree`.       |
| `MONGODB_DB`   | No       | Database name. Defaults to `familytree`; only set this if one cluster hosts several environments.                          |
| `AUTH_SECRET`  | Yes      | At least 32 characters, used to sign the session cookie. Generate one with the command below.                              |

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Without `MONGODB_URI` the app still runs, but shows a "database not
configured" screen instead of the tree. Without `AUTH_SECRET` the login form
stays hidden, since there'd be nothing to sign a session with.

### 3. Create an admin account

Admin accounts live in the database's `users` collection, not in
environment variables:

```bash
npm run setup:admin -- <username> <password>
```

Password must be at least 12 characters. Running this again for an existing
username resets that password without invalidating other active sessions.

### 4. Run it

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the tree, or
[http://localhost:3000/admin](http://localhost:3000/admin) to sign in and
manage members.

## Scripts

| Command                | Description                                  |
| ----------------------- | --------------------------------------------- |
| `npm run dev`           | Start the dev server (Turbopack)             |
| `npm run build`         | Production build                             |
| `npm run start`         | Serve the production build                   |
| `npm run lint`          | Run ESLint                                    |
| `npm run setup:admin`   | Create or reset an admin account              |

## Project structure

```
src/
├── app/
│   ├── page.tsx              # Public tree view
│   ├── admin/page.tsx         # Admin dashboard (session-gated)
│   ├── login/page.tsx         # Sign-in page
│   ├── actions/                # Server Actions (auth, member CRUD)
│   └── icon.tsx, apple-icon.tsx  # Generated favicon / app icon
├── components/
│   ├── tree/                   # SVG tree rendering (trunk, branches, foliage)
│   ├── admin/                  # Member form, table, backup tools
│   └── auth/                   # Login form, logout button
├── lib/
│   ├── db/                     # Mongoose connection + models (Member, User)
│   ├── auth/                   # Session signing, password hashing
│   ├── treeLayout.ts           # Family data → branch geometry
│   ├── strand.ts                # Procedural branch/twig generation
│   └── familyStore.ts          # Client-side state wrapping the Server Actions
└── proxy.ts                    # Middleware gating /admin
```

## Data model

Each member is one document in the `members` collection:

```ts
{
  id: string;
  name: string;
  gender: 'male' | 'female' | 'other';
  status: 'alive' | 'deceased';
  birthYear?: string;
  deathYear?: string;
  parentId: string | null;   // defines the tree structure
  spouseName?: string;
  relationTitle?: string;    // e.g. "Father", "Grandmother"
  bio?: string;
  generation: number;        // 0 = root ancestor, increases per generation
  createdAt: string;
}
```

The whole tree can be exported to and restored from a single JSON file via
the admin area's backup tools.

## Deployment

Any Next.js hosting target works, provided the environment variables above
are set. On [Vercel](https://vercel.com), connect the repository and add
`MONGODB_URI`, `MONGODB_DB` (optional), and `AUTH_SECRET` in the project's
environment settings — then run `npm run setup:admin` once against that
database to create the first admin account.
