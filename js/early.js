/* Eseguito subito, prima del disegno della pagina: segnala che JavaScript c'è,
   così le animazioni di comparsa non lasciano mai contenuti nascosti se lo script non parte. */
document.documentElement.classList.add('js');

/* Stagione panettone 2026.
   - dalle 18:00 del 16 dicembre: prenotazioni chiuse, sulla pagina panettone compare il "Grazie";
   - dalla mezzanotte del 17 dicembre: la sezione panettone sparisce dal sito e /panettone/ porta alla home. */
(function () {
  var CHIUSURA = Date.UTC(2026, 11, 16, 17, 0);   // 16/12/2026 18:00 ora di Roma
  var FINE = Date.UTC(2026, 11, 16, 23, 0);       // 17/12/2026 00:00 ora di Roma
  var now = Date.now();
  var cl = document.documentElement.classList;
  if (now >= CHIUSURA) cl.add('pan-chiuso');
  if (now >= FINE) {
    cl.add('pan-finito');
    if (/^\/panettone\/?$/.test(location.pathname)) location.replace('/');
  }
})();
