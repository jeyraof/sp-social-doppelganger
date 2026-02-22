export interface RequestOptions {
  timeoutMs?: number;
  retries?: number;
}

export class HttpError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body: string,
  ) {
    super(message);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export class HttpClient {
  constructor(private readonly userAgent: string) {}

  async getText(url: string, init?: RequestInit, options?: RequestOptions): Promise<string> {
    const response = await this.request(url, init, options);
    return response.text();
  }

  async getJson<T>(url: string, init?: RequestInit, options?: RequestOptions): Promise<T> {
    const response = await this.request(url, init, options);
    return (await response.json()) as T;
  }

  private async request(url: string, init?: RequestInit, options?: RequestOptions): Promise<Response> {
    const timeoutMs = options?.timeoutMs ?? 10_000;
    const retries = options?.retries ?? 2;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        const response = await fetch(url, {
          ...init,
          headers: {
            "User-Agent": this.userAgent,
            ...(init?.headers ?? {}),
          },
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (response.ok) {
          return response;
        }

        const body = await response.text();
        const retryable = response.status === 429 || response.status >= 500;
        if (!retryable || attempt === retries) {
          throw new HttpError(`HTTP ${response.status} for ${url}`, response.status, body);
        }

        await sleep(250 * (attempt + 1));
      } catch (error) {
        if (error instanceof HttpError) {
          lastError = error;
        } else if (error instanceof Error) {
          lastError = error;
        } else {
          lastError = new Error("Unknown request error");
        }

        if (attempt < retries) {
          await sleep(250 * (attempt + 1));
          continue;
        }
      }
    }

    throw lastError ?? new Error(`Failed to fetch ${url}`);
  }
}
