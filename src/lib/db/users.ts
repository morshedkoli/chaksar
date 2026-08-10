import 'server-only';
import { connectToDatabase } from './mongoose';
import { UserModel } from './models/user';
import { hashPassword, verifyPassword } from '../auth/password';

/**
 * Admin account lookups, on top of the Mongoose `User` model.
 *
 * The document shape and the reasoning behind it live in `models/user.ts`.
 */

/**
 * A dummy hash of a random password, used to spend the same scrypt time when
 * the username does not exist. Without it, an unknown username would answer
 * noticeably faster than a known one and so could be enumerated.
 */
const DECOY_HASH = hashPassword(randomPassword());

function randomPassword(): string {
  return Math.random().toString(36) + Date.now().toString(36);
}

/** True when the username and password match a stored account. */
export async function verifyUser(username: string, password: string): Promise<boolean> {
  await connectToDatabase();
  const user = await UserModel.findById(username).lean().exec();

  if (!user) {
    verifyPassword(password, DECOY_HASH);
    return false;
  }

  return verifyPassword(password, user.passwordHash);
}

export async function countUsers(): Promise<number> {
  await connectToDatabase();
  return UserModel.countDocuments({}).exec();
}

/** Creates the account, or resets the password if the username already exists. */
export async function upsertUser(username: string, password: string): Promise<void> {
  await connectToDatabase();
  const now = new Date().toISOString();

  await UserModel.updateOne(
    { _id: username },
    {
      $set: { passwordHash: hashPassword(password), updatedAt: now },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true }
  ).exec();
}
