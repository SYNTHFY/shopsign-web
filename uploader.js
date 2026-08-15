/*! ShopSign artwork uploader
 *  Direct-to-Drive resumable upload, gated by Cloudflare Turnstile.
 *  Configure before loading:
 *    <script>window.SHOPSIGN_UPLOAD={endpoint:"...exec",siteKey:"0x..."}<\/script>
 *  Then drop <div id="shopsign-uploader"></div> where it should render.
 */
(function(){
  var host=document.getElementById("shopsign-uploader");
  if(!host){return;}
  host.innerHTML="<div id=\"ss-up\">\n  <div class=\"ss-up-head\">\n    <div>\n      <h3>Send your artwork</h3>\n      <p>Straight to our studio drive. No size limit, no account needed.<br>\n         PDF, AI, EPS, CDR, DXF, PSD, INDD, TIFF, JPG, PNG, ZIP.</p>\n    </div>\n    <span class=\"ss-up-badge\" id=\"ss-badge\">Locked</span>\n  </div>\n\n  <!-- the gate -->\n  <div class=\"ss-up-gate\" id=\"ss-gate\">\n    <p>Confirm you are a person to unlock uploading.</p>\n    <div class=\"cf-turnstile\" id=\"ss-turnstile\"></div>\n  </div>\n\n  <!-- the drop zone -->\n  <div class=\"ss-up-zone locked\" id=\"ss-zone\">\n    <svg viewBox=\"0 0 24 24\" width=\"34\" height=\"34\" fill=\"none\" stroke=\"currentColor\"\n         stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n      <path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/>\n      <polyline points=\"17 8 12 3 7 8\"/><line x1=\"12\" y1=\"3\" x2=\"12\" y2=\"15\"/>\n    </svg>\n    <strong>Drag files here</strong>\n    <span>or <button type=\"button\" id=\"ss-browse\">choose files</button></span>\n    <input type=\"file\" id=\"ss-input\" multiple hidden>\n  </div>\n\n  <ul class=\"ss-up-list\" id=\"ss-list\"></ul>\n  <p class=\"ss-up-note\" id=\"ss-note\"></p>\n</div>";
})();

(function () {
  var CFG = window.SHOPSIGN_UPLOAD || {};
  var ENDPOINT       = CFG.endpoint || '';
  var TURNSTILE_SITE = CFG.siteKey  || '';
  if (!ENDPOINT || !TURNSTILE_SITE) {
    console.warn('[shopsign] window.SHOPSIGN_UPLOAD.endpoint / .siteKey not set');
  }

  var CHUNK = 8 * 1024 * 1024;                       // 8 MB per chunk
  var OK = ('pdf,ai,eps,cdr,dxf,dwg,psd,indd,idml,svg,jpg,jpeg,png,tif,tiff,' +
            'gif,webp,bmp,heic,zip,rar,7z,ttf,otf,mp4,mov').split(',');

  var ref = 'U' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  var captcha = '';

  var zone  = document.getElementById('ss-zone');
  var input = document.getElementById('ss-input');
  var list  = document.getElementById('ss-list');
  var note  = document.getElementById('ss-note');
  var gate  = document.getElementById('ss-gate');
  var badge = document.getElementById('ss-badge');

  /* Write the reference into the form so the submission and the artwork
     can be matched up. Works with a Forminator hidden field, or falls back
     to injecting one. */
  function tagForm() {
    var form = document.querySelector('form.forminator-ui, form.forminator-custom-form');
    if (!form) return;
    var f = form.querySelector('input[name*="hidden-1"], input[name="uploadref"]');
    if (!f) {
      f = document.createElement('input');
      f.type = 'hidden'; f.name = 'uploadref';
      form.appendChild(f);
    }
    f.value = ref;
  }
  tagForm();
  setTimeout(tagForm, 2500);   // Forminator renders late on some pages

  /* ---------- Turnstile gate ---------- */
  window.onloadTurnstileCallback = function () {
    turnstile.render('#ss-turnstile', {
      sitekey: TURNSTILE_SITE,
      theme: 'light',
      callback: function (token) {
        captcha = token;
        gate.classList.add('done');
        zone.classList.remove('locked');
        badge.textContent = 'Unlocked';
        badge.classList.add('on');
        note.textContent = 'Ready. Files upload as soon as you add them.';
      },
      'expired-callback': function () { relock(); },
      'error-callback': function () { relock(); }
    });
  };
  function relock() {
    captcha = '';
    gate.classList.remove('done');
    zone.classList.add('locked');
    badge.textContent = 'Locked';
    badge.classList.remove('on');
  }
  var poll = setInterval(function () {
    if (window.turnstile) { clearInterval(poll); window.onloadTurnstileCallback(); }
  }, 200);

  /* ---------- drop zone ---------- */
  document.getElementById('ss-browse').addEventListener('click', function (e) {
    e.stopPropagation(); input.click();
  });
  zone.addEventListener('click', function () { input.click(); });
  input.addEventListener('change', function () { queue(input.files); input.value = ''; });

  ['dragenter', 'dragover'].forEach(function (t) {
    zone.addEventListener(t, function (e) { e.preventDefault(); zone.classList.add('hot'); });
  });
  ['dragleave', 'drop'].forEach(function (t) {
    zone.addEventListener(t, function (e) { e.preventDefault(); zone.classList.remove('hot'); });
  });
  zone.addEventListener('drop', function (e) {
    if (e.dataTransfer && e.dataTransfer.files) queue(e.dataTransfer.files);
  });

  /* ---------- queue ---------- */
  var chain = Promise.resolve();
  function queue(files) {
    if (!captcha) { note.textContent = 'Tick the verification box first.'; return; }
    Array.prototype.forEach.call(files, function (file) {
      var ext = (file.name.split('.').pop() || '').toLowerCase();
      var row = addRow(file);
      if (OK.indexOf(ext) === -1) { fail(row, 'not accepted'); return; }
      chain = chain.then(function () { return send(file, row); });
    });
  }

  function addRow(file) {
    var li = document.createElement('li');
    li.innerHTML = '<span class="n"></span><span class="s"></span>' +
                   '<span class="bar"><i></i></span>';
    li.querySelector('.n').textContent = file.name;
    li.querySelector('.s').textContent = size(file.size);
    list.appendChild(li);
    return li;
  }
  function bar(row, pct) {
    var i = row.querySelector('.bar i');
    if (i) i.style.width = Math.round(pct * 100) + '%';
  }
  function done(row) {
    var b = row.querySelector('.bar');
    if (b) b.outerHTML = '<span class="ok">Uploaded</span>';
  }
  function fail(row, msg) {
    var b = row.querySelector('.bar');
    if (b) b.outerHTML = '<span class="err">' + msg + '</span>';
  }
  function size(b) {
    if (b > 1073741824) return (b / 1073741824).toFixed(2) + ' GB';
    if (b > 1048576) return (b / 1048576).toFixed(1) + ' MB';
    return Math.max(1, Math.round(b / 1024)) + ' KB';
  }

  function post(payload) {
    return fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },  // keeps it a simple CORS request
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); });
  }

  /* ---------- one file, chunked, resumable ---------- */
  function send(file, row) {
    return post({
      action: 'session', ref: ref, captcha: captcha,
      name: file.name, size: file.size,
      mime: file.type || 'application/octet-stream'
    }).then(function (res) {
      if (!res || !res.ok) throw new Error(res && res.error ? res.error : 'refused');
      return push(res.session, file, row);
    }).then(function () {
      done(row);
      note.textContent = 'Uploaded. Now fill in the form below and press Request Quote.';
    }).catch(function (err) {
      fail(row, String(err.message || err).slice(0, 40));
    });
  }

  function push(session, file, row) {
    var start = 0;
    function step() {
      var end = Math.min(start + CHUNK, file.size);
      return fetch(session, {
        method: 'PUT',
        headers: { 'Content-Range': 'bytes ' + start + '-' + (end - 1) + '/' + file.size },
        body: file.slice(start, end)
      }).then(function (r) {
        if (r.status === 200 || r.status === 201) { bar(row, 1); return; }
        if (r.status === 308) {
          var range = r.headers.get('Range');
          start = range ? parseInt(range.split('-')[1], 10) + 1 : end;
          bar(row, start / file.size);
          return step();
        }
        throw new Error('upload error ' + r.status);
      });
    }
    return step();
  }
})();
