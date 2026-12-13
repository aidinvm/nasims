import fs from "fs/promises";
import path from "path";
import { get, put } from "@vercel/blob";
import { DropStoreSnapshot } from "./types";

const BLOB_PATH = "nasims/state.json";
const LOCAL_DB_PATH = path.join(process.cwd(), ".nasims-local-db.json");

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

export async function readPersistedSnapshot(): Promise<DropStoreSnapshot | null> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const res = await get(BLOB_PATH, { access: "private" });
      if (res && res.statusCode === 200 && res.stream) {
        const raw = await streamToString(res.stream);
        const parsed = JSON.parse(raw) as DropStoreSnapshot;
        if (parsed && parsed.drop && Array.isArray(parsed.menu)) {
          return parsed;
        }
      }
    } catch {
      // Blob not yet created or transient read error — caller will seed
    }
    return null;
  }

  try {
    const raw = await fs.readFile(LOCAL_DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as DropStoreSnapshot;
    if (parsed && parsed.drop && Array.isArray(parsed.menu)) {
      return parsed;
    }
  } catch {
    // Local file not yet created
  }
  return null;
}

export async function writePersistedSnapshot(snapshot: DropStoreSnapshot): Promise<void> {
  const json = JSON.stringify(snapshot, null, 2);

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    await put(BLOB_PATH, json, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    return;
  }

  await fs.writeFile(LOCAL_DB_PATH, json, "utf8");
}
