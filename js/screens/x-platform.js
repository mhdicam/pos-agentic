/* Orbis v2 — RD-08 platform dashboard screen (replaces the basic `platform` view): KPIs, needs-attention queue, incidents,
   6-month trends, plan mix, health, flags, announcements. Pure render; writes via Orbis.domain.platform. */
(function (g) {
  'use strict';
  var Orbis = g.Orbis, esc = Orbis.esc, idr = Orbis.idr, P = Orbis.domain.platform, A = Orbis.actions, S = Orbis.screens;

  function isPlat(d) { return Orbis.can('platform.read', d.session.role); }
  function canWrite(d) { return Orbis.can('platform.tenant', d.session.role); }
  function actorSwitch(d) {
    return '<label class="sel"><span>Aktor demo</span><select data-change="platformSetActor">' + P.ACTORS.map(function (a) {
      return '<option value="' + esc(a) + '"' + (a === d.platform.actor ? ' selected' : '') + '>' + esc(a) + '</option>';
    }).join('') + '</select></label>';
  }
  function ago(ms) {
    var m = Math.max(0, Math.round((Orbis.clock.now() - ms) / 60000));
    return m < 60 ? m + ' mnt lalu' : m < 1440 ? Math.floor(m / 60) + ' jam lalu' : Math.floor(m / 1440) + ' hari lalu';
  }
  var SEV = { high: ['bad', 'Tinggi'], med: ['warn', 'Sedang'], low: ['mute', 'Rendah'] };
  var KIND_ICON = { OVERDUE_INVOICE: 'card', TRIAL_ENDING: 'clock', SYNC_CONFLICT: 'sync', PENDING_REQUEST: 'shield', PLAN_REQUEST: 'card', GRANT_EXPIRING: 'key', OPEN_INCIDENT: 'zap' };

  function attentionCard(d) {
    var items = P.attention(d);
    var body = items.length ? '<ul class="pa-list">' + items.map(function (i) {
      var sv = SEV[i.severity];
      return '<li class="pa-item pa-' + i.severity + '"><span class="pa-ic">' + Orbis.icon(KIND_ICON[i.kind] || 'zap', 16) + '</span><div class="pa-tx"><b>' + esc(i.title) + '</b><small>' + esc(i.detail) + '</small></div>' +
        '<span class="chip chip-' + sv[0] + '">' + sv[1] + '</span>' + Orbis.btn('Buka', 'go', [i.route]) + '</li>';
    }).join('') + '</ul>' : '<div class="empty"><p>Tidak ada yang perlu ditindak. Semua bersih.</p></div>';
    return Orbis.card('Perlu tindakan', body, '<span class="fine">' + items.length + ' item</span>');
  }

  function incidentCard(d) {
    var list = P.incidents(d), can = canWrite(d);
    var rows = list.map(function (i) {
      var last = i.timeline[i.timeline.length - 1], open = i.status !== 'RESOLVED';
      var tone = i.severity === 'CRITICAL' ? 'bad' : i.severity === 'MAJOR' ? 'warn' : 'mute';
      return '<li class="pi-item"><div class="pi-h"><b>' + esc(i.title) + '</b><span class="chip chip-' + tone + '">' + esc(i.severity) + '</span><span class="chip chip-' + (open ? 'warn' : 'ok') + '">' + esc(i.status) + '</span></div>' +
        '<small class="muted">' + esc(last.note) + ' · ' + esc(last.by) + ' · ' + esc(ago(last.at)) + (i.tenantIds.length ? ' · ' + i.tenantIds.map(function (t) { return esc(tname(d, t)); }).join(', ') : '') + '</small>' +
        '<div class="actions">' + Orbis.btn('Linimasa', 'platformIncTimeline', [i.id]) + (open && can ? Orbis.btn('Perbarui', 'platformIncUpdate', [i.id], { kind: 'primary' }) : '') + '</div></li>';
    }).join('');
    return Orbis.card('Insiden', (rows ? '<ul class="pa-list pi">' + rows + '</ul>' : '<div class="empty"><p>Belum ada insiden.</p></div>'),
      can ? Orbis.btn('Laporkan insiden', 'platformIncReport', null, { icon: 'plus' }) : '');
  }
  function tname(d, id) { var t = d.tenants.filter(function (x) { return x.id === id; })[0]; return t ? t.name : id; }

  function trendsCard(d) {
    var T = P.trends(d), max = Math.max.apply(null, T.months.map(function (m) { return m.revenue; }).concat([1])), maxT = Math.max.apply(null, T.months.map(function (m) { return m.newTenants; }).concat([1]));
    var rev = '<div class="bars" role="img" aria-label="Pendapatan invoice lunas 6 bulan">' + T.months.map(function (m) {
      return '<div class="bar"><div class="bar-f" style="height:' + Math.round(m.revenue / max * 100) + '%"></div><div class="bar-l">' + esc(m.label) + '</div><div class="bar-v">' + esc(m.revenue ? idr(m.revenue) : '-') + '</div></div>';
    }).join('') + '</div>';
    var nt = '<div class="pt-row">' + T.months.map(function (m) {
      return '<div class="pt-c"><b>' + esc(m.newTenants) + '</b><i style="height:' + (m.newTenants ? 6 + Math.round(m.newTenants / maxT * 26) : 3) + 'px"></i><span>' + esc(m.label) + '</span></div>';
    }).join('') + '</div>';
    var s = T.snapshot, totalMix = Math.max(1, s.total);
    var mix = s.planMix.map(function (p) {
      return '<div class="pm-r"><span>' + esc(p.name) + '</span><div class="meter"><div style="width:' + Math.round(p.count / totalMix * 100) + '%"></div></div><b>' + esc(p.count) + '</b></div>';
    }).join('');
    var delta = T.revenueDelta == null ? '' : '<span class="chip chip-' + (T.revenueDelta >= 0 ? 'ok' : 'bad') + '">' + (T.revenueDelta >= 0 ? '+' : '') + T.revenueDelta + '% vs bulan lalu</span>';
    return Orbis.card('Pendapatan invoice lunas · 6 bulan', rev, delta) +
      '<div class="grid cols2">' + Orbis.card('Tenant baru per bulan', nt) +
      Orbis.card('Komposisi paket', mix + '<p class="fine mt">' + esc(s.active) + ' aktif · ' + esc(s.trialing) + ' trial · ' + esc(s.suspended) + ' ditangguhkan (' + esc(s.suspendedPct) + '%)</p>') + '</div>';
  }

  S.platform = function (d) {
    if (!isPlat(d)) return Orbis.empty('Layar ini hanya untuk peran platform.');
    var k = P.dashboard(d), T = P.trends(d), sn = T.snapshot;
    var health = P.HEALTH.map(function (h) { return '<li>' + esc(h.name) + ' ' + Orbis.chip(h.status === 'OK' ? 'ACTIVE' : 'PENDING', h.status) + '</li>'; }).join('');
    var flags = d.platform.flags.map(function (f) {
      return '<li>' + esc(f.name) + ' ' + Orbis.chip(f.on ? 'ACTIVE' : 'OFFLINE', f.on ? 'ON' : 'OFF') + ' ' + Orbis.btn('Toggle', 'platformFlag', [f.id], { disabled: !canWrite(d) }) + '</li>';
    }).join('');
    var ann = canWrite(d) ?
      '<div id="ann-form"><div class="fld"><label for="ann-t">Judul</label><input id="ann-t" name="title"></div><div class="fld"><label for="ann-b">Isi</label><textarea id="ann-b" name="body" rows="2"></textarea></div>' +
      Orbis.btn('Simpan draft', 'platformAnnounce', null, { kind: 'primary' }) + '</div>' : '<p class="fine">Hanya platform admin yang dapat membuat pengumuman.</p>';
    var drafts = (d.platform.announcements || []).map(function (a) { return '<li>' + esc(a.title) + ' ' + Orbis.chip('DRAFT') + '</li>'; }).join('');
    return Orbis.pageHead('Dashboard Platform', 'Ringkasan lintas tenant', actorSwitch(d)) +
      '<div class="grid stats stats-w">' + Orbis.stat('MRR', idr(sn.mrr), 'Tenant ACTIVE saja; trial = 0') + Orbis.stat('Tenant aktif', String(sn.active), sn.trialing + ' trial · ' + sn.suspended + ' ditangguhkan') +
      Orbis.stat('ARPA', idr(sn.arpa), 'rata-rata per tenant aktif') + Orbis.stat('Permintaan terbuka', String(k.openRequests), k.activeGrants + ' grant aktif') +
      Orbis.stat('Antrean sinkron', String(k.pendingSync), k.conflicts + ' konflik') + '</div>' +
      '<div class="grid pa-2">' + attentionCard(d) + incidentCard(d) + '</div>' + trendsCard(d) +
      '<div class="grid cols2">' + Orbis.card('Kesehatan sistem', '<ul class="list">' + health + '</ul>') + Orbis.card('Feature flag', '<ul class="list">' + flags + '</ul>') + '</div>' +
      Orbis.card('Pengumuman (draft)', ann + '<ul class="list">' + drafts + '</ul>');
  };

  /* ---------- incident actions ---------- */
  A.platformIncReport = function () {
    var d = Orbis.db();
    Orbis.modal('Laporkan insiden', Orbis.field('Judul', 'title', '') + Orbis.field('Tingkat keparahan', 'severity', 'MINOR', { type: 'select', options: P.SEVERITIES }) +
      Orbis.field('Tenant terdampak (opsional)', 'tenant', '', { type: 'select', options: [['', 'Tidak spesifik']].concat(d.tenants.map(function (t) { return [t.id, t.name]; })) }) +
      Orbis.field('Catatan awal (min 5 karakter)', 'note', '', { type: 'textarea' }), Orbis.btn('Laporkan', 'platformIncReportSubmit', null, { kind: 'primary' }));
  };
  A.platformIncReportSubmit = function () {
    var f = Orbis.formData(); P.reportIncident({ title: f.title, severity: f.severity, tenantIds: f.tenant ? [f.tenant] : [], note: f.note });
    Orbis.closeModal(); Orbis.toast('Insiden dilaporkan');
  };
  A.platformIncUpdate = function (id) {
    Orbis.modal('Perbarui insiden', '<input type="hidden" name="id" value="' + esc(id) + '">' + Orbis.field('Status', 'status', 'IDENTIFIED', { type: 'select', options: P.INCIDENT_STATUSES }) +
      Orbis.field('Catatan (min 5 karakter)', 'note', '', { type: 'textarea' }), Orbis.btn('Simpan', 'platformIncUpdateSubmit', null, { kind: 'primary' }));
  };
  A.platformIncUpdateSubmit = function () {
    var f = Orbis.formData(); P.updateIncident(f.id, { status: f.status, note: f.note });
    Orbis.closeModal(); Orbis.toast('Insiden diperbarui');
  };
  A.platformIncTimeline = function (id) {
    var inc = Orbis.read(function (d) { return P.incidents(d).filter(function (x) { return x.id === id; })[0]; });
    Orbis.modal('Linimasa: ' + inc.title, '<ol class="pi-tl">' + inc.timeline.map(function (e) {
      return '<li><span class="chip chip-' + (e.status === 'RESOLVED' ? 'ok' : 'warn') + '">' + esc(e.status) + '</span> <b>' + esc(e.note) + '</b><small class="muted">' + esc(e.by) + ' · ' + esc(Orbis.fmtTime(e.at)) + '</small></li>';
    }).join('') + '</ol>');
  };
})(typeof window !== 'undefined' ? window : globalThis);
