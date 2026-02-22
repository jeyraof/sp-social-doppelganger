import { readFile } from "node:fs/promises";
import { parse } from "yaml";
import { AccountsConfigSchema } from "./schema.js";
import type { AccountsConfig } from "../domain/types.js";

export async function loadAccountsConfig(filePath: string): Promise<AccountsConfig> {
  const yamlContent = await readFile(filePath, "utf8");
  const raw = parse(yamlContent);
  return AccountsConfigSchema.parse(raw);
}

export function validateCredentialRefs(config: AccountsConfig, env: NodeJS.ProcessEnv): void {
  const missing: string[] = [];

  for (const mapping of config.mappings) {
    if (!mapping.source.enabled) {
      continue;
    }

    const ref = mapping.target.credentialRef;
    const access = `${ref}_ACCESS_TOKEN`;
    const refresh = `${ref}_REFRESH_TOKEN`;

    if (!env[access]) {
      missing.push(access);
    }
    if (!env[refresh]) {
      missing.push(refresh);
    }
  }

  if (missing.length > 0) {
    const uniq = [...new Set(missing)].sort();
    throw new Error(`Missing credential environment variables: ${uniq.join(", ")}`);
  }
}
