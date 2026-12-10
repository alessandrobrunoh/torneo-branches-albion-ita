# Italian Tournament

Gestionale in italiano per un torneo di Albion Online. Usa SQLite in locale, Turso su Vercel e Better Auth per gli account. Gli organizzatori registrano le gilde e gli account, programmano il girone, collegano le battle board e pubblicano gli esiti. I capitani gestiscono il roster e segnalano l'esito delle proprie partite. Le viste pubbliche non richiedono un account.

## Avvio locale

```sh
npm ci
npm run db:init
npm run auth:admin -- organizzatore@example.com
npm run dev -- --hostname 127.0.0.1
```

Usa Node.js 22 e apri `http://127.0.0.1:3000`. Il database è `.data/crown-league.db`; non serve un servizio esterno. Il comando `db:init` applica lo schema e, se necessario, genera il segreto di sessione in `.env.local` (ignorato da Git). Il comando `auth:admin` chiede una password di almeno 12 caratteri senza mostrarla. Lascia vuote le variabili Turso per usare il file locale. Se usi una porta o un hostname diverso, imposta `BETTER_AUTH_URL` con l'origine esatta.

Per vedere le schermate piene come nelle tavole del design, usa un database demo separato con le cinque gilde e il calendario delle tavole. Il seed funziona solo su file SQLite e su un database senza squadre:

```sh
export TURSO_DATABASE_URL=file:.data/demo.db
npm run db:init && npm run db:seed-demo
npm run dev -- --hostname 127.0.0.1
```

La pagina `/kit` mostra i componenti dell'interfaccia (pulsanti, marchi, card partita, campi, select, dialog) come nella tavola Components del file Pencil.

## Deploy su Vercel

1. Crea un database **Turso libSQL** dedicato. Importa il repository in Vercel con preset **Next.js**, root `.` e Node.js 22.
2. Imposta queste variabili nell'ambiente Vercel **Production** prima del deploy:

   | Variabile | Valore |
   | --- | --- |
   | `TURSO_DATABASE_URL` | URL `libsql://…` del database |
   | `TURSO_AUTH_TOKEN` | Token server Turso con permessi di scrittura |
   | `BETTER_AUTH_SECRET` | Segreto casuale stabile, ad esempio generato con `openssl rand -hex 32` |
   | `BETTER_AUTH_URL` | Origine HTTPS canonica del sito, senza percorso |

   Non committare i segreti né esporli con `NEXT_PUBLIC_`. Per le preview usa un database, token e segreto separati, oppure lasciale senza accesso autenticato.
3. In una shell locale con le stesse quattro variabili di produzione **esportate solo per la sessione**, esegui `npm run db:init` e `npm run auth:admin -- organizzatore@example.com`. Controlla che l'inizializzazione riporti `Database Turso inizializzato.` prima di creare il primo account. I dati del file SQLite di sviluppo non vengono copiati.
4. Distribuisci su Vercel e accedi con il primo organizzatore. Registra le squadre con il **nome esatto della gilda in Albion**, crea gli account e programma le partite. Comunica le password iniziali tramite un canale privato.

Non caricare `.data/crown-league.db` su Vercel: il filesystem delle funzioni non rende persistenti le scritture.

### Gestione partite

- Il girone è per una stagione da cinque gilde, con dieci possibili coppie e cinque turni. Le partite si programmano dall'area organizzazione; l'orario si inserisce in UTC e viene mostrato in ora italiana.
- I capitani possono confermare da 10 a 20 personaggi per partita e segnalare la vincitrice. Segnalazioni discordanti vengono evidenziate; nessuna assegna punti prima della pubblicazione.
- Collega le board dal dettaglio della partita, usando regione e ID **prima** di pubblicare l'esito. Organizzazione e classifica usano il risultato pubblicato, non un esito dedotto automaticamente da una board. La differenza uccisioni richiede che tutte le board pertinenti siano leggibili.
- In **Armi** puoi filtrare per nome/ID, livello e slot, oppure scaricare tutto in JSON.

## Design e verifiche

- [`design/`](design/README.md): 10 schermate, 31 componenti riutilizzabili, kit completo e token estratti da `untitled.pen`.
- [`docs/albion.md`](docs/albion.md): fonti e copertura dei dati di gioco.
- `npm test` verifica anche permessi applicativi e autenticazione su file SQLite temporanei; `npm run build` verifica il build Next.js.
