import type { TargetCredentials } from "../domain/types.js";

export class CredentialProvider {
  constructor(private readonly env: NodeJS.ProcessEnv) {}

  getByRef(credentialRef: string): TargetCredentials {
    const accessKey = `${credentialRef}_ACCESS_TOKEN`;
    const refreshKey = `${credentialRef}_REFRESH_TOKEN`;

    const accessToken = this.env[accessKey];
    const refreshToken = this.env[refreshKey];

    if (!accessToken || !refreshToken) {
      throw new Error(`Missing credentials for ref: ${credentialRef}`);
    }

    return { accessToken, refreshToken };
  }
}

export function maskToken(token: string): string {
  if (token.length <= 6) {
    return "***";
  }
  return `${token.slice(0, 3)}***${token.slice(-3)}`;
}
