/* Trang quản trị BQC – giao diện. Máy chủ: window.BQC_ADMIN.api (admin/config.js). */
(function () {
  'use strict';
  var API = ((window.BQC_ADMIN || {}).api || '').replace(/\/+$/, '');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
  var S = { user: null, tab: null, certs: [], standards: [], statuses: [] };
  var ROLE_NAME = { admin: 'Quản trị', cert: 'Nhập giấy chứng nhận', editor: 'Biên tập bài viết' };

  function toast(msg, err) { var t = $('#toast'); t.textContent = msg; t.className = 'adm-toast on' + (err ? ' err' : ''); clearTimeout(t._h); t._h = setTimeout(function () { t.className = 'adm-toast'; }, err ? 7000 : 4000); }
  function api(method, path, body) {
    var h = { 'Content-Type': 'application/json' }, s = store.get('bqc_admin_s');
    if (s) h.Authorization = 'Bearer ' + s;
    return fetch(API + path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); })
      .then(function (j) {
        if (j._status === 401 && path !== '/auth/request' && path !== '/auth/verify') { store.set('bqc_admin_s', null); show('login'); }
        if (j._status >= 400) { var e = new Error(j.error || 'Lỗi'); e.data = j; throw e; }
        return j;
      });
  }
  function show(v) { ['login', 'pending', 'app'].forEach(function (x) { $('#v-' + x).hidden = x !== v; }); }
  function has(r) { return S.user && (S.user.roles.indexOf('admin') >= 0 || S.user.roles.indexOf(r) >= 0); }

  // ------------------------------------------------------------------ đăng nhập
  $('#f-login').addEventListener('submit', function (e) {
    e.preventDefault();
    var em = this.email.value.trim(), msg = $('#login-msg'), b = this.querySelector('button');
    b.disabled = true; msg.textContent = 'Đang gửi…';
    api('POST', '/auth/request', { email: em }).then(function (j) { msg.textContent = j.message; })
      .catch(function (er) { msg.textContent = er.message; }).then(function () { b.disabled = false; });
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-logout]')) { api('POST', '/auth/logout').catch(function () {}); store.set('bqc_admin_s', null); location.hash = ''; location.reload(); }
  });

  function boot() {
    if (!API) { show('login'); $('#login-msg').textContent = 'Trang quản trị chưa được cấu hình máy chủ.'; return; }
    var m = location.hash.match(/[#&]t=([A-Za-z0-9_-]+)/);
    var p = m ? api('POST', '/auth/verify', { token: m[1] }).then(function (j) { store.set('bqc_admin_s', j.session); history.replaceState(null, '', location.pathname); return j; })
      : (store.get('bqc_admin_s') ? api('GET', '/me') : Promise.reject(new Error('')));
    p.then(function (j) {
      S.user = j.user;
      $('#me').hidden = false;
      $('#me').innerHTML = '<span>' + esc(S.user.email) + ' · ' + S.user.roles.map(function (r) { return ROLE_NAME[r]; }).join(', ') + '</span><button class="btn btn-line btn-sm" data-logout>Đăng xuất</button>';
      if (S.user.status !== 'active') { show('pending'); return; }
      show('app'); tabs();
    }).catch(function (er) { show('login'); if (er.message) $('#login-msg').textContent = er.message; });
  }

  function tabs() {
    var T = [];
    if (has('cert')) T.push(['certs', 'Giấy chứng nhận']);
    if (has('editor')) { T.push(['articles', 'Bài viết']); T.push(['notices', 'Thông báo']); }
    if (has('admin')) { T.push(['users', 'Người dùng']); T.push(['audit', 'Nhật ký']); }
    if (!T.length) { $('#panel').innerHTML = '<div class="adm-card">Bạn chưa được cấp vai trò nào. Vui lòng báo Quản trị.</div>'; return; }
    $('#tabs').innerHTML = T.map(function (t) { return '<button role="tab" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('');
    $('#tabs').onclick = function (e) { var b = e.target.closest('[data-tab]'); if (b) open(b.dataset.tab); };
    open(T[0][0]);
  }
  function open(t) {
    S.tab = t;
    Array.prototype.forEach.call($('#tabs').children, function (b) { b.setAttribute('aria-selected', b.dataset.tab === t ? 'true' : 'false'); });
    $('#panel').innerHTML = '<p class="muted">Đang tải…</p>';
    ({ certs: certs, articles: articles, notices: notices, users: users, audit: audit })[t]();
  }

  // ------------------------------------------------------------------ hộp thoại
  function dialog(html, onSubmit) {
    var d = $('#dlg'), f = $('#dlg-form'); f.innerHTML = html; d.showModal();
    f.onsubmit = function (e) {
      var sub = e.submitter && e.submitter.value;
      if (sub === 'cancel') return;
      e.preventDefault();
      var b = f.querySelector('[type=submit][value=ok]'); if (b) b.disabled = true;
      Promise.resolve(onSubmit(f, sub)).then(function (close) { if (close !== false) d.close(); })
        .catch(function (er) { var box = f.querySelector('.errs'); if (box) { box.hidden = false; box.innerHTML = esc(er.message) + (er.data && er.data.rows ? '<ul>' + er.data.rows.map(function (r) { return '<li>Dòng ' + r.row + ' (' + esc(r.no || '—') + '): ' + esc(r.errors.join('; ')) + '</li>'; }).join('') + '</ul>' : ''); } else toast(er.message, true); })
        .then(function () { if (b) b.disabled = false; });
    };
  }
  var acts = function (okText, extra) { return '<div class="errs" hidden></div><div class="acts">' + (extra || '') + '<button class="btn btn-line" value="cancel" formnovalidate>Đóng</button><button class="btn" type="submit" value="ok">' + okText + '</button></div>'; };
  var opt = function (xs, v) { return xs.map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); };

  // ------------------------------------------------------------------ giấy chứng nhận
  var ST_CLS = { 'Còn hiệu lực': 'st-ok', 'Tạm đình chỉ': 'st-warn', 'Đã hủy hiệu lực': 'st-bad', 'Hết hạn': 'st-mut' };
  var vn = function (d) { var m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : (d || ''); };
  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd'); };
  function shownStatus(c) { var today = vnToday(); return c.status === 'Còn hiệu lực' && c.expires && c.expires < today ? 'Hết hạn' : c.status; }

  function certs() {
    api('GET', '/certs').then(function (j) {
      S.certs = j.items; S.standards = j.standards; S.statuses = j.statuses;
      $('#panel').innerHTML = '<div class="bar"><input type="search" id="cq" placeholder="Tìm theo số GCN, tên doanh nghiệp, mã số thuế"><select id="cs"><option value="">Mọi trạng thái</option>' + opt(S.statuses) + '</select>' +
        '<button class="btn btn-sm" id="c-new">+ Thêm giấy chứng nhận</button><button class="btn btn-line btn-sm" id="c-imp">Nhập từ Excel (CSV)</button><button class="btn btn-line btn-sm" id="c-exp">Xuất CSV</button></div>' +
        '<p class="hint" id="c-count"></p><div class="tbl-box"><table class="tbl"><thead><tr><th>Số GCN</th><th>Doanh nghiệp</th><th>Tiêu chuẩn</th><th>Hiệu lực đến</th><th>Trạng thái</th><th>Tra cứu</th><th>Cập nhật</th></tr></thead><tbody id="c-body"></tbody></table></div>';
      $('#cq').oninput = drawCerts; $('#cs').onchange = drawCerts;
      $('#c-new').onclick = function () { certForm(null); };
      $('#c-imp').onclick = importDialog; $('#c-exp').onclick = exportCSV;
      $('#c-body').onclick = function (e) { var tr = e.target.closest('tr[data-k]'); if (tr) certForm(S.certs.filter(function (c) { return c._key === tr.dataset.k; })[0]); };
      drawCerts();
    }).catch(function (er) { $('#panel').innerHTML = '<div class="errs">' + esc(er.message) + '</div>'; });
  }
  function drawCerts() {
    var q = norm($('#cq').value.trim()), s = $('#cs').value;
    var rows = S.certs.filter(function (c) { return (!s || shownStatus(c) === s) && (!q || norm(c.no + ' ' + c.name + ' ' + c.tax).indexOf(q) >= 0); });
    $('#c-count').textContent = rows.length + ' / ' + S.certs.length + ' giấy chứng nhận';
    $('#c-body').innerHTML = rows.slice(0, 500).map(function (c) {
      var st = shownStatus(c);
      return '<tr class="click" data-k="' + esc(c._key) + '"><td class="mono">' + esc(c.no) + '</td><td>' + esc(c.name) + '</td><td class="mono">' + esc(c.standard) + '</td><td class="mono">' + vn(c.expires) + '</td><td><span class="pill ' + (ST_CLS[st] || '') + '">' + esc(st) + '</span></td><td>' + (c.published === false ? 'Ẩn' : 'Có') + '</td><td class="hint">' + esc(vn(String(c._updated_at || '').slice(0, 10))) + '<br>' + esc(c._updated_by || '') + '</td></tr>';
    }).join('') || '<tr><td colspan="7" class="muted">Chưa có giấy chứng nhận nào.</td></tr>';
  }
  function certForm(c) {
    var isNew = !c; c = c || { status: 'Còn hiệu lực', standard: S.standards[0], published: true };
    var del = !isNew && has('admin') ? '<button class="btn btn-line" value="del" style="margin-right:auto;color:var(--bad);border-color:var(--bad)">Xóa</button>' : '';
    dialog('<h2>' + (isNew ? 'Thêm giấy chứng nhận' : 'Giấy chứng nhận ' + esc(c.no)) + '</h2>' +
      '<div class="row"><label>Số GCN *<input name="no" required value="' + esc(c.no) + '"></label><label>Mã số thuế (nội bộ)<input name="tax" value="' + esc(c.tax) + '"></label></div>' +
      '<label>Tên doanh nghiệp *<input name="name" required value="' + esc(c.name) + '"></label>' +
      '<div class="row"><label>Tiêu chuẩn *<select name="standard">' + opt(S.standards, c.standard) + '</select></label><label>Trạng thái *<select name="status">' + opt(S.statuses, c.status) + '</select></label></div>' +
      '<div class="row"><label>Ngày cấp *<input type="date" name="issued" required value="' + esc(c.issued) + '"></label><label>Hiệu lực đến *<input type="date" name="expires" required value="' + esc(c.expires) + '"></label></div>' +
      '<label>Phạm vi chứng nhận<textarea name="scope" style="min-height:70px;font-family:inherit">' + esc(c.scope) + '</textarea></label>' +
      '<label>Địa điểm được chứng nhận<textarea name="address" style="min-height:60px;font-family:inherit">' + esc(c.address) + '</textarea></label>' +
      '<label class="chk"><input type="checkbox" name="published"' + (c.published === false ? '' : ' checked') + '> Cho phép tra cứu trên web</label>' +
      '<label>Ghi chú (nội bộ, không hiện trên web)<input name="note" value="' + esc(c.note) + '"></label>' +
      '<p class="hint">Qua ngày hiệu lực, web tự hiện "Hết hạn". Mã số thuế và ghi chú không hiện ra web.</p>' + acts(isNew ? 'Thêm' : 'Lưu', del),
      function (f, sub) {
        if (sub === 'del') {
          if (!window.confirm || !confirm('Xóa hẳn giấy chứng nhận ' + c.no + '? Thường nên đổi trạng thái thay vì xóa.')) return false;
          return api('DELETE', '/certs/' + encodeURIComponent(c._key)).then(function () { toast('Đã xóa. Web cập nhật sau 1–2 phút.'); certs(); });
        }
        var d = {}; ['no', 'tax', 'name', 'standard', 'status', 'issued', 'expires', 'scope', 'address', 'note'].forEach(function (k) { d[k] = f[k].value.trim(); });
        d.published = f.published.checked;
        return api(isNew ? 'POST' : 'PUT', isNew ? '/certs' : '/certs/' + encodeURIComponent(c._key), d).then(function () { toast('Đã lưu. Web cập nhật sau 1–2 phút.'); certs(); });
      });
  }

  // CSV
  var COLS = [['no', 'Số GCN'], ['name', 'Tên doanh nghiệp'], ['tax', 'Mã số thuế'], ['standard', 'Tiêu chuẩn'], ['scope', 'Phạm vi'], ['address', 'Địa điểm'], ['issued', 'Ngày cấp'], ['expires', 'Hiệu lực đến'], ['status', 'Trạng thái'], ['published', 'Cho tra cứu'], ['note', 'Ghi chú']];
  function parseCSV(text) {
    text = text.replace(/^﻿/, '');
    var first = text.split(/\r?\n/)[0] || '', sep = (first.split(';').length > first.split(',').length) ? ';' : (first.indexOf('\t') >= 0 ? '\t' : ',');
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return x.trim(); }); });
  }
  function toISO(s) {
    s = String(s || '').trim(); var m;
    if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/))) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    return s;
  }
  function importDialog() {
    dialog('<h2>Nhập giấy chứng nhận từ Excel</h2>' +
      '<ol class="hint" style="padding-left:18px;margin:0"><li>Tải <a href="#" id="tpl">file mẫu</a>, điền mỗi giấy chứng nhận một dòng. Ngày ghi dạng <b>dd/mm/yyyy</b>.</li><li>Trong Excel: Tệp › Lưu thành › <b>CSV UTF-8</b>.</li><li>Chọn file bên dưới. Số GCN đã có sẽ được <b>cập nhật</b>; số mới sẽ được <b>thêm</b>. Có dòng lỗi thì không nhập dòng nào.</li></ol>' +
      '<label>File CSV<input type="file" name="file" accept=".csv,text/csv" required></label><p class="hint" id="imp-sum"></p>' + acts('Nhập'),
      function (f) {
        var file = f.file.files[0]; if (!file) throw new Error('Chưa chọn file.');
        return file.text().then(function (t) {
          var rows = parseCSV(t); if (rows.length < 2) throw new Error('File không có dữ liệu.');
          var head = rows[0].map(function (h) { return norm(h.trim()); });
          var idx = COLS.map(function (c) { return head.indexOf(norm(c[1])); });
          if (idx[0] < 0) throw new Error('Không thấy cột "Số GCN". Hãy dùng file mẫu.');
          var items = rows.slice(1).map(function (r) {
            var o = {}; COLS.forEach(function (c, i) { o[c[0]] = idx[i] >= 0 ? (r[idx[i]] || '').trim() : ''; });
            o.issued = toISO(o.issued); o.expires = toISO(o.expires); if (!o.status) o.status = 'Còn hiệu lực';
            o.published = !/^(không|khong|no|0|false)$/i.test(o.published || ''); return o;
          });
          return api('POST', '/certs/import', { items: items }).then(function (j) { toast('Đã nhập ' + j.count + ' giấy chứng nhận. Web cập nhật sau 1–2 phút.'); certs(); });
        });
      });
    $('#tpl').onclick = function (e) {
      e.preventDefault();
      download('mau-giay-chung-nhan.csv', [COLS.map(function (c) { return c[1]; }), ['HC.2026.02', 'Công ty TNHH Mẫu', '0100000000', 'ISO 9001:2015', 'Sản xuất ...', 'Hà Nội', '07/12/2026', '06/12/2029', 'Còn hiệu lực', 'Có', '']]);
    };
  }
  function exportCSV() {
    download('giay-chung-nhan-' + new Date().toISOString().slice(0, 10) + '.csv', [COLS.map(function (c) { return c[1]; })].concat(S.certs.map(function (c) {
      return COLS.map(function (k) { var v = c[k[0]]; return k[0] === 'issued' || k[0] === 'expires' ? vn(v) : k[0] === 'published' ? (v === false ? 'Không' : 'Có') : v; });
    })));
  }
  function download(name, rows) {
    var csv = '﻿' + rows.map(function (r) { return r.map(function (x) { x = String(x == null ? '' : x); return /[",;\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }

  // ------------------------------------------------------------------ bài viết
  var TAGS = ['ISO 9001', 'ISO 14001', 'ISO 22000', 'QUY TRÌNH', 'QUY ĐỊNH MỚI'];
  var slugify = function (s) { return norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'bai-viet'; };
  function articles() {
    api('GET', '/articles').then(function (j) {
      $('#panel').innerHTML = '<div class="bar"><button class="btn btn-sm" id="a-new">+ Viết bài mới</button><span class="hint">Nội dung viết theo Markdown: dòng bắt đầu bằng "## " là tiêu đề mục, "- " là gạch đầu dòng, **chữ đậm**.</span></div>' +
        '<div class="tbl-box"><table class="tbl"><thead><tr><th>Ngày đăng</th><th>Tiêu đề</th><th>Chủ đề</th><th>Trạng thái</th></tr></thead><tbody id="a-body">' +
        j.items.map(function (a) { return '<tr class="click" data-s="' + esc(a.slug) + '"><td class="mono">' + vn(a.date) + '</td><td>' + esc(a.title) + (a.featured ? ' <span class="pill st-ok">Nổi bật</span>' : '') + '</td><td>' + esc(a.tag) + '</td><td>' + (a.published === false ? 'Ẩn' : 'Hiển thị') + '</td></tr>'; }).join('') + '</tbody></table></div>';
      $('#a-new').onclick = function () { artForm(null); };
      $('#a-body').onclick = function (e) { var tr = e.target.closest('tr[data-s]'); if (tr) api('GET', '/articles/' + tr.dataset.s).then(artForm).catch(function (er) { toast(er.message, true); }); };
    }).catch(function (er) { $('#panel').innerHTML = '<div class="errs">' + esc(er.message) + '</div>'; });
  }
  function artForm(a) {
    var isNew = !a; a = a || { tag: TAGS[0], minutes: 3, author: 'Chuyên gia BQC', date: new Date().toISOString().slice(0, 10), published: true, body: '' };
    var del = !isNew ? '<button class="btn btn-line" value="del" style="margin-right:auto;color:var(--bad);border-color:var(--bad)">Xóa bài</button>' : '';
    dialog('<h2>' + (isNew ? 'Bài viết mới' : 'Sửa bài viết') + '</h2>' +
      '<label>Tiêu đề *<input name="title" required value="' + esc(a.title) + '"></label>' +
      '<div class="row"><label>Chủ đề<select name="tag">' + opt(TAGS, a.tag) + '</select></label><label>Ngày đăng<input type="date" name="date" value="' + esc(a.date) + '"></label><label>Số phút đọc<input type="number" min="1" max="60" name="minutes" value="' + esc(a.minutes) + '"></label></div>' +
      '<div class="row"><label>Tác giả<input name="author" value="' + esc(a.author) + '"></label></div>' +
      '<label>Tóm tắt (1–2 câu)<textarea name="summary" style="min-height:60px;font-family:inherit">' + esc(a.summary) + '</textarea></label>' +
      '<label>Nội dung<textarea name="body" style="min-height:300px">' + esc(a.body) + '</textarea></label>' +
      '<label class="chk"><input type="checkbox" name="published"' + (a.published === false ? '' : ' checked') + '> Hiển thị trên web</label>' +
      '<label class="chk"><input type="checkbox" name="featured"' + (a.featured ? ' checked' : '') + '> Bài nổi bật (đầu trang Kiến thức)</label>' + acts(isNew ? 'Đăng' : 'Lưu', del),
      function (f, sub) {
        if (sub === 'del') {
          if (!confirm('Xóa hẳn bài "' + a.title + '"? Muốn tạm ẩn thì bỏ tích "Hiển thị trên web".')) return false;
          return api('DELETE', '/articles/' + a.slug).then(function () { toast('Đã xóa bài. Web cập nhật sau 1–2 phút.'); articles(); });
        }
        var d = { title: f.title.value.trim(), tag: f.tag.value, date: f.date.value, minutes: f.minutes.value, author: f.author.value.trim(), summary: f.summary.value.trim(), body: f.body.value, published: f.published.checked, featured: f.featured.checked };
        return api('PUT', '/articles/' + (a.slug || slugify(d.title)), d).then(function () { toast('Đã lưu bài. Web cập nhật sau 1–2 phút.'); articles(); });
      });
  }

  // ------------------------------------------------------------------ thông báo
  var NT = [['nghi', 'Lịch nghỉ'], ['diachi', 'Thay đổi địa điểm, liên hệ'], ['chung', 'Thông báo chung']];
  var ntName = function (t) { return (NT.filter(function (x) { return x[0] === t; })[0] || NT[2])[1]; };
  var vnToday = function () { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); };
  function barState(n) {
    if (n.published === false || n.banner !== true) return 'Không';
    var t = vnToday();
    return n.banner_to < t ? 'Đã tắt' : n.banner_from > t ? 'Từ ' + vn(n.banner_from) : 'Đang hiện đến ' + vn(n.banner_to);
  }
  function notices() {
    api('GET', '/notices').then(function (j) {
      $('#panel').innerHTML = '<div class="bar"><button class="btn btn-sm" id="n-new">+ Thêm thông báo</button><span class="hint">Lịch nghỉ, thay đổi địa điểm, thông báo chung. Dải thông báo ở đầu trang tự hiện và tự tắt theo ngày.</span></div>' +
        '<div class="tbl-box"><table class="tbl"><thead><tr><th>Ngày đăng</th><th>Tiêu đề</th><th>Loại</th><th>Dải đầu trang</th><th>Trạng thái</th></tr></thead><tbody id="n-body">' +
        (j.items.map(function (n) { return '<tr class="click" data-s="' + esc(n.slug) + '"><td class="mono">' + esc(vn(n.date)) + '</td><td>' + esc(n.title) + '</td><td>' + esc(ntName(n.type)) + '</td><td>' + esc(barState(n)) + '</td><td>' + (n.published === false ? 'Nháp' : 'Hiển thị') + '</td></tr>'; }).join('') || '<tr><td colspan="5" class="hint">Chưa có thông báo.</td></tr>') + '</tbody></table></div>';
      $('#n-new').onclick = function () { noticeForm(null); };
      $('#n-body').onclick = function (e) { var tr = e.target.closest('tr[data-s]'); if (tr) api('GET', '/notices/' + tr.dataset.s).then(noticeForm).catch(function (er) { toast(er.message, true); }); };
    }).catch(function (er) { $('#panel').innerHTML = '<div class="errs">' + esc(er.message) + '</div>'; });
  }
  function noticeForm(n) {
    var isNew = !n; n = n || { type: 'nghi', date: vnToday(), banner: true, published: true };
    var inp = function (label, name, type, req) { return '<label>' + label + (req ? ' *' : '') + '<input name="' + name + '"' + (type ? ' type="' + type + '"' : '') + (req ? ' required' : '') + ' value="' + esc(n[name]) + '"></label>'; };
    var del = !isNew ? '<button class="btn btn-line" value="del" formnovalidate style="margin-right:auto;color:var(--bad);border-color:var(--bad)">Xóa</button>' : '';
    dialog('<h2>' + (isNew ? 'Thông báo mới' : 'Sửa thông báo') + '</h2>' +
      '<div class="row"><label>Loại<select name="type">' + NT.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === n.type ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>' + inp('Ngày đăng', 'date', 'date', true) + '</div>' +
      inp('Tiêu đề', 'title', '', true) +
      '<div class="row" data-for="nghi">' + inp('Nghỉ từ ngày', 'start', 'date', true) + inp('Đến hết ngày', 'end', 'date', true) + inp('Làm việc lại từ ngày', 'resume', 'date', true) + '</div>' +
      '<div class="row" data-for="diachi">' + inp('Thông tin cũ', 'old_info') + inp('Thông tin mới', 'new_info', '', true) + inp('Áp dụng từ ngày', 'effective', 'date', true) + '</div>' +
      '<label>Tóm tắt (để trống thì tự ghi theo ngày hoặc thông tin đã nhập)<input name="summary" value="' + esc(n.summary) + '"></label>' +
      '<label>Nội dung<textarea name="body">' + esc(n.body) + '</textarea></label>' +
      '<label>Ảnh (đường dẫn dạng /uploads/ten-anh.jpg, để trống nếu không có)<input name="image" value="' + esc(n.image) + '"></label>' +
      '<label class="chk"><input type="checkbox" name="banner"' + (n.banner === true ? ' checked' : '') + '> Hiện dải thông báo ở đầu mọi trang</label>' +
      '<div class="row" data-for="banner">' + inp('Hiện từ ngày', 'banner_from', 'date', true) + inp('Hiện đến hết ngày', 'banner_to', 'date', true) + '</div>' +
      '<label data-for="banner">Câu trên dải (để trống thì tự ghi)<input name="banner_text" maxlength="160" value="' + esc(n.banner_text) + '"></label>' +
      '<label class="chk"><input type="checkbox" name="published"' + (n.published === false ? '' : ' checked') + '> Hiển thị trên web (bỏ tích để lưu nháp)</label>' + acts(isNew ? 'Đăng' : 'Lưu', del),
      function (f, sub) {
        if (sub === 'del') {
          if (!confirm('Xóa hẳn thông báo "' + n.title + '"? Muốn tạm ẩn thì bỏ tích "Hiển thị trên web".')) return false;
          return api('DELETE', '/notices/' + n.slug).then(function () { toast('Đã xóa thông báo. Web cập nhật sau 1–2 phút.'); notices(); });
        }
        var d = { banner: f.banner.checked, published: f.published.checked };
        ['type', 'date', 'title', 'start', 'end', 'resume', 'old_info', 'new_info', 'effective', 'summary', 'body', 'image', 'banner_from', 'banner_to', 'banner_text'].forEach(function (k) { d[k] = f[k].value.trim(); });
        if (isNew) d.slug = slugify(d.title);
        return api(isNew ? 'POST' : 'PUT', '/notices' + (isNew ? '' : '/' + n.slug), d).then(function () { toast('Đã lưu thông báo. Web cập nhật sau 1–2 phút.'); notices(); });
      });
    var f = $('#dlg-form');
    var sync = function () {     // chỉ hiện ô của loại đang chọn; ô ẩn bị tắt để không chặn nút Đăng
      Array.prototype.forEach.call(f.querySelectorAll('[data-for]'), function (g) {
        var on = g.dataset.for === 'banner' ? f.banner.checked : g.dataset.for === f.type.value;
        g.hidden = !on; Array.prototype.forEach.call(g.querySelectorAll('input'), function (i) { i.disabled = !on; });
      });
      if (f.banner.checked) {
        if (!f.banner_from.value) f.banner_from.value = f.date.value;
        if (!f.banner_to.value && f.type.value === 'nghi') f.banner_to.value = f.end.value;
      }
    };
    f.type.onchange = f.banner.onchange = f.end.onchange = sync; sync();
  }

  // ------------------------------------------------------------------ người dùng
  function users() {
    api('GET', '/users').then(function (j) {
      var pend = j.users.filter(function (u) { return u.status === 'pending'; }).length;
      $('#panel').innerHTML = '<div class="bar"><button class="btn btn-sm" id="u-new">+ Mời người dùng</button><span class="hint">' + (pend ? '<b style="color:var(--warn)">' + pend + ' tài khoản chờ duyệt.</b> ' : '') + 'Chỉ email @bqc.com.vn. Người tự đăng nhập lần đầu sẽ ở trạng thái "Chờ duyệt".</span></div>' +
        '<div class="tbl-box"><table class="tbl"><thead><tr><th>Email</th><th>Họ tên</th><th>Vai trò</th><th>Trạng thái</th><th>Đăng nhập gần nhất</th><th></th></tr></thead><tbody>' +
        j.users.map(function (u) {
          return '<tr data-e="' + esc(u.email) + '"><td>' + esc(u.email) + '</td><td><input class="u-name" value="' + esc(u.name) + '" style="font:inherit;padding:6px 8px;border:1px solid var(--line2);width:100%"></td><td class="roles">' +
            Object.keys(ROLE_NAME).map(function (r) { return '<label><input type="checkbox" value="' + r + '"' + (u.roles.indexOf(r) >= 0 ? ' checked' : '') + '>' + ROLE_NAME[r] + '</label>'; }).join('') +
            '</td><td><select class="u-st" style="font:inherit;padding:6px"><option value="active"' + (u.status === 'active' ? ' selected' : '') + '>Hoạt động</option><option value="pending"' + (u.status === 'pending' ? ' selected' : '') + '>Chờ duyệt</option><option value="locked"' + (u.status === 'locked' ? ' selected' : '') + '>Khóa</option></select></td>' +
            '<td class="hint">' + esc(u.last_login ? vn(u.last_login.slice(0, 10)) : '—') + '</td><td><button class="btn btn-sm u-save">Lưu</button></td></tr>';
        }).join('') + '</tbody></table></div>';
      $('#u-new').onclick = inviteForm;
      $('#panel').onclick = function (e) {
        var b = e.target.closest('.u-save'); if (!b) return;
        var tr = b.closest('tr'), roles = Array.prototype.filter.call(tr.querySelectorAll('.roles input'), function (x) { return x.checked; }).map(function (x) { return x.value; });
        b.disabled = true;
        api('PATCH', '/users/' + encodeURIComponent(tr.dataset.e), { roles: roles, status: $('.u-st', tr).value, name: $('.u-name', tr).value.trim() })
          .then(function () { toast('Đã lưu quyền của ' + tr.dataset.e + '.'); users(); }).catch(function (er) { toast(er.message, true); b.disabled = false; });
      };
    }).catch(function (er) { $('#panel').innerHTML = '<div class="errs">' + esc(er.message) + '</div>'; });
  }
  function inviteForm() {
    dialog('<h2>Mời người dùng</h2><div class="row"><label>Email *<input type="email" name="email" required placeholder="ten@bqc.com.vn"></label><label>Họ tên<input name="name"></label></div>' +
      '<div class="roles">' + Object.keys(ROLE_NAME).map(function (r) { return '<label class="chk"><input type="checkbox" name="r" value="' + r + '"' + (r === 'cert' ? ' checked' : '') + '>' + ROLE_NAME[r] + '</label>'; }).join('') + '</div>' +
      '<p class="hint">Người được mời nhận email có link đăng nhập (hiệu lực 15 phút). Lần sau họ tự vào trang này, nhập email để nhận link mới.</p>' + acts('Gửi lời mời'),
      function (f) {
        var roles = Array.prototype.filter.call(f.querySelectorAll('[name=r]'), function (x) { return x.checked; }).map(function (x) { return x.value; });
        return api('POST', '/users', { email: f.email.value.trim(), name: f.name.value.trim(), roles: roles }).then(function () { toast('Đã gửi lời mời.'); users(); });
      });
  }

  // ------------------------------------------------------------------ nhật ký
  var ACT = { 'user.signup': 'Tự đăng ký', 'user.invite': 'Mời người dùng', 'user.update': 'Sửa quyền', 'cert.create': 'Thêm GCN', 'cert.update': 'Sửa GCN', 'cert.delete': 'Xóa GCN', 'cert.import': 'Nhập GCN từ file', 'article.create': 'Thêm bài', 'article.update': 'Sửa bài', 'article.delete': 'Xóa bài', 'notice.create': 'Thêm thông báo', 'notice.update': 'Sửa thông báo', 'notice.delete': 'Xóa thông báo' };
  function diff(b, a) {
    b = b ? JSON.parse(b) : null; a = a ? JSON.parse(a) : null;
    if (!b || !a) return '';
    return Object.keys(a).filter(function (k) { return JSON.stringify(a[k]) !== JSON.stringify(b[k]); }).map(function (k) { return esc(k) + ': ' + esc(JSON.stringify(b[k])) + ' → ' + esc(JSON.stringify(a[k])); }).join('<br>');
  }
  function audit() {
    api('GET', '/audit').then(function (j) {
      $('#panel').innerHTML = '<p class="hint">300 thao tác gần nhất.</p><div class="tbl-box"><table class="tbl"><thead><tr><th>Thời điểm</th><th>Người thực hiện</th><th>Thao tác</th><th>Đối tượng</th><th>Thay đổi</th></tr></thead><tbody>' +
        j.items.map(function (x) { var d = new Date(x.at); return '<tr><td class="mono">' + d.toLocaleString('vi-VN') + '</td><td>' + esc(x.email) + '</td><td>' + esc(ACT[x.action] || x.action) + '</td><td>' + esc(x.target) + '</td><td class="hint">' + diff(x.before, x.after) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }).catch(function (er) { $('#panel').innerHTML = '<div class="errs">' + esc(er.message) + '</div>'; });
  }

  window.addEventListener('hashchange', function () { if (/[#&]t=/.test(location.hash)) boot(); });
  boot();
})();
