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

  var order = load();
  var qid = idFromUrl();
  // riepilogo di un altro ordine: si usa solo il numero indicato nell'indirizzo
  if (order && qid && order.id !== qid && order !== window.CEREA_DEMO_ORDER) order = null;
  var hasLines = !!(order && order.id && Array.isArray(order.lines) && order.lines.length);
  var id = hasLines ? order.id : qid;
  if (!id) return;                                  // resta il testo di invito a ordinare

  var first = hasLines ? str(order.name, 80).split(' ')[0] : '';
  $('t-lead').textContent = (first ? 'Ciao ' + first + ', abbiamo' : 'Abbiamo') + ' ricevuto il tuo ordine ' + id +
    '. Ti contattiamo al numero che hai indicato per confermare disponibilità e ritiro.';

  if (hasLines) {
    $('t-id').textContent = str(order.id, 30);
    $('t-total').textContent = str(order.total, 20);
    $('t-pickup').textContent = str(order.pickup, 60);
    $('t-step-pickup').textContent = str(order.pickup, 60);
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
