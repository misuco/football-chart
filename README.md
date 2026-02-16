# Fußball-Ereignis-Recorder

Diese App erfasst Ereignisse eines Fussballspiels (Spielstart, Tor, Eigentor, Gelbe Karte, Rote Karte, Unterbruch, Fortsetzung, Ende).  
Frontend: HTML/JavaScript/CSS  
Backend: Node.js mit TypeScript (Express) — speichert nach jedem Update den gesamten Datensatz als neue JSON-Datei im Verzeichnis `data/`.

Features
- Zwei Mannschaftsnamen können initial gesetzt werden.
- Buttons für Tor / Eigentor / Gelbe Karte / Rote Karte pro Mannschaft.
- Buttons für Spielstart, Unterbruch, Fortsetzung, Spielende, Undo, Redo.
- Jedes Ereignis erhält einen Client-Zeitstempel.
- Ereignisse werden tabellarisch dargestellt mit:
  - effektive Zeit (Stunde:Minute:Sekunde, lokale Zeit des Clients)
  - Spielzeit (Minuten:Sekunden) = Differenz zur Startzeit minus kumulierte Unterbruchszeiten
- Kopfzeile zeigt gross den aktuellen Spielstand und kleiner die aktuelle Spielminute/Sekunde.
- Nach jeder Änderung wird der komplette Datensatz per POST an `/save` geschickt und als neue JSON-Datei auf dem Server abgelegt (z.B. `data/dataset-2025-12-09T10-22-33.123Z.json`).

Installation & Start
1. Node.js (>=18) installieren.
2. Im Projektverzeichnis:
   - npm install
   - npm run dev  (für Entwicklung mit ts-node)
   - oder: npm run build && npm start
3. Browser öffnen: http://localhost:3000

Hinweis: Die Server-API erwartet JSON und legt neue Dateien im `data/`-Verzeichnis an.
