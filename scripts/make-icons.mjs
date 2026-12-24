// 아이콘 원본(scripts/icon-src.b64.txt)에서 설치용 아이콘 3종을 만든다. 빌드 전에 자동 실행된다.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import sharp from "sharp";

const EXPECTED = "7bc6ed67c341d23cb8eb0d51fae865a5d8cd7ba247f078c461db05c9e375765b";
const lines = readFileSync(new URL("./icon-src.b64.txt", import.meta.url), "utf8").split("\n").map((l) => l.trim()).filter(Boolean);
const src = Buffer.from(lines.join(""), "base64");
if (createHash("sha256").update(src).digest("hex") !== EXPECTED) {
  console.error("icon source mismatch; line digests:");
  console.error(lines.map((l, i) => i + 1 + ":" + createHash("sha1").update(l).digest("hex").slice(0, 6)).join(" "));
  process.exit(1);
}
for (const [size, out] of [[192, "public/icon-192.png"], [512, "public/icon-512.png"], [180, "app/apple-icon.png"]]) {
  await sharp(src).resize(size, size, { kernel: "lanczos3" }).png({ compressionLevel: 9 }).toFile(out);
}
console.log("icons written");
