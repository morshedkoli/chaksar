#!/usr/bin/env node
/**
 * Creates (or resets the password of) an admin account in MongoDB.
 *
 *   npm run setup:admin -- <username> <password>
 *
 * Accounts live in the `users` collection, not in environment variables — see
 * `src/lib/db/users.ts`. The password itself is never stored, only a scrypt
 * hash of it with a random salt, so a copy of the database cannot hand anyone
 * the password back.
 *
 * This runs outside Next, so it loads .env.local itself and re-implements the
 * hash from `src/lib/auth/password.ts`; that file is TypeScript and cannot be
 * imported here. The two must stay in step — same scrypt parameters, same
 * `salt:hash` hex layout.
 */
import { scryptSync, randomBytes } from 'node:crypto';
import mongoose from 'mongoose';

const KEY_LENGTH = 64;
const MIN_PASSWORD_LENGTH = 12;
const DEFAULT_DB_NAME = 'familytree';

const [, , username, password] = process.argv;

if (!username || !password) {
  console.error('ব্যবহার / usage: npm run setup:admin -- <username> <password>');
  process.exit(1);
}

if (password.length < MIN_PASSWORD_LENGTH) {
  console.error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  process.exit(1);
}

// Next loads .env.local automatically; a plain node script does not.
try {
  process.loadEnvFile('.env.local');
} catch {
  // No .env.local is fine as long as the variables come from the real
  // environment instead — which is how a deployed server supplies them.
}

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error(
    'MONGODB_URI is not set. Copy .env.example to .env.local and point it at your database.'
  );
  process.exit(1);
}

if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
  // Not fatal — the account is still worth creating — but logging in will fail
  // until this is set, so make the fix copy-pasteable.
  console.warn(
    `\nAUTH_SECRET is missing or too short. Add this line to .env.local:\n\n` +
      `AUTH_SECRET=${randomBytes(32).toString('hex')}\n`
  );
}

const salt = randomBytes(16).toString('hex');
const passwordHash = `${salt}:${scryptSync(password, salt, KEY_LENGTH).toString('hex')}`;

// A minimal mirror of `src/lib/db/models/user.ts` — same collection, same
// fields — because that file is TypeScript and cannot be imported here.
const userSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    passwordHash: { type: String, required: true },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { collection: 'users', versionKey: false, _id: false }
);

const User = mongoose.model('User', userSchema);

try {
  await mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB || DEFAULT_DB_NAME,
    serverSelectionTimeoutMS: 8000,
  });

  const now = new Date().toISOString();

  // The username is the document `_id`, so this is an upsert on a primary key:
  // a new operator gets an account, an existing one gets a password reset.
  const result = await User.updateOne(
    { _id: username },
    {
      $set: { passwordHash, updatedAt: now },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true }
  );

  console.log(
    result.upsertedCount > 0
      ? `Admin account "${username}" created. Sign in at /login.`
      : `Password for "${username}" has been reset. Existing sessions stay valid.`
  );
} catch (error) {
  console.error('Could not reach the database:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
