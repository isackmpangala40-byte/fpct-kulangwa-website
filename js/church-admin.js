const categoryLabels = {
  thanksgiving: "Sadaka ya shukrani",
  zaka: "Zaka",
  tithe: "Fungu la kumi",
  development: "Sadaka ya maendeleo"
};
const roleLabels = { pastor: "Mchungaji", secretary: "Katibu", deacon: "Shemasi" };
const memberStatusLabels = {
  active: "Hai",
  inactive: "Si hai",
  moved: "Amehama",
  unknown: "Hana taarifa"
};
const $ = (selector) => document.querySelector(selector);

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`/api/${path}`, {
    credentials: "same-origin",
    ...options,
    headers
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new ApiError("Jibu la seva halijasomeka. Jaribu tena.", response.status);
  }
  if (!response.ok) throw new ApiError(data.error || "Ombi halikukamilika.", response.status);
  return data;
}

function showMessage(element, message, success = false) {
  element.textContent = message;
  element.classList.toggle("is-success", success);
}

function submitSafely(form, message, action) {
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  Promise.resolve()
    .then(action)
    .catch((error) => showMessage(message, error.message))
    .finally(() => {
      button.disabled = false;
    });
}

function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function postOptions(body) {
  return { method: "POST", body: JSON.stringify(body) };
}

function formatTzs(value) {
  const amount = new Intl.NumberFormat("sw-TZ", { maximumFractionDigits: 0 }).format(Number(value) || 0);
  return `${amount} TZS`;
}

function churchDate() {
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

function addCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = value;
  row.appendChild(cell);
  return cell;
}

function renderMembers(members, canManage) {
  const body = $("#memberList");
  body.replaceChildren();
  if (!members.length) {
    const row = document.createElement("tr");
    addCell(row, "Hakuna washirika waliohifadhiwa bado.");
    body.appendChild(row);
    return;
  }
  members.forEach((member) => {
    const row = document.createElement("tr");
    addCell(row, member.fullName);
    addCell(row, member.phone || "—");
    const statusCell = document.createElement("td");
    if (canManage) {
      const select = document.createElement("select");
      select.dataset.memberStatus = member.id;
      select.setAttribute("aria-label", `Hali ya ${member.fullName}`);
      Object.entries(memberStatusLabels).forEach(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        select.appendChild(option);
      });
      select.value = member.status;
      statusCell.appendChild(select);
    } else {
      const status = document.createElement("span");
      status.className = `admin-status${member.status === "active" ? " is-active" : ""}`;
      status.textContent = memberStatusLabels[member.status] || member.status;
      statusCell.appendChild(status);
    }
    row.appendChild(statusCell);
    const actionCell = document.createElement("td");
    if (canManage) {
      const saveStatus = document.createElement("button");
      saveStatus.className = "admin-inline-button";
      saveStatus.type = "button";
      saveStatus.dataset.updateMemberStatus = member.id;
      saveStatus.textContent = "Hifadhi";
      actionCell.appendChild(saveStatus);
    } else {
      actionCell.textContent = "—";
    }
    row.appendChild(actionCell);
    body.appendChild(row);
  });
}

function renderMeetings(meetings) {
  const body = $("#meetingList");
  body.replaceChildren();
  if (!meetings.length) {
    const row = document.createElement("tr");
    addCell(row, "Bado hakuna ibada zilizohifadhiwa.");
    body.appendChild(row);
    return;
  }
  meetings.forEach((meeting) => {
    const row = document.createElement("tr");
    addCell(row, meeting.meetingDate);
    addCell(row, meeting.title);
    addCell(row, String(meeting.attendanceCount));
    body.appendChild(row);
  });
}

function renderStaff(users) {
  const body = $("#staffList");
  body.replaceChildren();
  if (!users.length) {
    const row = document.createElement("tr");
    addCell(row, "Hakuna akaunti za watumishi bado.");
    body.appendChild(row);
    return;
  }
  users.forEach((user) => {
    const row = document.createElement("tr");
    addCell(row, user.fullName);
    addCell(row, user.phone || "—");
    addCell(row, roleLabels[user.role] || user.role);
    const isActive = Boolean(user.isActive);
    const statusCell = document.createElement("td");
    const status = document.createElement("span");
    status.className = `admin-status${isActive ? " is-active" : ""}`;
    status.textContent = isActive ? "Hai" : "Imesimamishwa";
    statusCell.appendChild(status);
    row.appendChild(statusCell);
    const actionCell = document.createElement("td");
    const toggle = document.createElement("button");
    toggle.className = "admin-inline-button";
    toggle.type = "button";
    toggle.dataset.staffStatus = user.id;
    toggle.dataset.nextActive = String(!isActive);
    toggle.textContent = isActive ? "Simamisha" : "Washa";
    actionCell.appendChild(toggle);
    row.appendChild(actionCell);
    body.appendChild(row);
  });
}

function renderIncome(entries, isPastor) {
  const body = $("#incomeList");
  body.replaceChildren();
  if (!entries.length) {
    const row = document.createElement("tr");
    addCell(row, "Bado hakuna taarifa za mapato.");
    body.appendChild(row);
    return;
  }
  entries.forEach((entry) => {
    const row = document.createElement("tr");
    addCell(row, entry.incomeDate);
    addCell(row, categoryLabels[entry.category] || entry.category);
    addCell(row, formatTzs(entry.amountTzs));
    addCell(row, entry.enteredByName);
    const statusCell = document.createElement("td");
    if (isPastor && entry.status === "pending") {
      const approve = document.createElement("button");
      approve.className = "admin-inline-button";
      approve.type = "button";
      approve.dataset.approveIncome = entry.id;
      approve.textContent = "Idhinisha";
      statusCell.appendChild(approve);
      statusCell.append(" ");
      const voidButton = document.createElement("button");
      voidButton.className = "admin-inline-button";
      voidButton.type = "button";
      voidButton.dataset.voidIncome = entry.id;
      voidButton.textContent = "Ondoa";
      statusCell.appendChild(voidButton);
    } else if (isPastor && entry.status === "approved") {
      const voidButton = document.createElement("button");
      voidButton.className = "admin-inline-button";
      voidButton.type = "button";
      voidButton.dataset.voidIncome = entry.id;
      voidButton.textContent = "Ondoa";
      statusCell.appendChild(voidButton);
    } else {
      const status = document.createElement("span");
      status.className = `admin-status${entry.status === "approved" ? " is-active" : ""}`;
      status.textContent = entry.status === "approved" ? "Imeidhinishwa" : entry.status === "voided" ? "Imeondolewa" : "Inasubiri";
      if (entry.reviewNote) status.title = entry.reviewNote;
      statusCell.appendChild(status);
    }
    row.appendChild(statusCell);
    body.appendChild(row);
  });
}

function renderOverview(report) {
  $("#approvedTotal").textContent = formatTzs(report.income.totalApprovedTzs);
  $("#activeMembers").textContent = String(report.members.active);
  $("#inactiveMembers").textContent = String(report.members.inactive);
  $("#pendingTotal").textContent = formatTzs(report.pending.amountTzs);
  $("#pendingCount").textContent = `${report.pending.count} taarifa zinazosubiri`;
  $("#incomeChartPeriod").textContent = `${report.period.from} — ${report.period.to}`;
  $("#incomeDonutTotal").textContent = new Intl.NumberFormat("sw-TZ", {
    notation: "compact",
    maximumFractionDigits: 1
  }).format(report.income.totalApprovedTzs);

  const tbody = $("#incomeSummary");
  tbody.replaceChildren();
  const legend = $("#incomeLegend");
  legend.replaceChildren();
  const categories = Object.entries(categoryLabels).map(([category, label]) => {
    const summary = report.income.byCategory[category] || { amountTzs: 0, entries: 0 };
    return { category, label, amount: Number(summary.amountTzs) || 0, entries: Number(summary.entries) || 0 };
  });
  const total = categories.reduce((sum, item) => sum + item.amount, 0);
  let chartOffset = 0;
  categories.forEach((item) => {
    const share = total ? (item.amount / total) * 100 : 0;
    const segment = document.querySelector(`.admin-donut-segment[data-category="${item.category}"]`);
    segment.setAttribute("stroke-dasharray", `${share} ${100 - share}`);
    segment.setAttribute("stroke-dashoffset", String(-chartOffset));
    chartOffset += share;

    const legendItem = document.createElement("li");
    const swatch = document.createElement("span");
    swatch.className = `admin-legend-swatch segment-${item.category}`;
    swatch.setAttribute("aria-hidden", "true");
    const detail = document.createElement("span");
    detail.className = "admin-legend-detail";
    const name = document.createElement("strong");
    name.textContent = item.label;
    const amount = document.createElement("small");
    amount.textContent = `${formatTzs(item.amount)} · ${Math.round(share)}%`;
    detail.append(name, amount);
    legendItem.append(swatch, detail);
    legend.appendChild(legendItem);

    const row = document.createElement("tr");
    addCell(row, item.label);
    addCell(row, formatTzs(item.amount));
    addCell(row, String(item.entries));
    tbody.appendChild(row);
  });

  const leadingCategory = categories.reduce((largest, item) =>
    item.amount > largest.amount ? item : largest, categories[0]);
  const reportInsight = $("#reportInsight");
  if (!total) {
    reportInsight.textContent = "Hakuna mapato yaliyoidhinishwa kwenye kipindi hiki. Endelea kurekodi taarifa ili kuona mwenendo.";
  } else if (report.pending.count) {
    reportInsight.textContent = `${formatTzs(report.pending.amountTzs)} kutoka taarifa ${report.pending.count} zinasubiri idhini ya mchungaji.`;
  } else {
    reportInsight.textContent = `${leadingCategory.label} ndiyo sehemu kubwa zaidi ya mapato yaliyoidhinishwa kwenye kipindi hiki.`;
  }
}

function renderForecast(data) {
  $("#forecastMethod").textContent = data.method;
  const body = $("#incomeForecast");
  body.replaceChildren();
  data.income.forEach((item) => {
    const row = document.createElement("tr");
    addCell(row, item.label);
    if (!item.next3MonthsTzs) {
      addCell(row, "Data haitoshi");
      addCell(row, "Data haitoshi");
      addCell(row, "Data haitoshi");
    } else {
      item.next3MonthsTzs.forEach((amount) => addCell(row, formatTzs(amount)));
    }
    body.appendChild(row);
  });

  const attendance = data.attendance.next3Months;
  $("#attendanceForecast").textContent = attendance
    ? `Makadirio ya jumla ya mahudhurio kwa mwezi (idadi za ibada zikijumlishwa): ${attendance.join(", ")}.`
    : "Makadirio ya mahudhurio hayapatikani bado; ingiza taarifa za angalau miezi 3.";
  const recommendations = $("#recommendations");
  recommendations.replaceChildren();
  data.recommendations.forEach((text) => {
    const item = document.createElement("li");
    item.textContent = text;
    recommendations.appendChild(item);
  });
}

let currentUser = null;

async function refreshData() {
  const isPastor = currentUser.role === "pastor";
  const canViewChurchData = isPastor || currentUser.role === "secretary";
  const requests = [api("meetings"), api("income")];
  if (canViewChurchData) requests.push(api("members"));
  const [meetingsResult, incomeResult, membersResult] = await Promise.all(requests);
  renderMeetings(meetingsResult.meetings);
  renderIncome(incomeResult.entries, isPastor);
  if (canViewChurchData) {
    renderMembers(membersResult.members, isPastor);
    const reportQuery = new URLSearchParams({
      from: $("#reportFrom").value,
      to: $("#reportTo").value
    });
    const reportRequests = [api(`overview?${reportQuery.toString()}`), api("forecast")];
    if (isPastor) reportRequests.push(api("users"));
    const [report, forecast, staff] = await Promise.all(reportRequests);
    renderOverview(report);
    renderForecast(forecast);
    if (isPastor) renderStaff(staff.users);
  }
}

async function enterApp(user) {
  currentUser = user;
  $("#adminIntro").hidden = true;
  $("#authPanel").hidden = true;
  $("#appPanel").hidden = false;
  $("#currentUserName").textContent = user.fullName;
  $("#currentUserRole").textContent = roleLabels[user.role] || user.role;
  $("#welcomeName").textContent = user.fullName.split(/\s+/)[0];
  $("#welcomeRole").textContent = roleLabels[user.role] || user.role;
  $("#adminCurrentDate").textContent = new Intl.DateTimeFormat("sw-TZ", {
    timeZone: "Africa/Dar_es_Salaam",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(new Date());
  const isPastor = user.role === "pastor";
  const canViewChurchData = isPastor || user.role === "secretary";
  $("#pastorOverview").hidden = !canViewChurchData;
  $("#forecastPanel").hidden = !canViewChurchData;
  $("#memberAdminPanel").hidden = !canViewChurchData;
  $("#memberForm").hidden = !isPastor;
  $("#memberPanelTitle").textContent = isPastor ? "Simamia washirika" : "Orodha ya washirika";
  $("#incomeReviewPanel").hidden = false;
  $("#staffAdminPanel").hidden = !isPastor;
  $("#navOverview").hidden = !canViewChurchData;
  $("#navMembers").hidden = !canViewChurchData;
  $("#navStaff").hidden = !isPastor;
  $("#navIncomeReviewLabel").textContent = isPastor
    ? "Uthibitisho"
    : user.role === "deacon" ? "Zangu" : "Mapato";
  $("#incomeListTitle").textContent = user.role === "deacon"
    ? "Mapato niliyowasilisha"
    : "Taarifa za mapato";
  $("#incomeReviewKicker").textContent = isPastor
    ? "UTHIBITISHO"
    : user.role === "deacon" ? "TAARIFA ZANGU" : "MAPATO";
  $("#incomeListDescription").textContent = isPastor
    ? "Kagua, idhinisha au ondoa taarifa za mapato."
    : user.role === "deacon"
      ? "Unaona kiasi na hali ya taarifa ulizowasilisha wewe pekee."
      : "Unaona taarifa zote za mapato; idhini ya mwisho ni ya mchungaji.";
  try {
    await refreshData();
    showMessage($("#appMessage"), "");
  } catch (error) {
    showMessage($("#appMessage"), error.message);
  }
}

function handleLogin(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = $("#loginMessage");
  showMessage(message, "");
  submitSafely(form, message, async () => {
    const result = await api("auth/login", postOptions(formValues(form)));
    form.reset();
    await enterApp(result.user);
  });
}

function handleBootstrap(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = $("#bootstrapMessage");
  showMessage(message, "");
  submitSafely(form, message, async () => {
    const result = await api("auth/bootstrap", postOptions(formValues(form)));
    form.reset();
    await enterApp(result.user);
  });
}

function handleIncomeSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = $("#incomeMessage");
  const values = formValues(form);
  showMessage(message, "");
  submitSafely(form, message, async () => {
    await api("income", postOptions({
      incomeDate: values.incomeDate,
      category: values.category,
      amountTzs: Number(values.amountTzs),
      note: values.note
    }));
    form.reset();
    $("#incomeDate").value = churchDate();
    showMessage(message, "Taarifa imetumwa kusubiri idhini ya mchungaji.", true);
    await refreshData();
  });
}

function handleMeetingSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = $("#meetingMessage");
  showMessage(message, "");
  submitSafely(form, message, async () => {
    const values = formValues(form);
    values.attendanceCount = Number(values.attendanceCount);
    await api("meetings", postOptions(values));
    form.reset();
    $("#meetingDate").value = churchDate();
    showMessage(message, "Mahudhurio ya ibada yamehifadhiwa.", true);
    await refreshData();
  });
}

function handleMemberSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = $("#memberMessage");
  showMessage(message, "");
  submitSafely(form, message, async () => {
    await api("members", postOptions(formValues(form)));
    form.reset();
    showMessage(message, "Mshirika amehifadhiwa; rekodi yake itatumika tena hata akirudi baada ya muda.", true);
    await refreshData();
  });
}

function handleStaffSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = $("#staffMessage");
  showMessage(message, "");
  submitSafely(form, message, async () => {
    await api("users", postOptions(formValues(form)));
    form.reset();
    showMessage(message, "Akaunti imetengenezwa. Mtumishi aingie kwa cheo, namba hii ya simu na PIN yake.", true);
    await refreshData();
  });
}

async function initialize() {
  const today = churchDate();
  $("#incomeDate").value = today;
  $("#meetingDate").value = today;
  $("#reportFrom").value = `${today.slice(0, 7)}-01`;
  $("#reportTo").value = today;
  $("#loginForm").addEventListener("submit", handleLogin);
  $("#bootstrapForm").addEventListener("submit", handleBootstrap);
  $("#incomeForm").addEventListener("submit", handleIncomeSubmit);
  $("#meetingForm").addEventListener("submit", handleMeetingSubmit);
  $("#memberForm").addEventListener("submit", handleMemberSubmit);
  $("#staffForm").addEventListener("submit", handleStaffSubmit);

  $("#logoutButton").addEventListener("click", async () => {
    try {
      await api("auth/logout", { method: "POST", body: "{}" });
      window.location.reload();
    } catch (error) {
      showMessage($("#appMessage"), error.message);
    }
  });
  $("#reportPeriodForm").addEventListener("submit", (event) => {
    event.preventDefault();
    if ($("#reportFrom").value > $("#reportTo").value) {
      showMessage($("#appMessage"), "Tarehe ya kuanzia haiwezi kuwa baada ya tarehe ya mwisho.");
      return;
    }
    refreshData().catch((error) => showMessage($("#appMessage"), error.message));
  });
  $("#incomeList").addEventListener("click", async (event) => {
    const approveButton = event.target.closest("[data-approve-income]");
    if (approveButton) {
      approveButton.disabled = true;
      try {
        await api(`income/${encodeURIComponent(approveButton.dataset.approveIncome)}/approve`, {
          method: "POST",
          body: "{}"
        });
        showMessage($("#appMessage"), "Mapato yameidhinishwa na yatajumlishwa kwenye ripoti.", true);
        await refreshData();
      } catch (error) {
        approveButton.disabled = false;
        showMessage($("#appMessage"), error.message);
      }
      return;
    }
    const voidButton = event.target.closest("[data-void-income]");
    if (!voidButton) return;
    const reason = window.prompt("Andika sababu ya kuondoa taarifa hii kwenye hesabu:");
    if (reason === null) return;
    if (!reason.trim()) {
      showMessage($("#appMessage"), "Sababu inahitajika ili kuondoa taarifa ya mapato.");
      return;
    }
    voidButton.disabled = true;
    try {
      await api(`income/${encodeURIComponent(voidButton.dataset.voidIncome)}/void`, {
        method: "POST",
        body: JSON.stringify({ reason })
      });
      showMessage($("#appMessage"), "Taarifa imeondolewa kwenye hesabu na sababu imehifadhiwa.", true);
      await refreshData();
    } catch (error) {
      voidButton.disabled = false;
      showMessage($("#appMessage"), error.message);
    }
  });
  $("#memberList").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-update-member-status]");
    if (!button) return;
    const select = button.closest("tr").querySelector("[data-member-status]");
    button.disabled = true;
    try {
      await api(`members/${encodeURIComponent(button.dataset.updateMemberStatus)}/status`, postOptions({
        status: select.value
      }));
      showMessage($("#appMessage"), `Hali ya mshirika imesasishwa kuwa ${memberStatusLabels[select.value]}.`, true);
      await refreshData();
    } catch (error) {
      button.disabled = false;
      showMessage($("#appMessage"), error.message);
    }
  });
  $("#staffList").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-staff-status]");
    if (!button) return;
    button.disabled = true;
    try {
      await api(`users/${encodeURIComponent(button.dataset.staffStatus)}/status`, postOptions({
        isActive: button.dataset.nextActive === "true"
      }));
      showMessage($("#appMessage"), button.dataset.nextActive === "true"
        ? "Akaunti ya mtumishi imewashwa."
        : "Akaunti imesimamishwa na sessions zake zimefungwa.", true);
      await refreshData();
    } catch (error) {
      button.disabled = false;
      showMessage($("#appMessage"), error.message);
    }
  });

  try {
    const setup = await api("setup-status");
    if (setup.needsBootstrap) {
      $("#loginPanel").hidden = true;
      $("#bootstrapPanel").hidden = false;
      return;
    }
    try {
      const session = await api("auth/session");
      await enterApp(session.user);
    } catch (error) {
      if (error.status !== 401) showMessage($("#loginMessage"), error.message);
    }
  } catch (error) {
    showMessage($("#loginMessage"), `Mfumo haujapatikana: ${error.message}`);
  }
}

document.addEventListener("DOMContentLoaded", initialize, { once: true });

