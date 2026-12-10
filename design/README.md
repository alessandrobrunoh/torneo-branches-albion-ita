# Sorgente del design

L'export locale di `untitled.pen` è diviso in 12 file JSON integrali:

- `frames/`: 10 schermate, più i frame del kit `components` e `foundations`. Include contenuti, istanze, override e varianti.
- `inventory.json`: indice delle due pagine originali, dei frame e dei 31 componenti riutilizzabili. Non ci sono riferimenti tra componenti irrisolti.
- `variables.json` e `tokens.css`: i 21 token originali, con i valori CSS pronti per l'app.

Lo script non copia l'identificatore del documento (`fileToken`). L'unica immagine del kit era un riferimento relativo a un PNG non presente accanto al `.pen`. `albion-items/T8_MAIN_HOLYSTAFF_AVALON.png` contiene l'icona corrispondente scaricata dal [renderer ufficiale di Albion](https://render.albiononline.com/v1/item/T8_MAIN_HOLYSTAFF_AVALON.png?size=128).

Per ripetere l'estrazione da un file Pencil locale:

```sh
npm run extract:design -- "$HOME/Desktop/untitled.pen"
```

Le date, i nomi e i punteggi nelle tavole sono esempi del design, non dati del torneo in produzione.
