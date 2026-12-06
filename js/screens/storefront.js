/* Orbis v2 — screen: storefront builder (draft vs published, ADR-0006) + the mobile storefront renderer shared with the customer view.
   Section content is derived from tenant data (promos, orders, products, outlet); only reviews are sample copy and are labelled as such in the preview. */
(function (g) {
  'use strict';
  var Orbis = g.Orbis, esc = Orbis.esc;
  var S = function () { return Orbis.domain.storefront; };
  var LABELS = { banner: 'Banner', voucher: 'Voucher', flash: 'Flash sale', best: 'Terlaris', new: 'Terbaru', bundle: 'Paket bundling', products: 'Daftar produk', reviews: 'Ulasan', social: 'Media sosial', footer: 'Footer', wa: 'Tombol WhatsApp', share: 'Bagikan' };
  var HINTS = {
    banner: 'Gambar & judul besar di bagian atas', voucher: 'Kupon aktif dari menu Promo', flash: 'Harga coret dari promo persen aktif', best: 'Dihitung dari penjualan nyata',
    new: 'Produk yang terakhir ditambahkan', bundle: 'Dua produk terlaris dalam satu paket', products: 'Katalog lengkap dengan filter kategori', reviews: 'Rating & komentar pelanggan',
    social: 'Tautan Instagram & TikTok', footer: 'Alamat outlet & jam buka', wa: 'Tombol chat melayang', share: 'Salin tautan toko'
  };
  var ICON = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>', bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>', star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3-6.2 3.3L7 14.2 2 9.3l6.9-1z"/>',
    home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    chat: '<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l1.9-5.4A8.4 8.4 0 1 1 21 11.5z"/>', camera: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
    note: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'
  };
  function ic(n, s) { return '<svg width="' + (s || 16) + '" height="' + (s || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[n] + '</svg>'; }
  function tone(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % 5; }
  function initials(name) { return String(name).split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase(); }
  function art(p, cls) { return '<span class="sf-art t' + tone(p.name) + (cls ? ' ' + cls : '') + '">' + esc(initials(p.name)) + '</span>'; }
  function slugHandle(name) { return '@' + String(name).toLowerCase().replace(/[^a-z0-9]/g, ''); }

  /** Tenant facts used by several sections (read-only). */
  function facts(tenantId, tenantName) {
    var d = Orbis.db(), t = d.tenants.filter(function (x) { return x.id === tenantId; })[0] || {};
    var outlet = d.outlets.filter(function (o) { return o.tenant === tenantId && o.active !== false; })[0] || null;
    var today = Orbis.clock.day();
    var promos = d.promos.filter(function (p) {
      return p.tenant === tenantId && p.status === 'ACTIVE' && p.start <= today && p.end >= today && (!p.channels || p.channels.indexOf('store') >= 0) && (!p.quota || (p.used || 0) < p.quota);
    });
    var sold = {};
    d.orders.forEach(function (o) {
      if (o.tenant !== tenantId || ['CANCELLED', 'REJECTED', 'VOIDED'].indexOf(o.status) >= 0) return;
      (o.items || []).forEach(function (i) { sold[i.skuId] = (sold[i.skuId] || 0) + (i.qty || 0); });
    });
    return { color: t.color || '#2f5bff', slug: t.slug || String(tenantName).toLowerCase().replace(/\s+/g, '-'), outlet: outlet, promos: promos, sold: sold };
  }
  function money(n) { return esc(Orbis.idr(n)); }
  function secHead(icon, title, aside) { return '<div class="sf-sh"><h3>' + (icon ? ic(icon, 15) : '') + esc(title) + '</h3>' + (aside || '') + '</div>'; }
  function addBtn(p, opts) {
    return opts.cart ? '<button type="button" class="sf-add" data-act="storeAdd" data-args="' + esc(JSON.stringify([p.skuId])) + '" aria-label="Tambah ' + esc(p.name) + '">' + ic('plus', 15) + '</button>'
      : '<span class="sf-add" aria-hidden="true">' + ic('plus', 15) + '</span>';
  }
  function card(p, opts, extra) {
    return '<div class="sf-card">' + art(p) + (extra && extra.tag ? '<em class="sf-tag">' + esc(extra.tag) + '</em>' : '') +
      '<div class="sf-nm">' + esc(p.name) + '</div><div class="sf-meta">' + esc(extra && extra.meta ? extra.meta : p.category || '') + '</div>' +
      '<div class="sf-pr">' + (extra && extra.was ? '<s>' + money(extra.was) + '</s>' : '') + '<b>' + money(extra && extra.now != null ? extra.now : p.price) + '</b>' + addBtn(p, opts) + '</div></div>';
  }

  /** Render a storefront page object (draft or published) as a mobile storefront.
      opts: { cart: bool (live add buttons), frame: bool (phone device frame + tab bar), tenantId, cat: active category, preview: bool (label sample content) } */
  Orbis.renderStorePage = function (page, products, tenantName, opts) {
    opts = opts || {};
    var sec = page.sections || {}, f = facts(opts.tenantId, tenantName), o = f.outlet;
    var cats = ['Semua'], seen = {};
    products.forEach(function (p) { if (p.category && !seen[p.category]) { seen[p.category] = 1; cats.push(p.category); } });
    var cat = opts.cat && cats.indexOf(opts.cat) >= 0 ? opts.cat : 'Semua';
    var list = cat === 'Semua' ? products : products.filter(function (p) { return p.category === cat; });
    var title = page.title || tenantName;
    var h = '<div class="sf-app" style="--sf:' + esc(f.color) + '">';

    /* header + search + info strip: always present, a store is not a store without them */
    h += '<header class="sf-top"><span class="sf-av">' + (page.logo ? '<img src="' + esc(page.logo) + '" alt="">' : esc(initials(title))) + '</span>' +
      '<div class="sf-id"><b>' + esc(title) + '</b><small><i class="sf-dot"></i>Buka · ' + esc(o ? o.name.replace(tenantName, '').trim() || o.name : 'Outlet') + '</small></div>' +
      '<span class="sf-bag" aria-hidden="true">' + ic('bag', 18) + '</span></header>';
    h += '<div class="sf-search">' + ic('search', 15) + '<span>Cari ' + esc((cats[1] || 'produk').toLowerCase()) + (cats[2] ? ', ' + esc(cats[2].toLowerCase()) : '') + '…</span></div>';

    if (sec.banner) {
      h += '<section class="sf-hero"' + (page.heroImage ? ' style="background-image:linear-gradient(180deg,rgb(0 0 0/.05),rgb(0 0 0/.62)),url(' + "'" + esc(page.heroImage) + "'" + ')"' : '') + '>' +
        '<span class="sf-pill">' + ic('clock', 12) + esc(page.deliveryEta || 'Siap diantar') + '</span>' +
        '<h2>' + esc(page.heroTitle || title) + '</h2><p>' + esc(page.heroSubtitle || '') + '</p>' +
        '<span class="sf-cta">Pesan sekarang</span></section>';
    }
    h += '<div class="sf-info"><span>' + ic('pin', 13) + esc(o ? o.address.split(',')[0] : 'Outlet') + '</span><span>' + ic('clock', 13) + esc(page.deliveryEta || '30-45 menit') + '</span></div>';

    if (sec.voucher) {
      h += secHead('', 'Voucher untukmu') + '<div class="sf-rail">' + (f.promos.length ? f.promos.slice(0, 4).map(function (p) {
        var big = p.type === 'percent' ? p.value + '%' : 'Rp' + Math.round(p.value / 1000) + 'rb';
        return '<div class="sf-vch"><div class="sf-vv">' + esc(big) + '<small>OFF</small></div><div class="sf-vt"><b>' + esc(p.name) + '</b><small>' +
          (p.minPurchase ? 'Min. ' + money(p.minPurchase) : 'Tanpa minimum') + (p.maxDiscount ? ' · maks ' + money(p.maxDiscount) : '') + '</small><code>' + esc(p.code) + '</code></div></div>';
      }).join('') : '<div class="sf-empty">Belum ada voucher aktif. Buat di menu Promo.</div>') + '</div>';
    }

    if (sec.flash) {
      var pct = f.promos.filter(function (p) { return p.type === 'percent'; })[0];
      h += secHead('bolt', 'Flash sale', '<span class="sf-pill hot">Berakhir hari ini</span>') + '<div class="sf-rail">' + (pct && products.length ? products.slice(0, 4).map(function (p) {
        var now = Math.round(p.price * (1 - pct.value / 100) / 500) * 500;
        return card(p, opts, { was: p.price, now: now, tag: '-' + pct.value + '%', meta: 'Kode ' + pct.code });
      }).join('') : '<div class="sf-empty">Aktifkan promo persen agar harga coret tampil.</div>') + '</div>';
    }

    if (sec.best) {
      var top = products.slice().sort(function (a, b) { return (f.sold[b.skuId] || 0) - (f.sold[a.skuId] || 0); }).slice(0, 4);
      h += secHead('star', 'Terlaris') + '<div class="sf-rail">' + (top.length ? top.map(function (p, i) {
        return card(p, opts, { tag: '#' + (i + 1), meta: f.sold[p.skuId] ? f.sold[p.skuId] + ' terjual' : p.category });
      }).join('') : '<div class="sf-empty">Belum ada produk.</div>') + '</div>';
    }

    if (sec.new) {
      var fresh = products.slice(-4).reverse();
      h += secHead('', 'Baru di menu') + '<div class="sf-rail">' + (fresh.length ? fresh.map(function (p) { return card(p, opts, { tag: 'BARU' }); }).join('') : '<div class="sf-empty">Belum ada produk.</div>') + '</div>';
    }

    if (sec.bundle) {
      var two = products.slice().sort(function (a, b) { return (f.sold[b.skuId] || 0) - (f.sold[a.skuId] || 0); }).slice(0, 2);
      h += secHead('', 'Paket bundling');
      h += two.length === 2 ? '<div class="sf-bundle"><div class="sf-bt">' + art(two[0]) + '<i>+</i>' + art(two[1]) + '</div><div class="sf-bi"><b>' + esc(two[0].name) + ' + ' + esc(two[1].name) + '</b><small>Paket 2 item, satu kali pesan</small><div class="sf-pr"><b>' + money(two[0].price + two[1].price) + '</b></div></div></div>'
        : '<div class="sf-empty">Butuh minimal 2 produk tersedia.</div>';
    }

    if (sec.products) {
      h += secHead('', 'Semua menu', '<small class="sf-count">' + list.length + ' produk</small>');
      h += '<div class="sf-chips" role="tablist">' + cats.map(function (c) {
        var on = c === cat;
        return opts.cart ? '<button type="button" class="sf-chip' + (on ? ' on' : '') + '" data-act="storeCat" data-args="' + esc(JSON.stringify([c])) + '">' + esc(c) + '</button>' : '<span class="sf-chip' + (on ? ' on' : '') + '">' + esc(c) + '</span>';
      }).join('') + '</div>';
      h += '<div class="sf-grid">' + (list.length ? list.map(function (p) {
        return card(p, opts, { meta: p.available <= 5 ? 'Sisa ' + p.available : p.category });
      }).join('') : '<div class="sf-empty wide">Belum ada produk tersedia.</div>') + '</div>';
    }

    if (sec.reviews) {
      h += secHead('star', 'Ulasan pelanggan');
      h += opts.preview ? '<div class="sf-rev"><div class="sf-score"><b>4,8</b><span>' + ic('star', 12) + ic('star', 12) + ic('star', 12) + ic('star', 12) + ic('star', 12) + '</span><small>128 ulasan</small></div>' +
        '<div class="sf-q"><b>Rina A.</b><p>Pesanan datang cepat dan masih hangat. Pasti pesan lagi!</p></div><div class="sf-q"><b>Dewa P.</b><p>Rasanya konsisten, kemasan rapi.</p></div><small class="sf-note">Contoh tampilan — ulasan asli muncul setelah pelanggan memberi nilai.</small></div>'
        : '<div class="sf-empty">Belum ada ulasan.</div>';
    }

    if (sec.social) {
      h += secHead('', 'Ikuti kami') + '<div class="sf-soc"><span>' + ic('camera', 15) + esc(slugHandle(tenantName)) + '</span><span>' + ic('note', 15) + esc(slugHandle(tenantName)) + '</span></div>';
    }
    if (sec.share) {
      h += '<div class="sf-share">' + ic('share', 15) + '<span>orbis.shop/' + esc(f.slug) + '</span><b>Salin</b></div>';
    }
    if (sec.footer) {
      h += '<footer class="sf-foot"><b>' + esc(tenantName) + '</b><small>' + esc(o ? o.address : '') + '</small><small>Buka setiap hari 07.00 – 22.00 WIB</small><small class="sf-by">Didukung Orbis</small></footer>';
    }
    if (sec.wa) h += '<span class="sf-wa" role="img" aria-label="Tanya via WhatsApp" title="Tanya via WhatsApp">' + ic('chat', 22) + '</span>';
    h += '</div>';

    if (!opts.frame) return '<div class="sf-flat">' + h + '</div>';
    return '<div class="sf-device"><div class="sf-btn l1"></div><div class="sf-btn l2"></div><div class="sf-btn r1"></div><div class="sf-bezel">' +
      '<div class="sf-status"><b>09:41</b><i class="sf-island"></i><span><svg width="16" height="10" viewBox="0 0 16 10" aria-hidden="true"><path d="M1 8h2v2H1zM5 6h2v4H5zM9 3h2v7H9zM13 0h2v10h-2z" fill="currentColor"/></svg><svg width="22" height="10" viewBox="0 0 22 10" aria-hidden="true"><rect x=".5" y=".5" width="18" height="9" rx="2.5" fill="none" stroke="currentColor"/><rect x="2" y="2" width="13" height="6" rx="1.2" fill="currentColor"/><path d="M20 3.5v3" stroke="currentColor"/></svg></span></div>' +
      '<div class="sf-url">' + ic('pin', 11) + '<span>orbis.shop/' + esc(f.slug) + '</span></div>' +
      '<div class="sf-screen" tabindex="0" aria-label="Pratinjau storefront">' + h + '</div>' +
      '<nav class="sf-tabbar" aria-hidden="true"><span class="on">' + ic('home', 18) + 'Beranda</span><span>' + ic('list', 18) + 'Menu</span><span>' + ic('bag', 18) + 'Pesanan</span><span>' + ic('user', 18) + 'Akun</span></nav>' +
      '<i class="sf-home"></i></div></div>';
  };

  Orbis.screens.storefront = function (d) {
    var can = Orbis.can('storefront.edit');
    var st = S().status(d), t = d.tenants.filter(function (x) { return x.id === d.session.tenant; })[0] || {};
    var head = Orbis.pageHead('Storefront', 'Atur tampilan toko online. Pelanggan hanya melihat versi terbit.',
      st.exists ? Orbis.chip(st.published ? (st.dirty ? 'PENDING' : 'ACTIVE') : 'DRAFT', st.published ? (st.dirty ? 'Ada perubahan belum terbit · v' + st.version : 'Terbit · v' + st.version) : 'Belum pernah terbit') : '');
    if (!st.exists) return head + Orbis.empty('Storefront belum dibuat.', can ? Orbis.btn('Mulai draf', 'sfSaveDraft', null, { kind: 'primary' }) : '');
    var dr = st.draft, secs = dr.sections || {};
    var out = head;
    if (st.dirty && st.published) out += '<div class="banner">Draf berbeda dari versi terbit: ' + esc(st.changed.join(', ')) + '</div>';
    if (!can) out += '<div class="banner">Hanya owner/brand admin yang dapat mengubah storefront.</div>';

    var switches = S().SECTIONS.map(function (k) {
      return '<label class="sf-sw"><span class="sf-swt"><b>' + esc(LABELS[k]) + '</b><small>' + esc(HINTS[k] || '') + '</small></span>' +
        '<input type="checkbox" name="sec_' + k + '"' + (secs[k] ? ' checked' : '') + (can ? '' : ' disabled') + ' data-change="sfLive"><i class="sf-knob"></i></label>';
    }).join('');
    var form = '<div id="sf-form">' +
      '<div class="card"><div class="card-h"><h3>Identitas toko</h3></div><div class="card-b">' + Orbis.field('Judul toko', 'title', dr.title || '') + Orbis.field('Estimasi kirim', 'deliveryEta', dr.deliveryEta || '') +
      '<div class="fld"><label for="f-logo">Logo (PNG/JPG/WebP, maks. 1 MB)</label><input id="f-logo" type="file" accept="image/png,image/jpeg,image/webp" data-change="sfImage" data-kind="logo"></div></div></div>' +
      '<div class="card"><div class="card-h"><h3>Banner utama</h3></div><div class="card-b">' + Orbis.field('Judul hero', 'heroTitle', dr.heroTitle || '') + Orbis.field('Subjudul hero', 'heroSubtitle', dr.heroSubtitle || '') +
      '<div class="fld"><label for="f-hero">Gambar hero (opsional, maks. 1 MB)</label><input id="f-hero" type="file" accept="image/png,image/jpeg,image/webp" data-change="sfImage" data-kind="heroImage"></div></div></div>' +
      '<div class="card"><div class="card-h"><h3>Seksi halaman</h3><span class="fine">' + S().SECTIONS.filter(function (k) { return secs[k]; }).length + ' aktif</span></div><div class="card-b sf-sws">' + switches + '</div></div></div>';
    var actions = can ? '<div class="sf-bar">' + Orbis.btn('Buang draf', 'sfDiscard', null, { kind: 'danger' }) + '<span class="top-sp"></span>' + Orbis.btn('Simpan draf', 'sfSaveDraft', null) + Orbis.btn('Terbitkan', 'sfPublish', null, { kind: 'primary' }) + '</div>' : '';
    var preview = Orbis.renderStorePage(dr, S().products(d, d.session.tenant), t.name || '', { frame: true, preview: true, tenantId: d.session.tenant });
    out += '<div class="sf-edit"><div>' + form + actions + '</div><aside class="sf-pv"><div class="sf-pvh"><b>Pratinjau draf</b><span class="fine">Tampilan di ponsel pelanggan</span></div>' + preview + '</aside></div>';
    return out;
  };

  function readPatch() {
    var f = Orbis.readForm('#sf-form'), sections = {};
    S().SECTIONS.forEach(function (k) { sections[k] = !!f['sec_' + k]; });
    return { title: f.title, heroTitle: f.heroTitle, heroSubtitle: f.heroSubtitle, deliveryEta: f.deliveryEta, sections: sections };
  }
  var A = Orbis.actions;
  A.sfSaveDraft = function () {
    S().saveDraft(document.getElementById('sf-form') ? readPatch() : {});
    Orbis.toast('Draf disimpan');
  };
  /* toggling a section updates the draft immediately so the phone preview reflects it */
  A.sfLive = function () {
    var sc = document.querySelector('.sf-screen'), y = sc ? sc.scrollTop : 0, wy = g.scrollY;   // keep the phone + page scroll while tuning sections
    S().saveDraft(readPatch()); Orbis.render();
    var n = document.querySelector('.sf-screen'); if (n) n.scrollTop = y; g.scrollTo(0, wy);
  };
  A.sfPublish = function () { A.sfSaveDraft(); var r = S().publish(); Orbis.toast('Versi ' + r.version + ' diterbitkan'); };
  A.sfDiscard = function () { S().discardDraft(); Orbis.toast('Draf dipulihkan ke versi terbit'); };
  A.sfImage = function (v, ev) {
    var input = ev && ev.target, file = input && input.files && input.files[0];
    if (!file) return;
    var kind = input.getAttribute('data-kind') || 'logo';
    if (file.size > 1048576) throw Orbis.Err('IMAGE_TOO_LARGE', 'Gambar maksimal 1 MB');
    var fr = new FileReader();
    fr.onload = function () {
      Orbis.attempt(function () { var p = {}; p[kind] = fr.result; S().saveDraft(p); Orbis.toast('Gambar disimpan ke draf'); });
    };
    fr.readAsDataURL(file);
  };
})(typeof window !== 'undefined' ? window : globalThis);
