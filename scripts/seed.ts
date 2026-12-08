import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import Papa from "papaparse";

config({ path: fileURLToPath(new URL("../.env.local", import.meta.url)) });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
  );
}

const supabase = createClient(url, serviceRoleKey);

interface CsvRow {
  ig_handle: string;
  ig_account_url: string;
  type_of_account: string;
}

const SEGMENT_BY_LEGACY_TYPE: Record<string, string> = {
  Session: "Organizadores",
  Congress: "Organizadores",
  "Promotor/Organizador": "Organizadores",
  Organizador: "Organizadores",
  RRPP: "Relaciones Públicas",
  DJ: "DJs",
  Academy: "Academias",
  Artist: "Artistas",
  Dancer: "Artistas",
  "Agrupación": "Artistas",
  Venue: "Locales",
  Recopilatorio: "Competidores",
};

// A CSV row can list several types; each maps to a segment (deduplicated).
// Unmapped types (e.g. "Non-classified") are dropped; none left -> [].
function pickSegments(raw: string): string[] {
  const segments = raw
    .split(",")
    .map((t) => SEGMENT_BY_LEGACY_TYPE[t.trim()])
    .filter(Boolean);
  return Array.from(new Set(segments));
}

async function main() {
  // Usage: npm run seed [-- path/to/accounts.csv]
  // Without an argument it loads the fictitious example shipped in the repo.
  const csvPath = process.argv[2]
    ? resolve(process.argv[2])
    : fileURLToPath(new URL("../data/example-accounts.csv", import.meta.url));
  console.log(`Reading ${csvPath}`);
  const raw = readFileSync(csvPath, "utf8").replace(/^﻿/, "");

  const { data, errors } = Papa.parse<CsvRow>(raw, {
    header: true,
    skipEmptyLines: true,
  });

  if (errors.length > 0) {
    console.error("CSV parse errors:", errors);
    process.exit(1);
  }

  const rows = data.map((row) => ({
    instagram: row.ig_handle,
    segments: pickSegments(row.type_of_account || ""),
  }));

  console.log(`Parsed ${rows.length} rows. Seeding...`);

  const batchSize = 500;
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const { error } = await supabase.from("contacts").insert(batch);
    if (error) {
      console.error(`Batch starting at ${i} failed:`, error);
      process.exit(1);
    }
    console.log(`Inserted rows ${i} - ${i + batch.length}`);
  }

  console.log("Done.");
}

main();
