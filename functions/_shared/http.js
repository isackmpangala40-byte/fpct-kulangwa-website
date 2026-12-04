export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const encoder = new TextEncoder();

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

export function assertMethod(request, method) {
  if (request.method !== method) {
    throw new HttpError(405, "Njia ya ombi hairuhusiwi.");
  }
}

export async function readJson(request) {
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    throw new HttpError(415, "Tuma taarifa kwa muundo wa JSON.");
  }
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 16384) throw new HttpError(413, "Taarifa zilizotumwa ni kubwa mno.");

  try {
    const text = await request.text();
    if (encoder.encode(text).byteLength > 16384) {
      throw new HttpError(413, "Taarifa zilizotumwa ni kubwa mno.");
    }
    const data = JSON.parse(text);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new HttpError(400, "Taarifa zilizotumwa si sahihi.");
    }
    return data;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "Taarifa zilizotumwa hazijasomeka.");
  }
}

export function requireSameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).origin !== new URL(request.url).origin) {
    throw new HttpError(403, "Ombi hili halijaruhusiwa.");
  }
}

export function auditStatement(db, actorId, action, entityType, entityId, details = {}) {
  return db.prepare(
    "INSERT INTO audit_log (id, actor_id, action, entity_type, entity_id, details_json) VALUES (?, ?, ?, ?, ?, ?)"
  ).bind(crypto.randomUUID(), actorId, action, entityType, entityId, JSON.stringify(details));
}

export function validDate(value) {
  return typeof value === "string"
    && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
    && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

export function requiredText(value, label, maxLength = 120) {
  if (typeof value !== "string") throw new HttpError(400, `${label} inahitajika.`);
  const normalized = value.trim();
  if (!normalized || normalized.length > maxLength) {
    throw new HttpError(400, `${label} haipaswi kuwa tupu au kuzidi herufi ${maxLength}.`);
  }
  return normalized;
}
