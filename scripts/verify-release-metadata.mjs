import { readFile } from "node:fs/promises";

const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const release = JSON.parse(await readFile(new URL("../contracts/release.json", import.meta.url), "utf8"));
const version = (await readFile(new URL("../VERSION", import.meta.url), "utf8")).trim();

if (packageJson.version !== version || release.version !== version) {
  throw new Error(
    `release version mismatch: package=${packageJson.version} contract=${release.version} VERSION=${version}`,
  );
}
if (release.requires?.channels_api !== "v1") {
  throw new Error("bunker-client-mobile requires channel API v1");
}
console.log(`release metadata is consistent for bunker-client-mobile ${version}`);
