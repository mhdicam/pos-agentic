/* Orbis v2 — RD-08 platform dashboard: needs-attention queue, business trends, managed incidents.
   Read-only analytics over existing platform data (invoices, tenants, outbox, requests, grants) + an incident log.
   Writes are platform-admin only ('platform.tenant'); support may read ('platform.read'). Client simulation, integer IDR.
   ponytail: system HEALTH stays static (P.HEALTH) until a real status feed exists; trends use tenant.createdAt and invoice.paidAt. */
(function (g) {
  'use strict';
  var Orbis = g.Orbis, P = Orbis.domain.platform, DAY = 86400000, WIB = 7 * 3600000;

  P.OVERDUE_DAYS = 14; P.TRIAL_WARN_DAYS = 7; P.GRANT_WARN_MIN = 30;
  P.SEVERITIES = ['MINOR', 'MAJOR', 'CRITICAL'];
  P.INCIDENT_STATUSES = ['INVESTIGATING', 'IDENTIFIED', 'MONITORING', 'RESOLVED'];

  /* ---------- seed: believable portfolio so the dashboard is never empty ---------- */
  Orbis.seedHooks.push(function (db, T0) {
    var pf = db.platform;
    pf.incidents = [
      { id: Orbis.nextId(db, 'INC', 3), title: 'Latensi webhook WhatsApp meningkat', severity: 'MINOR', status: 'MONITORING', tenantIds: [], createdAt: T0 - 3 * 3600000, resolvedAt: null,
        timeline: [{ at: T0 - 3 * 3600000, by: 'admin_ops', status: 'INVESTIGATING', note: 'Latensi webhook di atas 4 detik' }, { at: T0 - 90 * 60000, by: 'admin_ops', status: 'MONITORING', note: 'Penyedia kanal sudah menambah kapasitas, dipantau' }] },
      { id: Orbis.nextId(db, 'INC', 3), title: 'Sinkronisasi pembayaran QRIS tertunda 4 menit', severity: 'MAJOR', status: 'RESOLVED', tenantIds: ['t1'], createdAt: T0 - 2 * DAY, resolvedAt: T0 - 2 * DAY + 25 * 60000,
        timeline: [{ at: T0 - 2 * DAY, by: 'admin_ops', status: 'INVESTIGATING', note: 'Callback QRIS terlambat' }, { at: T0 - 2 * DAY + 25 * 60000, by: 'admin_sec', status: 'RESOLVED', note: 'Antrean callback dikosongkan, normal kembali' }] }
    ];
    db.tenants.forEach(function (t) {
      if (t.id === 't1') t.createdAt = T0 - 150 * DAY;
      if (t.id === 't2') { t.createdAt = T0 - 9 * DAY; t.trialEndsAt = T0 + 4 * DAY; }
    });
    for (var k = 1; k <= 5; k++) {
      pf.invoices.push({ id: 'INV-h0' + k, tenant: 't1', amount: 399000, status: 'PAID', note: 'Langganan Growth', createdAt: T0 - k * 30 * DAY - 2 * DAY, paidAt: T0 - k * 30 * DAY });
    }
    db.seq = db.seq || {}; db.seq.INV = Math.max(db.seq.INV || 0, 2);   // seed already holds INV-001/002: new invoices must not reuse those ids
    pf.invoices.push({ id: 'INV-h06', tenant: 't1', amount: 399000, status: 'UNPAID', note: 'Langganan Growth', createdAt: T0 - 18 * DAY });
  });

  function now() { return Orbis.clock.now(); }
  function tenantName(d, id) { var t = d.tenants.filter(function (x) { return x.id === id; })[0]; return t ? t.name : id; }
  function days(ms) { return Math.floor(ms / DAY); }

  /* ======================= incidents ======================= */
  P.incidents = function (d) {
    Orbis.require('platform.read', d.session.role);
    return (d.platform.incidents || []).slice().sort(function (a, b) {
      var ao = a.status === 'RESOLVED' ? 1 : 0, bo = b.status === 'RESOLVED' ? 1 : 0;
      return ao - bo || b.createdAt - a.createdAt;
    });
  };
  P.reportIncident = function (o) {
    Orbis.require('platform.tenant'); o = o || {};
    return Orbis.tx(function (d, ctx) {
      var title = String(o.title || '').trim();
      Orbis.need(title.length >= 5, 'VALIDATION', 'Judul insiden minimal 5 karakter');
      Orbis.need(P.SEVERITIES.indexOf(o.severity) >= 0, 'VALIDATION', 'Tingkat keparahan tidak valid');
      var ids = (o.tenantIds || []).filter(Boolean);
      ids.forEach(function (id) { Orbis.need(d.tenants.some(function (t) { return t.id === id; }), 'NOT_FOUND', 'Tenant terdampak tidak ditemukan'); });
      var note = Orbis.reason(o.note, 'Catatan awal');
      var at = now(), inc = { id: Orbis.nextId(d, 'INC', 3), title: title, severity: o.severity, status: 'INVESTIGATING', tenantIds: ids, createdAt: at, resolvedAt: null,
        timeline: [{ at: at, by: d.platform.actor || ctx.actor, status: 'INVESTIGATING', note: note }] };
      (d.platform.incidents = d.platform.incidents || []).push(inc);
      return inc;
    }, { audit: function (i) { return { action: 'platform.incident.report', entity: 'incident', entityId: i.id, detail: { severity: i.severity } }; } });
  };
  P.updateIncident = function (id, o) {
    Orbis.require('platform.tenant'); o = o || {};
    return Orbis.tx(function (d, ctx) {
      var inc = (d.platform.incidents || []).filter(function (x) { return x.id === id; })[0];
      if (!inc) throw Orbis.Err('NOT_FOUND', 'Insiden tidak ditemukan');
      if (inc.status === 'RESOLVED') throw Orbis.Err('INCIDENT_CLOSED', 'Insiden sudah selesai dan tidak dapat diubah');
      Orbis.need(P.INCIDENT_STATUSES.indexOf(o.status) >= 0, 'VALIDATION', 'Status insiden tidak valid');
      var note = Orbis.reason(o.note, 'Catatan');
      inc.status = o.status;
      if (o.status === 'RESOLVED') inc.resolvedAt = now();
      inc.timeline.push({ at: now(), by: d.platform.actor || ctx.actor, status: o.status, note: note });
      return inc;
    }, { audit: function (i) { return { action: 'platform.incident.update', entity: 'incident', entityId: i.id, detail: { status: i.status } }; } });
  };

  /* ======================= needs-attention queue ======================= */
  var RANK = { high: 0, med: 1, low: 2 };
  /** Items: {id, kind, severity, title, detail, tenantId, route, at}. Sorted by severity then oldest first. */
  P.attention = function (d) {
    Orbis.require('platform.read', d.session.role);
    var t = now(), out = [];
    function add(kind, severity, title, detail, tenantId, route, at, key) { out.push({ id: kind + ':' + (key || tenantId || out.length), kind: kind, severity: severity, title: title, detail: detail, tenantId: tenantId || null, route: route, at: at || t }); }

    (d.platform.invoices || []).forEach(function (i) {
      if (i.status !== 'UNPAID') return;
      var age = days(t - i.createdAt);
      if (age > P.OVERDUE_DAYS) add('OVERDUE_INVOICE', 'high', 'Invoice ' + i.id + ' lewat jatuh tempo ' + age + ' hari', tenantName(d, i.tenant) + ' · ' + Orbis.idr(i.amount), i.tenant, 'platform-billing', i.createdAt, i.id);
    });
    d.tenants.forEach(function (x) {
      if (x.status !== 'TRIALING' || !x.trialEndsAt) return;
      var left = x.trialEndsAt - t;
      if (left < 0) add('TRIAL_ENDING', 'high', 'Masa trial ' + x.name + ' sudah berakhir', 'Berakhir ' + days(-left) + ' hari lalu · ubah status atau konversi ke paket', x.id, 'platform-tenants', x.trialEndsAt);
      else if (left <= P.TRIAL_WARN_DAYS * DAY) add('TRIAL_ENDING', 'med', 'Trial ' + x.name + ' berakhir ' + (days(left) === 0 ? 'hari ini' : 'dalam ' + days(left) + ' hari'), 'Hubungi owner untuk memilih paket', x.id, 'platform-tenants', x.trialEndsAt);
    });
    var conflicts = {};
    (d.outbox || []).forEach(function (x) { if (x.status === 'CONFLICT') conflicts[x.tenant] = (conflicts[x.tenant] || 0) + 1; });
    Object.keys(conflicts).forEach(function (tid) { add('SYNC_CONFLICT', 'high', conflicts[tid] + ' transaksi offline konflik', tenantName(d, tid) + ' · perlu diselesaikan di Armada POS', tid, 'platform-fleet'); });
    (d.platform.requests || []).forEach(function (r) {
      if (r.status === 'PENDING') add('PENDING_REQUEST', 'med', (r.action === 'TENANT_STATUS' ? 'Ubah status ' + tenantName(d, r.tenantId) + ' → ' + r.toStatus : 'Grant support ' + tenantName(d, r.tenantId)) + ' menunggu checker', 'Diajukan ' + r.maker, r.tenantId, 'platform-approvals', r.createdAt, r.id);
    });
    (d.planRequests || []).forEach(function (r) {
      if (r.status === 'PENDING') add('PLAN_REQUEST', 'med', 'Permintaan paket ' + tenantName(d, r.tenant) + ': ' + r.from + ' → ' + r.to, r.note || 'Menunggu persetujuan platform admin', r.tenant, 'platform-billing', r.at, r.id);
    });
    P.activeGrants(d).forEach(function (gr) {
      var left = gr.expiresAt - t;
      if (left <= P.GRANT_WARN_MIN * 60000) add('GRANT_EXPIRING', 'low', 'Grant support ' + tenantName(d, gr.tenantId) + ' habis ' + Math.max(1, Math.ceil(left / 60000)) + ' menit lagi', 'Akses tenant akan tertutup otomatis', gr.tenantId, 'platform-approvals', gr.expiresAt, gr.id);
    });
    (d.platform.incidents || []).forEach(function (i) {
      if (i.status === 'RESOLVED') return;
      add('OPEN_INCIDENT', i.severity === 'MINOR' ? 'low' : 'high', i.title, i.severity + ' · ' + i.status, null, 'platform', i.createdAt, i.id);
    });
    return out.sort(function (a, b) { return RANK[a.severity] - RANK[b.severity] || a.at - b.at; });
  };

  /* ======================= business trends ======================= */
  function monthKey(ms) { return new Date(ms + WIB).toISOString().slice(0, 7); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  /** months oldest -> newest (default 6) + snapshot of the current portfolio. */
  P.trends = function (d, nMonths) {
    Orbis.require('platform.read', d.session.role);
    nMonths = nMonths || 6;
    var t = now(), cur = new Date(t + WIB), months = [];
    for (var i = nMonths - 1; i >= 0; i--) {
      var dt = new Date(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth() - i, 1));
      months.push({ key: dt.toISOString().slice(0, 7), label: MON[dt.getUTCMonth()], newTenants: 0, revenue: 0 });
    }
    var by = {}; months.forEach(function (m) { by[m.key] = m; });
    d.tenants.forEach(function (x) { var m = by[monthKey(x.createdAt || t)]; if (m) m.newTenants++; });
    (d.platform.invoices || []).forEach(function (inv) { if (inv.status !== 'PAID') return; var m = by[monthKey(inv.paidAt || inv.createdAt)]; if (m) m.revenue += inv.amount; });
    var count = function (s) { return d.tenants.filter(function (x) { return x.status === s; }).length; };
    var active = count('ACTIVE'), mrr = P.mrr(d), mix = {};
    d.tenants.forEach(function (x) { mix[x.plan] = (mix[x.plan] || 0) + 1; });
    var last = months[months.length - 1], prev = months[months.length - 2];
    return {
      months: months,
      revenueDelta: prev && prev.revenue ? Math.round((last.revenue - prev.revenue) / prev.revenue * 100) : null,
      snapshot: {
        mrr: mrr, arpa: active ? Math.round(mrr / active) : 0, active: active, trialing: count('TRIALING'), suspended: count('SUSPENDED'), total: d.tenants.length,
        suspendedPct: d.tenants.length ? Math.round(count('SUSPENDED') / d.tenants.length * 100) : 0,
        planMix: d.plans.map(function (p) { return { plan: p.id, name: p.name, count: mix[p.id] || 0 }; })
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
