/* BQC – bqc.com.vn – site behaviour. Settings live in config.js (window.BQC). */
(function () {
  var C = window.BQC || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  /* mobile menu */
  var mb = $('.menu-btn'), nav = $('.nav');
  if (mb && nav) mb.addEventListener('click', function () {
    var o = nav.classList.toggle('open'); mb.setAttribute('aria-expanded', o ? 'true' : 'false');
    mb.textContent = o ? 'Đóng' : 'Menu'; mb.setAttribute('aria-label', o ? 'Đóng menu' : 'Mở menu');
    document.body.classList.toggle('menu-open', o); /* ẩn nút Zalo nổi khi menu mở */
  });
  /* nhóm menu thu gọn trên điện thoại (ISO khác) */
  $$('.sub-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      var o = b.parentNode.classList.toggle('on'); b.setAttribute('aria-expanded', o ? 'true' : 'false'); b.textContent = o ? '−' : '+';
    });
  });

  /* dải thông báo + câu hẹn gọi lại khi nghỉ: tính theo ngày giờ Việt Nam */
  var vnDay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  var bars = $$('[data-ntc]'), pickBar = function () {
    var closed = (ls('bqc_ntc') || '').split('|'), done = false;
    bars.forEach(function (b) {
      var on = !done && b.dataset.from <= vnDay && vnDay <= b.dataset.to && closed.indexOf(b.dataset.ntc) < 0;
      b.hidden = !on; done = done || on;
    });
  };
  pickBar();
  bars.forEach(function (b) {
    $('button', b).addEventListener('click', function () {
      ls('bqc_ntc', (ls('bqc_ntc') || '').split('|').filter(Boolean).slice(-9).concat(b.dataset.ntc).join('|'));
      b.hidden = true; bars = bars.filter(function (x) { return x !== b; }); pickBar();
    });
  });
  var hol = (C.HOLIDAYS || []).filter(function (h) { return h.from <= vnDay && vnDay <= h.to; })[0];
  if (hol) $$('[data-cb]').forEach(function (el) {
    var up = el.textContent === el.textContent.toUpperCase(), t = 'từ ngày ' + hol.resume; el.textContent = up ? t.toUpperCase() : t;
  });

  /* lọc theo loại ở trang Thông báo */
  var nf = $('.ntc-f');
  if (nf) {
    nf.hidden = false;
    nf.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      $$('button', nf).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      $$('.ntc-l a').forEach(function (a) { a.hidden = !!b.dataset.t && a.dataset.type !== b.dataset.t; });
    });
  }

  /* remember where the visitor came from (first page of the visit) */
  if (!ss('bqc_src')) {
    var q = new URLSearchParams(location.search), src = {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid'].forEach(function (k) { if (q.get(k)) src[k] = q.get(k); });
    src.landing = location.pathname; src.referrer = document.referrer || '';
    ss('bqc_src', JSON.stringify(src));
  }

  /* analytics + ads tags: only after the visitor accepts */
  function loadTags() {
    if (C.GA4_ID) {
      var g = document.createElement('script'); g.async = true; g.src = 'https://www.googletagmanager.com/gtag/js?id=' + C.GA4_ID; document.head.appendChild(g);
      window.dataLayer = window.dataLayer || []; window.gtag = function () { dataLayer.push(arguments); };
      gtag('js', new Date()); gtag('config', C.GA4_ID);
    }
    if (C.META_PIXEL_ID) {
      !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
      fbq('init', C.META_PIXEL_ID); fbq('track', 'PageView');
      var vc = document.body.getAttribute('data-viewcontent'); if (vc) fbq('track', 'ViewContent', { content_name: vc });
    }
    document.dispatchEvent(new Event('bqc:tags'));
  }
  function track(ga, fb, params, eid) {
    if (window.gtag && ga) gtag('event', ga, params || {});
    if (window.fbq && fb) fbq('track', fb, params || {}, eid ? { eventID: eid } : undefined);
  }
  var zl = $('[data-zalo]');
  var zp = $('#zl-pop');
  if (zl) zl.addEventListener('click', function (ev) {
    track('contact', 'Contact', { method: 'zalo' });
    // Máy tính (chuột, màn hình rộng): link zalo.me không mở được app → hiện mã QR để quét bằng điện thoại.
    if (zp && window.matchMedia('(hover:hover) and (pointer:fine) and (min-width:900px)').matches) {
      ev.preventDefault();
      var im = zp.querySelector('img[data-src]');
      if (im && !im.getAttribute('src')) { var sj = document.querySelector('script[src$="site.js"]'); if (sj) im.src = sj.src.replace(/site\.js.*$/, im.getAttribute('data-src')); }
      zp.hidden = !zp.hidden;
    }
  });
  document.addEventListener('click', function (ev) {
    if (!zp || zp.hidden) return;
    if (ev.target.closest('[data-zl-close]') || (!ev.target.closest('#zl-pop') && !ev.target.closest('[data-zalo]'))) zp.hidden = true;
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && zp) zp.hidden = true; });
  var ck = $('.ck'), choice = ls('bqc_ck');
  if (C.GA4_ID || C.META_PIXEL_ID) {
    if (choice === 'yes') loadTags();
    else if (!choice && ck) ck.classList.add('on');
  }
  if (ck) {
    $('[data-ck=yes]', ck).addEventListener('click', function () { ls('bqc_ck', 'yes'); ck.classList.remove('on'); loadTags(); });
    $('[data-ck=no]', ck).addEventListener('click', function () { ls('bqc_ck', 'no'); ck.classList.remove('on'); });
  }

  /* clicks on phone / email */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="tel:"],a[href^="mailto:"]'); if (!a) return;
    var tel = a.getAttribute('href').indexOf('tel:') === 0;
    track(tel ? 'click_tel' : 'click_email', 'Contact', { method: tel ? 'phone' : 'email' });
  });

  /* lead forms */
  var PHONE = /^(\+?84|0)(3|5|7|8|9)\d{8}$|^(\+?84|0)2\d{9}$/;
  $$('form[data-lead]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('.err', f), btn = $('button[type=submit]', f);
      var fd = new FormData(f), data = {};
      fd.forEach(function (v, k) { data[k] = typeof v === 'string' ? v.trim() : v; });
      var msg = '';
      if (data.x_hp) return; // honeypot: bots fill it
      if (!data.company || !data.name) msg = 'Vui lòng nhập tên doanh nghiệp và người liên hệ.';
      else if (!PHONE.test((data.phone || '').replace(/[\s.\-()]/g, ''))) msg = 'Số điện thoại chưa đúng.';
      else if ((f.dataset.lead === 'download' || f.dataset.lead === 'checklist') && !/^\S+@\S+\.\S+$/.test(data.email || '')) msg = 'Vui lòng nhập email để nhận tài liệu.';
      else if (!data.consent) msg = 'Vui lòng đánh dấu đồng ý để BQC được liên hệ.';
      if (msg) { err.textContent = msg; err.classList.add('on'); return; }
      err.classList.remove('on');
      var eid = 'L' + Date.now() + Math.random().toString(36).slice(2, 8);
      data.form = f.dataset.lead; data.page = location.pathname; data.event_id = eid;
      data.consent_text = $('.consent span', f).textContent.replace(/\s+/g, ' ').trim();
      data.submitted_at = new Date().toISOString();
      try { Object.assign(data, JSON.parse(ss('bqc_src') || '{}')); } catch (x) {}
      delete data.x_hp;
      btn.disabled = true; btn.textContent = 'Đang gửi…';
      var done = function () { ss('bqc_lead', JSON.stringify({ form: data.form, eid: eid, std: data.standard || '' })); location.href = f.getAttribute('action'); };
      if (!C.FORM_ENDPOINT) { done(); return; } // preview: nothing is sent
      fetch(C.FORM_ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data) })
        .then(done).catch(function () {
          btn.disabled = false; btn.textContent = 'Gửi lại';
          err.textContent = 'Chưa gửi được. Vui lòng thử lại hoặc gọi 024 6688 4256.'; err.classList.add('on');
        });
    });
  });

  /* thank-you page: count the lead once */
  if (document.body.hasAttribute('data-thanks')) {
    var L = null; try { L = JSON.parse(ss('bqc_lead') || 'null'); } catch (x) {}
    if (L) {
      ss('bqc_lead', null);
      var dl = L.form === 'download' || L.form === 'checklist';
      var show = L.form === 'checklist' ? 'checklist' : (dl ? 'download' : 'lead');
      $$('[data-show]').forEach(function (el) { el.hidden = el.getAttribute('data-show') !== show; });
      var fire = function () {
        if (dl) track('file_download', 'Lead', { content_name: L.form === 'checklist' ? 'checklist-chuan-bi-iso-9001' : 'checklist-iso-9001-2026' }, L.eid);
        else track('generate_lead', 'Lead', { content_name: L.std || 'iso' }, L.eid);
      };
      if (window.gtag || window.fbq) fire(); else document.addEventListener('bqc:tags', fire, { once: true });
    }
  }

  /* certificate lookup: each certificate is a file encrypted with a key derived from its number */
  var lk = $('[data-lookup]');
  if (lk) {
    var inp = $('input', lk), out = $('.out', lk), base = lk.dataset.base;
    var esc = function (s) { return (s || '').toString().replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var norm = function (s) { return (s || '').normalize('NFC').replace(/\s+/g, '').toUpperCase().replace(/[–—]/g, '-'); };
    var b64 = function (s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
    var hex = function (a) { return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); };
    var ST = { active: ['Còn hiệu lực', 'var(--ok)'], suspended: ['Tạm đình chỉ', 'var(--warn)'], withdrawn: ['Đã hủy hiệu lực', 'var(--bad)'], expired: ['Hết hạn', 'var(--muted)'] };
    var contact = 'liên hệ <a href="tel:02466884256">024 6688 4256</a> hoặc <a href="mailto:sale@bqc.com.vn">sale@bqc.com.vn</a>';
    var run = function () {
      var q = norm(inp.value); if (!q) return;
      if (!window.crypto || !crypto.subtle) { out.innerHTML = '<div class="msg">Trình duyệt chưa hỗ trợ tra cứu. Vui lòng ' + contact + '.</div>'; return; }
      out.innerHTML = '<div class="msg">Đang tra cứu…</div>';
      var enc = new TextEncoder();
      crypto.subtle.importKey('raw', enc.encode(q), 'PBKDF2', false, ['deriveBits'])
        .then(function (k) { return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('bqc.com.vn/gcn/v1'), iterations: C.GCN_ITER || 150000 }, k, 384); })
        .then(function (bits) {
          var dk = new Uint8Array(bits), id = hex(dk.slice(0, 16));
          return fetch(base + id + '.json', { cache: 'no-store' }).then(function (r) {
            if (r.status === 404) return null;
            if (!r.ok) throw new Error('http');
            return r.json().then(function (j) {
              return crypto.subtle.importKey('raw', dk.slice(16), 'AES-GCM', false, ['decrypt'])
                .then(function (key) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(j.n) }, key, b64(j.c)); })
                .then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); });
            });
          });
        })
        .then(function (r) {
          if (window.gtag) gtag('event', 'search', { search_term: r ? 'found' : 'not_found' });
          if (!r) { out.innerHTML = '<div class="msg">Không tìm thấy giấy chứng nhận số <b>' + esc(inp.value.trim()) + '</b>. Kiểm tra lại số in trên giấy chứng nhận, hoặc ' + contact + '.</div>'; return; }
          var s = ST[r.status] || ST.active;
          out.innerHTML = '<article class="res s-' + esc(r.status) + '"><div class="res-h"><div><div class="mono muted" style="font-size:13px">' + esc(r.no) + '</div><b>' + esc(r.name) + '</b></div><span class="st" style="color:' + s[1] + '">' + s[0] + '</span></div>' +
            '<dl><div><dt>Tiêu chuẩn</dt><dd class="mono">' + esc(r.standard) + '</dd></div><div><dt>Ngày cấp</dt><dd class="mono">' + esc(r.issued) + '</dd></div><div><dt>Hiệu lực đến</dt><dd class="mono">' + esc(r.expires) + '</dd></div>' +
            '<div class="wide"><dt>Phạm vi chứng nhận</dt><dd>' + esc(r.scope) + '</dd></div><div class="wide"><dt>Địa điểm được chứng nhận</dt><dd>' + esc(r.address) + '</dd></div></dl>' +
            '<div class="res-f">Dữ liệu cập nhật ngày ' + esc(r.updated) + '</div></article>';
        })
        .catch(function () { out.innerHTML = '<div class="msg">Chưa tra cứu được. Vui lòng thử lại sau hoặc ' + contact + '.</div>'; });
    };
    $('form', lk).addEventListener('submit', function (e) { e.preventDefault(); run(); });
    var pre = new URLSearchParams(location.search).get('q');
    if (pre) { inp.value = pre; run(); }
  }
})();
