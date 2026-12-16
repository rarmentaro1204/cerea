/* Cerea — prenotazione panettone.
   Nessun server: il carrello vive nel browser e l'ordine parte come messaggio WhatsApp
   precompilato (verso Cerea e, come conferma, verso il numero del cliente).
   Flusso: schede gusto → barra carrello → pannello a 3 passi (Carrello, Ritiro, Dati) → WhatsApp. */
(function () {
  'use strict';

  // ── Configurazione (modificare qui) ──────────────────────────────────────
  var CONFIG = {
    shopPhone: '393517194846',   // numero di Cerea, formato internazionale senza +
    minLeadDays: 3,              // anticipo minimo tra ordine e ritiro
    lastOrder: '2026-12-16',     // ultimo giorno in cui si può ordinare (YYYY-MM-DD, compreso)
    closeAt: Date.UTC(2026, 11, 16, 17, 0),  // chiusura definitiva: 16/12/2026 alle 18:00 ora di Roma
    lastPickup: '2026-12-24',    // ultimo giorno di ritiro (YYYY-MM-DD)
    shortDay: '2026-12-24',      // giorno con orario ridotto: si ritira solo fino a…
    shortUntil: '12:00',
    closedWeekdays: [0, 1],      // 0 = domenica, 1 = lunedì
    maxQty: 10,                  // per riga di carrello
    // Registro ordini su Google Sheets: incollare qui l'URL dell'app web di Apps Script (vedi README).
    // Se è vuoto, l'ordine parte solo su WhatsApp.
    sheetUrl: 'https://script.google.com/macros/s/AKfycbzlFyK3HkfNbJqQNFh9bvwqZ_rVo6xlaFkTPrkEq63_WYCjJFPi3t8LFOn0qDaq5Q6k/exec',
    sheetToken: '8675a9933ce08872a33a5b4f',  // deve coincidere con TOKEN in apps-script/Code.gs
    thanksUrl: '/grazie/',       // pagina "Grazie" mostrata quando l'ordine è stato ricevuto
    timeoutMs: 15000,            // attesa massima della risposta del foglio
    demo: false,                 // true solo nelle anteprime: non invia nulla e va dritto al "Grazie"
    storageKey: 'cerea-cart-v1',
    address: 'Via Giuseppe Barbaroux 8, Torino'
  };

  var $ = function (id) { return document.getElementById(id); };
  var money = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });
  var dlg = $('checkout');
  var form = $('order-form');
  var STEPS = 3;
  var step = 1;
  var lastFocus = null;

  // ── Catalogo letto dall'HTML (unica fonte di verità) ─────────────────────
  var catalog = {};
  Array.prototype.forEach.call(document.querySelectorAll('.flavor'), function (card) {
    Array.prototype.forEach.call(card.querySelectorAll('input[type=radio]'), function (r) {
      var size = Number(r.value);
      catalog[card.dataset.id + '|' + size] = {
        key: card.dataset.id + '|' + size,
        id: card.dataset.id,
        name: card.dataset.name,
        kind: card.dataset.kind || 'Panettone',
        size: size,
        price: Number(r.dataset.price)
      };
    });
  });

  function sizeLabel(g) { return g >= 1000 ? (g / 1000) + ' kg' : g + ' g'; }
  function plural(n) { return n + (n === 1 ? ' pezzo' : ' pezzi'); }

  // ── Stato carrello ───────────────────────────────────────────────────────
  var cart = load();

  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(CONFIG.storageKey) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw.filter(function (l) {
        return l && catalog[l.k] && Number.isInteger(l.q) && l.q > 0 && l.q <= CONFIG.maxQty;
      });
    } catch (e) { return []; }
  }
  function save() {
    try { localStorage.setItem(CONFIG.storageKey, JSON.stringify(cart)); } catch (e) { /* ignorato */ }
  }
  function total() {
    return cart.reduce(function (s, l) { return s + catalog[l.k].price * l.q; }, 0);
  }
  function count() {
    return cart.reduce(function (s, l) { return s + l.q; }, 0);
  }
  function announce(msg) { $('cart-status').textContent = msg; }
  function find(key) { return cart.filter(function (l) { return l.k === key; })[0]; }

  function add(key) {
    var line = find(key);
    if (line) {
      if (line.q >= CONFIG.maxQty) { announce('Massimo ' + CONFIG.maxQty + ' per gusto e pezzatura. Per quantità maggiori scrivici su WhatsApp.'); return; }
      line.q += 1;
    } else { cart.push({ k: key, q: 1 }); }
    save(); render();
    announce(catalog[key].name + ' ' + sizeLabel(catalog[key].size) + ' aggiunto. Nel carrello: ' + plural(count()) + ', ' + money.format(total()));
  }
  function change(key, delta) {
    var line = find(key);
    if (!line) return;
    line.q = Math.min(CONFIG.maxQty, line.q + delta);
    if (line.q <= 0) { cart = cart.filter(function (l) { return l !== line; }); announce('Rimosso dal carrello.'); }
    save(); render();
  }

  // ── Render ───────────────────────────────────────────────────────────────
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function render() {
    // barra carrello
    var n = count(), has = n > 0;
    $('cart-bar').hidden = !has;
    document.body.classList.toggle('has-cart', has);
    $('bar-count').textContent = plural(n);
    $('bar-total').textContent = money.format(total());

    // schede: indicatore "nel carrello"
    Array.prototype.forEach.call(document.querySelectorAll('.flavor'), function (card) {
      var q = cart.reduce(function (s, l) { return catalog[l.k].id === card.dataset.id ? s + l.q : s; }, 0);
      card.classList.toggle('has-items', q > 0);
      card.querySelector('.in-cart').textContent = q > 0 ? 'Nel carrello: ' + q : '';
    });

    // righe carrello (passo 1)
    var list = $('cart-lines');
    list.textContent = '';
    cart.forEach(function (l) {
      var item = catalog[l.k];
      var li = el('li', 'cart-line');

      var info = el('div');
      info.appendChild(el('div', 'name', item.name));
      info.appendChild(el('div', 'size', sizeLabel(item.size) + ' · ' + money.format(item.price)));
      li.appendChild(info);
      li.appendChild(el('div', 'line-total', money.format(item.price * l.q)));

      var qty = el('div', 'qty');
      var minus = el('button', null, l.q === 1 ? '×' : '−'); minus.type = 'button';
      minus.setAttribute('aria-label', (l.q === 1 ? 'Rimuovi: ' : 'Diminuisci: ') + item.name + ' ' + sizeLabel(item.size));
      minus.dataset.act = 'dec'; minus.dataset.k = l.k;
      var out = el('output', null, String(l.q));
      var plus = el('button', null, '+'); plus.type = 'button';
      plus.setAttribute('aria-label', 'Aumenta: ' + item.name + ' ' + sizeLabel(item.size));
      plus.dataset.act = 'inc'; plus.dataset.k = l.k;
      if (l.q >= CONFIG.maxQty) plus.disabled = true;
      qty.appendChild(minus); qty.appendChild(out); qty.appendChild(plus);
      li.appendChild(qty);

      list.appendChild(li);
    });
    $('cart-empty').hidden = has;
    $('cart-total').hidden = !has;
    $('total').textContent = money.format(total());
    if (step === 1) $('next').disabled = !has;

    // se il carrello si svuota mentre il pannello è aperto, torna al passo 1
    if (!has && dlg.open && step !== 1) goTo(1, false);
  }

  // ── Date e orari ─────────────────────────────────────────────────────────
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseISO(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return null;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return iso(d) === s ? d : null;
  }
  function isOpenDay(d) { return CONFIG.closedWeekdays.indexOf(d.getDay()) === -1; }
  function longDate(d) {
    return d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
  function firstPickup() {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + CONFIG.minLeadDays);
    while (!isOpenDay(d)) d.setDate(d.getDate() + 1);
    return d;
  }

  function ordersClosed() {
    return Date.now() >= CONFIG.closeAt;
  }
  var CLOSED_MSG = 'Le prenotazioni online sono chiuse. Scrivici su WhatsApp al +39 351 719 4846.';

  function setupDate() {
    var input = $('date');
    var min = firstPickup();
    var max = parseISO(CONFIG.lastPickup);
    input.min = iso(min);
    input.max = CONFIG.lastPickup;
    if (min > max || ordersClosed()) {
      $('date-hint').textContent = CLOSED_MSG;
      input.disabled = true;
    } else {
      $('date-hint').textContent = 'Ritiro da martedì a sabato, 08:00–18:00. Primo giorno disponibile: ' + longDate(min) +
        '. Ultimo: ' + longDate(max) + (isShortDay(max) ? ' (solo fino alle ' + CONFIG.shortUntil + ')' : '') + '. Si ordina fino al ' + longDate(parseISO(CONFIG.lastOrder)) + '.';
    }
  }

  // ── Telefono ─────────────────────────────────────────────────────────────
  function normalizePhone(v) {
    var s = String(v).trim();
    var plus = s.charAt(0) === '+';
    var digits = s.replace(/\D/g, '');
    if (!digits) return null;
    if (!plus) {
      if (digits.indexOf('00') === 0) digits = digits.slice(2);
      else if (digits.length <= 10 && /^[03]/.test(digits)) digits = '39' + digits;   // numero italiano senza prefisso
    }
    return digits.length >= 9 && digits.length <= 15 ? digits : null;
  }

  // ── Validazione (per passo) ──────────────────────────────────────────────
  function setErr(id, msg) {
    var field = $(id).closest('.field');
    var out = $(id + '-err');
    if (out) out.textContent = msg || '';
    if (field) field.classList.toggle('invalid', !!msg);
    $(id).setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  function showAlert(msg, withContact) {
    var a = $('form-alert');
    a.textContent = msg || '';
    if (msg && withContact) {
      a.appendChild(document.createTextNode(' '));
      var l = document.createElement('a');
      l.href = 'https://wa.me/' + CONFIG.shopPhone + '?text=' + encodeURIComponent('Ciao Cerea, non riesco a inviare l\'ordine dal sito.');
      l.target = '_blank'; l.rel = 'noopener'; l.textContent = 'Scrivici su WhatsApp';
      a.appendChild(l);
      a.appendChild(document.createTextNode(' o chiamaci al +39 351 719 4846.'));
    }
    a.hidden = !msg;
    if (msg && a.scrollIntoView) a.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function setBusy(b) {
    var n = $('next');
    n.disabled = b;
    $('back').disabled = b;
    n.textContent = b ? 'Invio in corso…' : NEXT_LABEL[3];
    form.setAttribute('aria-busy', b ? 'true' : 'false');
  }

  function isShortDay(d) { return !!d && iso(d) === CONFIG.shortDay; }
  function shortMsg() { return 'Attenzione: il ' + longDate(parseISO(CONFIG.shortDay)) + ' il ritiro è possibile solo fino alle ore ' + CONFIG.shortUntil + ', non fino alle 18:00.'; }
  function showShortAlert() {
    var el = $('date-alert');
    if (!el) return;
    var on = isShortDay(parseISO($('date').value));
    el.textContent = on ? shortMsg() : '';
    el.hidden = !on;
  }

  function checkDate() {
    showShortAlert();
    var d = parseISO($('date').value);
    var min = firstPickup(), max = parseISO(CONFIG.lastPickup);
    var msg = '';
    if (ordersClosed()) msg = CLOSED_MSG;
    else if (!d) msg = 'Scegli il giorno del ritiro.';
    else if (!isOpenDay(d)) msg = 'Siamo chiusi domenica e lunedì. Scegli un giorno da martedì a sabato.';
    else if (d < min) msg = 'Servono almeno ' + CONFIG.minLeadDays + ' giorni. Il primo giorno disponibile è ' + longDate(min) + '.';
    else if (d > max) msg = 'L\'ultimo ritiro possibile è ' + longDate(max) + '.';
    setErr('date', msg);
    return !msg;
  }

  function validateStep(n) {
    var first = null;
    function bad(id) { if (!first) first = $(id); }
    showAlert('');

    if (n === 1) {
      if (!cart.length) { showAlert('Il carrello è vuoto. Aggiungi almeno un panettone o un pandoro.'); return false; }
      return true;
    }
    if (n === 2) {
      if (!checkDate()) bad('date');
    }
    if (n === 3) {
      if ($('name').value.trim().length < 2) { setErr('name', 'Inserisci nome e cognome.'); bad('name'); } else setErr('name', '');
      if (!normalizePhone($('phone').value)) { setErr('phone', 'Il numero non sembra valido. Esempio: 333 1234567 (estero: +44…).'); bad('phone'); } else setErr('phone', '');
      if (!$('privacy').checked) { $('privacy-err').textContent = 'Per inviare l\'ordine spunta la casella privacy e condizioni.'; bad('privacy'); } else $('privacy-err').textContent = '';
    }
    if (first) { first.focus(); return false; }
    return true;
  }

  // ── Passi ────────────────────────────────────────────────────────────────
  var NEXT_LABEL = { 1: 'Continua con il ritiro', 2: 'Continua con i tuoi dati', 3: 'Ordina con obbligo di pagamento' };

  function pickupText() {
    var d = parseISO($('date').value);
    return d ? d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }) + (isShortDay(d) ? ' (solo fino alle ' + CONFIG.shortUntil + ')' : '') : '';
  }

  function renderReview() {
    var r = $('review');
    r.textContent = '';
    function row(label, value, target) {
      var wrap = el('div');
      wrap.appendChild(el('dt', null, label));
      var dd = el('dd');
      dd.appendChild(document.createTextNode(value));
      var b = el('button', null, 'Modifica'); b.type = 'button'; b.dataset.goto = String(target);
      b.setAttribute('aria-label', 'Modifica ' + label.toLowerCase());
      dd.appendChild(b);
      wrap.appendChild(dd);
      r.appendChild(wrap);
    }
    row('Ordine', plural(count()) + ' · ' + money.format(total()), 1);
    row('Ritiro', pickupText(), 2);
  }

  function goTo(n, focus) {
    step = n;
    Array.prototype.forEach.call(form.querySelectorAll('.step'), function (s) {
      s.hidden = Number(s.dataset.step) !== n;
    });
    Array.prototype.forEach.call($('steps').children, function (li, i) {
      li.classList.toggle('done', i + 1 < n);
      if (i + 1 === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    $('back').hidden = n === 1;
    $('next').textContent = NEXT_LABEL[n];
    $('next').disabled = n === 1 && !cart.length;
    showAlert('');
    if (n === 3) renderReview();
    form.querySelector('.sheet-body').scrollTop = 0;
    if (focus !== false) {
      var h = form.querySelector('.step[data-step="' + n + '"] h3');
      if (h) h.focus();
    }
  }

  // ── Invio dell'ordine ────────────────────────────────────────────────────
  function newOrderId() {
    var d = new Date();
    var rnd = (Math.random().toString(36) + '0000').slice(2, 6).toUpperCase();
    return 'CER-' + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + rnd;
  }

  var sending = false;
  var attempt = { sig: '', id: '' };   // stesso ordine ripetuto dopo un errore = stesso numero (il foglio ignora i doppioni)

  // Invia l'ordine al foglio Google di Cerea (una riga per gusto e pezzatura) e aspetta la risposta.
  // Risolve true SOLO se il foglio conferma di averlo registrato: così la pagina "Grazie" non compare mai
  // per un ordine perso.
  function sendOrder(data) {
    if (CONFIG.demo) return Promise.resolve(true);
    if (!CONFIG.sheetUrl) return Promise.resolve(false);
    var payload = {
      token: CONFIG.sheetToken,
      id: data.id,
      name: data.name,
      phone: '+' + data.phone,
      date: iso(data.date),
      until: isShortDay(data.date) ? CONFIG.shortUntil : '',
      notes: data.notes,
      items: cart.map(function (l) {
        var i = catalog[l.k];
        return { flavor: i.name, size: sizeLabel(i.size), qty: l.q, amount: i.price * l.q };
      })
    };
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, CONFIG.timeoutMs);
    return fetch(CONFIG.sheetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // richiesta "semplice": niente verifica preliminare
      body: JSON.stringify(payload),
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      return r.text();
    }).then(function (t) {
      clearTimeout(timer);
      var j = null;
      try { j = JSON.parse(t); } catch (e) { /* risposta non valida (es. pagina di accesso Google) */ }
      return !!(j && j.ok === true && j.id === data.id);
    }).catch(function () {
      clearTimeout(timer);
      return false;
    });
  }

  // ── Apertura / chiusura pannello ─────────────────────────────────────────
  function resetPanel() {
    form.hidden = false;
    $('steps').hidden = false;
  }
  function openCart() {
    lastFocus = document.activeElement;
    resetPanel();
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    document.body.classList.add('modal-open');
    goTo(1);
  }
  function closeCart() {
    if (sending) return;
    if (typeof dlg.close === 'function') dlg.close(); else { dlg.removeAttribute('open'); dlg.dispatchEvent(new Event('close')); }
  }
  dlg.addEventListener('close', function () {
    document.body.classList.remove('modal-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) closeCart(); });
  dlg.addEventListener('cancel', function (e) { if (sending) e.preventDefault(); });

  // ── Eventi ───────────────────────────────────────────────────────────────
  $('flavors').addEventListener('click', function (e) {
    var b = e.target.closest('.add-btn');
    if (!b) return;
    var card = b.closest('.flavor');
    var checked = card.querySelector('input[type=radio]:checked');
    if (!checked) return;
    add(card.dataset.id + '|' + checked.value);
    // conferma visiva breve
    b.textContent = 'Aggiunto ✓';
    b.classList.add('is-added');
    clearTimeout(b._t);
    b._t = setTimeout(function () { b.textContent = 'Aggiungi al carrello'; b.classList.remove('is-added'); }, 1400);
  });

  $('cart-lines').addEventListener('click', function (e) {
    var act = e.target.closest('[data-act]');
    if (!act) return;
    var k = act.dataset.k, kind = act.dataset.act;
    if (kind === 'inc') change(k, 1);
    else if (kind === 'dec') change(k, -1);
    // dopo il re-render i pulsanti sono nuovi: riporta il focus su quello corrispondente
    var again = $('cart-lines').querySelector('[data-act="' + kind + '"][data-k="' + k + '"]');
    if (again && !again.disabled) again.focus();
  });

  $('open-cart').addEventListener('click', openCart);
  $('close-cart').addEventListener('click', closeCart);
  $('back-to-shop').addEventListener('click', closeCart);
  $('back').addEventListener('click', function () { if (step > 1) goTo(step - 1); });
  $('review').addEventListener('click', function (e) {
    var b = e.target.closest('[data-goto]');
    if (b) goTo(Number(b.dataset.goto));
  });

  $('date').addEventListener('change', checkDate);
  $('name').addEventListener('input', function () { setErr('name', ''); });
  $('phone').addEventListener('input', function () { setErr('phone', ''); });
  $('privacy').addEventListener('change', function () { $('privacy-err').textContent = ''; });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validateStep(step)) return;
    if (step < STEPS) { goTo(step + 1); return; }

    // ultimo passo: ricontrolla tutto (l'utente può essere tornato indietro) e invia
    if (!validateStep(1)) { goTo(1); return; }
    if (!validateStep(2)) { goTo(2); return; }

    if (sending) return;
    if (ordersClosed()) {                      // pagina aperta da prima delle 18:00
      $('privacy-err').textContent = CLOSED_MSG;
      return;
    }
    var data = {
      date: parseISO($('date').value),
      name: $('name').value.trim().replace(/\s+/g, ' '),
      phone: normalizePhone($('phone').value),
      notes: $('notes').value.trim().replace(/\s+/g, ' ')
    };
    // Stesso ordine riprovato dopo un errore: stesso numero, così non si crea un doppione.
    var sig = JSON.stringify([cart.map(function (l) { return l.k + ':' + l.q; }), iso(data.date), data.name, data.phone, data.notes]);
    data.id = attempt.sig === sig ? attempt.id : newOrderId();
    attempt = { sig: sig, id: data.id };

    // Riepilogo per la pagina "Grazie": va preparato PRIMA di svuotare il carrello.
    var recap = {
      v: 1,
      id: data.id,
      name: data.name,
      pickup: longDate(data.date) + (isShortDay(data.date) ? ' (solo fino alle ' + CONFIG.shortUntil + ')' : ''),
      date: iso(data.date),
      until: isShortDay(data.date) ? CONFIG.shortUntil : '',
      total: money.format(total()),
      lines: cart.map(function (l) {
        var i = catalog[l.k];
        return { qty: l.q, name: i.name, size: sizeLabel(i.size), amount: money.format(i.price * l.q) };
      }),
      ts: Date.now()
    };

    sending = true;
    showAlert('');
    setBusy(true);
    sendOrder(data).then(function (ok) {
      sending = false;
      setBusy(false);
      if (!ok) {
        showAlert('Non siamo riusciti a inviare l\'ordine: non è stato registrato. Controlla la connessione e riprova.', true);
        return;
      }
      try { sessionStorage.setItem('cerea-last-order', JSON.stringify(recap)); } catch (err) { /* la pagina "Grazie" mostra comunque la conferma con il numero */ }
      attempt = { sig: '', id: '' };
      cart = []; save(); render();
      form.reset();
      window.location.assign(CONFIG.thanksUrl + '?id=' + encodeURIComponent(data.id));
    });
  });

  setupDate();
  if (ordersClosed()) {                       // dopo l'ultimo giorno utile non si può più ordinare
    Array.prototype.forEach.call(document.querySelectorAll('.add-btn'), function (b) { b.disabled = true; b.textContent = 'Prenotazioni chiuse'; });
    var note = document.createElement('p');
    note.className = 'closed-note'; note.setAttribute('role', 'status'); note.textContent = CLOSED_MSG;
    $('flavors').parentNode.insertBefore(note, $('flavors'));
  }
  render();
})();
