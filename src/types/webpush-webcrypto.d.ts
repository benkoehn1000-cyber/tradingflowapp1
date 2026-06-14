declare module "webpush-webcrypto" {
  export class ApplicationServerKeys {
    publicKey: CryptoKey;
    privateKey: CryptoKey;
    constructor(publicKey: CryptoKey, privateKey: CryptoKey);
    toJSON(): Promise<{ publicKey: string; privateKey: string }>;
    static fromJSON(keys: {
      publicKey: string;
      privateKey: string;
    }): Promise<ApplicationServerKeys>;
    static generate(): Promise<ApplicationServerKeys>;
  }

  export function setWebCrypto(c: Crypto): void;

  export interface PushHTTPRequestOptions {
    applicationServerKeys: ApplicationServerKeys;
    payload: string | ArrayBuffer | Uint8Array;
    target: {
      endpoint: string;
      keys: { p256dh: string; auth: string };
    };
    adminContact: string;
    ttl?: number;
    urgency?: "very-low" | "low" | "normal" | "high";
  }

  export function generatePushHTTPRequest(
    options: PushHTTPRequestOptions,
  ): Promise<{
    headers: Record<string, string>;
    body: ArrayBuffer;
    endpoint: string;
  }>;
}
