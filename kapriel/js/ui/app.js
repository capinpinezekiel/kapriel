/* Presentation layer: renders screens and handles clicks. Business rules are in the model classes. */
function toast(msg, type = "ok") {
  const t = document.createElement("div");
  t.className = "toast " + type; t.textContent = msg;
  $("#toast").append(t); setTimeout(() => t.remove(), 3800);
}
function openDialog(title, body, submitLabel, onSubmit) {
  const d = $("#dlg");
  d.innerHTML = `<form method="dialog"><h2>${title}</h2>${body}<div class="actions"><button type="button" class="btn alt" onclick="this.closest('dialog').close()">${submitLabel ? "Cancel" : "Close"}</button>${submitLabel ? `<button class="btn" value="ok">${submitLabel}</button>` : ""}</div></form>`;
  d.querySelector("form").onsubmit = async e => {
    if (e.submitter?.value !== "ok") return;
    e.preventDefault();
    try {
      await onSubmit(Object.fromEntries(new FormData(e.target)));
      d.close();
    } catch (err) {
      toast(err.message, "bad");
    }
  };
  d.showModal();
  d.querySelector("input,select")?.focus();
}
const field = (id, label, extra = "") => `<label for="${id}">${label}</label><input id="${id}" name="${id}" ${extra}>`;

function render() {
  if (!sys.ready) {
    $("#main").innerHTML = `<div class="panel"><p class="empty">Loading data from database…</p></div>`;
    return;
  }
  if (!ui.staff && sys.staff.length) ui.staff = sys.staff[0];
  const t = TABS.find(x => x[0] === ui.tab);
  $("#nav").innerHTML = TABS.map(x => `<button role="tab" aria-selected="${x[0] === ui.tab}" data-act="tab" data-id="${x[0]}">${x[1]}</button>`).join("");
  $("#title").textContent = t[1]; $("#subtitle").textContent = t[2];
  $("#date").textContent = new Date().toLocaleDateString("en-PH", {weekday: "long", month: "long", day: "numeric", year: "numeric"});
  $("#staff").innerHTML = sys.staff.map(s => `<option value="${s.id}" ${s === ui.staff ? "selected" : ""}>${esc(s.name)}, ${esc(s.role)}</option>`).join("");
  $("#main").innerHTML = ({dash: vDash, menu: vMenu, order: vOrder, orders: vOrders, pay: vPay, customers: vCustomers})[ui.tab]();
}
function showReceipt(o) { openDialog("Receipt", receiptHtml(o) + `<div class="actions-row" style="margin-top:8px"><button type="button" class="btn alt sm" onclick="window.print()">Print</button></div>`, null); }
function dishForm(d) {
  const dl = `<datalist id="cats">${[...new Set(sys.menu.map(m => m.category))].map(c => `<option value="${esc(c)}">`).join("")}</datalist>`;
  return field("name", "Dish name", `required value="${esc(d?.name ?? "")}"`) + field("price", "Price (₱)", `type="number" min="0.01" step="0.01" required value="${d?.price ?? ""}"`)
    + field("category", "Category", `list="cats" required value="${esc(d?.category ?? "")}"`) + dl + field("description", "Description", `value="${esc(d?.description ?? "")}"`);
}

const ACTIONS = {
  tab: el => { ui.tab = el.dataset.id; ui.q = ""; ui.cat = "All"; render(); },
  cat: el => { ui.cat = el.dataset.id; render(); },
  ost: el => { ui.ost = el.dataset.id; render(); },
  method: el => { ui.payMethod = el.dataset.id; render(); },
  add: el => { draft().addItem(sys.findDish(el.dataset.id)); render(); },
  inc: el => { const l = draft().lines.find(x => x.item.id === el.dataset.id); draft().setQuantity(el.dataset.id, l.qty + 1); render(); },
  dec: el => { const l = draft().lines.find(x => x.item.id === el.dataset.id); draft().setQuantity(el.dataset.id, l.qty - 1); render(); },
  clear: () => { draft().clear(); render(); },
  place: async () => {
    const o = await sys.placeOrder(draft(), ui.staff);
    ui.draft = null; ui.payId = o.id;
    toast(`${o.id} placed. Total ${peso(o.total())}.`);
    ui.tab = "pay"; render();
  },
  start: async el => {
    await sys.startProcessing(sys.findOrder(el.dataset.id));
    toast(`${el.dataset.id} is now being prepared.`);
    render();
  },
  cancel: async el => {
    if (!confirm(`Cancel ${el.dataset.id}?`)) return;
    await sys.cancelOrder(sys.findOrder(el.dataset.id));
    toast(`${el.dataset.id} cancelled.`);
    render();
  },
  payfor: el => { ui.payId = el.dataset.id; ui.tab = "pay"; render(); },
  quick: el => { $("#pv").value = el.dataset.id; updateChange(); },
  pay: async () => {
    const o = sys.findOrder(ui.payId);
    const r = await sys.pay(o, ui.payMethod, $("#pv").value);
    if (!r.ok) return toast(r.msg, "bad");
    toast(r.msg); render(); showReceipt(o);
  },
  receipt: el => showReceipt(sys.findOrder(el.dataset.id)),
  toggle: async el => {
    const m = sys.findDish(el.dataset.id);
    await sys.toggleAvailability(m);
    render();
  },
  adddish: () => openDialog("Add dish", dishForm(), "Add dish", async f => {
    await sys.addDish(f.name, f.price, f.description, f.category);
    toast(`${f.name} added to the menu.`);
    render();
  }),
  editdish: el => {
    const m = sys.findDish(el.dataset.id);
    openDialog("Edit dish", dishForm(m), "Save changes", async f => {
      m.setName(f.name); m.setPrice(f.price); m.setCategory(f.category); m.setDescription(f.description);
      await sys.updateDish(m);
      toast("Dish updated.");
      render();
    });
  },
  newcust: () => openDialog("Register customer",
    field("name", "Full name", "required autocomplete=off") +
    field("contact", "Contact number", 'inputmode="tel" autocomplete="off"'),
    "Register",
    async f => {
      const c = await sys.registerCustomer(f.name, f.contact);
      if (ui.tab === "order") draft().setCustomer(c);
      toast(`${c.name} registered as ${c.id}.`);
      render();
    }
  ),
  history: el => {
    const c = sys.findCustomer(el.dataset.id);
    openDialog(`${esc(c.name)}’s orders`, c.orders.length
      ? c.orders.map(o => `<div class="line"><div><b>${o.id}</b><small>${o.lines.map(l => l.qty + " × " + esc(l.item.name)).join(", ")}</small></div><div style="text-align:right">${peso(o.total())}<br>${badge(o.status)}</div></div>`).join("")
      : `<p class="empty">No orders yet.</p>`, null);
  }
};

function updateChange() {
  const o = sys.findOrder(ui.payId), box = $("#chg"); if (!o || !box) return;
  const v = parseFloat($("#pv").value);
  if (!(v > 0)) { box.className = "change"; box.textContent = "Enter the amount received."; }
  else if (v + 0.001 < o.total()) { box.className = "change bad"; box.textContent = `Short by ${peso(o.total() - v)}.`; }
  else { box.className = "change ok"; box.textContent = `Change: ${peso(v - o.total())}`; }
}

document.addEventListener("click", async e => {
  const el = e.target.closest("[data-act]"); if (!el) return;
  try { await ACTIONS[el.dataset.act]?.(el); } catch (err) { toast(err.message, "bad"); }
});
document.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "q" || t.id === "oq") {
    ui[t.id] = t.value; const pos = t.selectionStart; render(); const n = $("#" + t.id); n.focus(); n.setSelectionRange(pos, pos);
  } else if (t.id === "pv" && ui.payMethod === "cash") updateChange();
});
document.addEventListener("change", e => {
  const t = e.target;
  try {
    if (t.id === "cust") draft().setCustomer(sys.findCustomer(t.value));
    else if (t.id === "po") { ui.payId = t.value; render(); }
    else if (t.id === "staff") { ui.staff = sys.findStaff(t.value); render(); }
  } catch (err) { toast(err.message, "bad"); }
});

/* Bootstrap: load data from MySQL then render */
(async () => {
  try {
    $("#main").innerHTML = `<div class="panel"><p class="empty">Connecting to database…</p></div>`;
    await sys.load();
    ui.staff = sys.staff[0] || null;
    render();
  } catch (err) {
    console.error(err);
    $("#main").innerHTML = `<div class="panel">
      <h2>Database connection failed</h2>
      <p class="empty" style="color:var(--bad)">${esc(err.message)}</p>
      <p>Make sure:</p>
      <ol style="text-align:left;max-width:420px;margin:12px auto;line-height:1.6">
        <li>XAMPP / WAMP is running (Apache + MySQL)</li>
        <li>You imported <code>sql/schema.sql</code> and <code>sql/seed.sql</code> in phpMyAdmin</li>
        <li>You opened the site via <code>http://localhost/…</code> (not as a file://)</li>
        <li><code>api/config.php</code> has the correct MySQL password</li>
      </ol>
    </div>`;
  }
})();
