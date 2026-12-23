import fs from "fs/promises";
import path from "path";
import { get, put } from "@vercel/blob";
import { DropConfig, DropStoreSnapshot, Order } from "./types";

const BLOB_PATH = "nasims/state.json";
const LOCAL_DB_PATH = path.join(process.cwd(), ".nasims-local-db.json");
const LOCAL_ARCHIVE_DIR = path.join(process.cwd(), ".nasims-archives");

export type StorageMode = "VERCEL_BLOB_PRIVATE" | "LOCAL_FILE";

export function getStorageMode(): StorageMode {
  return process.env.BLOB_READ_WRITE_TOKEN ? "VERCEL_BLOB_PRIVATE" : "LOCAL_FILE";
}

async function streamToString(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let result = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) result += decoder.decode(value, { stream: true });
  }
  result += decoder.decode();
  return result;
}

/**
 * Migrates any legacy single-drop state into the multi-week `drops[]` + `active_drop_id` schema seamlessly.
 */
function normalizeSnapshot(raw: Partial<DropStoreSnapshot>): DropStoreSnapshot | null {
  if (!raw || !Array.isArray(raw.menu)) return null;
  const drops: DropConfig[] = Array.isArray(raw.drops) && raw.drops.length > 0
    ? raw.drops
    : raw.drop
    ? [raw.drop]
    : [];
  if (!drops.length) return null;

  const activeId = raw.active_drop_id && drops.some((d) => d.id === raw.active_drop_id)
    ? raw.active_drop_id
    : drops[0].id;
  const activeDrop = drops.find((d) => d.id === activeId) || drops[0];

  return {
    active_drop_id: activeDrop.id,
    drops,
    drop: activeDrop,
    menu: raw.menu,
    slots: Array.isArray(raw.slots) ? raw.slots : [],
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    waitlist: Array.isArray(raw.waitlist) ? raw.waitlist : [],
    feedback: Array.isArray(raw.feedback) ? raw.feedback : [],
  };
}

export async function readPersistedSnapshot(): Promise<DropStoreSnapshot | null> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      // useCache: false guarantees every read hits origin storage directly so
      // deletions & edits (e.g. deleting pickup slots) never revert to stale CDN cache.
      const res = await get(BLOB_PATH, { access: "private", useCache: false });
      if (res && res.statusCode === 200 && res.stream) {
        const raw = await streamToString(res.stream);
        return normalizeSnapshot(JSON.parse(raw));
      }
    } catch {
      // Blob not yet initialized
    }
    return null;
  }

  try {
    const raw = await fs.readFile(LOCAL_DB_PATH, "utf8");
    return normalizeSnapshot(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function writePersistedSnapshot(snapshot: DropStoreSnapshot): Promise<void> {
  // Keep `drop` mirrored to `active_drop_id` before saving
  const active =
    snapshot.drops.find((d) => d.id === snapshot.active_drop_id) || snapshot.drops[0];
  if (active) {
    snapshot.drop = active;
  }
  const json = JSON.stringify(snapshot, null, 2);

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    await put(BLOB_PATH, json, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 60,
      contentType: "application/json",
    });
    return;
  }

  await fs.writeFile(LOCAL_DB_PATH, json, "utf8");
}

/**
 * Writes an immutable per-week archive file (`nasims/archives/<dropId>.json`)
 * whenever a weekly period is closed/archived so historical accounting records are doubly protected.
 */
export async function writeWeeklyPeriodArchive(
  drop: DropConfig,
  orders: Order[]
): Promise<string> {
  const archivePayload = {
    archived_at: new Date().toISOString(),
    drop,
    order_count: orders.length,
    paid_revenue_cad: Number(
      orders
        .filter((o) => o.payment_status === "PAID")
        .reduce((s, o) => s + o.total_paid, 0)
        .toFixed(2)
    ),
    orders,
  };
  const json = JSON.stringify(archivePayload, null, 2);
  const archivePath = `nasims/archives/${drop.id}.json`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    await put(archivePath, json, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    return archivePath;
  }

  await fs.mkdir(LOCAL_ARCHIVE_DIR, { recursive: true });
  await fs.writeFile(path.join(LOCAL_ARCHIVE_DIR, `${drop.id}.json`), json, "utf8");
  return archivePath;
}
