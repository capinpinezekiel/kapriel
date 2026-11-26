/* Small helpers shared by the models and the interface */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const peso = n => "₱" + Number(n).toLocaleString("en-PH", {minimumFractionDigits: 2, maximumFractionDigits: 2});
const pad = (n, w) => String(n).padStart(w, "0");
const fmtTime = d => d.toLocaleTimeString("en-PH", {hour: "2-digit", minute: "2-digit"});
const fmtDateTime = d => d.toLocaleDateString("en-PH", {month: "short", day: "numeric"}) + ", " + fmtTime(d);
