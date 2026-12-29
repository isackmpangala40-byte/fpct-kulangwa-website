import { createSession, hashSecret, publicUser, requireRole, requireUser, sessionCookie, verifySecret } from "../_shared/auth.js";
import { assertMethod, auditStatement, HttpError, json, readJson, requireSameOrigin, requiredText, validDate } from "../_shared/http.js";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_FAILURES = 8;
const INCOME_CATEGORIES = ["thanksgiving", "zaka", "tithe", "development"];
const ROLES = ["pastor", "secretary", "deacon"];
const encoder = new TextEncoder();

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function validUsername(value) {
  return typeof value === "string" && /^[a-zA-Z0-9._-]{3,32}$/.test(value);
}

function validPassword(value) {
  return typeof value === "string" && value.length >= 12 && value.length <= 128;
}

function validPin(value) {
  return typeof value === "string" && /^\d{6}$/.test(value);
}

function normalizePhone(value) {
  return typeof value === "string" ? value.replace(/[\s()-]/g, "") : "";
}

function validPhone(value) {
  return /^\+?[0-9]{9,15}$/.test(value);
}

function internalUsername() {
  return `fpct${crypto.randomUUID().replaceAll("-", "").slice(0, 28)}`;
}

function dateToday() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en", {
      timeZone: "Africa/Dar_es_Salaam",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(new Date()).map((part) => [part.type, part.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function auditId() {
  return crypto.randomUUID();
}

async function createUser(db, { fullName, phone, username, role, password, pin }, actorId) {
  phone = normalizePhone(phone);
  if (!validPhone(phone)) throw new HttpError(400, "Weka namba sahihi ya simu.");
  username ||= internalUsername();
  password ||= `system-${crypto.randomUUID()}`;
  if (!validUsername(username)) throw new HttpError(400, "Taarifa ya akaunti si sahihi.");
  if (!validPassword(password)) throw new HttpError(400, "Taarifa ya akaunti si sahihi.");
  if (!validPin(pin)) throw new HttpError(400, "PIN lazima iwe na tarakimu 6.");
  if (!ROLES.includes(role)) throw new HttpError(400, "Aina ya akaunti si sahihi.");

  const passwordRecord = await hashSecret(password);
  const pinRecord = await hashSecret(pin);
  const id = crypto.randomUUID();
  const statements = [
    db.prepare(`
      INSERT INTO users (id, full_name, phone, username, role, password_hash, password_salt, pin_hash, pin_salt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      id,
      fullName,
      phone,
      username.toLowerCase(),
      role,
      passwordRecord.hash,
      passwordRecord.salt,
      pinRecord.hash,
      pinRecord.salt
    )
  ];

  if (actorId) {
    statements.push(auditStatement(db, actorId, "user.created", "user", id, { role, phone }));
  }
  try {
    await db.batch(statements);
  } catch (error) {
    const message = String(error?.message || "");
    if (message.includes("UNIQUE constraint failed: users.username")) {
      throw new HttpError(409, "Namba ya simu imeshatumika kwenye akaunti nyingine.");
    }
    if (message.includes("UNIQUE constraint failed: users.phone")) {
      throw new HttpError(409, "Namba hii ya simu tayari ina akaunti.");
    }
    if (message.includes("one_pastor_account") || message.includes("users.role")) {
      throw new HttpError(409, "Akaunti ya mchungaji tayari ipo.");
    }
    throw error;
  }
  return id;
}

async function recordLoginFailure(
  db,
  identityHash,
  failureStatus = 401,
  failureMessage = "Cheo, namba ya simu au PIN si sahihi.",
  rateLimitMessage = "Majaribio mengi ya kuingia. Jaribu tena baada ya dakika 15."
) {
  const now = Date.now();
  const previous = await db.prepare(
    "SELECT failed_count AS failedCount, window_started_ms AS windowStarted, locked_until_ms AS lockedUntil FROM login_attempts WHERE identity_hash = ?"
  ).bind(identityHash).first();

  if (previous?.lockedUntil > now) {
    throw new HttpError(429, rateLimitMessage);
  }

  const expiredWindow = !previous || now - previous.windowStarted >= LOGIN_WINDOW_MS;
  const failedCount = expiredWindow ? 1 : previous.failedCount + 1;
  const windowStarted = expiredWindow ? now : previous.windowStarted;
  const lockedUntil = failedCount >= MAX_LOGIN_FAILURES ? now + LOGIN_WINDOW_MS : null;

  await db.prepare(`
    INSERT INTO login_attempts (identity_hash, failed_count, window_started_ms, locked_until_ms)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(identity_hash) DO UPDATE SET
      failed_count = excluded.failed_count,
      window_started_ms = excluded.window_started_ms,
      locked_until_ms = excluded.locked_until_ms
  `).bind(identityHash, failedCount, windowStarted, lockedUntil).run();

  if (lockedUntil) {
    throw new HttpError(429, rateLimitMessage);
  }
  throw new HttpError(failureStatus, failureMessage);
}

async function login(request, env) {
  assertMethod(request, "POST");
  const body = await readJson(request);
  const role = typeof body.role === "string" ? body.role : "";
  const phone = normalizePhone(body.phone);
  const pin = typeof body.pin === "string" ? body.pin : "";
  if (!ROLES.includes(role) || !validPhone(phone) || !validPin(pin)) {
    throw new HttpError(400, "Chagua cheo, weka namba ya simu na PIN ya tarakimu 6.");
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const identityHash = await sha256(`${ip}:${role}:${phone}`);
  const now = Date.now();
  await env.DB.prepare(`
    DELETE FROM login_attempts
    WHERE window_started_ms < ? AND (locked_until_ms IS NULL OR locked_until_ms < ?)
  `).bind(now - 24 * 60 * 60 * 1000, now).run();
  const attempt = await env.DB.prepare(
    "SELECT locked_until_ms AS lockedUntil FROM login_attempts WHERE identity_hash = ?"
  ).bind(identityHash).first();
  if (attempt?.lockedUntil > Date.now()) {
    throw new HttpError(429, "Majaribio mengi ya kuingia. Jaribu tena baada ya dakika 15.");
  }

  const user = await env.DB.prepare(`
    SELECT id, full_name AS fullName, username, phone, role,
      pin_hash AS pinHash, pin_salt AS pinSalt, is_active AS isActive
    FROM users WHERE phone = ? AND role = ?
  `).bind(phone, role).first();

  const pinOk = user
    ? await verifySecret(pin, user.pinSalt, user.pinHash)
    : await verifySecret(pin, "0".repeat(32), "0".repeat(64));

  if (!user || !user.isActive || !pinOk) {
    await recordLoginFailure(env.DB, identityHash);
  }

  await env.DB.prepare("DELETE FROM login_attempts WHERE identity_hash = ?").bind(identityHash).run();
  const token = await createSession(env.DB, user.id);
  return json({ user: publicUser(user) }, 200, { "Set-Cookie": sessionCookie(token) });
}

async function bootstrap(request, env) {
  assertMethod(request, "POST");
  if (!env.BOOTSTRAP_SECRET || typeof env.BOOTSTRAP_SECRET !== "string") {
    throw new HttpError(503, "Usanidi wa akaunti ya kwanza haujakamilika. Wasiliana na msimamizi wa mfumo.");
  }
  const body = await readJson(request);
  const suppliedSecret = typeof body.bootstrapSecret === "string" ? body.bootstrapSecret : "";
  const expectedSecret = env.BOOTSTRAP_SECRET;
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const identityHash = await sha256(`bootstrap:${ip}`);
  const now = Date.now();
  await env.DB.prepare(`
    DELETE FROM login_attempts
    WHERE window_started_ms < ? AND (locked_until_ms IS NULL OR locked_until_ms < ?)
  `).bind(now - 24 * 60 * 60 * 1000, now).run();
  const attempt = await env.DB.prepare(
    "SELECT locked_until_ms AS lockedUntil FROM login_attempts WHERE identity_hash = ?"
  ).bind(identityHash).first();
  if (attempt?.lockedUntil > Date.now()) {
    throw new HttpError(429, "Majaribio mengi ya usakinishaji. Jaribu tena baada ya dakika 15.");
  }
  let difference = suppliedSecret.length ^ expectedSecret.length;
  const compareLength = Math.max(suppliedSecret.length, expectedSecret.length);
  for (let index = 0; index < compareLength; index += 1) {
    difference |= (suppliedSecret.charCodeAt(index) || 0) ^ (expectedSecret.charCodeAt(index) || 0);
  }
  if (difference !== 0) {
    await recordLoginFailure(
      env.DB,
      identityHash,
      403,
      "Nenosiri la usakinishaji si sahihi.",
      "Majaribio mengi ya usakinishaji. Jaribu tena baada ya dakika 15."
    );
  }

  const existing = await env.DB.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'pastor'").first();
  if (existing.count > 0) throw new HttpError(409, "Akaunti ya mchungaji tayari imeshaanzishwa.");
  await env.DB.prepare("DELETE FROM login_attempts WHERE identity_hash = ?").bind(identityHash).run();

  const fullName = requiredText(body.fullName, "Jina kamili", 120);
  if (!validPin(body.pin)) throw new HttpError(400, "PIN lazima iwe na tarakimu 6.");
  const id = await createUser(env.DB, {
    fullName,
    phone: body.phone,
    role: "pastor",
    pin: body.pin
  });
  await env.DB.prepare(
    "INSERT INTO audit_log (id, actor_id, action, entity_type, entity_id, details_json) VALUES (?, ?, ?, ?, ?, ?)"
  ).bind(auditId(), id, "system.bootstrapped", "user", id, "{}").run();

  const token = await createSession(env.DB, id);
  return json({
    user: { id, fullName, phone: normalizePhone(body.phone), role: "pastor" }
  }, 201, { "Set-Cookie": sessionCookie(token) });
}

async function setupStatus(env) {
  const result = await env.DB.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'pastor'").first();
  return json({ needsBootstrap: result.count === 0 });
}

async function logout(request, env) {
  assertMethod(request, "POST");
  const user = await requireUser(request, env.DB);
  await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(user.tokenHash).run();
  return json({ ok: true }, 200, {
    "Set-Cookie": sessionCookie("", 0)
  });
}

async function listMembers(env, user) {
  requireRole(user, "pastor", "secretary");
  const result = await env.DB.prepare(`
    SELECT m.id, m.full_name AS fullName, m.phone, m.created_at AS createdAt,
      m.membership_status AS status
    FROM members m
    WHERE m.archived_at IS NULL
    ORDER BY m.full_name COLLATE NOCASE
    LIMIT 1000
  `).all();
  return json({ members: result.results });
}

async function createMember(request, env, user) {
  assertMethod(request, "POST");
  requireRole(user, "pastor");
  const body = await readJson(request);
  const fullName = requiredText(body.fullName, "Jina la mshirika", 120);
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const status = body.status === undefined ? "unknown" : body.status;
  if (phone && (phone.length > 24 || !/^[+0-9 ()-]+$/.test(phone))) {
    throw new HttpError(400, "Namba ya simu si sahihi.");
  }
  if (!["active", "inactive", "moved", "unknown"].includes(status)) {
    throw new HttpError(400, "Hali ya mshirika si sahihi.");
  }
  const id = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO members (id, full_name, phone, membership_status, created_by) VALUES (?, ?, ?, ?, ?)")
      .bind(id, fullName, phone || null, status, user.id),
    auditStatement(env.DB, user.id, "member.created", "member", id, { fullName, status })
  ]);
  return json({ id, fullName, phone: phone || null, status }, 201);
}

async function updateMemberStatus(request, env, user, memberId) {
  assertMethod(request, "POST");
  requireRole(user, "pastor");
  const body = await readJson(request);
  const status = requiredText(body.status, "Hali ya mshirika", 20);
  if (!["active", "inactive", "moved", "unknown"].includes(status)) {
    throw new HttpError(400, "Hali ya mshirika si sahihi.");
  }
  const member = await env.DB.prepare(
    "SELECT id, full_name AS fullName, membership_status AS status FROM members WHERE id = ? AND archived_at IS NULL"
  ).bind(memberId).first();
  if (!member) throw new HttpError(404, "Mshirika hapatikani.");

  await env.DB.batch([
    env.DB.prepare("UPDATE members SET membership_status = ? WHERE id = ?").bind(status, memberId),
    auditStatement(env.DB, user.id, "member.status_updated", "member", memberId, {
      fullName: member.fullName,
      previousStatus: member.status,
      status
    })
  ]);
  return json({ id: memberId, status });
}

async function listMeetings(env, user) {
  const query = `
    SELECT mt.id, mt.meeting_date AS meetingDate, mt.title,
      mt.attendance_count AS attendanceCount
    FROM meetings mt
    ${user.role === "deacon" ? "WHERE mt.created_by = ?" : ""}
    ORDER BY mt.meeting_date DESC, mt.created_at DESC
    LIMIT 100
  `;
  const statement = env.DB.prepare(query);
  const result = user.role === "deacon"
    ? await statement.bind(user.id).all()
    : await statement.all();
  return json({ meetings: result.results });
}

async function createMeeting(request, env, user) {
  assertMethod(request, "POST");
  requireRole(user, ...ROLES);
  const body = await readJson(request);
  if (!validDate(body.meetingDate) || body.meetingDate > dateToday()) {
    throw new HttpError(400, "Tarehe ya ibada si sahihi au iko mbele ya leo.");
  }
  const title = requiredText(body.title, "Jina la ibada", 80);
  if (!Number.isSafeInteger(body.attendanceCount) || body.attendanceCount < 0 || body.attendanceCount > 100000) {
    throw new HttpError(400, "Idadi ya waliohudhuria iwe namba nzima kati ya 0 na 100,000.");
  }
  const id = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO meetings (id, meeting_date, title, attendance_count, created_by) VALUES (?, ?, ?, ?, ?)")
        .bind(id, body.meetingDate, title, body.attendanceCount, user.id),
      auditStatement(env.DB, user.id, "meeting.created", "meeting", id, {
        meetingDate: body.meetingDate,
        title,
        attendanceCount: body.attendanceCount
      })
    ]);
  } catch (error) {
    if (String(error?.message || "").includes("UNIQUE constraint failed")) {
      throw new HttpError(409, "Ibada yenye tarehe na jina hilo tayari ipo.");
    }
    throw error;
  }
  return json({ id, meetingDate: body.meetingDate, title, attendanceCount: body.attendanceCount }, 201);
}

async function listIncome(env, user) {
  const result = ["pastor", "secretary"].includes(user.role)
    ? await env.DB.prepare(`
      SELECT i.id, i.income_date AS incomeDate, i.category, i.amount_tzs AS amountTzs,
        i.note, i.status, i.review_note AS reviewNote, i.created_at AS createdAt, u.full_name AS enteredByName
      FROM income_entries i JOIN users u ON u.id = i.entered_by
      ORDER BY i.income_date DESC, i.created_at DESC LIMIT 200
    `).all()
    : await env.DB.prepare(`
      SELECT i.id, i.income_date AS incomeDate, i.category, i.amount_tzs AS amountTzs,
        i.note, i.status, i.review_note AS reviewNote, i.created_at AS createdAt, u.full_name AS enteredByName
      FROM income_entries i JOIN users u ON u.id = i.entered_by
      WHERE i.entered_by = ? ORDER BY i.income_date DESC, i.created_at DESC LIMIT 100
    `).bind(user.id).all();
  return json({ entries: result.results });
}

async function createIncome(request, env, user) {
  assertMethod(request, "POST");
  requireRole(user, ...ROLES);
  const body = await readJson(request);
  if (!validDate(body.incomeDate) || body.incomeDate > dateToday()) {
    throw new HttpError(400, "Tarehe ya mapato si sahihi au iko mbele ya leo.");
  }
  if (!INCOME_CATEGORIES.includes(body.category)) {
    throw new HttpError(400, "Aina ya mapato si sahihi.");
  }
  if (!Number.isSafeInteger(body.amountTzs) || body.amountTzs < 1 || body.amountTzs > 9000000000000) {
    throw new HttpError(400, "Kiasi kiwekwe kwa shilingi kamili na kiwe zaidi ya sifuri.");
  }
  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (note.length > 500) throw new HttpError(400, "Maelezo yasizidi herufi 500.");
  const id = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare(`
      INSERT INTO income_entries (id, income_date, category, amount_tzs, note, entered_by)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(id, body.incomeDate, body.category, body.amountTzs, note || null, user.id),
    auditStatement(env.DB, user.id, "income.submitted", "income", id, {
      category: body.category,
      amountTzs: body.amountTzs,
      incomeDate: body.incomeDate
    })
  ]);
  return json({ id, status: "pending" }, 201);
}

async function approveIncome(request, env, user, entryId) {
  assertMethod(request, "POST");
  requireRole(user, "pastor");
  const entry = await env.DB.prepare(
    "SELECT id, status FROM income_entries WHERE id = ?"
  ).bind(entryId).first();
  if (!entry) throw new HttpError(404, "Taarifa ya mapato haipatikani.");
  if (entry.status !== "pending") throw new HttpError(409, "Taarifa hii tayari imeidhinishwa.");

  const approvedAt = new Date().toISOString();
  const update = env.DB.prepare(`
    UPDATE income_entries SET status = 'approved', approved_by = ?, approved_at = ?
    WHERE id = ? AND status = 'pending'
  `).bind(user.id, approvedAt, entryId);
  const audit = auditStatement(env.DB, user.id, "income.approved", "income", entryId);
  const results = await env.DB.batch([update, audit]);
  if (results[0].meta.changes !== 1) throw new HttpError(409, "Taarifa hii tayari imeidhinishwa.");
  return json({ id: entryId, status: "approved" });
}

async function voidIncome(request, env, user, entryId) {
  assertMethod(request, "POST");
  requireRole(user, "pastor");
  const body = await readJson(request);
  const reason = requiredText(body.reason, "Sababu ya kuondoa taarifa", 300);
  const entry = await env.DB.prepare(
    "SELECT id, category, amount_tzs AS amountTzs, status FROM income_entries WHERE id = ?"
  ).bind(entryId).first();
  if (!entry) throw new HttpError(404, "Taarifa ya mapato haipatikani.");
  if (entry.status === "voided") throw new HttpError(409, "Taarifa hii tayari imeondolewa kwenye hesabu.");

  const reviewedAt = new Date().toISOString();
  const results = await env.DB.batch([
    env.DB.prepare(`
      UPDATE income_entries
      SET status = 'voided', reviewed_by = ?, reviewed_at = ?, review_note = ?
      WHERE id = ? AND status IN ('pending', 'approved')
    `).bind(user.id, reviewedAt, reason, entryId),
    auditStatement(env.DB, user.id, "income.voided", "income", entryId, {
      category: entry.category,
      amountTzs: entry.amountTzs,
      reason
    })
  ]);
  if (results[0].meta.changes !== 1) throw new HttpError(409, "Taarifa hii tayari imebadilishwa.");
  return json({ id: entryId, status: "voided" });
}

async function createStaffUser(request, env, user) {
  assertMethod(request, "POST");
  requireRole(user, "pastor");
  const body = await readJson(request);
  const fullName = requiredText(body.fullName, "Jina kamili", 120);
  if (!["secretary", "deacon"].includes(body.role)) {
    throw new HttpError(400, "Mchungaji pekee ndiye anaweza kutengeneza akaunti za katibu au shemasi.");
  }
  const id = await createUser(env.DB, {
    fullName,
    phone: body.phone,
    role: body.role,
    pin: body.pin
  }, user.id);
  return json({ id, fullName, phone: normalizePhone(body.phone), role: body.role }, 201);
}

async function listStaff(env, user) {
  requireRole(user, "pastor");
  const result = await env.DB.prepare(`
    SELECT id, full_name AS fullName, phone, role, is_active AS isActive, created_at AS createdAt
    FROM users WHERE role != 'pastor' ORDER BY full_name COLLATE NOCASE
  `).all();
  return json({ users: result.results });
}

async function updateStaffStatus(request, env, user, staffId) {
  assertMethod(request, "POST");
  requireRole(user, "pastor");
  const body = await readJson(request);
  if (typeof body.isActive !== "boolean") {
    throw new HttpError(400, "Hali ya akaunti si sahihi.");
  }
  if (staffId === user.id) throw new HttpError(400, "Huwezi kuzima akaunti yako mwenyewe.");
  const staff = await env.DB.prepare(
    "SELECT id, role, full_name AS fullName FROM users WHERE id = ? AND role != 'pastor'"
  ).bind(staffId).first();
  if (!staff) throw new HttpError(404, "Akaunti ya mtumishi haipatikani.");

  const statements = [
    env.DB.prepare("UPDATE users SET is_active = ? WHERE id = ?").bind(body.isActive ? 1 : 0, staffId),
    auditStatement(env.DB, user.id, body.isActive ? "user.activated" : "user.deactivated", "user", staffId, {
      role: staff.role,
      fullName: staff.fullName
    })
  ];
  if (!body.isActive) {
    statements.push(env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(staffId));
  }
  await env.DB.batch(statements);
  return json({ id: staffId, isActive: body.isActive });
}

async function overview(env, user, url) {
  requireRole(user, "pastor", "secretary");
  const today = dateToday();
  const from = url.searchParams.get("from") || `${today.slice(0, 7)}-01`;
  const to = url.searchParams.get("to") || today;
  if (!validDate(from) || !validDate(to) || from > to) {
    throw new HttpError(400, "Kipindi cha ripoti si sahihi.");
  }

  const [incomeRows, pending, members, attendance] = await Promise.all([
    env.DB.prepare(`
      SELECT category, SUM(amount_tzs) AS amountTzs, COUNT(*) AS entries
      FROM income_entries
      WHERE status = 'approved' AND income_date BETWEEN ? AND ?
      GROUP BY category
    `).bind(from, to).all(),
    env.DB.prepare(`
      SELECT COUNT(*) AS count, COALESCE(SUM(amount_tzs), 0) AS amountTzs
      FROM income_entries WHERE status = 'pending'
    `).first(),
    env.DB.prepare(`
      SELECT COUNT(*) AS total,
        COUNT(CASE WHEN membership_status = 'active' THEN 1 END) AS active,
        COUNT(CASE WHEN membership_status = 'inactive' THEN 1 END) AS inactive,
        COUNT(CASE WHEN membership_status = 'moved' THEN 1 END) AS moved,
        COUNT(CASE WHEN membership_status = 'unknown' THEN 1 END) AS unknown
      FROM members WHERE archived_at IS NULL
    `).first(),
    env.DB.prepare(`
      SELECT COUNT(*) AS services, COALESCE(SUM(attendance_count), 0) AS attendees
      FROM meetings
      WHERE meeting_date >= date('now', '+3 hours', '-90 days')
    `).first()
  ]);

  const byCategory = Object.fromEntries(incomeRows.results.map((row) => [row.category, {
    amountTzs: row.amountTzs,
    entries: row.entries
  }]));
  const totalApprovedTzs = Object.values(byCategory).reduce((sum, row) => sum + row.amountTzs, 0);
  return json({
    period: { from, to },
    currency: "TZS",
    income: { totalApprovedTzs, byCategory },
    pending: { count: pending.count, amountTzs: pending.amountTzs },
    members: {
      total: members.total,
      active: members.active || 0,
      inactive: members.inactive || 0,
      moved: members.moved || 0,
      unknown: members.unknown || 0,
      activeRule: "Hali ya kila mshirika husasishwa na mchungaji; mahudhurio huhifadhiwa kama idadi ya waliohudhuria."
    },
    attendance90Days: attendance
  });
}

function monthKeys(count) {
  const [year, month] = dateToday().slice(0, 7).split("-").map(Number);
  const currentMonth = new Date(Date.UTC(year, month - 1, 1));
  return Array.from({ length: count }, (_, index) => {
    const month = new Date(currentMonth);
    month.setUTCMonth(currentMonth.getUTCMonth() - count + index);
    return month.toISOString().slice(0, 7);
  });
}

function linearForecast(values, monthsAhead = 3) {
  const count = values.length;
  const meanX = (count - 1) / 2;
  const meanY = values.reduce((sum, value) => sum + value, 0) / count;
  const numerator = values.reduce((sum, value, index) => sum + (index - meanX) * (value - meanY), 0);
  const denominator = values.reduce((sum, _, index) => sum + (index - meanX) ** 2, 0);
  const slope = denominator === 0 ? 0 : numerator / denominator;
  const intercept = meanY - slope * meanX;
  return Array.from({ length: monthsAhead }, (_, index) =>
    Math.max(0, Math.round(intercept + slope * (count + index)))
  );
}

async function forecast(env, user) {
  requireRole(user, "pastor", "secretary");
  const months = monthKeys(6);
  const firstMonth = months[0];
  const endMonth = `${dateToday().slice(0, 7)}-01`;
  const [incomeRows, attendanceRows] = await Promise.all([
    env.DB.prepare(`
      SELECT substr(income_date, 1, 7) AS month, category, SUM(amount_tzs) AS amountTzs
      FROM income_entries
      WHERE status = 'approved' AND income_date >= ? AND income_date < ?
      GROUP BY month, category
    `).bind(`${firstMonth}-01`, endMonth).all(),
    env.DB.prepare(`
      SELECT substr(meeting_date, 1, 7) AS month, SUM(attendance_count) AS attendees
      FROM meetings
      WHERE meeting_date >= ? AND meeting_date < ?
      GROUP BY month
    `).bind(`${firstMonth}-01`, endMonth).all()
  ]);

  const categoryLabels = {
    thanksgiving: "Sadaka ya shukrani",
    zaka: "Zaka",
    tithe: "Fungu la kumi",
    development: "Sadaka ya maendeleo"
  };
  const incomeHistory = Object.fromEntries(INCOME_CATEGORIES.map((category) => [
    category,
    months.map((month) => incomeRows.results.find((row) => row.month === month && row.category === category)?.amountTzs || 0)
  ]));
  const attendanceHistory = months.map((month) =>
    attendanceRows.results.find((row) => row.month === month)?.attendees || 0
  );
  const monthsWithIncome = months.filter((month) =>
    INCOME_CATEGORIES.some((category) => incomeHistory[category][months.indexOf(month)] > 0)
  ).length;
  const monthsWithAttendance = attendanceHistory.filter((count) => count > 0).length;
  const enoughIncomeData = monthsWithIncome >= 3;
  const enoughAttendanceData = monthsWithAttendance >= 3;
  const incomeForecast = INCOME_CATEGORIES.map((category) => ({
    category,
    label: categoryLabels[category],
    historyTzs: incomeHistory[category],
    next3MonthsTzs: enoughIncomeData ? linearForecast(incomeHistory[category]) : null
  }));
  const attendanceForecast = {
    historyAttendees: attendanceHistory,
    next3Months: enoughAttendanceData ? linearForecast(attendanceHistory) : null
  };

  const recommendations = [];
  const members = await env.DB.prepare(`
    SELECT
      COUNT(CASE WHEN membership_status = 'inactive' THEN 1 END) AS inactive,
      COUNT(CASE WHEN membership_status = 'unknown' THEN 1 END) AS unknown,
      COUNT(CASE WHEN membership_status = 'moved' THEN 1 END) AS moved
    FROM members WHERE archived_at IS NULL
  `).first();
  if (members.inactive > 0) {
    recommendations.push(`Fuatilia washirika ${members.inactive} waliowekwa kuwa si hai.`);
  }
  if (members.unknown > 0) {
    recommendations.push(`Kamilisha taarifa za washirika ${members.unknown} ambao hali zao hazijulikani.`);
  }
  if (members.moved > 0) {
    recommendations.push(`Thibitisha taarifa za washirika ${members.moved} waliohama ili zisasishwe inapohitajika.`);
  }
  if (!enoughIncomeData || !enoughAttendanceData) {
    recommendations.push("Endelea kuingiza taarifa sahihi kila mwezi; makadirio yanahitaji angalau miezi 3 yenye data.");
  }
  if (recommendations.length === 0) {
    recommendations.push("Endelea kufuatilia mwenendo wa mapato na mahudhurio kila mwezi kabla ya kupanga hatua mpya.");
  }

  return json({
    periodMonths: 3,
    method: "Mwenendo wa mstari kutoka miezi 6 iliyokamilika; makadirio si ahadi ya mapato au waliohudhuria.",
    historyMonths: months,
    income: incomeForecast,
    attendance: attendanceForecast,
    recommendations
  });
}

export async function onRequest({ request, env }) {
  try {
    if (!env.DB) throw new HttpError(503, "Database ya mfumo haijaunganishwa.");
    if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) requireSameOrigin(request);

    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean);

    if (path[0] === "setup-status" && path.length === 1) {
      assertMethod(request, "GET");
      return await setupStatus(env);
    }
    if (path[0] === "auth" && path[1] === "bootstrap" && path.length === 2) {
      return await bootstrap(request, env);
    }
    if (path[0] === "auth" && path[1] === "login" && path.length === 2) {
      return await login(request, env);
    }
    if (path[0] === "auth" && path[1] === "logout" && path.length === 2) {
      return await logout(request, env);
    }
    if (path[0] === "auth" && path[1] === "session" && path.length === 2) {
      assertMethod(request, "GET");
      const user = await requireUser(request, env.DB);
      return json({ user: publicUser(user) });
    }

    const user = await requireUser(request, env.DB);
    if (path[0] === "overview" && path.length === 1) {
      assertMethod(request, "GET");
      return await overview(env, user, url);
    }
    if (path[0] === "forecast" && path.length === 1) {
      assertMethod(request, "GET");
      return await forecast(env, user);
    }
    if (path[0] === "members" && path.length === 1) {
      if (request.method === "GET") return await listMembers(env, user);
      return await createMember(request, env, user);
    }
    if (path[0] === "members" && path[1] && path[2] === "status" && path.length === 3) {
      return await updateMemberStatus(request, env, user, path[1]);
    }
    if (path[0] === "meetings" && path.length === 1) {
      if (request.method === "GET") return await listMeetings(env, user);
      return await createMeeting(request, env, user);
    }
    if (path[0] === "income" && path.length === 1) {
      if (request.method === "GET") return await listIncome(env, user);
      return await createIncome(request, env, user);
    }
    if (path[0] === "income" && path[1] && path[2] === "approve" && path.length === 3) {
      return await approveIncome(request, env, user, path[1]);
    }
    if (path[0] === "income" && path[1] && path[2] === "void" && path.length === 3) {
      return await voidIncome(request, env, user, path[1]);
    }
    if (path[0] === "users" && path.length === 1) {
      if (request.method === "GET") return await listStaff(env, user);
      return await createStaffUser(request, env, user);
    }
    if (path[0] === "users" && path[1] && path[2] === "status" && path.length === 3) {
      return await updateStaffStatus(request, env, user, path[1]);
    }
    throw new HttpError(404, "Ukurasa au huduma haipatikani.");
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error("Church administration API failed:", error);
    return json({ error: "Hitilafu imetokea. Jaribu tena au wasiliana na msimamizi." }, 500);
  }
}

