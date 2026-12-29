import { HttpError } from "./http.js";

const SESSION_COOKIE = "fpct_session";
const SESSION_HOURS = 8;
const PBKDF2_ITERATIONS = 120000;
const encoder = new TextEncoder();

function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(value) {
  return Uint8Array.from(value.match(/.{2}/g) || [], (pair) => Number.parseInt(pair, 16));
}

function constantTimeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

async function deriveSecret(secret, salt) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt: hexToBytes(salt),
    iterations: PBKDF2_ITERATIONS,
    hash: "SHA-256"
  }, key, 256);
  return bytesToHex(new Uint8Array(bits));
}

export function randomSalt() {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
}

export async function hashSecret(secret, salt = randomSalt()) {
  return { hash: await deriveSecret(secret, salt), salt };
}

export async function verifySecret(secret, salt, expectedHash) {
  const actualHash = await deriveSecret(secret, salt);
  return constantTimeEqual(actualHash, expectedHash);
}

async function digest(value) {
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return bytesToHex(new Uint8Array(hash));
}

function cookieToken(request) {
  const cookie = request.headers.get("Cookie") || "";
  const entry = cookie.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  return entry ? entry.slice(SESSION_COOKIE.length + 1) : null;
}

export function sessionCookie(token, maxAge = SESSION_HOURS * 60 * 60) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

export async function createSession(db, userId) {
  const token = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await digest(token);
  const now = Date.now();
  const expiresAt = new Date(now + SESSION_HOURS * 60 * 60 * 1000).toISOString();
  await db.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(new Date(now).toISOString()).run();
  await db.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)"
  ).bind(tokenHash, userId, expiresAt).run();
  return token;
}

export async function requireUser(request, db) {
  const token = cookieToken(request);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    throw new HttpError(401, "Ingia kwanza ili kuendelea.");
  }

  const tokenHash = await digest(token);
  const user = await db.prepare(`
    SELECT u.id, u.full_name AS fullName, u.username, u.phone, u.role
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND u.is_active = 1
  `).bind(tokenHash, new Date().toISOString()).first();

  if (!user) throw new HttpError(401, "Kikao kimeisha. Ingia tena.");
  await db.prepare(
    "UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?"
  ).bind(new Date().toISOString(), tokenHash).run();
  return { ...user, tokenHash };
}

export function requireRole(user, ...roles) {
  if (!roles.includes(user.role)) {
    throw new HttpError(403, "Huna ruhusa ya kufanya kitendo hiki.");
  }
}

export function publicUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role
  };
}

