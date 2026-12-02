/* Cerea — pagina "Grazie". Legge l'ordine appena inviato (salvato dal carrello in sessionStorage),
   lo mostra, e lancia i coriandoli una sola volta per ordine. Senza ordine mostra un invito a ordinare. */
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

  function isWa(u) { return typeof u === 'string' && /^https:\/\/wa\.me\/\d{8,15}\?text=/.test(u); }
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
  if (!order || !order.id || !Array.isArray(order.lines) || !order.lines.length) return;   // resta il testo di invito

  var first = str(order.name, 80).split(' ')[0];
  $('t-lead').textContent = (first ? 'Ciao ' + first + ', c\'è ancora un ultimo passo: ' : 'C\'è ancora un ultimo passo: ') +
    'invia il messaggio su WhatsApp per completare la prenotazione. Ti rispondiamo per confermare disponibilità e ritiro.';

  $('t-id').textContent = str(order.id, 30);
  $('t-total').textContent = str(order.total, 20);
  $('t-pickup').textContent = str(order.pickup, 60);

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

  if (isWa(order.toShop)) $('t-shop').href = order.toShop;
  if (isWa(order.toMe)) { $('t-me').href = order.toMe; $('t-me').hidden = false; }
  $('t-step-pickup').textContent = str(order.pickup, 60);

  $('t-order').hidden = false;
  $('t-empty').hidden = true;
  $('t-replay').hidden = false;

  $('t-replay').addEventListener('click', function () {
    if (window.CereaConfetti) window.CereaConfetti.fire();
  });

  // piccolo ritardo: prima si vede la spunta che si disegna, poi i coriandoli
  if (window.CereaConfetti && flagOnce(order.id)) {
    setTimeout(function () { window.CereaConfetti.fire(); }, 650);
  }
})();
