const $ = (id) => document.getElementById(id),
  value = (id) => $(id).value;
let token,
  run,
  revision = 0;
async function api(path, body) {
  const r = await fetch("/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "X-Session": token || "",
      "X-Demo": "local",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const obj = await r.json();
  if (!r.ok)
    throw Error(
      typeof obj.detail === "string"
        ? obj.detail
        : "Check the fields and limits.",
    );
  return obj;
}
function stale() {
  revision++;
  run = null;
  $("review").hidden = true;
  $("cards").innerHTML = "";
  $("hero").textContent =
    "Awaiting a verified comparison. Target finish • day 55";
  $("status").textContent = "";
  $("report").hidden = true;
}
async function login() {
  token = "";
  $("history").textContent = "";
  $("report").hidden = true;
  $("report").textContent = "";
  const session = await api("session/" + value("role"));
  if (session.restricted) {
    const prompt = document.createElement("dialog");
    prompt.innerHTML =
      '<form method="dialog"><label>Local role key<input autocomplete="off" type="password" required></label><button>Connect</button></form>';
    document.body.append(prompt);
    prompt.showModal();
    await new Promise((resolve) => (prompt.onclose = resolve));
    token = prompt.querySelector("input").value;
    prompt.remove();
  } else token = session.token;
  $("go").disabled = value("role") === "viewer";
  $("save").disabled = value("role") !== "pm";
  try {
    await historyList();
  } catch {
    $("status").textContent =
      "Check the local role key and select your role again.";
  }
}
$("role").onchange = () => {
  stale();
  login();
};
$("inputs").oninput = (e) => {
  stale();
  if (["source", "day", "project", "file"].includes(e.target.id))
    $("confirmed").checked = false;
};
$("project").onchange = () => {
  $("file").value = "";
};
$("go").onclick = async () => {
  stale();
  const current = revision;
  $("go").disabled = true;
  $("status").textContent = "Computing…";
  try {
    const data = { csv: (await $("file").files[0]?.text()) || "" };
    for (let key of ["project", "source"]) data[key] = value(key);
    for (let key of ["day", "cap", "revisions", "blockers"])
      data[key] = Number(value(key));
    for (let key of ["prep", "crew", "confirmed"]) data[key] = $(key).checked;
    const result = await api("runs", data);
    if (current !== revision) return;
    run = result;
    const best = run.plans.find((p) => p.key === run.best);
    $("hero").innerHTML =
      "<small>Run " +
      run.id +
      " • " +
      run.tasks +
      " tasks • Plan A risk " +
      (run.risk === null ? "unavailable" : run.risk + "%") +
      '</small><div class="big">Plan ' +
      run.best +
      " · Finish day " +
      best.finish +
      "</div><p>" +
      (best.late
        ? "Escalate " + best.late + " remaining working days of delay."
        : "Within target.") +
      " Quality review retained.</p>";
    $("cards").innerHTML =
      '<div class="grid">' +
      run.plans
        .map(
          (p, i) =>
            '<article class="' +
            (p === best ? "best" : "") +
            '"><small>' +
            p.key +
            " / " +
            ["Wait", "Prepare", "Extra crew"][i] +
            '</small><div class="big">€' +
            p.cost +
            "</div><p>" +
            (p.reason ||
              "Finish day " +
                p.finish +
                "<br>" +
                p.late +
                " days late<br>P50 / P90 · " +
                p.p50 +
                " / " +
                p.p90) +
            "</p></article>",
        )
        .join("") +
      "</div>";
    $("choice").innerHTML = run.plans
      .filter((p) => !p.reason)
      .map((p) => "<option>" + p.key + "</option>")
      .join("");
    $("choice").value = run.best;
    $("why").textContent =
      "Ranked by late days, then spend. Confirm that early preparation is independent and the crew is available. Try removing the preparation slot. Baseline margin: " +
      run.features.margin +
      " days.";
    $("review").hidden = false;
    $("note").value = "";
    $("message").textContent = "";
    $("save").disabled = value("role") !== "pm";
    $("status").textContent = "";
    draw();
  } catch (e) {
    $("status").textContent = e.message;
  } finally {
    $("go").disabled = value("role") === "viewer";
  }
};
function draw() {
  const s = run.plans.find((p) => p.key === value("choice")).schedule;
  $("schedule").innerHTML =
    "<table><tr><th>Task</th><th>After</th><th>Days</th><th>Timing</th></tr>" +
    Object.entries(s)
      .map(
        ([k, [a, b]]) =>
          "<tr><td>" +
          k +
          "</td><td>" +
          run.edges
            .filter((e) => e[1] === k)
            .map((e) => e[0])
            .join(", ") +
          "</td><td>" +
          a +
          "–" +
          b +
          '</td><td><span class="bar" style="margin-left:' +
          a / 1.2 +
          "%;width:" +
          Math.max(1, (b - a) / 1.2) +
          '%"></span></td></tr>',
      )
      .join("") +
    "</table>";
}
$("choice").onchange = draw;
async function show(id) {
  const data = await api("reports/" + id);
  $("report").hidden = false;
  const brief = document.createElement("button");
  brief.textContent = "Draft a local summary";
  brief.onclick = async () => {
    const response = await api("brief/" + id);
    $("report").append("\n" + response.mode + " — " + response.text);
    brief.remove();
  };

  $("report").textContent = Object.entries(data)
    .map(([k, v]) => k + " — " + v)
    .join("\n");
  $("report").append("\n", brief);
}
async function historyList() {
  const rows = await api("history");
  $("history").textContent = rows.length ? "" : "No decisions recorded.";
  for (const row of rows) {
    const b = document.createElement("button");
    b.textContent =
      "#" +
      row.run_id +
      " · " +
      row.action +
      " " +
      row.choice +
      " · View report";
    b.onclick = () => show(row.id);
    $("history").append(b, " ");
  }
}
$("save").onclick = async () => {
  try {
    const r = await api("decisions", {
      run_id: run.id,
      choice: value("choice"),
      action: value("action"),
      note: value("note"),
    });
    $("save").disabled = true;
    $("message").textContent = "Decision recorded locally.";
    await historyList();
    await show(r.id);
  } catch (e) {
    $("message").textContent = e.message;
  }
};
login();
$("mode").onchange = () => {
  const advanced = value("mode") === "Expert";
  $("guide").hidden = advanced;
  $("schedule").parentElement.open = advanced;
  $("blockers").closest("details").open = advanced;
};
