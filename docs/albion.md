# Dati Albion Online

L'app legge la stessa API GameInfo usata dal sito di Albion, con host distinti per Europa, Americhe e Asia. Non è un'API pubblica con un contratto di disponibilità: se una regione non risponde, il sito mostra che la board non è disponibile.

- `GET /api/albion/battles?region=eu&limit=20&offset=0` elenca le battaglie recenti disponibili.
- `GET /api/albion/battles/{id}?region=eu` restituisce riepilogo, giocatori e feed delle uccisioni.
- `GET /api/albion/weapons` restituisce il catalogo. Con `?download=1` risponde come allegato JSON.

I totali ufficiali di uccisioni, morti e fama provengono dal riepilogo della board, non dal conteggio degli eventi recuperati. Il feed eventi è paginato fino al limite dell'upstream, deduplicato per ID e segnalato come parziale quando non copre il totale. Gli equipaggiamenti sono l'ultima configurazione osservata negli eventi disponibili, non la configurazione usata per l'intero scontro. Danni e cure completi non sono disponibili in modo affidabile; non sono trattati come zero e non si assegnano MVP da dati parziali.

Il catalogo deriva dall'estrazione comunitaria [ao-data/ao-bin-dumps](https://github.com/ao-data/ao-bin-dumps). Include tutte le voci equipaggiabili `MAIN`, `2H` e `OFF` corrispondenti nel dump, comprese le varianti T1–T8 e gli incanti, escludendo gli strumenti `2H_TOOL_`. La mano secondaria include accessori come scudi e tomi. I nomi sono in italiano dove disponibili, con fallback inglese o ID. Le icone provengono dal renderer Albion.

Lo snapshot `lib/weapons.json` viene distribuito con l'app per non scaricare l'intero dump a ogni filtro o export. Dopo una patch del gioco esegui `npm run sync:weapons` e distribuisci il file aggiornato. Lo script accetta anche il percorso di un `items.json` locale come argomento.
