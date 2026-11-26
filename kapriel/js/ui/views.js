/* Presentation layer: builds the HTML for each screen. No business rules live here. */
const sys = new KaprielSystem();
const ui = {tab: "dash", staff: null, draft: null, q: "", cat: "All", oq: "", ost: "All", payId: "", payMethod: "cash"};
const TABS = [
  ["dash", "Dashboard", "Overview of sales and orders."],
  ["menu", "Menu", "Manage dishes, prices and availability."],
  ["order", "New order", "Choose a customer, add dishes and place the order."],
  ["orders", "Orders", "Track, process and look up orders."],
  ["pay", "Payments", "Take payments and review payment records."],
  ["customers", "Customers", "Register customers and view their order history."]
];
const draft = () => (ui.draft ??= sys.startOrder(sys.customers[0] || null));
const badge = s => `<span class="badge ${s}">${s}</span>`;
const categories = () => ["All", ...new Set(sys.menu.map(m => m.category))];

function filteredMenu() {
  const q = ui.q.toLowerCase();
  return sys.menu.filter(m => (ui.cat === "All" || m.category === ui.cat) && (!q || (m.name + " " + m.description).toLowerCase().includes(q)));
}
function filterBar() {
  return `<div class="toolbar"><div class="grow"><label class="sr" for="q">Search dishes</label><input id="q" type="search" placeholder="Search dishes" value="${esc(ui.q)}" autocomplete="off"></div></div>
  <div class="chips" role="group" aria-label="Category">${categories().map(c => `<button class="chip" aria-pressed="${c === ui.cat}" data-act="cat" data-id="${esc(c)}">${esc(c)}</button>`).join("")}</div>`;
}
function groupedCards(cardFn) {
  const list = filteredMenu();
  if (!list.length) return `<p class="empty">No dishes match your search.</p>`;
  return [...new Set(list.map(m => m.category))].map(c => `<div class="cat">${esc(c)}</div><div class="cards">${list.filter(m => m.category === c).map(cardFn).join("")}</div>`).join("");
}

function ordersTable(list) {
  if (!list.length) return `<p class="empty">No orders found.</p>`;
  const act = (o, a, label, cls = "alt") => `<button class="btn sm ${cls}" data-act="${a}" data-id="${o.id}">${label}</button>`;
  const actions = o => o.status === "Pending" ? act(o, "start", "Start preparing") + act(o, "payfor", "Take payment", "") + act(o, "cancel", "Cancel")
    : o.status === "Processing" ? act(o, "payfor", "Take payment", "") + act(o, "cancel", "Cancel")
    : o.status === "Completed" ? act(o, "receipt", "Receipt") : "";
  return `<div class="wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead><tbody>${list.map(o => `<tr>
   <td><b>${o.id}</b><br><small>${fmtTime(o.date)}${o.staff ? ", " + esc(o.staff.name) : ""}</small></td><td>${esc(o.customer.name)}</td>
   <td>${o.lines.map(l => `${l.qty} × ${esc(l.item.name)}`).join("<br>")}</td><td>${peso(o.total())}</td><td>${badge(o.status)}</td><td><div class="acts">${actions(o)}</div></td></tr>`).join("")}</tbody></table></div>`;
}

function vDash() {
  const stats = [["Total orders", sys.orders.length], ["Sales collected", peso(sys.totalSales())], ["Open orders", sys.openOrders().length], ["Customers", sys.customers.length]];
  const by = Object.entries(sys.salesByMethod());
  return `<div class="stats">${stats.map(s => `<div class="stat"><small>${s[0]}</small><b>${s[1]}</b></div>`).join("")}</div>
  <div class="panel"><h2>Quick actions</h2><div class="actions-row"><button class="btn" data-act="tab" data-id="order">New order</button><button class="btn alt" data-act="tab" data-id="pay">Take payment</button><button class="btn alt" data-act="newcust">Register customer</button></div></div>
  <div class="split" style="margin-top:16px"><div class="panel"><h2>Recent orders</h2>${ordersTable(sys.orders.slice(-5).reverse())}</div>
  <div class="panel"><h2>Sales by payment method</h2>${by.length ? by.map(([m, v]) => `<div class="line"><span>${m}</span><b>${peso(v)}</b></div>`).join("") : `<p class="empty">No payments recorded yet.</p>`}</div></div>`;
}
function vMenu() {
  return `<div class="toolbar"><div class="grow"></div><button class="btn" data-act="adddish">+ Add dish</button></div>${filterBar()}` + groupedCards(m => `
   <div class="card"><div class="row" style="margin:0"><b>${esc(m.name)}</b>${badge2(m)}</div><small>${esc(m.description)}</small>
   <div class="row"><span class="price">${peso(m.price)}</span><span class="acts"><button class="btn alt sm" data-act="editdish" data-id="${m.id}">Edit</button><button class="btn alt sm" data-act="toggle" data-id="${m.id}">${m.available ? "Mark sold out" : "Mark available"}</button></span></div></div>`);
}
const badge2 = m => `<span class="badge ${m.available ? "in" : "out"}">${m.available ? "Available" : "Sold out"}</span>`;

function vOrder() {
  const d = draft();
  const inCart = id => d.lines.find(l => l.item.id === id)?.qty || 0;
  const lines = d.lines;
  return `<div class="grid"><div>${filterBar()}${groupedCards(m => `
   <div class="card"><div class="row" style="margin:0"><b>${esc(m.name)}</b>${inCart(m.id) ? `<span class="pill">× ${inCart(m.id)}</span>` : ""}</div><small>${esc(m.description)}</small>
   <div class="row"><span class="price">${peso(m.price)}</span><button class="btn" data-act="add" data-id="${m.id}" ${m.available ? "" : "disabled"}>${m.available ? "Add" : "Sold out"}</button></div></div>`)}</div>
  <aside class="panel" style="align-self:start;position:sticky;top:16px"><h2>Order summary <small style="font-weight:400;color:var(--muted)">${d.id}</small></h2>
   <p class="step"><b>1</b> Choose the customer</p>
   <div class="rowx"><select id="cust" aria-label="Customer">${sys.customers.map(c => `<option value="${c.id}" ${c.id === d.customer.id ? "selected" : ""}>${esc(c.name)} (${c.id})</option>`).join("")}</select><button class="btn alt sm" data-act="newcust" style="margin-top:4px">+ New</button></div>
   <p class="step"><b>2</b> Add dishes from the menu</p>
   ${lines.length ? lines.map(l => `<div class="line"><div><b>${esc(l.item.name)}</b><small>${peso(l.item.price)} each</small></div>
    <div class="qty"><button data-act="dec" data-id="${l.item.id}" aria-label="Remove one ${esc(l.item.name)}">−</button><span>${l.qty}</span><button data-act="inc" data-id="${l.item.id}" aria-label="Add one ${esc(l.item.name)}">+</button></div></div>`).join("") : `<p class="empty">Nothing added yet.</p>`}
   <div class="total"><span>Total</span><span>${peso(d.total())}</span></div>
   <p class="step"><b>3</b> Place the order</p>
   <button class="btn block" data-act="place" ${lines.length ? "" : "disabled"}>Place order</button>
   ${lines.length ? `<button class="btn alt block" data-act="clear" style="margin-top:8px">Clear order</button>` : ""}</aside></div>`;
}
function vOrders() {
  const q = ui.oq.toLowerCase();
  const list = sys.orders.filter(o => (ui.ost === "All" || o.status === ui.ost) && (!q || (o.id + " " + o.customer.name).toLowerCase().includes(q))).reverse();
  const count = s => s === "All" ? sys.orders.length : sys.orders.filter(o => o.status === s).length;
  return `<div class="toolbar"><div class="grow"><label class="sr" for="oq">Search orders</label><input id="oq" type="search" placeholder="Search by order number or customer" value="${esc(ui.oq)}" autocomplete="off"></div></div>
  <div class="chips" role="group" aria-label="Status">${["All", ...Order.STATUSES].map(s => `<button class="chip" aria-pressed="${s === ui.ost}" data-act="ost" data-id="${s}">${s} (${count(s)})</button>`).join("")}</div>
  <div class="panel">${list.length || sys.orders.length ? ordersTable(list) : `<p class="empty">No orders yet.</p><button class="btn" data-act="tab" data-id="order">Create the first order</button>`}</div>`;
}
function vPay() {
  const open = sys.openOrders();
  if (!open.some(o => o.id === ui.payId)) ui.payId = open[0]?.id || "";
  const o = open.find(x => x.id === ui.payId);
  const form = o ? `<h2>Take payment</h2><label for="po">Order</label><select id="po">${open.map(x => `<option value="${x.id}" ${x.id === ui.payId ? "selected" : ""}>${x.id}, ${esc(x.customer.name)}, ${peso(x.total())}</option>`).join("")}</select>
   <div class="total"><span>Amount due</span><span>${peso(o.total())}</span></div>
   <div class="chips" role="group" aria-label="Payment method">${[["cash", "Cash"], ["gcash", "GCash"]].map(m => `<button class="chip" aria-pressed="${ui.payMethod === m[0]}" data-act="method" data-id="${m[0]}">${m[1]}</button>`).join("")}</div>
   ${ui.payMethod === "cash" ? `<label for="pv">Cash received (₱)</label><input id="pv" type="number" min="0" step="0.01" inputmode="decimal">
    <div class="quick">${[["Exact", o.total()], ["₱100", 100], ["₱500", 500], ["₱1,000", 1000]].map(q => `<button class="btn alt sm" data-act="quick" data-id="${q[1]}">${q[0]}</button>`).join("")}</div><div class="change" id="chg" aria-live="polite">Enter the amount received.</div>`
    : `<label for="pv">GCash reference number</label><input id="pv" autocomplete="off" placeholder="e.g. 1234567890123">`}
   <button class="btn block" data-act="pay">Confirm payment</button>`
    : `<h2>Take payment</h2><p class="empty">There are no unpaid orders.</p><button class="btn" data-act="tab" data-id="order">Create an order</button>`;
  const by = Object.entries(sys.salesByMethod());
  const recs = sys.payments.slice().reverse();
  return `<div class="split"><div class="panel">${form}</div><div class="panel"><h2>Collected so far</h2><div class="total"><span>Total</span><span>${peso(sys.totalSales())}</span></div>${by.map(([m, v]) => `<div class="line"><span>${m}</span><b>${peso(v)}</b></div>`).join("")}</div></div>
  <div class="panel" style="margin-top:16px"><h2>Payment records</h2>${recs.length ? `<div class="wrap"><table><thead><tr><th>Payment</th><th>Order</th><th>Customer</th><th>Method</th><th>Details</th><th>Amount</th><th>Date</th></tr></thead><tbody>${recs.map(p => {
    const o = sys.orders.find(x => x.payment === p); return `<tr><td>${p.id}</td><td>${o.id}</td><td>${esc(o.customer.name)}</td><td>${p.getMethod()}</td><td>${esc(p.getPaymentDetails())}</td><td>${peso(p.amount)}</td><td>${fmtDateTime(p.date)}</td></tr>`;}).join("")}</tbody></table></div>` : `<p class="empty">No payments recorded yet.</p>`}</div>`;
}
function vCustomers() {
  return `<div class="grid"><div class="panel"><div class="wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Contact</th><th>Orders</th><th>Total spent</th><th></th></tr></thead><tbody>
  ${sys.customers.map(c => `<tr><td>${c.id}</td><td>${esc(c.name)}</td><td>${esc(c.contact || "None")}</td><td>${c.orders.length}</td><td>${peso(c.totalSpent())}</td><td><button class="btn alt sm" data-act="history" data-id="${c.id}">History</button></td></tr>`).join("")}</tbody></table></div></div>
  <div><div class="panel"><h2>Register customer</h2><button class="btn block" data-act="newcust">+ New customer</button></div>
  <div class="panel"><h2>People in the system</h2>${[...sys.customers, ...sys.staff].map(p => `<div class="line"><small style="color:var(--ink)">${esc(p.displayInfo())}</small></div>`).join("")}</div></div></div>`;
}
function receiptHtml(o) {
  const p = o.payment;
  return `<div class="receipt"><p class="center"><b>Kapriel</b><br><small>Filipino Kitchen</small></p><hr>
  <div class="line"><span>${o.id}</span><span>${fmtDateTime(o.date)}</span></div><div class="line"><span>Customer</span><span>${esc(o.customer.name)}</span></div>${o.staff ? `<div class="line"><span>Served by</span><span>${esc(o.staff.name)}</span></div>` : ""}<hr>
  ${o.lines.map(l => `<div class="line"><span>${l.qty} × ${esc(l.item.name)}</span><span>${peso(l.subtotal)}</span></div>`).join("")}<hr>
  <div class="total"><span>Total</span><span>${peso(o.total())}</span></div>
  ${p ? `<div class="line"><span>${p.getMethod()}</span><span>${esc(p.getPaymentDetails())}</span></div><div class="line"><span>${p.id}</span><span>Paid</span></div>` : ""}<p class="center"><small>Salamat po!</small></p></div>`;
}
