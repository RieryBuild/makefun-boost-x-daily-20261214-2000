// Entry program: check POSTS.json holds 1-4 X status links from one
// account, then copy it unchanged to the output directory.
// Node 22 standard library only; no network, nothing installed.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const sourcePath = join(botDir, "POSTS.json");

function refuse(reason: string): never {
  console.error(`POSTS.json refused: ${reason}`);
  process.exit(1);
}

let parsed: unknown;
try {
  parsed = JSON.parse(readFileSync(sourcePath, "utf8"));
} catch {
  refuse(`cannot read or parse ${sourcePath}`);
}

if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
  refuse("top level must be an object");
}
const record = parsed as Record<string, unknown>;
const keys = Object.keys(record);
if (keys.length !== 1 || keys[0] !== "posts") {
  refuse('the only key allowed is "posts"');
}
const posts = record.posts;
if (!Array.isArray(posts) || posts.length < 1 || posts.length > 4) {
  refuse("posts must list 1 to 4 addresses");
}

const statusPattern =
  /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/(?:i\/web\/status\/(\d+)|([A-Za-z0-9_]{1,15})\/status\/(\d+))(?:[?#].*)?$/;
const seenIds = new Set<string>();
let account: string | null = null;

posts.forEach((entry, index) => {
  const label = `post ${index + 1}`;
  if (typeof entry !== "string") refuse(`${label} is not a string`);
  if (entry !== entry.trim()) refuse(`${label} has surrounding whitespace`);
  const match = statusPattern.exec(entry);
  if (!match) refuse(`${label} is not an X status address`);
  const id = match[1] ?? match[3];
  if (id.startsWith("0")) refuse(`${label} has a leading-zero status id`);
  if (id.length > 19) refuse(`${label} status id is too long`);
  if (seenIds.has(id)) refuse(`${label} repeats status id ${id}`);
  seenIds.add(id);
  const handle = match[2]?.toLowerCase();
  if (handle !== undefined) {
    if (handle === "makefunai") refuse(`${label} is by @makefunai`);
    if (account === null) account = handle;
    else if (account !== handle) refuse(`${label} is by a different account`);
  }
});

mkdirSync(outputDir, { recursive: true });
copyFileSync(sourcePath, join(outputDir, "POSTS.json"));
console.log(`ok: ${posts.length} post(s) validated and copied`);
