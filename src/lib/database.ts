import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { initialize, type PipelineSnapshot } from "./store";
import type { Schema } from "./schema";

export const secret = () => randomBytes(32).toString("base64url");
const digest = (key: string) => createHash("sha256").update(key).digest("hex");
let connection: DatabaseSync | undefined;
function db() {
  if (connection) return connection;
  const path = resolve(process.env.DRIFTGUARD_DB || "data/driftguard.sqlite");
  mkdirSync(dirname(path), { recursive: true });
  const database = new DatabaseSync(path);
  database.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, credential TEXT UNIQUE NOT NULL);
    CREATE TABLE IF NOT EXISTS pipelines (id TEXT PRIMARY KEY, owner TEXT NOT NULL, producer TEXT NOT NULL, consumer TEXT NOT NULL, state TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS by_owner ON pipelines(owner);`);
  connection = database;
  return database;
}
export function newWorkspace() {
  const id = crypto.randomUUID(),
    key = secret();
  db().prepare("INSERT INTO workspaces VALUES (?,?)").run(id, digest(key));
  return { id, key };
}
export function ownerOf(key: string) {
  return db()
    .prepare("SELECT id FROM workspaces WHERE credential=?")
    .get(digest(key))?.id as string | undefined;
}
export function list(owner: string): PipelineSnapshot[] {
  return db()
    .prepare("SELECT state FROM pipelines WHERE owner=? ORDER BY rowid")
    .all(owner)
    .map((r) => JSON.parse(String(r.state)));
}
export function create(
  owner: string,
  source: string,
  target: string,
  schema: Schema,
) {
  const id = crypto.randomUUID(),
    producer = secret(),
    consumer = secret();
  db()
    .prepare("INSERT INTO pipelines VALUES (?,?,?,?,?)")
    .run(
      id,
      owner,
      digest(producer),
      digest(consumer),
      JSON.stringify(initialize({ id, source, target, schema })),
    );
  return { id, producer, consumer };
}
export function authorize(
  id: string,
  role: "producer" | "consumer",
  credential: string,
) {
  return db()
    .prepare("SELECT owner FROM pipelines WHERE id=? AND " + role + "=?")
    .get(id, digest(credential))?.owner as string | undefined;
}
export function rotate(
  owner: string,
  id: string,
  role: "producer" | "consumer",
) {
  const key = secret();
  if (
    !db()
      .prepare("UPDATE pipelines SET " + role + "=? WHERE owner=? AND id=?")
      .run(digest(key), owner, id).changes
  )
    throw new Error("Unknown pipeline");
  return key;
}
export function change<T>(
  owner: string,
  id: string,
  fn: (p: PipelineSnapshot) => T,
): T {
  const database = db();
  database.exec("BEGIN IMMEDIATE");
  try {
    const row = database
      .prepare("SELECT state FROM pipelines WHERE owner=? AND id=?")
      .get(owner, id);
    if (!row) throw new Error("Unknown pipeline");
    const pipeline: PipelineSnapshot = JSON.parse(String(row.state));
    const result = fn(pipeline);
    const next = JSON.stringify(pipeline);
    if (next !== row.state)
      database.prepare("UPDATE pipelines SET state=? WHERE id=?").run(next, id);
    database.exec("COMMIT");
    return result;
  } catch (e) {
    database.exec("ROLLBACK");
    throw e;
  }
}
