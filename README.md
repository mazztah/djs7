# Musik Studio XXL

Browser-Musikstudio mit 13 Instrumenten: Klavier, Schlagzeug, Geige, Saxophon, Blechtrommel, Tongue Drum, E-Gitarre, E-Bass, Plastikrohre, Trompete, Querflöte, Harfe, Xylophon. Mit Notenblatt, Freemode, Aufnahme, Lernmodus, Track-Bibliothek und Karaoke-Texten.

## Start
```bash
npm install
npm run dev
```
Build: `npm run build`

## Struktur
- `src/app/` App-Shell und Modus-Umschaltung
- `src/instruments/<name>/` je Instrument Daten, Klang, UI
- `src/audio/` gemeinsame Synthese
- `src/notation/` Notenblätter
- `src/tracks/` Texte, Karaoke, Track-Bibliothek
- `src/core/` Noten-/Song-Grunddaten
- `src/components/` gemeinsame UI
- `legacy/` ursprüngliche Monolith-Datei als Referenz

## GitHub
```bash
git init
git add .
git commit -m "Musik Studio XXL"
git branch -M main
git remote add origin https://github.com/DEIN-NAME/musik-studio-xxl.git
git push -u origin main
```
