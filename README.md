# NoMoneyNoHoney.io – Die Honigroute

Interaktive 3D-Startseite (three.js) und neu gestaltete Service-Unterseiten für nomoneynohoney.io.

## Entwickeln

```bash
npm install
npm run dev        # http://127.0.0.1:4420
npm run build      # fertige Seite in dist/
```

## Aufbau

- `index.html`, `src/main.js`, `src/world.js` – 3D-Welt mit Kamerafahrt über die Stationen
- `src/stations.js`, `src/life.js`, `src/bunny.js` – Stationen, Wal/Delfine/Schiffe, Maskottchen
- `services/*.html` – Service-Unterseiten, erzeugt mit `node tools/build-pages.mjs` aus `src/services-data.js`
- `public/shots/*.jpg` – Standbilder der Stationen für die Unterseiten (im Entwicklungsmodus per `window.__shot(i, name)` neu erzeugbar)
- `tools/*.py` – Blender-Skripte für die 3D-Modelle (`public/models/*.glb`)

Texturen, Himmel und Felsen: Poly Haven (CC0), Nachweise in `public/textures/QUELLEN.txt`.

## Veröffentlichen (nomoneynohoney.io)

Die Live-Seite liegt auf Hostinger und wird aus `main` des Repos `Anastasia-Berlin/NomoneynoHoney` ausgeliefert – **ohne Build-Schritt**.
Auf `main` liegt deshalb die gebaute Seite, dieser Quellcode auf dem Branch `honigroute-3d`.

1. `node tools/build-pages.mjs && npm run build`
2. Inhalt von `dist/` in einen Checkout von `main` kopieren (`index.html`, `services/`, `assets/`, `models/`, `textures/`, `shots/`) – Impressum, Datenschutz, Kontakt, Angebot, `api/`, Blog und Karriere dort **nicht** anfassen.
3. Committen und auf `main` pushen.
