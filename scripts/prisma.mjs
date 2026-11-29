import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Run the Prisma CLI with the NixOS engine paths when needed.
 *
 * Prisma does not publish precompiled engines for NixOS. shell.nix provides the
 * engines from nixpkgs, but those environment variables are only set inside a
 * nix-shell. This wrapper keeps plain `npm run ...` commands working on NixOS
 * while behaving like a direct Prisma invocation on Vercel and other platforms.
 */

const args = process.argv.slice(2);
const prismaBin = fileURLToPath(new URL("../node_modules/.bin/prisma", import.meta.url));
const enginesAlreadyConfigured = Boolean(process.env.PRISMA_SCHEMA_ENGINE_BINARY);
const nixShell =
  process.env.NIX_PATH && existsSync("/nix/store")
    ? "nix-shell"
    : ["/run/current-system/sw/bin/nix-shell", "/nix/var/nix/profiles/default/bin/nix-shell"].find(
        existsSync,
      );

function quote(value) {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

let status;
if (nixShell && !enginesAlreadyConfigured) {
  const command = [prismaBin, ...args].map(quote).join(" ");
  status = spawnSync(nixShell, ["--run", command], { stdio: "inherit", shell: false });
} else {
  status = spawnSync(prismaBin, args, { stdio: "inherit", shell: false });
}

if (status.error) {
  console.error(status.error);
  process.exit(1);
}

process.exit(status.status ?? 1);
