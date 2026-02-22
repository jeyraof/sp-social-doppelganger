import type { Publisher } from "../../domain/interfaces.js";
import type { NormalizedPost, TargetAccount } from "../../domain/types.js";
import { CredentialProvider } from "../../security/credentialProvider.js";

export class SecuritiesPlusPublisher implements Publisher {
  constructor(private readonly credentials: CredentialProvider) {}

  async publish(target: TargetAccount, post: NormalizedPost): Promise<{ publishedId: string }> {
    this.credentials.getByRef(target.credentialRef);
    const publishedId = `sp:${target.spAccountId}:${post.externalPostId}`;
    return { publishedId };
  }
}
