/* RD08-14..23: platform dashboard attention queue, trends, incidents. */
var PDASH_DAY = 86400000;
function pdashActor(O, actor) { O.tx(d => { d.platform.actor = actor || 'admin_ops'; }); }
function pdashKinds(O) { return O.read(d => O.domain.platform.attention(d)).map(i => i.kind); }

test('RD08-15 overdue invoice: unpaid older than 14 days is high severity, paid or recent is not', (O, T) => {
  T.as('platform'); const P = O.domain.platform;
  const seeded = O.read(d => P.attention(d)).filter(i => i.kind === 'OVERDUE_INVOICE');
  T.eq(seeded.length, 1, 'seed has one 18-day-old unpaid invoice'); T.eq(seeded[0].severity, 'high'); T.eq(seeded[0].route, 'platform-billing');
  const fresh = P.createInvoice('t2', 149000);
  T.eq(O.read(d => P.attention(d)).filter(i => i.kind === 'OVERDUE_INVOICE').length, 1, 'new invoice is not overdue');
  O.clock.advance(15 * PDASH_DAY);
  T.eq(O.read(d => P.attention(d)).filter(i => i.kind === 'OVERDUE_INVOICE').length, 2, 'now both overdue');
  P.markPaid(fresh.id);
  T.eq(O.read(d => P.attention(d)).filter(i => i.kind === 'OVERDUE_INVOICE').length, 1, 'paid invoice leaves the queue');
});

test('RD08-16 trial ending: medium within 7 days, high after the end date', (O, T) => {
  T.as('platform'); const P = O.domain.platform;
  let it = O.read(d => P.attention(d)).filter(i => i.kind === 'TRIAL_ENDING')[0];
  T.eq(it.severity, 'med'); T.eq(it.tenantId, 't2'); T.eq(it.route, 'platform-tenants');
  O.clock.advance(5 * PDASH_DAY);
  it = O.read(d => P.attention(d)).filter(i => i.kind === 'TRIAL_ENDING')[0];
  T.eq(it.severity, 'high', 'past trial end');
  O.tx(d => { d.tenants.find(t => t.id === 't2').status = 'ACTIVE'; });
  T.eq(O.read(d => P.attention(d)).filter(i => i.kind === 'TRIAL_ENDING').length, 0, 'converted tenant leaves the queue');
});

test('RD08-14/17/23 queue sources, severity order, links', (O, T) => {
  T.as('platform'); const P = O.domain.platform;
  pdashActor(O);
  P.request('TENANT_STATUS', { tenantId: 't2', status: 'ACTIVE', reason: 'konversi trial' });
  O.tx(d => { d.outbox.push({ id: 'OBX-x', tenant: 't1', deviceId: 'x', clientEventId: 'e1', payload: {}, status: 'CONFLICT', createdAt: O.clock.now(), attempts: 1 }); d.planRequests = [{ id: 'PLR-1', tenant: 't1', from: 'growth', to: 'scale', note: 'butuh outlet', status: 'PENDING', at: O.clock.now() }]; });
  P.reportIncident({ title: 'Database lambat', severity: 'CRITICAL', note: 'Query lambat di region utama' });
  const list = O.read(d => P.attention(d)), k = list.map(i => i.kind);
  ['OVERDUE_INVOICE', 'TRIAL_ENDING', 'SYNC_CONFLICT', 'PENDING_REQUEST', 'PLAN_REQUEST', 'OPEN_INCIDENT'].forEach(x => T.ok(k.indexOf(x) >= 0, 'has ' + x));
  const rank = { high: 0, med: 1, low: 2 };
  T.ok(list.every((i, n) => n === 0 || rank[list[n - 1].severity] <= rank[i.severity]), 'sorted high -> low');
  T.ok(list.every(i => i.route && i.title), 'every item has a title and a route');
  T.eq(list.find(i => i.kind === 'OPEN_INCIDENT' && /Database/.test(i.title)).severity, 'high', 'critical open incident is high');
  T.eq(list.find(i => i.kind === 'OPEN_INCIDENT' && /WhatsApp/.test(i.title)).severity, 'low', 'minor monitoring incident is low');
  T.eq(k.indexOf('SYNC_CONFLICT') >= 0 && list.filter(i => i.kind === 'SYNC_CONFLICT').length, 1, 'conflicts grouped per tenant');
});

test('RD08-17 grant expiring within 30 minutes appears, resolved incidents do not', (O, T) => {
  T.as('platform'); const P = O.domain.platform;
  pdashActor(O); const r = P.request('SUPPORT_GRANT', { tenantId: 't1', minutes: 20, reason: 'bantu setup' });
  pdashActor(O, 'admin_sec'); P.approve(r.id);
  T.ok(pdashKinds(O).indexOf('GRANT_EXPIRING') >= 0, '20 minute grant is already within 30 minutes');
  O.clock.advance(21 * 60000);
  T.eq(pdashKinds(O).indexOf('GRANT_EXPIRING'), -1, 'expired grant is gone');
  T.eq(O.read(d => P.attention(d)).filter(i => /QRIS/.test(i.title)).length, 0, 'resolved incident not queued');
});

test('RD08-18 trends: 6 months, new tenants and paid revenue by month, snapshot', (O, T) => {
  T.as('platform'); const P = O.domain.platform;
  const t = O.read(d => P.trends(d));
  T.eq(t.months.length, 6); T.ok(t.months.every(m => /^\d{4}-\d{2}$/.test(m.key)));
  T.eq(t.months.reduce((s, m) => s + m.revenue, 0), 399000 * 6, 'six paid invoices (5 history + seeded INV-001) fall inside the window; the unpaid one is excluded');
  T.eq(t.months.reduce((s, m) => s + m.newTenants, 0), 2, 'both seeded tenants (150 and 9 days old) fall inside the window');
  T.eq(t.snapshot.mrr, 399000); T.eq(t.snapshot.active, 1); T.eq(t.snapshot.trialing, 1); T.eq(t.snapshot.arpa, 399000); T.eq(t.snapshot.suspendedPct, 0);
  T.eq(t.snapshot.planMix.find(p => p.plan === 'growth').count, 1);
  const ids = O.db().platform.invoices.map(i => i.id); const inv = P.createInvoice('t1', 50000);
  T.ok(ids.indexOf(inv.id) < 0, 'new invoice id never reuses a seeded id'); P.markPaid(inv.id);
  const t2 = O.read(d => P.trends(d));
  T.eq(t2.months[5].revenue, t.months[5].revenue + 50000, 'paid invoice lands in current month');
});

test('RD08-19/20/21 incident lifecycle: report, update with note, resolve, closed', (O, T) => {
  T.as('platform'); const P = O.domain.platform;
  const n = O.db().audit.length;
  T.throws(() => P.reportIncident({ title: 'abc', severity: 'MINOR', note: 'catatan awal' }), 'VALIDATION');
  T.throws(() => P.reportIncident({ title: 'Gateway error', severity: 'HUGE', note: 'catatan awal' }), 'VALIDATION');
  T.throws(() => P.reportIncident({ title: 'Gateway error', severity: 'MAJOR', note: 'x' }), 'REASON_REQUIRED');
  T.throws(() => P.reportIncident({ title: 'Gateway error', severity: 'MAJOR', note: 'catatan awal', tenantIds: ['zz'] }), 'NOT_FOUND');
  const i = P.reportIncident({ title: 'Gateway pembayaran error', severity: 'MAJOR', tenantIds: ['t1'], note: 'Banyak transaksi gagal' });
  T.eq(i.status, 'INVESTIGATING'); T.eq(i.timeline.length, 1); T.eq(O.db().audit.length, n + 1);
  T.throws(() => P.updateIncident(i.id, { status: 'IDENTIFIED', note: 'ok' }), 'REASON_REQUIRED');
  T.throws(() => P.updateIncident(i.id, { status: 'BROKEN', note: 'catatan valid' }), 'VALIDATION');
  P.updateIncident(i.id, { status: 'IDENTIFIED', note: 'Penyebab: sertifikat kedaluwarsa' });
  const done = P.updateIncident(i.id, { status: 'RESOLVED', note: 'Sertifikat diperbarui' });
  T.eq(done.status, 'RESOLVED'); T.ok(done.resolvedAt > 0); T.eq(done.timeline.length, 3);
  T.throws(() => P.updateIncident(i.id, { status: 'MONITORING', note: 'buka lagi' }), 'INCIDENT_CLOSED');
  T.throws(() => P.updateIncident('INC-999', { status: 'RESOLVED', note: 'catatan valid' }), 'NOT_FOUND');
  const list = O.read(d => P.incidents(d));
  T.ok(list.findIndex(x => x.status === 'RESOLVED') > list.findIndex(x => x.status !== 'RESOLVED'), 'open incidents listed before resolved');
});

test('RD08-22 incident permissions: support reads only, tenant roles denied everything', (O, T) => {
  const P = O.domain.platform;
  T.as('platform'); const i = P.reportIncident({ title: 'Insiden uji akses', severity: 'MINOR', note: 'catatan awal' });
  T.as('support');
  T.ok(O.read(d => P.incidents(d)).length >= 3, 'support can read incidents');
  T.ok(O.read(d => P.attention(d)).length > 0, 'support can read the queue and trends');
  T.throws(() => P.reportIncident({ title: 'Insiden uji akses 2', severity: 'MINOR', note: 'catatan awal' }), 'FORBIDDEN');
  T.throws(() => P.updateIncident(i.id, { status: 'RESOLVED', note: 'catatan valid' }), 'FORBIDDEN');
  ['owner', 'manager', 'cashier', 'finance'].forEach(r => {
    T.as(r, 't1');
    T.throws(() => O.read(d => P.incidents(d)), 'FORBIDDEN', r + ' cannot read incidents');
    T.throws(() => O.read(d => P.attention(d)), 'FORBIDDEN', r + ' cannot read the queue');
    T.throws(() => O.read(d => P.trends(d)), 'FORBIDDEN', r + ' cannot read trends');
    T.throws(() => P.reportIncident({ title: 'Insiden uji akses 3', severity: 'MINOR', note: 'catatan awal' }), 'FORBIDDEN');
  });
});
