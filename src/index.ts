import { resolve } from "node:path";
import { loadAccountsConfig, validateCredentialRefs } from "./config/loadConfig.js";
import { XPublicProxyProvider } from "./connectors/sources/xPublicProxyProvider.js";
import { XOfficialApiProvider } from "./connectors/sources/xOfficialApiProvider.js";
import { TruthPublicProxyProvider } from "./connectors/sources/truthPublicProxyProvider.js";
import { TruthOfficialApiProvider } from "./connectors/sources/truthOfficialApiProvider.js";
import { BlueskyPublicProxyProvider } from "./connectors/sources/blueskyPublicProxyProvider.js";
import { BlueskyOfficialApiProvider } from "./connectors/sources/blueskyOfficialApiProvider.js";
import { SourceProviderRouter } from "./connectors/sources/providerRouter.js";
import { CredentialProvider } from "./security/credentialProvider.js";
import { SecuritiesPlusPublisher } from "./connectors/target/securitiesPlusPublisher.js";
import { FileDedupeStore } from "./pipeline/fileDedupeStore.js";
import { FileCursorStore } from "./pipeline/fileCursorStore.js";
import { syncAccount } from "./pipeline/syncAccount.js";

async function main(): Promise<void> {
  const configPath = resolve(process.cwd(), "config/accounts.yaml");
  const config = await loadAccountsConfig(configPath);
  validateCredentialRefs(config, process.env);

  const router = new SourceProviderRouter([
    new XPublicProxyProvider(process.env),
    new XOfficialApiProvider(process.env),
    new TruthPublicProxyProvider(process.env),
    new TruthOfficialApiProvider(process.env),
    new BlueskyPublicProxyProvider(process.env),
    new BlueskyOfficialApiProvider(process.env),
  ]);

  const credentials = new CredentialProvider(process.env);
  const publisher = new SecuritiesPlusPublisher(credentials);
  const stateDir = resolve(process.cwd(), "data/state");
  const dedupe = new FileDedupeStore(resolve(stateDir, "dedupe.json"));
  const cursorStore = new FileCursorStore(resolve(stateDir, "cursor.json"));
  let failedCount = 0;

  for (const mapping of config.mappings) {
    if (!mapping.source.enabled) {
      continue;
    }

    try {
      const result = await syncAccount(mapping, router, publisher, dedupe, cursorStore);
      console.log(
        `${result.accountKey} provider=${result.usedProvider} fetched=${result.fetched} published=${result.published} cursor=${result.nextCursor ?? "null"}`,
      );
    } catch (error) {
      failedCount += 1;
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(`account sync failed: ${mapping.source.platform}:${mapping.source.handle} ${message}`);
    }
  }

  if (failedCount > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : "Unknown error";
  console.error(`sync failed: ${message}`);
  process.exitCode = 1;
});
