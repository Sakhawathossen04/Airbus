import "@fontsource-variable/ibm-plex-sans";
import "@fontsource-variable/manrope";
import "./style.css";
import {
  createIcons,
  PanelsTopLeft,
  History,
  CircleHelp,
  Plane,
  Upload,
  Download,
  ArrowUpRight,
  ArrowRight,
  RotateCcw,
  X,
} from "lucide";
import { parse, evaluate } from "./engine";
import cabin from "./fixtures/Cabin.csv?raw";
import software from "./fixtures/Software.csv?raw";
import golden from "./fixtures/Golden.csv?raw";
const $ = (id) => document.getElementById(id),
  dlg = document.querySelector("dialog");
const money = (n) => "€" + n.toLocaleString("en-US");
const defaults = {
  day: 54,
  target: 55,
  cap: 3000,
  prep: true,
  crew: true,
  blockers: 0,
  revisions: 1,
};
let rows = parse(cabin),
  state,
  result,
  selected,
  showTasks = false,
  custom = false,
  records = [];
try {
  const stored = JSON.parse(localStorage.getItem("recovery-v2") || "[]");
  if (Array.isArray(stored))
    records = stored.filter(
      (e) => e && Number.isFinite(e.cost) && typeof e.time === "string",
    );
} catch {}
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const controls = Object.keys(defaults);
$("target").innerHTML = Array.from(
  { length: 21 },
  (_, i) => "<option>" + (50 + i) + "</option>",
).join("");
createIcons({
  icons: {
    PanelsTopLeft,
    History,
    CircleHelp,
    Plane,
    Upload,
    Download,
    ArrowUpRight,
    ArrowRight,
    RotateCcw,
    X,
  },
});
const label = () =>
  custom ? "Imported schedule" : $("project").selectedOptions[0].textContent;
function reset() {
  evidence = null;
  for (const k of controls)
    $(k)[typeof defaults[k] === "boolean" ? "checked" : "value"] = defaults[k];
  update();
}
let evidence = null,
  guided = false;
function update() {
  $("verdict").textContent = "";
  $("verify").disabled = custom;
  $("verify").textContent = custom
    ? "Custom CSV · local only"
    : "Check against server";
  state = Object.fromEntries(
    controls.map((k) => [
      k,
      typeof defaults[k] === "boolean" ? $(k).checked : +$(k).value,
    ]),
  );
  if (evidence && (evidence.day !== state.day || evidence.project !== label()))
    evidence = null;
  result = evaluate(rows, state);
  selected = result.best;
  $("notice").textContent = "";
  $("meta").textContent =
    (custom ? "Imported · " : "") + rows.length + " tasks";
  $("delivery").textContent = "Day " + state.day;
  $("budget").textContent = money(state.cap);
  draw();
}
function draw() {
  const { plans, best, risk } = result;
  const saved = plans[0].finish - selected.finish;
  const blocks = [
    [
      "Release shift",
      "+" + (state.day - 40) + " days",
      "Original release · D40",
      "",
    ],
    [
      "Residual delay",
      selected.late + " days",
      saved + " days recovered",
      selected.late ? "amber" : "teal",
    ],
    [
      "Baseline risk",
      risk === null ? "N/A" : risk + "%",
      "Late finish · Plan A",
      "",
    ],
  ];
  $("kpis").innerHTML = blocks
    .map(
      ([a, b, c, d]) =>
        '<div><div class="caption">' +
        a +
        '</div><div class="number ' +
        d +
        '">' +
        b +
        '</div><div class="detail">' +
        c +
        "</div></div>",
    )
    .join("");
  $("options").innerHTML =
    '<div class="scroll"><table><thead><tr>' +
    ["Strategy", "Finish", "Delay", "Cost", "Status"]
      .map((v) => "<th>" + v + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    plans
      .map(
        (p) =>
          '<tr data-id="' +
          p.id +
          '" class="' +
          (p.reason ? "off" : p === selected ? "selected" : "pick") +
          '"><td><label><input name="strategy" type="radio" ' +
          (p === selected ? "checked" : "") +
          (p.reason ? " disabled" : "") +
          ">" +
          p.id +
          " · " +
          p.name +
          "</label></td><td>Day " +
          p.finish +
          "</td><td>" +
          p.late +
          "d</td><td>" +
          money(p.cost) +
          "</td><td>" +
          (p.reason ||
            (p === best
              ? '<span class="badge">Recommended</span>'
              : "Available")) +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table></div>";
  $("choice").textContent = selected.id + " · " + selected.name;
  $("why").textContent =
    (selected === best ? "Recommended. " : "Manual override. ") +
    (selected.late
      ? "Escalate the " + selected.late + "-day slip. "
      : "Target met. ") +
    "Finish on day " +
    selected.finish +
    " with " +
    money(state.cap - selected.cost) +
    " left in the budget.";
  $("count").textContent = records.length;
  $("band").textContent =
    "Simulated finish · P50 D" + selected.p50 + " / P90 D" + selected.p90;
  $("inbox").textContent = evidence ? "Evidence linked" : "Evidence inbox";
  $("lesson").textContent =
    "First check the source. Then compare the extra cost with the days recovered. Would you approve " +
    selected.id +
    " if preparation time disappears? Open Challenge this plan to test it.";
  renderChart();
}
function renderChart() {
  $("time").classList.toggle("active", !showTasks);
  $("tasks").classList.toggle("active", showTasks);
  $("filter").hidden = !showTasks;
  if (showTasks) {
    const q = $("search").value.toLowerCase().trim();
    const matches = selected.tasks.filter((t) =>
      [t.id, t.team, ...t.after].some((v) => v.toLowerCase().includes(q)),
    );
    $("matched").textContent = matches.length + " of " + rows.length;
    $("chart").innerHTML =
      '<div class="scroll"><table><thead><tr><th>Task</th><th>Team</th><th>After</th><th>Start</th><th>End</th></tr></thead><tbody>' +
      matches
        .map(
          (t) =>
            "<tr><td>" +
            t.id +
            "</td><td>" +
            t.team +
            "</td><td>" +
            t.after.join(", ") +
            "</td><td>" +
            t.start +
            "</td><td>" +
            t.end +
            "</td></tr>",
        )
        .join("") +
      "</tbody></table></div>";
    return;
  }
  const start = 36,
    end = Math.max(
      68,
      state.target + 4,
      ...result.plans.map((p) => p.finish + 3),
    ),
    pos = (d) => (100 * (d - start)) / (end - start);
  let out = '<div class="plot">';
  for (const day of [40, 48, state.target, end - 3])
    if (day === state.target || Math.abs(pos(day) - pos(state.target)) > 14)
      out +=
        '<div class="axis ' +
        (day === state.target ? "target" : "") +
        '" style="left:' +
        pos(day) +
        '%"><span>' +
        (day === state.target ? "Due " : "") +
        "D" +
        day +
        "</span></div>";
  const tracks = [result.original, ...result.plans];
  tracks.forEach((p, i) => {
    const integration = p.tasks.find((t) => t.id === "integration");
    const review = p.tasks.find((t) => t.id === "review");
    const day = integration.start;
    out +=
      '<div class="track ' +
      (p.reason ? "off" : "") +
      '"><b>' +
      ["Original", "A · Wait", "B · Prepare", "C · Crew"][i] +
      '</b><div class="bar" style="width:' +
      pos(p.finish) +
      '%"><i style="flex:' +
      (day - start) +
      '"></i><i style="flex:' +
      (integration.end - day) +
      '"></i><i class="gap" style="flex:' +
      (review.start - integration.end) +
      '"></i><i class="gate" style="flex:3"></i><i class="gap" style="flex:' +
      (p.finish - review.end) +
      '"></i></div><em style="left:' +
      pos(p.finish) +
      '%">' +
      p.finish +
      "</em></div>";
  });
  $("chart").innerHTML =
    out +
    '</div><div class="legend"><span><i class="wait"></i>Waiting</span><span><i class="work"></i>Integration</span><span><i class="quality"></i>Review</span>' +
    (custom ? '<span><i class="gap"></i>Other work</span>' : "") +
    "</div>";
}
function modal(title, content) {
  $("panel").innerHTML = "<h2>" + title + "</h2>" + content;
  dlg.showModal();
}
$("project").onchange = () => {
  custom = false;
  $("search").value = "";
  $("imported")?.remove();
  rows = parse(
    { Cabin: cabin, Golden: golden, Software: software }[$("project").value],
  );
  reset();
};
$("options").onclick = (e) => {
  const id = e.target.closest("tr")?.dataset.id,
    p = result.plans.find((v) => v.id === id);
  if (p && !p.reason) {
    selected = p;
    draw();
    document
      .querySelector("input[name=strategy]:checked")
      .focus({ preventScroll: true });
  }
};
$("options").onchange = (e) => e.target.click();
for (const k of controls) $(k).oninput = update;
$("reset").onclick = reset;
$("tasks").onclick = () => {
  showTasks = true;
  renderChart();
};
$("time").onclick = () => {
  showTasks = false;
  renderChart();
};
$("import").onclick = () => $("file").click();
$("file").onchange = async () => {
  const f = $("file").files[0];
  if (!f) return;
  try {
    if (f.size > 50000) throw Error("CSV limit is 50 KB.");
    rows = parse(await f.text());
    custom = true;
    evidence = null;
    $("imported")?.remove();
    const opt = new Option("Imported schedule", "Custom", false, true);
    opt.disabled = true;
    opt.id = "imported";
    $("project").add(opt);
    $("project").value = "Custom";
    $("search").value = "";
    update();
  } catch (e) {
    $("notice").textContent = e.message;
  }
  $("file").value = "";
};
$("workspace").onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
$("guide").onclick = () =>
  modal(
    "Run a scenario",
    '<p>Set a working-day release date and spending limit. Compare the three options. Unavailable options stay visible so you can see the trade-off.</p><p>Try a €6,000 budget, then remove the preparation slot. Inspect the task sequence before recording your response.</p><p>CSV imports use the reference release, integration and review chain. Other tasks are scheduled in dependency order with one task per team. Use fictional data only.</p><a href="/Cabin.csv" download>Get the 120-task template</a>',
  );
$("method").onclick = () =>
  modal(
    "Ranking logic",
    "<p>Exclude plans over budget or missing a required resource. Minimise days late, then cost. B moves two independent preparation days before release. C also reduces integration by one day. Both retain three days of review.</p><p>Baseline risk uses a logistic regression trained on synthetic schedules. Inputs are remaining margin (" +
      result.margin +
      " days), revisions (" +
      state.revisions +
      ") and blockers (" +
      state.blockers +
      "). Outside the training margin range the score is hidden.</p><p>For " +
      selected.id +
      ", the median finish is D" +
      selected.p50 +
      " and the 90th percentile is D" +
      selected.p90 +
      " across 1,000 simulated completion shocks. These are scenario estimates.</p>",
  );
$("review").onclick = () => {
  modal(
    "Review plan " + selected.id,
    "<p>" +
      escape(label()) +
      " · Day " +
      selected.finish +
      " · " +
      money(selected.cost) +
      "</p><p>Source revision: D40 → D" +
      state.day +
      '. Confirm the team can deliver the selected plan and escalate any remaining delay.</p><form id="record"><label>Decision<select id="action"><option>Approve</option><option>Revise</option><option>Reject</option></select></label><label>Reason and next action<textarea required minlength="5" maxlength="400" rows="3" id="note"></textarea></label><label><input type="checkbox" required> I checked the source date and assumptions.</label><button class="primary">Save decision</button></form>',
  );
  $("record").insertAdjacentHTML(
    "afterbegin",
    "<p>" +
      (evidence
        ? "Confirmed input · " + escape(evidence.text)
        : "Manual scenario · no message linked") +
      "</p>",
  );
  if (selected !== result.best)
    $("record").insertAdjacentHTML(
      "afterbegin",
      "<p class='warning'>You are overriding plan " +
        result.best.id +
        ". Record why this is preferable.</p>",
    );
  $("record").onsubmit = (e) => {
    e.preventDefault();
    if ($("note").value.trim().length < 5) {
      $("note").setCustomValidity("Enter at least five non-space characters.");
      $("note").oninput = () => $("note").setCustomValidity("");
      return $("note").reportValidity();
    }
    const entry = {
      time: new Date().toISOString(),
      project: label(),
      state,
      action: $("action").value,
      reason: $("note").value,
      plan: selected.id,
      cost: selected.cost,
      finish: selected.finish,
      late: selected.late,
      risk: result.risk,
      evidence,
      recommended: result.best.id,
      range: [selected.p50, selected.p90],
    };
    try {
      localStorage.setItem("recovery-v2", JSON.stringify([entry, ...records]));
      records.unshift(entry);
      $("count").textContent = records.length;
      dlg.close();
      $("audit").click();
    } catch {
      $("notice").textContent =
        "Storage unavailable. Export the current review.";
      dlg.close();
    }
  };
};
$("audit").onclick = () =>
  modal(
    "Decision log",
    records.length
      ? records
          .map(
            (e) =>
              '<div class="entry"><b>' +
              escape(e.action + " " + e.plan + " · " + e.project) +
              "</b><p>" +
              escape(e.reason) +
              (e.evidence ? "<br>Source · " + escape(e.evidence.text) : "") +
              '</p><span class="caption">' +
              escape(
                new Date(e.time).toLocaleString() +
                  " · D" +
                  e.finish +
                  " · " +
                  money(e.cost),
              ) +
              "</span></div>",
          )
          .join("")
      : "<p>Review a plan to record your first decision on this device.</p>",
  );
$("export").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          {
            project: label(),
            scenario: state,
            selected: selected.id,
            results: result,
            comparison: pinned,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
  );
  a.download = "recovery-review.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$("search").oninput = renderChart;
let pinned = null;
function snapshot() {
  return {
    project: label(),
    plan: selected.id,
    finish: selected.finish,
    cost: selected.cost,
    late: selected.late,
    state,
  };
}
$("snap").onclick = () => {
  const now = snapshot();
  const columns = [
    ["Project", (e) => e.project],
    ["Plan", (e) => e.plan],
    ["Release", (e) => "D" + e.state.day],
    ["Target", (e) => "D" + e.state.target],
    ["Budget", (e) => money(e.state.cap)],
    ["Preparation", (e) => (e.state.prep ? "Yes" : "No")],
    ["Crew", (e) => (e.state.crew ? "Yes" : "No")],
    ["Finish", (e) => "D" + e.finish],
    ["Delay", (e) => e.late + " days"],
    ["Cost", (e) => money(e.cost)],
  ];
  modal(
    "Compare scenarios",
    (pinned
      ? "<table><tr><th>Measure</th><th>Pinned</th><th>Current</th></tr>" +
        columns
          .map(
            ([key, get]) =>
              "<tr><td>" +
              key +
              "</td><td>" +
              escape(get(pinned)) +
              "</td><td>" +
              escape(get(now)) +
              "</td></tr>",
          )
          .join("") +
        "</table>"
      : "<p>Pin the current scenario, adjust the controls, then open this comparison again. Pins last until you refresh.</p>") +
      '<button class="primary" id="pin">Pin current scenario</button>',
  );
  $("pin").onclick = () => {
    pinned = now;
    dlg.close();
    $("snap").textContent = "Compare with " + now.plan;
  };
};
$("challenge").onclick = () => {
  const other = evaluate(rows, { ...state, prep: false }).best;
  const strongest = result.plans.find((p) => p.id === "C");
  const bottleneck = selected.tasks
    .filter((t) => t.end === selected.finish)
    .map((t) => t.id);
  modal(
    "Challenge plan " + selected.id,
    "<p><b>What determines the finish?</b><br>" +
      bottleneck.join(", ") +
      " ends on day " +
      selected.finish +
      ". Confirm its duration and the mandatory three-day review.</p><p><b>What if preparation is unavailable?</b><br>Plan " +
      other.id +
      " becomes the preferred feasible option, finishing on day " +
      other.finish +
      ".</p><p><b>Is the extra crew justified?</b><br>" +
      (strongest.reason
        ? "C is unavailable. " + strongest.reason + "."
        : "C costs €4,000 more than B and recovers " +
          (result.plans[1].finish - strongest.finish) +
          " additional day(s).") +
      "</p><p><b>Uncertainty</b><br>The 90th percentile is day " +
      selected.p90 +
      " under synthetic completion shocks. Check the assumptions with the team.</p>",
  );
};
$("verify").onclick = async () => {
  if (custom) return;
  const original = result;
  const query = new URLSearchParams(
    ["day", "target", "cap", "prep", "crew"].map((k) => [k, Number(state[k])]),
  );
  $("verdict").textContent = "Checking schedule…";
  try {
    const response = await fetch("/api/verify?" + query, {
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok) throw Error();
    const remote = await response.json();
    if (result !== original) return;
    const feasible = result.plans.filter((p) => !p.reason);
    const valid =
      remote.best === result.best.id &&
      remote.plans.length === feasible.length &&
      feasible.every((p) =>
        remote.plans.some(
          (r) =>
            r.id === p.id &&
            r.finish === p.finish &&
            r.cost === p.cost &&
            r.late === p.late,
        ),
      );
    $("verdict").textContent = valid
      ? "Server matched feasible plans and ranking."
      : "Mismatch. Check the inputs before deciding.";
  } catch {
    if (result === original)
      $("verdict").textContent =
        "Server unavailable. Showing local results only.";
  }
};
$("brief").onclick = () => {
  const last = showTasks;
  showTasks = false;
  renderChart();
  window.print();
  showTasks = last;
  renderChart();
};
import { candidate, factors, retrieve } from "./evidence";
$("mode").onclick = () => {
  guided = !guided;
  $("lesson").hidden = !guided;
  $("mode").textContent = guided ? "Expert view" : "Guided view";
};
$("inbox").onclick = () => {
  modal(
    "Resolve a release update",
    "<p>Original schedule · D40. Current scenario · D" +
      state.day +
      '. Use fictional records only. Review the source before applying it.</p><label>Supplier message<textarea id="message" maxlength="200"></textarea></label><p id="candidate"></p><label><input type="checkbox" id="attest"> I checked the source and date.</label><button class="primary" id="apply" disabled>Apply verified date</button>',
  );
  const message = $("message");
  message.value = evidence?.text || "Supplier: confirmed release on day 54.";
  function check() {
    const d = candidate(message.value);
    $("candidate").textContent =
      d === null
        ? "Unresolved. Enter one confirmed date between day 40 and 64."
        : "D" +
          d +
          " · " +
          (d - 40) +
          " days after baseline. " +
          (d === state.day
            ? "Matches the scenario."
            : "Conflicts with the current scenario.");
    $("apply").disabled = d === null || !$("attest").checked;
  }
  message.oninput = () => {
    $("attest").checked = false;
    check();
  };
  $("attest").onchange = check;
  check();
  $("apply").onclick = () => {
    const day = candidate(message.value);
    if (!day || !$("attest").checked) return;
    evidence = {
      text: message.value,
      day,
      project: label(),
      at: new Date().toISOString(),
    };
    $("day").value = day;
    dlg.close();
    update();
  };
};
$("explain").onclick = () => {
  const terms = factors(result, state);
  modal(
    "Why is Plan A at risk?",
    "<p>" +
      (result.risk === null
        ? "Outside the model range."
        : "Estimated probability of missing the target · " +
          result.risk +
          "%") +
      "</p><table><tr><th>Signal</th><th>Input</th><th>Log-odds</th></tr>" +
      terms
        .map(
          (t) =>
            "<tr><td>" +
            t.key +
            "</td><td>" +
            t.value +
            "</td><td>" +
            t.term.toFixed(3) +
            "</td></tr>",
        )
        .join("") +
      '</table><p>Positive terms increase estimated risk. A negative margin means work already extends beyond the target. The intercept is 1.025. These associations come from simulated projects.</p><p>Recovery options are ranked by delay and cost independently of this score.</p><button id="score" class="primary">Verify model calculation</button><p id="modelstatus"></p>',
  );
  const out = $("modelstatus");
  if (!result.risk || custom) {
    $("score").disabled = true;
    out.textContent =
      "Remote verification is limited to in-range built-in scenarios.";
  }
  $("score").onclick = async () => {
    out.textContent = "Checking…";
    try {
      const response = await fetch(
        "/api/forecast?" +
          new URLSearchParams(terms.map((t) => [t.key, t.value])),
        { signal: AbortSignal.timeout(20000) },
      );
      const obj = await response.json();
      out.textContent =
        response.ok && Math.abs(obj.percent - Number(result.risk)) < 0.051
          ? "Python model matched · " + obj.percent + "%"
          : "Model discrepancy. Recheck before use.";
    } catch {
      out.textContent = "Local estimate only. Service unavailable.";
    }
  };
};
$("path").onclick = () => {
  const tasks = selected.tasks;
  modal(
    "Dependency explorer",
    '<label>Inspect a task<select id="node">' +
      tasks.map((t) => "<option>" + t.id + "</option>").join("") +
      '</select></label><div id="edges"></div>',
  );
  const inspect = () => {
    const t = tasks.find((t) => t.id === $("node").value);
    const children = tasks
      .filter((v) => v.after.includes(t.id))
      .map((v) => v.id);
    const related = new Set([t.id]);
    for (const v of tasks)
      if (v.after.some((k) => related.has(k))) related.add(v.id);
    $("edges").innerHTML =
      "<p>" +
      t.team +
      " · D" +
      t.start +
      " to D" +
      t.end +
      "</p><b>Predecessors</b><p>" +
      (t.after.join(", ") || "None") +
      "</p><b>Direct successors</b><p>" +
      (children.join(", ") || "None") +
      "</p><b>Downstream tasks · " +
      (related.size - 1) +
      "</b><p>" +
      [...related].slice(1).join(", ") +
      "</p><p>Only explicit dependencies are shown. Team capacity can also delay work.</p>";
  };
  $("node").onchange = inspect;
  $("node").value = "delivery";
  inspect();
};
$("assist").onclick = () => {
  modal(
    "PM copilot",
    '<p>Search scenario facts and saved decisions on this device. Answers are retrieved from records. No text is sent to a chatbot.</p><input id="query" type="search" placeholder="Ask about cost, risk or quality" aria-label="Search evidence"><div id="answers"></div>',
  );
  const docs = [
    [
      "Budget and cost",
      "Plan " +
        selected.id +
        " costs " +
        money(selected.cost) +
        " under a " +
        money(state.cap) +
        " limit. Preferred plan: " +
        result.best.id +
        ".",
    ],
    [
      "Release and delay",
      "Release D" +
        state.day +
        " · finish D" +
        selected.finish +
        " · " +
        selected.late +
        " days late. " +
        (evidence?.text || "Manual input."),
    ],
    [
      "Risk and uncertainty",
      "Plan A risk: " +
        (result.risk === null ? "outside range" : result.risk + "%") +
        ". Selected plan P90: day " +
        selected.p90 +
        ".",
    ],
    [
      "Quality review",
      "Every option retains three review days. Confirm the resource booking before approval.",
    ],
    ...records
      .filter((e) => e.project === label())
      .map((e) => [
        "Decision " + e.plan + " · " + e.time,
        e.action + " · " + e.reason,
      ]),
  ];
  $("query").oninput = () => {
    $("answers").innerHTML =
      retrieve($("query").value, docs)
        .map(
          (d) =>
            "<p><b>" + escape(d.title) + "</b><br>" + escape(d.body) + "</p>",
        )
        .join("") || "<p>No matching evidence. Ask the responsible team.</p>";
  };
  $("query").value = "cost risk";
  $("query").oninput();
};
reset();
