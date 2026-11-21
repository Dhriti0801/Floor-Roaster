"use strict";

/* ---------- Constants ---------- */
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SHIFTS = {
  Morning: { hours: 4, time: "8am–12pm" },
  Lunch: { hours: 4, time: "12pm–4pm" },
  Dinner: { hours: 6, time: "5pm–11pm" }
};
const ROLES = ["Head Bartender", "Captain", "Server", "Line Cook", "Dishwasher"];
const MAX_HOURS = 30;
const NAME_RULE = /^[A-Za-z][A-Za-z .'-]{1,29}$/;

// Staff needed in a slot: Fri/Sat dinner is the busiest, weekday lunch is slow
function needed(day, shift) {
  if (shift === "Dinner") return day === 4 || day === 5 ? 8 : 5;
  if (shift === "Lunch") return day >= 5 ? 4 : 3;
  return 2;
}

/* ---------- Helpers ---------- */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tagClass = (role) => role.toLowerCase().replace(/\s+/g, "-");
const uid = (p) => p + Date.now().toString(36) + Math.floor(Math.random() * 1000);
const person = (id) => state.staff.find((s) => s.id === id);
const slotName = (a) => DAYS[a.day] + " " + a.shift;

function sectionFor(role, chosen) {
  if (role === "Head Bartender") return "Bar";
  if (role === "Line Cook" || role === "Dishwasher") return "Kitchen";
  return chosen; // Captain and Server pick A or B
}

/* ---------- State (saved in localStorage) ---------- */
function seed() {
  const names = [
    ["Maya Kapoor", "Captain"], ["Arjun Sethi", "Head Bartender"], ["Riya Sharma", "Server"],
    ["Karan Gill", "Server"], ["Simran Kaur", "Server"], ["Dev Malhotra", "Server"],
    ["Neha Bansal", "Line Cook"], ["Aman Rana", "Line Cook"], ["Gurpreet Singh", "Dishwasher"], ["Tanya Arora", "Server"]
  ];
  const staff = names.map((n, i) => ({ id: "s" + (i + 1), name: n[0], role: n[1] }));
  const assign = [];
  const add = (sid, day, shift, sec) => assign.push({ id: "a" + (assign.length + 1), staffId: sid, day, shift, section: sec });
  add("s1", 4, "Dinner", "A"); add("s2", 4, "Dinner", "Bar"); add("s3", 4, "Dinner", "A");
  add("s4", 4, "Dinner", "B"); add("s7", 4, "Dinner", "Kitchen"); add("s9", 4, "Dinner", "Kitchen");
  add("s1", 0, "Lunch", "A"); add("s3", 0, "Lunch", "B"); add("s8", 0, "Lunch", "Kitchen");
  add("s5", 5, "Dinner", "B"); add("s6", 5, "Dinner", "A"); add("s2", 5, "Dinner", "Bar");
  return { staff, assign, swaps: [] };
}
function load() {
  try { return JSON.parse(localStorage.getItem("roster-v1")) || seed(); } catch (e) { return seed(); }
}
function save() {
  try { localStorage.setItem("roster-v1", JSON.stringify(state)); } catch (e) { /* storage blocked */ }
}
let state = load();

function say(text, type) {
  const m = $("msg");
  m.textContent = text;
  m.className = "msg " + (type || "ok");
}
function hoursOf(sid) {
  return state.assign.filter((a) => a.staffId === sid).reduce((t, a) => t + SHIFTS[a.shift].hours, 0);
}

/* ---------- Dropdowns ---------- */
function opts(list, valueFn, textFn) {
  return list.map((x, i) => `<option value="${esc(valueFn(x, i))}">${esc(textFn(x, i))}</option>`).join("");
}
function fillSelects() {
  const staffOpts = opts(state.staff, (s) => s.id, (s) => `${s.name} (${s.role})`);
  const keep = { a: $("aStaff").value, w: $("wStaff").value };
  $("aStaff").innerHTML = staffOpts;
  $("wStaff").innerHTML = staffOpts;
  if (person(keep.a)) $("aStaff").value = keep.a;
  if (person(keep.w)) $("wStaff").value = keep.w;
  const dayOpts = opts(DAYS, (d, i) => i, (d) => d);
  const shiftOpts = opts(Object.keys(SHIFTS), (s) => s, (s) => s);
  if (!$("aDay").options.length) {
    $("aDay").innerHTML = dayOpts; $("mDay").innerHTML = dayOpts;
    $("aShift").innerHTML = shiftOpts; $("mShift").innerHTML = shiftOpts;
    $("sRole").innerHTML = opts(ROLES, (r) => r, (r) => r);
  }
  updateSectionField();
  fillSwapChoices();
}
function updateSectionField() {
  const p = person($("aStaff").value);
  $("secWrap").hidden = !(p && (p.role === "Captain" || p.role === "Server"));
}
function fillSwapChoices() {
  const sid = $("wStaff").value;
  const mine = state.assign.filter((a) => a.staffId === sid);
  $("wShift").innerHTML = mine.length ? opts(mine, (a) => a.id, (a) => `${slotName(a)} (${SHIFTS[a.shift].time})`) : '<option value="">No shifts assigned</option>';
  const peers = state.staff.filter((s) => s.id !== sid);
  $("wPeer").innerHTML = opts(peers, (s) => s.id, (s) => `${s.name} (${s.role})`);
}

/* ---------- Renderers ---------- */
function renderRoster() {
  let h = '<thead><tr><th scope="col">Shift</th>' + DAYS.map((d) => `<th scope="col">${d}</th>`).join("") + "</tr></thead><tbody>";
  for (const shift in SHIFTS) {
    h += `<tr><th scope="row">${shift}<small>${SHIFTS[shift].time}</small></th>`;
    DAYS.forEach((d, i) => {
      const list = state.assign.filter((a) => a.day === i && a.shift === shift);
      const need = needed(i, shift);
      const low = list.length < need;
      h += `<td class="${low ? "short" : "full"}"><div class="count">${list.length}/${need}${low ? " – understaffed" : " – covered"}</div>`;
      h += list.map((a) => {
        const p = person(a.staffId);
        return `<span class="chip ${tagClass(p.role)}">${esc(p.name.split(" ")[0])} · ${esc(a.section)}<button type="button" data-del="${a.id}" aria-label="Remove ${esc(p.name)} from ${slotName(a)}">×</button></span>`;
      }).join("");
      h += "</td>";
    });
    h += "</tr>";
  }
  $("roster").innerHTML = h + "</tbody>";
}

function renderMatrix() {
  const day = Number($("mDay").value), shift = $("mShift").value;
  const list = state.assign.filter((a) => a.day === day && a.shift === shift);
  const cols = [["A", "Section A: Booths"], ["B", "Section B: Patio"], ["Bar", "Bar"], ["Kitchen", "Kitchen"]];
  $("matrix").innerHTML = cols.map(([key, title]) => {
    const people = list.filter((a) => a.section === key);
    const items = people.length
      ? people.map((a) => { const p = person(a.staffId); return `<li>${esc(p.name)} <span class="tag ${tagClass(p.role)}">${esc(p.role)}</span></li>`; }).join("")
      : '<li class="empty">Nobody assigned</li>';
    return `<div class="col"><h3>${title}</h3><ul>${items}</ul></div>`;
  }).join("");
}

function renderHours() {
  let h = '<thead><tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col">Shifts</th><th scope="col">Hours</th><th scope="col">Load</th></tr></thead><tbody>';
  state.staff.forEach((s) => {
    const hrs = hoursOf(s.id);
    const count = state.assign.filter((a) => a.staffId === s.id).length;
    const pct = Math.min(100, Math.round((hrs / MAX_HOURS) * 100));
    h += `<tr><td>${esc(s.name)}</td><td><span class="tag ${tagClass(s.role)}">${esc(s.role)}</span></td><td>${count}</td>`;
    h += `<td>${hrs}h${hrs > MAX_HOURS ? " – over limit" : ""}</td><td><div class="bar" role="img" aria-label="${hrs} of ${MAX_HOURS} hours"><span class="${hrs > MAX_HOURS ? "over" : ""}" style="width:${pct}%"></span></div></td></tr>`;
  });
  $("hours").innerHTML = h + "</tbody>";
}

function renderSwaps() {
  if (!state.swaps.length) { $("swaps").innerHTML = '<li>No swap requests yet. Pick a shift above to ask a peer to cover.</li>'; return; }
  $("swaps").innerHTML = state.swaps.map((w) => {
    const a = state.assign.find((x) => x.id === w.assignId);
    const from = person(w.fromId), to = person(w.toId);
    const note = w.note ? ` – "${esc(w.note)}"` : "";
    const btns = w.status === "pending"
      ? `<div class="actions"><button type="button" data-approve="${w.id}">Approve</button><button type="button" class="ghost" data-reject="${w.id}">Reject</button></div>` : "";
    return `<li><span>${esc(from.name)} asks ${esc(to.name)} to cover ${a ? slotName(a) : "a removed shift"}${note}</span><span class="status ${w.status}">${w.status}</span>${btns}</li>`;
  }).join("");
}

function renderAll() { fillSelects(); renderRoster(); renderMatrix(); renderHours(); renderSwaps(); save(); }

/* ---------- Events ---------- */
$("aStaff").addEventListener("change", updateSectionField);
$("wStaff").addEventListener("change", fillSwapChoices);
$("mDay").addEventListener("change", renderMatrix);
$("mShift").addEventListener("change", renderMatrix);

$("assignForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const sid = $("aStaff").value, day = Number($("aDay").value), shift = $("aShift").value;
  const p = person(sid);
  if (state.assign.some((a) => a.staffId === sid && a.day === day && a.shift === shift)) {
    return say(`${p.name} is already on ${DAYS[day]} ${shift}.`, "err");
  }
  const total = hoursOf(sid) + SHIFTS[shift].hours;
  state.assign.push({ id: uid("a"), staffId: sid, day, shift, section: sectionFor(p.role, $("aSection").value) });
  renderAll();
  say(total > MAX_HOURS ? `Assigned, but ${p.name} now has ${total}h this week (limit ${MAX_HOURS}h).` : `${p.name} assigned to ${DAYS[day]} ${shift}.`, total > MAX_HOURS ? "err" : "ok");
});

$("roster").addEventListener("click", (e) => {
  const id = e.target.dataset.del;
  if (!id) return;
  state.assign = state.assign.filter((a) => a.id !== id);
  state.swaps = state.swaps.filter((w) => w.assignId !== id);
  renderAll();
  say("Shift removed.");
});

$("staffForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("sName").value.trim();
  if (!NAME_RULE.test(name)) {
    $("sName").classList.add("bad");
    return say("Enter a name of 2–30 letters (spaces, dots, hyphens allowed).", "err");
  }
  if (state.staff.some((s) => s.name.toLowerCase() === name.toLowerCase())) return say("That staff member already exists.", "err");
  $("sName").classList.remove("bad");
  state.staff.push({ id: uid("s"), name, role: $("sRole").value });
  $("sName").value = "";
  renderAll();
  say(`${name} added to the team.`);
});

$("swapForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const assignId = $("wShift").value, toId = $("wPeer").value;
  if (!assignId) return say("This person has no shifts to swap.", "err");
  if (state.swaps.some((w) => w.assignId === assignId && w.status === "pending")) return say("A swap request for this shift is already pending.", "err");
  state.swaps.unshift({ id: uid("w"), assignId, fromId: $("wStaff").value, toId, note: $("wNote").value.trim(), status: "pending" });
  $("wNote").value = "";
  renderAll();
  say("Swap request sent. A manager can now approve or reject it.");
});

$("swaps").addEventListener("click", (e) => {
  const approveId = e.target.dataset.approve, rejectId = e.target.dataset.reject;
  const w = state.swaps.find((x) => x.id === (approveId || rejectId));
  if (!w) return;
  if (rejectId) { w.status = "rejected"; renderAll(); return say("Swap rejected."); }
  const a = state.assign.find((x) => x.id === w.assignId);
  const taker = person(w.toId);
  if (state.assign.some((x) => x.staffId === w.toId && x.day === a.day && x.shift === a.shift)) {
    return say(`${taker.name} already works ${slotName(a)}. Reject this request or pick another peer.`, "err");
  }
  a.staffId = w.toId;
  a.section = sectionFor(taker.role, a.section === "B" ? "B" : "A");
  w.status = "approved";
  renderAll();
  say(`Approved. ${taker.name} now covers ${slotName(a)}.`);
});

$("resetBtn").addEventListener("click", () => {
  if (confirm("Reset everything to the demo data?")) { state = seed(); renderAll(); say("Demo data restored."); }
});

renderAll();
