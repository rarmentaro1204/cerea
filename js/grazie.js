/* Cerea — pagina "Grazie". Mostra l'ordine appena ricevuto (riepilogo salvato dal carrello in sessionStorage)
   e lancia i coriandoli una sola volta per ordine. Se arriva solo il numero (?id=CER-…) mostra la conferma
   senza dettagli. Senza nessuno dei due mostra un invito a ordinare. */
(function () {
  'use strict';

  var KEY = 'cerea-last-order';
  var $ = function (id) { return document.getElementById(id); };

  function load() {
    try {
      var o = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (o && typeof o === 'object') return o;
    } catch (e) { /* sessionStorage non disponibile */ }
    return window.CEREA_DEMO_ORDER || null;       // definito solo nei file di anteprima
  }

  function idFromUrl() {
    var m = /[?&]id=(CER-\d{6}-[A-Z0-9]{1,6})(?:&|$)/.exec(window.location.search);
    return m ? m[1] : null;
  }

  function str(v, max) { return String(v == null ? '' : v).slice(0, max || 200); }

  function flagOnce(id) {
    var k = 'cerea-confetti-' + id;
    try {
      if (sessionStorage.getItem(k)) return false;
      sessionStorage.setItem(k, '1');
    } catch (e) { /* si lancia comunque */ }
    return true;
  }


  // Calendario: evento "Ritiro panettoni Cerea" nel giorno scelto (tutto il giorno)
  function setupCalendar(o) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(o.date || ''));
    if (!m) return;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    if (isNaN(d.getTime())) return;
    var e = new Date(+m[1], +m[2] - 1, +m[3] + 1);
    var ymd = function (x) { return x.getFullYear() + ('0' + (x.getMonth() + 1)).slice(-2) + ('0' + x.getDate()).slice(-2); };
    var title = 'Ritiro panettoni Cerea';
    var place = 'Cerea Forno Artigianale Contemporaneo, Via Giuseppe Barbaroux 8, 10122 Torino';
    var note = 'Ordine ' + o.id + (o.until ? '. ATTENZIONE: ritiro solo fino alle ' + o.until + '.' : '. Orari: martedì–sabato 08:00–18:00.') + ' Pagamento al ritiro. Info: +39 351 719 4846.';
    $('t-cal-google').href = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title) +
      '&dates=' + ymd(d) + '/' + ymd(e) + '&details=' + encodeURIComponent(note) + '&location=' + encodeURIComponent(place);
    var esc = function (s) { return s.replace(/\\/g, '\\\\').replace(/[,;]/g, '\\$&'); };
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cerea//Ordine//IT', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + o.id + '@cereaartisanbakery.com', 'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + ymd(d), 'DTEND;VALUE=DATE:' + ymd(e),
      'SUMMARY:' + esc(title), 'LOCATION:' + esc(place), 'DESCRIPTION:' + esc(note),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), 'TRIGGER:-P1D', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    $('t-cal-ics').href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
    $('t-cal').hidden = false;
  }

  var order = load();
  var qid = idFromUrl();
  // riepilogo di un altro ordine: si usa solo il numero indicato nell'indirizzo
  if (order && qid && order.id !== qid && order !== window.CEREA_DEMO_ORDER) order = null;
  var hasLines = !!(order && order.id && Array.isArray(order.lines) && order.lines.length);
  var id = hasLines ? order.id : qid;
  if (!id) return;                                  // resta il testo di invito a ordinare

  var first = hasLines ? str(order.name, 80).split(' ')[0] : '';
  $('t-lead').textContent = (first ? 'Ciao ' + first + ', abbiamo' : 'Abbiamo') + ' ricevuto il tuo ordine ' + id +
    '. Ti contattiamo al numero che hai indicato solo se ci sono problemi con l\'ordine.';

  if (hasLines) {
    $('t-id').textContent = str(order.id, 30);
    $('t-total').textContent = str(order.total, 20);
    $('t-pickup').textContent = str(order.pickup, 60);
    $('t-step-pickup').textContent = str(order.pickup, 60);
    setupCalendar(order);
    var list = $('t-lines');
    list.textContent = '';
    order.lines.slice(0, 30).forEach(function (l) {
      var li = document.createElement('li');
      var left = document.createElement('span');
      left.textContent = str(l.qty, 3) + ' × ' + str(l.name, 80) + ' — ' + str(l.size, 12);
      var right = document.createElement('b');
      right.textContent = str(l.amount, 20);
      li.appendChild(left); li.appendChild(right);
      list.appendChild(li);
    });
  } else {
    $('t-card').hidden = true;                      // solo il numero: niente dettagli da mostrare
    $('t-step-pickup').textContent = 'Nel giorno che hai scelto';
  }

  $('t-contact').href = 'https://wa.me/393517194846?text=' + encodeURIComponent('Ciao Cerea, vorrei modificare l\'ordine ' + id);

  $('t-order').hidden = false;
  $('t-empty').hidden = true;
  $('t-replay').hidden = false;
  $('t-replay').addEventListener('click', function () {
    if (window.CereaConfetti) window.CereaConfetti.fire();
  });

  // piccolo ritardo: prima si vede la spunta che si disegna, poi i coriandoli
  if (window.CereaConfetti && flagOnce(id)) {
    setTimeout(function () { window.CereaConfetti.fire(); }, 650);
  }
})();
