import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);
const version = "24.13.0";
const [platform = process.platform, arch = process.arch] = process.argv.slice(2);
const key = `${platform}-${arch}`;
const supported = {
  "win32-x64": { archive: `node-v${version}-win-x64.zip`, binary: "node.exe" },
  "darwin-arm64": { archive: `node-v${version}-darwin-arm64.tar.gz`, binary: "node" },
};
const target = supported[key];
if (!target) throw Error(`Unsupported Node runtime target: ${key}`);
const base = new URL(`https://nodejs.org/dist/v${version}/`);
const root = path.resolve("build/node-runtime");
const marker = path.join(root, "runtime.json");
const current = await fs.readFile(marker, "utf8").then(JSON.parse).catch(() => null);
if (current?.version === version && current?.target === key) {
  console.log(`Node ${version} runtime is ready for ${key}`);
  process.exit(0);
}
await fs.mkdir("build", { recursive: true });
const staging = await fs.mkdtemp(path.resolve("build/.node-runtime-"));
try {
  const sumsText = await (await fetch(new URL("SHASUMS256.txt", base))).text();
  const expected = sumsText
    .split(/\r?\n/)
    .find((line) => line.endsWith(`  ${target.archive}`))
    ?.slice(0, 64);
  if (!/^[a-f0-9]{64}$/.test(expected || "")) throw Error("Official Node SHA-256 is missing");
  const archive = path.join(staging, target.archive);
  const response = await fetch(new URL(target.archive, base));
  if (!response.ok || !response.body) throw Error(`Node download returned ${response.status}`);
  const hash = createHash("sha256");
  const meter = new Transform({
    transform(chunk, _, done) {
      hash.update(chunk);
      done(null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(response.body), meter, createWriteStream(archive));
  if (hash.digest("hex") !== expected) throw Error("Node runtime SHA-256 mismatch");
  const unpacked = path.join(staging, "unpacked");
  await fs.mkdir(unpacked);
  await exec("tar", ["-xf", archive, "-C", unpacked]);
  const distribution = path.join(
    unpacked,
    `node-v${version}-${platform === "win32" ? "win" : "darwin"}-${arch}`,
  );
  const output = path.join(staging, "output");
  await fs.mkdir(output);
  await fs.copyFile(
    path.join(distribution, ...(platform === "win32" ? [target.binary] : ["bin", target.binary])),
    path.join(output, target.binary),
  );
  await fs.copyFile(path.join(distribution, "LICENSE"), path.join(output, "NODE-LICENSE.txt"));
  await fs.writeFile(path.join(output, "runtime.json"), JSON.stringify({ version, target: key }));
  if (platform !== "win32") await fs.chmod(path.join(output, target.binary), 0o755);
  await fs.rm(root, { recursive: true, force: true });
  await fs.rename(output, root);
  console.log(`Downloaded and verified Node ${version} for ${key}`);
} finally {
  await fs.rm(staging, { recursive: true, force: true });
}
