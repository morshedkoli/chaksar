import 'server-only';
import mongoose, { type Mongoose } from 'mongoose';

/**
 * Shared Mongoose connection.
 *
 * The connection promise is cached on `globalThis` because Next reloads modules
 * on every edit in development — without the cache each reload would open a new
 * pool and eventually exhaust the server's connection limit. In production the
 * module is evaluated once per process, so the cache is simply the singleton.
 *
 * Every function in `lib/db` awaits `connectToDatabase()` before touching a
 * model. That is not optional: `bufferCommands` is off, so a query issued
 * before the connection is up fails immediately instead of queueing.
 */

const DEFAULT_DB_NAME = 'familytree';

declare global {
  var __familytreeMongoose: Promise<Mongoose> | undefined;
}

function connect(): Promise<Mongoose> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      'MONGODB_URI is not set. Copy .env.example to .env.local and point it at your database.'
    );
  }

  return mongoose.connect(uri, {
    // The database name lives in its own variable rather than in the URI path,
    // so one cluster can host several environments off the same connection
    // string.
    dbName: process.env.MONGODB_DB || DEFAULT_DB_NAME,
    // A short timeout turns an unreachable database into a fast, readable error
    // rather than a request that hangs for the driver's 30s default.
    serverSelectionTimeoutMS: 8000,
    // Surface "not connected" as an error instead of silently buffering the
    // query until the timeout expires.
    bufferCommands: false,
  });
}

export async function connectToDatabase(): Promise<Mongoose> {
  if (!globalThis.__familytreeMongoose) {
    globalThis.__familytreeMongoose = connect().catch((error: unknown) => {
      // A rejected promise left in the cache would poison every later request,
      // so clear it and let the next call retry the connection.
      globalThis.__familytreeMongoose = undefined;
      throw error;
    });
  }

  return globalThis.__familytreeMongoose;
}

/** True when the app has everything it needs to talk to the database. */
export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI);
}
