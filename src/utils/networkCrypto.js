import nacl from "tweetnacl";

let cachedPubKeyB64 = (import.meta.env.VITE_API_PUBLIC_KEY || "").trim();
const inflightGetMap = new globalThis.Map();

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function bytesToB64(bytes) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export async function getServerPublicKey(apiBase = "/api/v1") {
  if (cachedPubKeyB64) return cachedPubKeyB64;
  try {
    const res = await fetch(`${apiBase}/crypto/public-key/`);
    if (!res.ok) return "";
    const d = await res.json().catch(() => ({}));
    cachedPubKeyB64 = (d.public_key || "").trim();
    return cachedPubKeyB64;
  } catch {
    return "";
  }
}

export function authHeaderFor(token) {
  if (!token) return {};
  return {
    Authorization: token.includes(".") ? `Bearer ${token}` : `Token ${token}`,
  };
}

export async function secureRequest(url, options = {}) {
  const {
    method = "GET",
    token = "",
    bodyObj = null,
    rawBody = null,
    encryptRequest = false,
    encryptResponse = false,
    signal,
    apiBase = "/api/v1",
    dedupe = method === "GET",
  } = options;

  const dedupeKey = dedupe ? `${method}:${url}:${token}` : null;
  if (dedupeKey && inflightGetMap.has(dedupeKey) && !signal) {
    return inflightGetMap.get(dedupeKey);
  }

  const exec = async () => {
    const headers = {
      ...authHeaderFor(token),
      ...(options.headers || {}),
    };

    let clientKeyPair = null;
    let serverPkBytes = null;
    let body = rawBody;

    if (bodyObj !== null && !(rawBody instanceof FormData)) {
      headers["Content-Type"] = "application/json";
      if (encryptRequest) {
        const serverPkB64 = await getServerPublicKey(apiBase);
        if (serverPkB64) {
          serverPkBytes = b64ToBytes(serverPkB64);
          clientKeyPair = nacl.box.keyPair();
          const nonce = nacl.randomBytes(24);
          const msgBytes = new TextEncoder().encode(JSON.stringify(bodyObj));
          const cipher = nacl.box(
            msgBytes,
            nonce,
            serverPkBytes,
            clientKeyPair.secretKey
          );
          const clientPkB64 = bytesToB64(clientKeyPair.publicKey);
          body = JSON.stringify({
            encrypted: true,
            client_pk: clientPkB64,
            nonce: bytesToB64(nonce),
            payload: bytesToB64(cipher),
          });
          headers["X-Client-Pub"] = clientPkB64;
          headers["X-Encrypt-Response"] = "1";
        } else {
          body = JSON.stringify(bodyObj);
        }
      } else {
        body = JSON.stringify(bodyObj);
      }
    }

    if (!clientKeyPair && encryptResponse) {
      const serverPkB64 = await getServerPublicKey(apiBase);
      if (serverPkB64) {
        serverPkBytes = b64ToBytes(serverPkB64);
        clientKeyPair = nacl.box.keyPair();
        headers["X-Client-Pub"] = bytesToB64(clientKeyPair.publicKey);
        headers["X-Encrypt-Response"] = "1";
      }
    }

    const res = await fetch(url, {
      method,
      headers,
      ...(body !== null ? { body } : {}),
      signal,
    });

    let data = await res.json().catch(() => ({}));
    if (data && data.encrypted === true && clientKeyPair && serverPkBytes) {
      const nonce = b64ToBytes(data.nonce);
      const cipher = b64ToBytes(data.payload);
      const plain = nacl.box.open(
        cipher,
        nonce,
        serverPkBytes,
        clientKeyPair.secretKey
      );
      if (!plain) {
        cachedPubKeyB64 = "";
        throw new Error("Unable to decrypt secure response.");
      }
      data = JSON.parse(new TextDecoder().decode(plain));
    }

    return { ok: res.ok, status: res.status, data };
  };

  const promise = exec().finally(() => {
    if (dedupeKey) inflightGetMap.delete(dedupeKey);
  });

  if (dedupeKey && !signal) {
    inflightGetMap.set(dedupeKey, promise);
  }
  return promise;
}
