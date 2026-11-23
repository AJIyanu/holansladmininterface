import "server-only";

import { createHmac } from "node:crypto";

export function signedClientContext(source: Headers): Record<string, string> {
  const secret = process.env.AUTH_CONTEXT_SIGNING_KEY?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_CONTEXT_SIGNING_KEY is not configured.");
    }
    return {};
  }

  const payload = {
    v: 1,
    ts: Math.floor(Date.now() / 1000),
    ip:
      source.get("x-vercel-forwarded-for") ??
      source.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      source.get("x-real-ip") ??
      "",
    country: source.get("x-vercel-ip-country") ?? "",
    region: source.get("x-vercel-ip-country-region") ?? "",
    city: source.get("x-vercel-ip-city") ?? "",
    lat: source.get("x-vercel-ip-latitude") ?? "",
    lon: source.get("x-vercel-ip-longitude") ?? "",
    ua: source.get("user-agent") ?? "",
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(encoded).digest("hex");
  return {
    "X-Holan-Client-Context": encoded,
    "X-Holan-Client-Signature": signature,
  };
}

export function applySignedClientContext(
  target: Headers,
  source: Headers,
): void {
  for (const [name, value] of Object.entries(signedClientContext(source))) {
    target.set(name, value);
  }
}
