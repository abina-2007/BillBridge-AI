(function () {
'use strict';
const KEY = 'billbridge_demo_v1', BIZ = 'Sri Lakshmi Traders (demo)';
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
const iso = d => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 10); };
const TODAY = iso(new Date());
const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const diff = (a, b) => Math.round((new Date(a + 'T00:00') - new Date(b + 'T00:00')) / 864e5);
const fmtDate = s => s ? new Date(s + 'T00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const uid = () => Math.random().toString(36).slice(2, 9);

/* ---------- Data ---------- */
function seed() {
  const r = (no, customer, contact, amount, i, d, paidOn) => ({ id: uid(), no, customer, contact, amount, issue: addDays(i), due: addDays(d), paidOn: paidOn === undefined ? null : addDays(paidOn) });
  return {
    invoices: [
      r('BB-1001', 'Meenakshi Textiles', '98765 00101', 84500, -60, -30),
      r('BB-1002', 'Kaveri Hardware & Paints', '98765 00102', 42250, -40, -10),
      r('BB-1003', 'Annapoorani Stores', 'accounts@annapoorani.example', 18900, -20, 10),
      r('BB-1004', 'Murugan Agencies', '98765 00104', 126000, -45, -15, -12),
      r('BB-1005', 'Thendral Electricals', '98765 00105', 37800, -5, 25),
      r('BB-1006', 'Meenakshi Textiles', '98765 00101', 61200, -75, -45, -40),
      r('BB-1007', 'Kaveri Hardware & Paints', '98765 00102', 15400, -12, -3),
      r('BB-1008', 'Annapoorani Stores', 'accounts@annapoorani.example', 52300, -90, -60, -58)
    ],
    activity: [{ t: new Date().toISOString(), m: 'Demo data loaded' }]
  };
}
let db = load();
function load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.invoices) return d; } catch (e) {} return seed(); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast('Could not save to browser storage.'); } }
function log(m) { db.activity.unshift({ t: new Date().toISOString(), m }); db.activity = db.activity.slice(0, 30); }
const status = i => i.paidOn ? 'Paid' : (i.due < TODAY ? 'Overdue' : 'Pending');
const overdueDays = i => Math.max(0, diff(TODAY, i.due));
const badge = s => `<span class="badge s-${s.toLowerCase()}">${s}</span>`;
const byId = id => db.invoices.find(i => i.id === id);
function customers() {
  const m = new Map();
  db.invoices.forEach(i => {
    const k = i.customer.trim().toLowerCase();
    const c = m.get(k) || { name: i.customer, contact: i.contact, count: 0, total: 0, out: 0 };
    c.count++; c.total += i.amount; if (!i.paidOn) c.out += i.amount; c.contact = i.contact;
    m.set(k, c);
  });
  return [...m.values()].sort((a, b) => b.out - a.out);
}

/* ---------- UI helpers ---------- */
let tt; function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2800); }
function confirmBox(title, text, okLabel, fn) {
  $('#cfTitle').textContent = title; $('#cfText').textContent = text; $('#cfOk').textContent = okLabel;
  $('#cfOk').onclick = () => { $('#confirmDialog').close(); fn(); };
  $('#confirmDialog').showModal();
}
document.addEventListener('click', e => { if (e.target.closest('[data-close]')) e.target.closest('dialog').close(); });
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
const empty = (t, s, btn) => `<div class="empty"><b>${t}</b>${s}${btn || ''}</div>`;

/* ---------- Router ---------- */
const pages = { dashboard: ['Dashboard', pDashboard], invoices: ['Invoices', pInvoices], reminders: ['Reminder generator', pReminders], followups: ['Follow-up suggestions', pFollowups], customers: ['Customers', pCustomers] };
let pendingReminder = null;
function route() {
  const p = pages[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard';
  $('#pageTitle').textContent = pages[p][0]; document.title = pages[p][0] + ' – BillBridge AI';
  document.querySelectorAll('#nav a').forEach(a => a.dataset.page === p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  pages[p][1](); closeMenu();
}
window.addEventListener('hashchange', () => { route(); $('#main').focus(); });
function closeMenu() { $('#sidebar').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false'); }
$('#menuBtn').onclick = () => { const o = $('#sidebar').classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', o); };
const refresh = () => { save(); route(); };

/* ---------- Dashboard ---------- */
function pDashboard() {
  const inv = db.invoices, sum = a => a.reduce((s, i) => s + i.amount, 0);
  const total = sum(inv), paid = sum(inv.filter(i => i.paidOn)), pend = total - paid;
  const od = inv.filter(i => status(i) === 'Overdue'), odAmt = sum(od);
  const months = [];
  for (let k = 5; k >= 0; k--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - k); months.push({ key: iso(d).slice(0, 7), label: d.toLocaleString('en-IN', { month: 'short' }), inv: 0, rec: 0 }); }
  inv.forEach(i => { const a = months.find(m => m.key === i.issue.slice(0, 7)); if (a) a.inv += i.amount; if (i.paidOn) { const b = months.find(m => m.key === i.paidOn.slice(0, 7)); if (b) b.rec += i.amount; } });
  const max = Math.max(1, ...months.flatMap(m => [m.inv, m.rec]));
  const feed = db.activity.slice(0, 7).map(a => `<li>${esc(a.m)}<small>${new Date(a.t).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></li>`).join('');
  $('#main').innerHTML = `
  <div class="kpis">
    <div class="card kpi"><span>Total invoiced</span><b>${inr(total)}</b><small>${inv.length} invoices</small></div>
    <div class="card kpi g"><span>Payments received</span><b>${inr(paid)}</b><small>${inv.filter(i => i.paidOn).length} paid</small></div>
    <div class="card kpi p"><span>Pending payments</span><b>${inr(pend)}</b><small>${inv.filter(i => !i.paidOn).length} unpaid</small></div>
    <div class="card kpi r"><span>Overdue invoices</span><b>${od.length}</b><small>${inr(odAmt)} overdue</small></div>
  </div>
  <div class="two">
    <section class="card"><h2>Monthly payment summary (last 6 months)</h2>
      <div class="chart" role="img" aria-label="Bar chart of invoiced and received amounts by month">${months.map(m => `<div class="col"><div class="bars"><div class="bar i" style="height:${m.inv / max * 100}%" title="Invoiced ${inr(m.inv)}"></div><div class="bar r" style="height:${m.rec / max * 100}%" title="Received ${inr(m.rec)}"></div></div></div>`).join('')}</div>
      <div class="labels">${months.map(m => `<span>${m.label}</span>`).join('')}</div>
      <div class="legend"><span><i style="background:var(--navy)"></i>Invoiced</span><span><i style="background:#a58bff"></i>Received</span></div>
      <table style="min-width:0;margin-top:12px"><thead><tr><th>Month</th><th class="num">Invoiced</th><th class="num">Received</th></tr></thead><tbody>${months.map(m => `<tr><td>${m.label}</td><td class="num">${inr(m.inv)}</td><td class="num">${inr(m.rec)}</td></tr>`).join('')}</tbody></table>
    </section>
    <section class="card"><h2>Recent activity</h2>${feed ? `<ul class="feed">${feed}</ul>` : empty('No activity yet', 'Actions you take will appear here.')}
      <a class="btn ghost sm" href="#followups" style="display:inline-block;margin-top:10px;text-decoration:none">See who needs a follow-up</a></section>
  </div>`;
}

/* ---------- Invoices ---------- */
const F = { q: '', s: 'All' };
function pInvoices() {
  $('#main').innerHTML = `
  <div class="tools">
    <input id="q" type="search" placeholder="Search by invoice no., customer or contact" aria-label="Search invoices" value="${esc(F.q)}">
    <select id="fs" aria-label="Filter by status">${['All', 'Paid', 'Pending', 'Overdue'].map(s => `<option ${F.s === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
  </div><div id="invTable"></div>`;
  $('#q').oninput = e => { F.q = e.target.value; invTable(); };
  $('#fs').onchange = e => { F.s = e.target.value; invTable(); };
  invTable();
}
function invTable() {
  const q = F.q.trim().toLowerCase();
  const list = db.invoices.filter(i => (F.s === 'All' || status(i) === F.s) && (!q || [i.no, i.customer, i.contact].some(v => v.toLowerCase().includes(q)))).sort((a, b) => b.issue.localeCompare(a.issue));
  const box = $('#invTable');
  if (!db.invoices.length) { box.innerHTML = empty('No invoices yet', 'Create your first invoice or restore the sample data.', '<br><button class="btn primary" id="emptyNew">+ New invoice</button>'); $('#emptyNew').onclick = () => openForm(); return; }
  if (!list.length) { box.innerHTML = empty('No matching invoices', 'Try a different search or status filter.'); return; }
  box.innerHTML = `<div class="table-wrap"><table><caption class="sr" style="display:none">Invoices</caption><thead><tr><th>Invoice</th><th>Customer</th><th class="num">Amount</th><th>Issued</th><th>Due</th><th>Status</th><th>Actions</th></tr></thead><tbody>${list.map(i => {
    const s = status(i);
    return `<tr><td><b>${esc(i.no)}</b></td><td>${esc(i.customer)}<br><small style="color:var(--muted)">${esc(i.contact)}</small></td><td class="num">${inr(i.amount)}</td><td>${fmtDate(i.issue)}</td><td>${fmtDate(i.due)}${s === 'Overdue' ? `<br><small style="color:var(--red)">${overdueDays(i)} days late</small>` : ''}</td><td>${badge(s)}</td>
    <td><div class="acts">${s !== 'Paid' ? `<button class="btn ghost sm" data-a="paid" data-id="${i.id}" aria-label="Mark ${esc(i.no)} as paid">Mark paid</button><button class="btn ghost sm" data-a="rem" data-id="${i.id}" aria-label="Create reminder for ${esc(i.no)}">Remind</button>` : ''}
    <button class="btn ghost sm" data-a="print" data-id="${i.id}" aria-label="Print ${esc(i.no)}">Print</button><button class="btn ghost sm" data-a="edit" data-id="${i.id}" aria-label="Edit ${esc(i.no)}">Edit</button><button class="btn ghost sm" data-a="del" data-id="${i.id}" aria-label="Delete ${esc(i.no)}">Delete</button></div></td></tr>`;
  }).join('')}</tbody></table></div>`;
}
$('#main').addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const i = byId(b.dataset.id); if (!i) return;
  const a = b.dataset.a;
  if (a === 'paid') confirmBox('Mark as paid?', `${i.no} for ${inr(i.amount)} from ${i.customer} will be recorded as paid today.`, 'Mark paid', () => { i.paidOn = TODAY; log(`Payment of ${inr(i.amount)} received from ${i.customer} (${i.no})`); refresh(); toast(`${i.no} marked as paid.`); });
  if (a === 'edit') openForm(i);
  if (a === 'del') confirmBox('Delete invoice?', `${i.no} (${i.customer}) will be permanently removed.`, 'Delete', () => { db.invoices = db.invoices.filter(x => x.id !== i.id); log(`Deleted invoice ${i.no}`); refresh(); toast('Invoice deleted.'); });
  if (a === 'rem') { pendingReminder = i.id; location.hash = '#reminders'; }
  if (a === 'print') printInvoice(i);
  if (a === 'wa') { pendingReminder = i.id; location.hash = '#reminders'; }
});

/* form */
let editing = null;
const fields = { no: 'fNo', customer: 'fCust', contact: 'fContact', amount: 'fAmt', issue: 'fIssue', due: 'fDue' };
function openForm(i) {
  editing = i || null; $('#invDlgTitle').textContent = i ? 'Edit invoice' : 'New invoice';
  $('#custList').innerHTML = customers().map(c => `<option value="${esc(c.name)}">`).join('');
  const n = db.invoices.length + 1001;
  const v = i || { no: 'BB-' + n, customer: '', contact: '', amount: '', issue: TODAY, due: addDays(30), paidOn: null };
  Object.entries(fields).forEach(([k, id]) => { $('#' + id).value = v[k]; $('#' + id).removeAttribute('aria-invalid'); });
  document.querySelectorAll('.err').forEach(x => x.textContent = '');
  $('#fPaid').checked = !!v.paidOn; $('#invDialog').showModal(); $('#fNo').focus();
}
$('#newInvoiceBtn').onclick = () => openForm();
$('#fCust').addEventListener('change', e => { const c = customers().find(c => c.name.toLowerCase() === e.target.value.trim().toLowerCase()); if (c && !$('#fContact').value) $('#fContact').value = c.contact; });
$('#invForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = {}; Object.entries(fields).forEach(([k, id]) => v[k] = $('#' + id).value.trim());
  const err = {};
  if (!v.no) err.no = 'Enter an invoice number.'; else if (db.invoices.some(x => x.no.toLowerCase() === v.no.toLowerCase() && x !== editing)) err.no = 'This invoice number already exists.';
  if (!v.customer) err.customer = 'Enter the customer name.';
  if (!v.contact) err.contact = 'Enter a phone number or email.';
  else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.contact) && v.contact.replace(/\D/g, '').length < 10) err.contact = 'Use a valid email or a phone number with 10+ digits.';
  if (!(parseFloat(v.amount) > 0)) err.amount = 'Enter an amount greater than 0.';
  if (!v.issue) err.issue = 'Choose an issue date.';
  if (!v.due) err.due = 'Choose a due date.'; else if (v.issue && v.due < v.issue) err.due = 'Due date cannot be before the issue date.';
  const map = { no: 'eNo', customer: 'eCust', contact: 'eContact', amount: 'eAmt', issue: 'eIssue', due: 'eDue' };
  Object.keys(fields).forEach(k => { const inp = $('#' + fields[k]); $('#' + map[k]).textContent = err[k] || ''; err[k] ? inp.setAttribute('aria-invalid', 'true') : inp.removeAttribute('aria-invalid'); });
  const first = Object.keys(err)[0]; if (first) { $('#' + fields[first]).focus(); return; }
  const paidOn = $('#fPaid').checked ? ((editing && editing.paidOn) || TODAY) : null;
  const rec = { no: v.no, customer: v.customer, contact: v.contact, amount: parseFloat(v.amount), issue: v.issue, due: v.due, paidOn };
  if (editing) { Object.assign(editing, rec); log(`Updated invoice ${rec.no}`); toast('Invoice updated.'); }
  else { db.invoices.push({ id: uid(), ...rec }); log(`Created invoice ${rec.no} for ${inr(rec.amount)} (${rec.customer})`); toast('Invoice created.'); }
  $('#invDialog').close(); refresh();
});

/* print */
function printInvoice(i) {
  const s = status(i);
  $('#printArea').innerHTML = `<div class="inv-print"><header><div><h2 style="margin:0">INVOICE</h2><div>${esc(i.no)}</div></div><div style="text-align:right"><b>${esc(BIZ)}</b><br>Chennai, Tamil Nadu<br><small>Sample invoice – DEMO DATA</small></div></header>
  <p><b>Billed to</b><br>${esc(i.customer)}<br>${esc(i.contact)}</p><p>Issue date: ${fmtDate(i.issue)}<br>Due date: ${fmtDate(i.due)}<br>Status: <b>${s}</b>${i.paidOn ? ' on ' + fmtDate(i.paidOn) : ''}</p>
  <table><thead><tr><th>Description</th><th class="num">Amount</th></tr></thead><tbody><tr><td>Goods / services as per order</td><td class="num">${inr(i.amount)}</td></tr></tbody></table>
  <div class="tot">${i.paidOn ? 'Balance due' : 'Amount due'}: ${inr(i.paidOn ? 0 : i.amount)}</div><p style="margin-top:40px;color:#555;font-size:13px">Thank you for your business. This is a demo document generated by BillBridge AI.</p></div>`;
  setTimeout(() => window.print(), 50);
}

/* ---------- Reminders ---------- */
const money = n => inr(n);
const T = {
  en: {
    Friendly: (c, i, d) => `Hi ${c}, hope you're doing well!\n\nThis is a gentle reminder that invoice ${i.no} for ${money(i.amount)} ${d > 0 ? `was due on ${fmtDate(i.due)}` : `is due on ${fmtDate(i.due)}`}. Could you please arrange the payment whenever convenient?\n\nThank you for your continued support!\n\nWarm regards,\n${BIZ}`,
    Professional: (c, i, d) => `Dear ${c},\n\nThis is a reminder that payment of ${money(i.amount)} for invoice ${i.no} ${d > 0 ? `was due on ${fmtDate(i.due)} and is now ${d} day(s) overdue` : `is due on ${fmtDate(i.due)}`}. Kindly arrange the payment at your earliest and share the payment confirmation with us.\n\nIf you have already paid, please ignore this message.\n\nRegards,\n${BIZ}`,
    Urgent: (c, i, d) => `Dear ${c},\n\nURGENT: Invoice ${i.no} for ${money(i.amount)} ${d > 0 ? `was due on ${fmtDate(i.due)} and is ${d} day(s) overdue` : `is due on ${fmtDate(i.due)}`}. Please clear the outstanding amount today or tomorrow to avoid disruption to further supplies. If there is a problem, call us immediately so we can resolve it.\n\nRegards,\n${BIZ}`
  },
  ta: {
    Friendly: (c, i, d) => `வணக்கம் ${c}, நலமாக இருக்கிறீர்களா?\n\nஇன்வாய்ஸ் ${i.no} (தொகை ${money(i.amount)}) ${fmtDate(i.due)} அன்று ${d > 0 ? 'செலுத்த வேண்டியதாக இருந்தது' : 'செலுத்த வேண்டியது'} என்பதை அன்புடன் நினைவூட்டுகிறோம். உங்களுக்கு வசதியான நேரத்தில் தொகையைச் செலுத்தினால் மகிழ்ச்சி.\n\nஉங்கள் தொடர் ஆதரவுக்கு நன்றி!\n\nஅன்புடன்,\n${BIZ}`,
    Professional: (c, i, d) => `மதிப்பிற்குரிய ${c} அவர்களுக்கு,\n\nஇன்வாய்ஸ் ${i.no}-க்கான ${money(i.amount)} தொகை ${fmtDate(i.due)} அன்று செலுத்த வேண்டியது${d > 0 ? `; தற்போது ${d} நாட்கள் தாமதமாகியுள்ளது` : ''}. தயவுசெய்து விரைவில் தொகையைச் செலுத்தி, பணம் செலுத்திய விவரத்தைப் பகிரவும்.\n\nஏற்கனவே செலுத்தியிருந்தால் இந்தச் செய்தியைப் புறக்கணிக்கவும்.\n\nநன்றி,\n${BIZ}`,
    Urgent: (c, i, d) => `${c} அவர்களுக்கு,\n\nஅவசர நினைவூட்டல்: இன்வாய்ஸ் ${i.no}-க்கான ${money(i.amount)} தொகை ${fmtDate(i.due)} அன்று செலுத்த வேண்டியது${d > 0 ? `; ${d} நாட்கள் தாமதமாகிவிட்டது` : ''}. தொடர்ந்து சரக்கு வழங்குவதில் தடை ஏற்படாமல் இருக்க, இன்றோ நாளையோ தொகையைச் செலுத்துமாறு கேட்டுக்கொள்கிறோம். ஏதேனும் சிக்கல் இருந்தால் உடனே தொடர்பு கொள்ளவும்.\n\nநன்றி,\n${BIZ}`
  }
};
function pReminders() {
  const open = db.invoices.filter(i => !i.paidOn).sort((a, b) => a.due.localeCompare(b.due));
  const note = '<div class="note"><b>Demo generator, not live AI.</b> Messages are built from fixed templates in your browser – no external AI service or API is used. Review and edit before sending.</div>';
  if (!open.length) { $('#main').innerHTML = note + `<div class="card">${empty('No unpaid invoices', 'All invoices are paid, or no invoices exist yet. Nothing to remind about.')}</div>`; return; }
  const sel = pendingReminder && open.find(i => i.id === pendingReminder) ? pendingReminder : open[0].id; pendingReminder = null;
  $('#main').innerHTML = note + `<div class="gen"><section class="card"><h2>Reminder settings</h2>
    <div class="field"><label for="rInv">Invoice</label><select id="rInv">${open.map(i => `<option value="${i.id}" ${i.id === sel ? 'selected' : ''}>${esc(i.no)} – ${esc(i.customer)} – ${inr(i.amount)}</option>`).join('')}</select></div>
    <fieldset style="border:0;padding:0;margin:0 0 12px"><legend style="font-weight:600;font-size:13px;margin-bottom:4px">Language</legend><div class="seg"><label><input type="radio" name="lang" value="en" checked><span>English</span></label><label><input type="radio" name="lang" value="ta"><span>தமிழ் (Tamil)</span></label></div></fieldset>
    <fieldset style="border:0;padding:0;margin:0 0 12px"><legend style="font-weight:600;font-size:13px;margin-bottom:4px">Tone</legend><div class="seg">${['Friendly', 'Professional', 'Urgent'].map((t, k) => `<label><input type="radio" name="tone" value="${t}" ${k === 1 ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
    <p id="rMeta" style="color:var(--muted);font-size:13.5px"></p></section>
    <section class="card"><h2>Generated message</h2><div class="field"><label for="msg">Message (editable)</label><textarea id="msg" lang="en"></textarea></div>
    <div class="acts"><button class="btn primary" id="copyBtn">Copy message</button><button class="btn ghost" id="regen">Regenerate</button></div></section></div>`;
  const gen = () => {
    const i = byId($('#rInv').value), l = document.querySelector('[name=lang]:checked').value, t = document.querySelector('[name=tone]:checked').value, d = overdueDays(i);
    $('#msg').value = T[l][t](i.customer, i, d); $('#msg').lang = l;
    $('#rMeta').textContent = `Pending ${inr(i.amount)} · due ${fmtDate(i.due)} · ${d ? d + ' days overdue' : 'not yet overdue'} · to ${i.contact}`;
  };
  document.querySelectorAll('#rInv,[name=lang],[name=tone]').forEach(x => x.onchange = gen); $('#regen').onclick = () => { gen(); toast('Message regenerated.'); };
  $('#copyBtn').onclick = async () => {
    const t = $('#msg').value;
    try { await navigator.clipboard.writeText(t); } catch (e) { $('#msg').select(); document.execCommand('copy'); }
    const i = byId($('#rInv').value); log(`Reminder copied for ${i.customer} (${i.no})`); save(); toast('Message copied to clipboard.');
  };
  gen();
}

/* ---------- Follow-ups ---------- */
function rule(i) {
  const d = overdueDays(i), until = -diff(TODAY, i.due);
  if (d > 30) return { p: 'high', title: 'Escalate now', why: `${d} days overdue – over a month late and the most likely to become a bad debt.`, act: 'Call the owner, send an urgent reminder, hold new credit and agree a payment plan.', tone: 'Urgent' };
  if (d > 14) return { p: 'high', title: 'Urgent reminder + phone call', why: `${d} days overdue – more than two weeks late.`, act: 'Send an urgent reminder and follow up with a phone call within 2 days.', tone: 'Urgent' };
  if (d > 7) return { p: 'med', title: 'Professional reminder', why: `${d} days overdue – past the first week.`, act: 'Send a professional reminder and ask for a payment date.', tone: 'Professional' };
  if (d > 0) return { p: 'med', title: 'Friendly nudge', why: `${d} days overdue – likely an oversight.`, act: 'Send a friendly reminder on WhatsApp or SMS.', tone: 'Friendly' };
  if (until <= 3) return { p: 'low', title: 'Heads-up before due date', why: `Due in ${until} day(s).`, act: 'Send a courtesy reminder so payment arrives on time.', tone: 'Friendly' };
  return null;
}
function pFollowups() {
  const items = db.invoices.filter(i => !i.paidOn).map(i => ({ i, r: rule(i) })).filter(x => x.r)
    .sort((a, b) => overdueDays(b.i) - overdueDays(a.i) || b.i.amount - a.i.amount);
  const note = '<div class="note"><b>Rule-based demo suggestions.</b> Priorities come from simple overdue-day rules (1–7, 8–14, 15–30, 30+ days) and are not AI predictions. Use your own judgement.</div>';
  if (!items.length) { $('#main').innerHTML = note + `<div class="card">${empty('Nothing needs attention', 'No overdue invoices, and none due in the next 3 days.')}</div>`; return; }
  $('#main').innerHTML = note + `<div class="fu">${items.map((x, k) => `<article class="item ${x.r.p}"><div class="rank" aria-label="Priority ${k + 1}">${k + 1}</div>
    <div><h3>${esc(x.i.customer)} · ${esc(x.i.no)} · ${inr(x.i.amount)} ${badge(status(x.i))}</h3><p><b>Why:</b> ${x.r.why}</p><p><b>Suggested action:</b> ${x.r.title} – ${x.r.act}</p></div>
    <button class="btn primary sm" data-a="rem" data-id="${x.i.id}">Draft ${x.r.tone.toLowerCase()} reminder</button></article>`).join('')}</div>`;
}

/* ---------- Customers ---------- */
let CQ = '';
function pCustomers() {
  $('#main').innerHTML = `<div class="tools"><input id="cq" type="search" placeholder="Search customers by name or contact" aria-label="Search customers" value="${esc(CQ)}"></div><div id="cTable"></div>`;
  $('#cq').oninput = e => { CQ = e.target.value; cTable(); }; cTable();
}
function cTable() {
  const q = CQ.trim().toLowerCase(), all = customers(), list = all.filter(c => !q || c.name.toLowerCase().includes(q) || c.contact.toLowerCase().includes(q));
  if (!all.length) { $('#cTable').innerHTML = empty('No customers yet', 'Customers appear automatically when you create invoices.'); return; }
  if (!list.length) { $('#cTable').innerHTML = empty('No matching customers', 'Try a different search.'); return; }
  $('#cTable').innerHTML = `<div class="table-wrap"><table><thead><tr><th>Customer</th><th>Contact</th><th class="num">Invoices</th><th class="num">Total billed</th><th class="num">Outstanding</th></tr></thead><tbody>${list.map(c => `<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.contact)}</td><td class="num">${c.count}</td><td class="num">${inr(c.total)}</td><td class="num" style="${c.out ? 'color:var(--red);font-weight:600' : ''}">${inr(c.out)}</td></tr>`).join('')}</tbody></table></div>`;
}

/* ---------- Reset ---------- */
$('#resetBtn').onclick = () => confirmBox('Reset sample data?', 'All your changes will be replaced with the original demo invoices.', 'Reset data', () => { db = seed(); F.q = ''; F.s = 'All'; CQ = ''; refresh(); toast('Sample data restored.'); });

if (!location.hash) location.hash = '#dashboard'; else route();
if (!localStorage.getItem(KEY)) save();
route();
})();
