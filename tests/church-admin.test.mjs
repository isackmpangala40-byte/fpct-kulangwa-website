import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { onRequest } from "../functions/api/[[path]].js";

class TestStatement {
  constructor(database, sql, values = []) {
    this.database = database;
    this.sql = sql;
    this.values = values;
  }

  bind(...values) {
    return new TestStatement(this.database, this.sql, values);
  }

  first() {
    return this.database.prepare(this.sql).get(...this.values) || null;
  }

  all() {
    return { results: this.database.prepare(this.sql).all(...this.values) };
  }

  run() {
    const result = this.database.prepare(this.sql).run(...this.values);
    return { meta: { changes: Number(result.changes) } };
  }
}

class TestD1 {
  constructor() {
    this.database = new DatabaseSync(":memory:");
    this.database.exec("PRAGMA foreign_keys = ON");
    this.database.exec(readFileSync(new URL("../database/schema.sql", import.meta.url), "utf8"));
  }

  prepare(sql) {
    return new TestStatement(this.database, sql);
  }

  batch(statements) {
    this.database.exec("BEGIN");
    try {
      const results = statements.map((statement) => statement.run());
      this.database.exec("COMMIT");
      return results;
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }
}

async function call(env, path, { method = "GET", body, cookie } = {}) {
  const headers = new Headers();
  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
    headers.set("Origin", "https://church.test");
  }
  if (cookie) headers.set("Cookie", cookie);
  const request = new Request(`https://church.test/api/${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const response = await onRequest({ request, env });
  const payload = await response.json();
  return { response, payload };
}

async function createApp() {
  const env = {
    DB: new TestD1(),
    BOOTSTRAP_SECRET: "test-bootstrap-secret-not-a-production-value"
  };
  const pastorResult = await call(env, "auth/bootstrap", {
    method: "POST",
    body: {
      bootstrapSecret: env.BOOTSTRAP_SECRET,
      fullName: "Mchungaji wa Jaribio",
      username: "pastor.test",
      password: "TestPastorPassword!2026",
      pin: "481926"
    }
  });
  assert.equal(pastorResult.response.status, 201);
  const pastorCookie = pastorResult.response.headers.get("set-cookie").split(";")[0];
  const staffResult = await call(env, "users", {
    method: "POST",
    cookie: pastorCookie,
    body: {
      fullName: "Katibu wa Jaribio",
      username: "secretary.test",
      role: "secretary",
      password: "TestSecretaryPassword!2026",
      pin: "275194"
    }
  });
  assert.equal(staffResult.response.status, 201);
  const deaconResult = await call(env, "users", {
    method: "POST",
    cookie: pastorCookie,
    body: {
      fullName: "Shemasi wa Jaribio",
      username: "deacon.test",
      role: "deacon",
      password: "TestDeaconPassword!2026",
      pin: "394827"
    }
  });
  assert.equal(deaconResult.response.status, 201);
  return { env, pastorCookie, staffId: staffResult.payload.id };
}

test("auth, roles, membership status and approved income work together", async () => {
  const { env, pastorCookie, staffId } = await createApp();

  const badLogin = await call(env, "auth/login", {
    method: "POST",
    body: { username: "secretary.test", password: "wrong-password", pin: "275194" }
  });
  assert.equal(badLogin.response.status, 401);

  const login = await call(env, "auth/login", {
    method: "POST",
    body: {
      username: "secretary.test",
      password: "TestSecretaryPassword!2026",
      pin: "275194"
    }
  });
  assert.equal(login.response.status, 200);
  const staffCookie = login.response.headers.get("set-cookie").split(";")[0];
  const secretaryOverview = await call(env, "overview", { cookie: staffCookie });
  assert.equal(secretaryOverview.response.status, 200);
  const secretaryForecast = await call(env, "forecast", { cookie: staffCookie });
  assert.equal(secretaryForecast.response.status, 200);
  assert.equal((await call(env, "members", { cookie: staffCookie })).response.status, 200);

  const deaconLogin = await call(env, "auth/login", {
    method: "POST",
    body: {
      username: "deacon.test",
      password: "TestDeaconPassword!2026",
      pin: "394827"
    }
  });
  assert.equal(deaconLogin.response.status, 200);
  const deaconCookie = deaconLogin.response.headers.get("set-cookie").split(";")[0];
  assert.equal((await call(env, "overview", { cookie: deaconCookie })).response.status, 403);
  assert.equal((await call(env, "forecast", { cookie: deaconCookie })).response.status, 403);
  assert.equal((await call(env, "members", { cookie: deaconCookie })).response.status, 403);

  const today = new Date();
  const meetingWithoutRoster = await call(env, "meetings", {
    method: "POST",
    cookie: staffCookie,
    body: {
      meetingDate: today.toISOString().slice(0, 10),
      title: "Ibada kabla ya orodha",
      attendanceCount: 8
    }
  });
  assert.equal(meetingWithoutRoster.response.status, 201);
  const deaconMeeting = await call(env, "meetings", {
    method: "POST",
    cookie: deaconCookie,
    body: {
      meetingDate: today.toISOString().slice(0, 10),
      title: "Ibada ya shemasi",
      attendanceCount: 6
    }
  });
  assert.equal(deaconMeeting.response.status, 201);
  const deaconMeetings = await call(env, "meetings", { cookie: deaconCookie });
  assert.deepEqual(deaconMeetings.payload.meetings.map((meeting) => meeting.id), [deaconMeeting.payload.id]);
  const unavailableIndividualAttendance = await call(env, `attendance?meetingId=${deaconMeeting.payload.id}`, {
    cookie: deaconCookie
  });
  assert.equal(unavailableIndividualAttendance.response.status, 404);

  const firstMember = await call(env, "members", {
    method: "POST",
    cookie: pastorCookie,
    body: { fullName: "Amina Mushi", status: "inactive" }
  });
  const returningMember = await call(env, "members", {
    method: "POST",
    cookie: pastorCookie,
    body: { fullName: "Juma Peter", status: "unknown" }
  });
  const movedMember = await call(env, "members", {
    method: "POST",
    cookie: pastorCookie,
    body: { fullName: "Neema John", status: "moved" }
  });
  const unknownMember = await call(env, "members", {
    method: "POST",
    cookie: pastorCookie,
    body: { fullName: "Baraka Paulo" }
  });
  assert.equal(firstMember.response.status, 201);
  assert.equal(returningMember.response.status, 201);
  assert.equal(movedMember.response.status, 201);
  assert.equal(unknownMember.response.status, 201);
  const secretaryMembers = await call(env, "members", { cookie: staffCookie });
  assert.equal(secretaryMembers.payload.members.length, 4);
  const forbiddenMemberCreate = await call(env, "members", {
    method: "POST",
    cookie: staffCookie,
    body: { fullName: "Jina lisiloruhusiwa" }
  });
  assert.equal(forbiddenMemberCreate.response.status, 403);

  const meetingIds = [];
  const attendanceCounts = [36, 42, 39];
  for (let index = 0; index < 3; index += 1) {
    const meetingDate = new Date(today.getTime() - index * 7 * 24 * 60 * 60 * 1000)
      .toISOString().slice(0, 10);
    const meeting = await call(env, "meetings", {
      method: "POST",
      cookie: staffCookie,
      body: {
        meetingDate,
        title: `Ibada ya jaribio ${index + 1}`,
        attendanceCount: attendanceCounts[index]
      }
    });
    assert.equal(meeting.response.status, 201);
    assert.equal(meeting.payload.attendanceCount, attendanceCounts[index]);
    meetingIds.push(meeting.payload.id);
  }

  const invalidAttendanceCount = await call(env, "meetings", {
    method: "POST",
    cookie: staffCookie,
    body: {
      meetingDate: today.toISOString().slice(0, 10),
      title: "Ibada yenye idadi batili",
      attendanceCount: 1.5
    }
  });
  assert.equal(invalidAttendanceCount.response.status, 400);

  const forbiddenStatusUpdate = await call(env, `members/${returningMember.payload.id}/status`, {
    method: "POST",
    cookie: staffCookie,
    body: { status: "active" }
  });
  assert.equal(forbiddenStatusUpdate.response.status, 403);

  const statusUpdate = await call(env, `members/${returningMember.payload.id}/status`, {
    method: "POST",
    cookie: pastorCookie,
    body: { status: "active" }
  });
  assert.equal(statusUpdate.response.status, 200);
  const memberList = await call(env, "members", { cookie: staffCookie });
  assert.equal(memberList.payload.members.find((member) => member.id === firstMember.payload.id).status, "inactive");
  assert.equal(memberList.payload.members.find((member) => member.id === returningMember.payload.id).status, "active");
  assert.equal(memberList.payload.members.find((member) => member.id === movedMember.payload.id).status, "moved");
  assert.equal(memberList.payload.members.find((member) => member.id === unknownMember.payload.id).status, "unknown");
  const savedMeetings = await call(env, "meetings", { cookie: staffCookie });
  assert.equal(savedMeetings.payload.meetings.find((meeting) => meeting.id === meetingIds[1]).attendanceCount, 42);
  const attendanceOverview = await call(env, "overview", { cookie: pastorCookie });
  assert.deepEqual(attendanceOverview.payload.attendance90Days, { services: 5, attendees: 131 });
  assert.deepEqual({
    active: attendanceOverview.payload.members.active,
    inactive: attendanceOverview.payload.members.inactive,
    moved: attendanceOverview.payload.members.moved,
    unknown: attendanceOverview.payload.members.unknown
  }, { active: 1, inactive: 1, moved: 1, unknown: 1 });

  const incorrectIncome = await call(env, "income", {
    method: "POST",
    cookie: staffCookie,
    body: {
      incomeDate: today.toISOString().slice(0, 10),
      category: "tithe",
      amountTzs: 5000,
      note: "Jaribio la mapato"
    }
  });
  assert.equal(incorrectIncome.response.status, 201);
  const voidedIncome = await call(env, `income/${incorrectIncome.payload.id}/void`, {
    method: "POST",
    cookie: pastorCookie,
    body: { reason: "Kiasi cha majaribio si sahihi." }
  });
  assert.equal(voidedIncome.response.status, 200);

  const submittedIncome = await call(env, "income", {
    method: "POST",
    cookie: staffCookie,
    body: {
      incomeDate: today.toISOString().slice(0, 10),
      category: "tithe",
      amountTzs: 125000,
      note: "Taarifa sahihi ya majaribio"
    }
  });
  assert.equal(submittedIncome.response.status, 201);

  const deaconIncome = await call(env, "income", {
    method: "POST",
    cookie: deaconCookie,
    body: {
      incomeDate: today.toISOString().slice(0, 10),
      category: "thanksgiving",
      amountTzs: 7000,
      note: "Sadaka iliyowasilishwa na shemasi"
    }
  });
  assert.equal(deaconIncome.response.status, 201);
  const deaconIncomeList = await call(env, "income", { cookie: deaconCookie });
  assert.equal(deaconIncomeList.payload.entries.length, 1);
  assert.equal(deaconIncomeList.payload.entries[0].amountTzs, 7000);
  assert.equal(deaconIncomeList.payload.entries[0].id, deaconIncome.payload.id);
  const secretaryIncomeList = await call(env, "income", { cookie: staffCookie });
  assert.ok(secretaryIncomeList.payload.entries.some((entry) => entry.id === deaconIncome.payload.id));

  const beforeApproval = await call(env, "overview", { cookie: pastorCookie });
  assert.equal(beforeApproval.payload.income.totalApprovedTzs, 0);
  assert.equal(beforeApproval.payload.pending.amountTzs, 132000);

  const approved = await call(env, `income/${submittedIncome.payload.id}/approve`, {
    method: "POST",
    cookie: pastorCookie,
    body: {}
  });
  assert.equal(approved.response.status, 200);
  const afterApproval = await call(env, "overview", { cookie: pastorCookie });
  assert.equal(afterApproval.payload.income.totalApprovedTzs, 125000);
  assert.equal(afterApproval.payload.pending.amountTzs, 7000);
  assert.equal(afterApproval.payload.income.byCategory.tithe.amountTzs, 125000);

  const voidedApprovedIncome = await call(env, `income/${submittedIncome.payload.id}/void`, {
    method: "POST",
    cookie: pastorCookie,
    body: { reason: "Marekebisho ya hesabu ya jaribio." }
  });
  assert.equal(voidedApprovedIncome.response.status, 200);
  const afterVoid = await call(env, "overview", { cookie: pastorCookie });
  assert.equal(afterVoid.payload.income.totalApprovedTzs, 0);

  const forecast = await call(env, "forecast", { cookie: pastorCookie });
  assert.equal(forecast.response.status, 200);
  assert.equal(forecast.payload.periodMonths, 3);

  const deactivated = await call(env, `users/${staffId}/status`, {
    method: "POST",
    cookie: pastorCookie,
    body: { isActive: false }
  });
  assert.equal(deactivated.response.status, 200);
  const revokedSession = await call(env, "auth/session", { cookie: staffCookie });
  assert.equal(revokedSession.response.status, 401);
});

test("bootstrap attempts are rate-limited and oversized JSON is rejected", async () => {
  const env = {
    DB: new TestD1(),
    BOOTSTRAP_SECRET: "test-bootstrap-secret-not-a-production-value"
  };

  for (let attempt = 1; attempt <= 8; attempt += 1) {
    const result = await call(env, "auth/bootstrap", {
      method: "POST",
      body: { bootstrapSecret: "incorrect-secret" }
    });
    assert.equal(result.response.status, attempt === 8 ? 429 : 403);
  }

  const oversizedLogin = await call(env, "auth/login", {
    method: "POST",
    body: {
      username: "pastor.test",
      password: "x".repeat(17000),
      pin: "481926"
    }
  });
  assert.equal(oversizedLogin.response.status, 413);
});
