# Cerea — sito

Sito statico (nessuna build) pubblicato su Netlify. Pagine: `index.html`, `panettone/`, `grazie/`, `privacy/`, `condizioni-di-vendita/`, `404.html`.

## Pagina "Grazie" (dopo l'ordine)

Quando il cliente preme «Ordina con obbligo di pagamento», `js/order.js` manda l'ordine al foglio Google (Apps Script) e **aspetta la conferma**: solo se il foglio risponde «ok» porta la pagina su `/grazie/?id=NUMERO` (indirizzo in `CONFIG.thanksUrl`); se l'invio fallisce o scade (`CONFIG.timeoutMs`) mostra un errore con il contatto WhatsApp/telefono e l'ordine non risulta inviato. Riprovando lo stesso ordine si usa lo stesso numero e il foglio ignora il doppione. Il riepilogo passa alla pagina Grazie tramite `sessionStorage` (chiave `cerea-last-order`); senza riepilogo la pagina mostra comunque la conferma con il numero. `js/confetti.js` lancia i coriandoli una sola volta per ordine (con «riduci movimento» non partono). La pagina è `noindex` e non è nella sitemap. Nelle anteprime `CONFIG.demo = true`: non invia nulla.

## Prenotazione panettone

`js/order.js` → oggetto `CONFIG` in cima al file:

| Voce | Cosa fa |
| --- | --- |
| `shopPhone` | numero WhatsApp di Cerea (formato internazionale, senza `+`) |
| `minLeadDays` | anticipo minimo tra ordine e ritiro |
| `lastOrder` | ultimo giorno in cui si può ordinare (`YYYY-MM-DD`, compreso) |
| `lastPickup` | ultimo giorno di ritiro (`YYYY-MM-DD`) |
| `shortDay` / `shortUntil` | giorno con orario ridotto e ora limite del ritiro (avviso a chi lo sceglie) |
| `closedWeekdays` | giorni di chiusura (0 = domenica, 1 = lunedì) |

Gusti e prezzi stanno nell'HTML di `panettone/index.html` (`data-id`, `data-name`, `data-price`): il carrello li legge da lì.
Se cambi prezzi, gusti o date aggiorna anche il JSON-LD della pagina, le FAQ, `llms.txt` e `condizioni-di-vendita/`.

L'ordine **non passa più da WhatsApp**: arriva solo nel foglio Google. Per essere avvisati di ogni nuovo ordine imposta `NOTIFY_EMAIL` in `apps-script/Code.gs` (facoltativo).

## Foglio ordini (Google Sheets)

Ogni ordine viene copiato in un foglio Google: una riga per gusto e pezzatura con numero d'ordine, nome, telefono, prodotto, pezzi, importo, giorno di ritiro, note e stato (menu a tendina: Da confermare / Confermato / Pronto / Ritirato / Annullato). Il foglio "Produzione" somma i pezzi da preparare per giorno. Le righe restano sempre in ordine di giorno di ritiro; gli ordini arrivati oggi sono evidenziati in verde e quelli di ieri in giallo (si aggiorna da solo: dopo aver incollato il codice esegui una volta `setup`).

Il foglio sta nel Drive del profilo aziendale di Cerea ed è collegato al sito tramite l'app web di Apps Script il cui indirizzo è in `js/order.js` (`CONFIG.sheetUrl`). Se serve rifarlo da zero, una volta sola:

1. Crea un foglio Google, aprilo → **Estensioni → Apps Script**.
2. Cancella il codice di esempio e incolla il contenuto di `apps-script/Code.gs`. Salva.
3. Scegli la funzione **setup** in alto e premi **Esegui** (autorizza l'accesso quando richiesto). Prepara intestazioni, menu "Stato" e foglio "Produzione".
4. **Distribuisci → Nuova distribuzione → Tipo: App web**. *Esegui come:* **Me**. *Chi ha accesso:* **Chiunque**. Distribuisci e copia l'URL che finisce con `/exec`.
5. Incolla l'URL in `js/order.js`, `CONFIG.sheetUrl`, e pubblica.
6. Prova: apri l'URL `/exec` nel browser (deve dire "Cerea ordini panettone: attivo"), poi fai un ordine di prova dal sito e controlla che compaia la riga.

7. Esegui una volta **installaPulizia**: dal 1° di ogni mese cancella da sola le righe con ritiro più vecchio di 12 mesi (`MESI_CONSERVAZIONE`), come promesso nell'informativa privacy.

**Conferma al cliente (obbligatoria):** nella colonna **Conferma WhatsApp** la prima riga di ogni ordine ha il link «Invia conferma», che apre WhatsApp con il riepilogo già scritto (numero, prodotti, totale, giorno di ritiro). Va mandata entro il giorno lavorativo successivo: è la conferma su «supporto durevole» richiesta dall'art. 51 c. 7 del Codice del Consumo e promessa nelle condizioni di vendita.

Se cambi il codice di `Code.gs` devi creare una **nuova versione** della distribuzione. Per condividere il foglio usa il pulsante **Condividi** del foglio (anche solo in visualizzazione per chi deve vedere gli ordini). Se l'URL non è impostato, il sito continua a funzionare solo con WhatsApp.

## Foto dei panettoni

Nelle schede (`panettone/index.html`) i gusti "Pesche semi candite e caramello" e "Marron glacé" hanno uno spazio riservato (`<div class="photo-slot">`). Per metterci la foto sostituisci quel `div` con
`<img src="/img/panettone-pesche.webp" alt="descrizione" width="720" height="900" loading="lazy" decoding="async">`
(immagine WebP larga circa 720 px, in `img/`).

## SEO / GEO

Dati strutturati JSON-LD in ogni pagina, `sitemap.xml`, `robots.txt` (crawler AI ammessi) e `llms.txt`. Quando aggiungi una pagina, aggiorna sitemap e `llms.txt`.
