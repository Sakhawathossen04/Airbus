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
  records = JSON.parse(localStorage.getItem("recovery-v2") || "[]");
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
  for (const k of controls)
    $(k)[typeof defaults[k] === "boolean" ? "checked" : "value"] = defaults[k];
  update();
}
function update() {
  state = Object.fromEntries(
    controls.map((k) => [
      k,
      typeof defaults[k] === "boolean" ? $(k).checked : +$(k).value,
    ]),
  );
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
  renderChart();
}
function renderChart() {
  $("time").classList.toggle("active", !showTasks);
  $("tasks").classList.toggle("active", showTasks);
  if (showTasks) {
    $("chart").innerHTML =
      '<div class="scroll"><table><thead><tr><th>Task</th><th>Team</th><th>After</th><th>Start</th><th>End</th></tr></thead><tbody>' +
      selected.tasks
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
  const tracks = [{ finish: 48, id: "0" }, ...result.plans];
  tracks.forEach((p, i) => {
    const day = i ? state.day : 40;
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
      (p.finish - day - 3) +
      '"></i><i style="flex:3"></i></div><em style="left:' +
      pos(p.finish) +
      '%">' +
      p.finish +
      "</em></div>";
  });
  $("chart").innerHTML =
    out +
    '</div><div class="legend"><span><i class="wait"></i>Awaiting release</span><span><i class="work"></i>Integration</span><span><i class="quality"></i>Review</span></div>';
}
function modal(title, content) {
  $("panel").innerHTML = "<h2>" + title + "</h2>" + content;
  dlg.showModal();
}
$("project").onchange = () => {
  custom = false;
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
  $("record").onsubmit = (e) => {
    e.preventDefault();
    if ($("note").value.trim().length < 5) return $("note").focus();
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
            history: records,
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
reset();
