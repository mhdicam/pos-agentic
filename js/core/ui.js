/* Orbis v2 — UI kit. Everything returns HTML strings built with Orbis.esc; handlers are looked up by
   name in Orbis.actions via data-act (no inline JS strings with user data). */
(function (g) {
  'use strict';
  var Orbis = g.Orbis, esc = Orbis.esc;

  /* Line icons, 24px grid, round caps (Lucide-style geometry, ISC). One distinct glyph per route; legacy keys alias to them. */
  var ICONS = {
    dashboard: '<rect width="7" height="9" x="3" y="3" rx="1.5"/><rect width="7" height="5" x="14" y="3" rx="1.5"/><rect width="7" height="9" x="14" y="12" rx="1.5"/><rect width="7" height="5" x="3" y="16" rx="1.5"/>',
    bars: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
    register: '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M8 6h8M16 14v4M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01"/>',
    orders: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
    sync: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    storefront: '<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M10 20v-5h4v5"/>',
    package: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 8.7 5 8.7-5"/>',
    basket: '<path d="m15 11-1 9"/><path d="m19 11-4-7"/><path d="M2 11h20"/><path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4"/><path d="m5 11 4-7"/><path d="m9 11 1 9"/>',
    layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="m9 15 6-6"/><path d="M9.5 9.5h.01M14.5 14.5h.01"/>',
    zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M13 8H7M17 12H7"/>',
    route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
    banknote: '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    trending: '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
    coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    sliders: '<path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
    calendar: '<path d="M8 2v4M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/>',
    key: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
    card: '<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/>',
    plug: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
    bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2M20 14h2M15 13v2M9 13v2"/>',
    scroll: '<path d="M15 12h-5M15 8h-5"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4M10 10h4M10 14h4M10 18h4"/>',
    device: '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>',
    truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    panel: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', plus: '<path d="M5 12h14M12 5v14"/>', check: '<path d="M20 6 9 17l-5-5"/>'
  };
  /* legacy names used by screens/modules -> new glyphs */
  ['grid:dashboard', 'chart:bars', 'cart:register', 'receipt:orders', 'store:storefront', 'box:package', 'tag:ticket', 'chat:message', 'cash:banknote', 'spark:bot', 'list:scroll'].forEach(function (x) { var p = x.split(':'); ICONS[p[0]] = ICONS[p[1]]; });
  /* each route gets its own icon regardless of the name a nav entry passes (navs reuse names such as 'tag'/'cash') */
  var ROUTE_ICON = { overview: 'dashboard', reports: 'bars', pos: 'register', orders: 'orders', sync: 'sync', storefront: 'storefront', catalog: 'package', procurement: 'basket', stock: 'layers',
    members: 'users', promos: 'ticket', autopromos: 'zap', inbox: 'message', dispatch: 'route', cod: 'banknote', expenses: 'wallet', pnl: 'trending', fees: 'coins', refunds: 'undo', shifts: 'clock',
    settings: 'sliders', team: 'users', attendance: 'calendar', roles: 'key', billing: 'card', integrations: 'plug', ai: 'bot', audit: 'scroll', courier: 'route', 'courier-cash': 'banknote',
    platform: 'dashboard', 'platform-tenants': 'building', 'platform-billing': 'card', 'platform-approvals': 'shield', 'platform-fleet': 'device', 'platform-audit': 'scroll' };
  Orbis.routeIcon = function (route, fallback) { return ROUTE_ICON[route] || fallback; };
  Orbis.icon = function (n, size) {
    return '<svg width="' + (size || 18) + '" height="' + (size || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || ICONS.grid) + '</svg>';
  };

  /** Status chips always carry text (never colour alone) — design-system rule. */
  var TONE = {
    ACTIVE: 'ok', PAID: 'ok', DELIVERED: 'ok', COMPLETED: 'ok', VERIFIED: 'ok', APPROVED: 'ok', RECEIVED: 'ok', ONLINE: 'ok', ACCEPTED: 'ok', READY: 'ok', connected: 'ok', RECONCILED: 'ok', WON: 'ok',
    PENDING: 'warn', PLACED: 'warn', PREPARING: 'warn', ASSIGNED: 'warn', SUBMITTED: 'warn', REQUESTED: 'warn', TRIALING: 'warn', DRAFT: 'warn', COLLECTION_PENDING: 'warn', PENDING_SYNC: 'warn', PARTIAL: 'warn', READY_FOR_ASSIGNMENT: 'warn', SENT: 'warn', SUBMITTED_COUNT: 'warn', COUNTING: 'warn', RETRY_PENDING: 'warn', AWAITING_APPROVAL: 'warn',
    CANCELLED: 'bad', REJECTED: 'bad', FAILED: 'bad', DELIVERY_FAILED: 'bad', DISPUTED: 'bad', SUSPENDED: 'bad', REVOKED: 'bad', FLAGGED: 'bad', CONFLICT: 'bad', OFFLINE: 'mute', RETURN_TO_STORE: 'bad', RETURNED: 'mute', REFUNDED: 'mute'
  };
  Orbis.chip = function (status, label) {
    return '<span class="chip chip-' + (TONE[status] || 'mute') + '">' + esc(label || String(status).replace(/_/g, ' ')) + '</span>';
  };

  Orbis.btn = function (label, act, args, opts) {
    opts = opts || {};
    var data = args ? ' data-args="' + esc(JSON.stringify(args)) + '"' : '';
    var dis = opts.disabled ? ' disabled' : '';
    return '<button type="button" class="btn ' + (opts.kind ? 'btn-' + opts.kind : '') + '" data-act="' + esc(act) + '"' + data + dis + (opts.title ? ' title="' + esc(opts.title) + '"' : '') + '>' + (opts.icon ? Orbis.icon(opts.icon, 16) : '') + esc(label) + '</button>';
  };

  Orbis.card = function (title, body, right) {
    return '<section class="card"><header class="card-h"><h3>' + esc(title) + '</h3><div>' + (right || '') + '</div></header><div class="card-b">' + body + '</div></section>';
  };
  Orbis.stat = function (label, value, sub) {
    return '<div class="stat"><div class="stat-l">' + esc(label) + '</div><div class="stat-v">' + esc(value) + '</div>' + (sub ? '<div class="stat-s">' + esc(sub) + '</div>' : '') + '</div>';
  };
  Orbis.empty = function (msg, cta) {
    return '<div class="empty"><p>' + esc(msg) + '</p>' + (cta || '') + '</div>';
  };
  /** cols: [{k, label, fmt?(row)->html, right?}] ; fmt output is trusted HTML so it must use esc itself. */
  Orbis.table = function (cols, rows, emptyMsg) {
    if (!rows.length) return Orbis.empty(emptyMsg || 'Belum ada data.');
    var h = '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + cols.map(function (c) { return '<th' + (c.right ? ' class="r"' : '') + '>' + esc(c.label) + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr>' + cols.map(function (c) { return '<td' + (c.right ? ' class="r"' : '') + ' data-l="' + esc(c.label) + '">' + (c.fmt ? c.fmt(r) : esc(r[c.k])) + '</td>'; }).join('') + '</tr>';
    });
    return h + '</tbody></table></div>';
  };
  Orbis.field = function (label, name, value, o) {
    o = o || {};
    var t = o.type || 'text';
    var id = 'f-' + name;
    var inner;
    if (t === 'select') {
      inner = '<select id="' + id + '" name="' + esc(name) + '">' + (o.options || []).map(function (x) {
        var v = Array.isArray(x) ? x[0] : x, l = Array.isArray(x) ? x[1] : x;
        return '<option value="' + esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + esc(l) + '</option>';
      }).join('') + '</select>';
    } else if (t === 'textarea') {
      inner = '<textarea id="' + id + '" name="' + esc(name) + '" rows="3">' + esc(value) + '</textarea>';
    } else if (t === 'checkbox') {
      return '<label class="chk"><input id="' + id + '" type="checkbox" name="' + esc(name) + '"' + (value ? ' checked' : '') + '> ' + esc(label) + '</label>';
    } else {
      inner = '<input id="' + id + '" type="' + t + '" name="' + esc(name) + '" value="' + esc(value) + '"' + (o.min != null ? ' min="' + o.min + '"' : '') + (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') + '>';
    }
    return '<div class="fld"><label for="' + id + '">' + esc(label) + '</label>' + inner + (o.hint ? '<small>' + esc(o.hint) + '</small>' : '') + '</div>';
  };
  Orbis.tabs = function (items, active, act) {
    return '<div class="tabs" role="tablist">' + items.map(function (t) {
      return '<button type="button" role="tab" class="tab' + (t[0] === active ? ' on' : '') + '" aria-selected="' + (t[0] === active) + '" data-act="' + esc(act) + '" data-args="' + esc(JSON.stringify([t[0]])) + '">' + esc(t[1]) + '</button>';
    }).join('') + '</div>';
  };
  Orbis.pageHead = function (title, sub, right) {
    return '<div class="ph"><div><h1>' + esc(title) + '</h1>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div><div class="ph-r">' + (right || '') + '</div></div>';
  };

  /* ---------- modal ---------- */
  var lastFocus = null;
  Orbis.modal = function (title, bodyHtml, footHtml) {
    Orbis.closeModal(true);
    lastFocus = document.activeElement;
    var root = document.getElementById('modal-root');
    root.innerHTML = '<div class="ov" data-act="closeModal"></div><div class="mdl" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><header class="mdl-h"><h3>' + esc(title) + '</h3><button type="button" class="ico" data-act="closeModal" aria-label="Tutup">' + Orbis.icon('x') + '</button></header><form class="mdl-b" id="modal-form" onsubmit="return false">' + bodyHtml + '</form>' + (footHtml ? '<footer class="mdl-f">' + footHtml + '</footer>' : '') + '</div>';
    document.body.classList.add('lock');
    var first = root.querySelector('input,select,textarea,button.btn');
    if (first) first.focus();
  };
  Orbis.closeModal = function (silent) {
    var root = document.getElementById('modal-root');
    if (!root || !root.innerHTML) return;
    root.innerHTML = ''; document.body.classList.remove('lock');
    if (!silent && lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* element gone */ } }
  };
  /** Read the open modal form into a plain object. */
  Orbis.formData = function () {
    var f = document.getElementById('modal-form'); var o = {};
    if (!f) return o;
    Array.prototype.forEach.call(f.elements, function (el) {
      if (!el.name) return;
      o[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return o;
  };
  /** Read inputs from any container by name (for inline forms). */
  Orbis.readForm = function (selector) {
    var root = document.querySelector(selector); var o = {};
    if (!root) return o;
    Array.prototype.forEach.call(root.querySelectorAll('[name]'), function (el) { o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
    return o;
  };

  /* ---------- toast (aria-live) ---------- */
  Orbis.toast = function (msg, bad) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg; el.className = 'toast show' + (bad ? ' bad' : '');
    clearTimeout(Orbis._tt); Orbis._tt = setTimeout(function () { el.className = 'toast'; }, 3600);
  };
})(typeof window !== 'undefined' ? window : globalThis);
