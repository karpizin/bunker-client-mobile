import { readFile } from "node:fs/promises";

const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const release = JSON.parse(await readFile(new URL("../contracts/release.json", import.meta.url), "utf8"));
const version = (await readFile(new URL("../VERSION", import.meta.url), "utf8")).trim();

if (packageJson.version !== version || release.version !== version) {
  throw new Error(
    `release version mismatch: package=${packageJson.version} contract=${release.version} VERSION=${version}`,
  );
}
if (release.requires?.channels_api !== "v1" || release.requires?.auth_api !== "v1") {
  throw new Error("bunker-client-mobile requires channel and auth API v1");
}
const compatibility = await readFile(new URL("../src/services/compatibility.ts", import.meta.url), "utf8");
if (!compatibility.includes(`CORE_VERSION_RANGE = '${release.requires.core}'`)) {
  throw new Error("client core range differs from release metadata");
}
console.log(`release metadata is consistent for bunker-client-mobile ${version}`);
