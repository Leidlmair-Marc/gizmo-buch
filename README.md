# Gizmos Erinnerungsbuch 🐾

Ein digitales Erinnerungsbuch für Gizmo: erste Male, Tagebuch, Gewicht, Gesundheit, Lieblingsdinge und Erinnerungskarten zum Teilen. Eine Web-App zum Installieren auf dem iPhone, ohne Server und ohne Login. Alle Einträge und Fotos bleiben auf dem Gerät.

**Adresse der App:** <https://leidlmair-marc.github.io/gizmo-buch/>

## Auf dem Windows-Laptop starten

Im Projektordner:

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Dann in Chrome <http://localhost:8000> öffnen. Beenden mit `Strg + C`.

**iPhone-Ansicht:** `F12` drücken, dann `Strg + Umschalt + M` und oben bei „Dimensions“ z. B. „iPhone 14 Pro Max“ wählen. Dort erscheint zuerst die Installationsseite; „Nur kurz im Browser ansehen“ führt zur App. Ohne iPhone-Ansicht lässt sich die Installationsseite mit <http://localhost:8000/?install> anzeigen.

**Änderungen werden nicht angezeigt?** Die App speichert sich für den Offline-Betrieb. In den DevTools unter *Application → Service Workers* beim Entwickeln „Bypass for network“ anhaken.

**Noch einmal ganz von vorne:** *Application → Storage → Clear site data*.

## Für Larissa: so kommt Gizmo aufs iPhone

Text für die Weihnachtskarte (daneben den QR-Code `karte/qr-code.png` drucken):

<img src="karte/qr-code.png" alt="QR-Code zur App" width="240">

> **🎄 Dein Geschenk: Gizmos Erinnerungsbuch**
>
> 1. Scanne den Code mit der iPhone-Kamera und öffne die Seite in **Safari** (oder tippe dort `leidlmair-marc.github.io/gizmo-buch` ein).
> 2. Such dir ein Icon aus.
> 3. Tippe auf **Teilen** (falls nicht sichtbar, zuerst auf **•••**) → **Zum Home-Bildschirm** → **Hinzufügen**.
> 4. Öffne Gizmo **immer über das neue Icon**.
> 5. Mach ab und zu ein **Backup**: Reiter „Gizmo“ → „Jetzt sichern“ → „In Dateien sichern“ → iCloud Drive.
>
> Achtung: Wenn du das Icon löschst, löscht das iPhone auch die Erinnerungen. Vorher immer ein Backup machen!

## QR-Code und Splash-Bilder

```powershell
python -m pip install pillow qrcode
```

```powershell
python tools/make_assets.py https://leidlmair-marc.github.io/gizmo-buch/
```

Das erzeugt die Startbilder in `img/splash/` und den druckfertigen QR-Code `karte/qr-code.png` (mit Gizmo in der Mitte). Beides stammt aus `icons/foto-2-karton/icon-1024.png`. Vor dem Drucken einmal mit dem Handy scannen.

## Updates veröffentlichen, ohne dass Daten verloren gehen

Ein Update tauscht nur die Programmdateien aus. Die Erinnerungen liegen getrennt davon in der Datenbank des iPhones.

1. Ändern und lokal testen.
2. In `sw.js` die `VERSION` erhöhen (z. B. `1.0.0` → `1.0.1`). **Ohne das kommt nichts an.**
3. Neue Dateien zusätzlich in `sw.js` unter `ASSETS` eintragen.
4. Hochladen:

```powershell
git add -A
```

```powershell
git commit -m "Beschreibe kurz die Änderung"
```

```powershell
git push
```

Beim ersten Mal fragt Git eventuell nach der GitHub-Anmeldung. Bricht `git push` mit „RPC failed; HTTP 401“ ab (bei größeren Änderungen möglich), einmal Folgendes ausführen und erneut pushen:

```powershell
git config http.postBuffer 52428800
```

Ein paar Minuten später zeigt die App beim Öffnen „Eine neue Version ist da“. Ein Tipp auf „Aktualisieren“ genügt.

### Nie ändern

- **Die Adresse** (Repo-Name und GitHub-Benutzername). Die Daten hängen an der Adresse.
- **`DB_NAME`** in `js/db.js`.
- **Die IDs der vorgegebenen Meilensteine** in `js/data.js`. Neue einfach ergänzen.

### Datenbank erweitern (Migration)

1. In `js/db.js` `DB_VERSION` um 1 erhöhen.
2. In `MIGRATIONS` eine neue Funktion mit dieser Nummer ergänzen, z. B. `2(db, tx) { … }`. Alte Migrationen nie anfassen.
3. In `js/backup.js` in `readBackup` ältere Backups auf den neuen Stand bringen und neue Felder in die Liste `CLEAN` aufnehmen, sonst gehen sie beim Wiederherstellen verloren.
4. Vorher ein Backup einspielen und prüfen, dass alte Daten noch da sind.

## Vor Weihnachten auf einem echten iPhone prüfen

Chrome ahmt nur die Bildschirmgröße nach, nicht Safari. Diese Punkte lassen sich erst am iPhone prüfen:

- [ ] Ein anderes als das Standard-Icon wählen und installieren: erscheint es auf dem Home-Bildschirm?
- [ ] Startbild beim Öffnen
- [ ] Nichts ist von Notch oder Home-Balken verdeckt
- [ ] Foto aus der Mediathek und direkt aus der Kamera
- [ ] Backup über „In Dateien sichern“ und danach wiederherstellen
- [ ] Erinnerungskarte teilen und „Bild sichern“
- [ ] Im Flugmodus öffnen

## Aufbau

| Ordner / Datei | Inhalt |
|---|---|
| `index.html`, `css/` | Seite und Design (Farben ganz oben in `styles.css`) |
| `js/` | App-Logik; `views/` enthält die einzelnen Seiten |
| `sw.js` | Offline-Funktion und Versionsnummer |
| `icons/`, `manifests/` | 10 wählbare App-Icons mit je einem Manifest |
| `img/` | zwei verkleinerte Fotos und die Startbilder |
| `tools/make_assets.py` | Startbilder und QR-Code |

Schriften: Es werden die Systemschriften verwendet, auf dem iPhone also SF Pro und SF Pro Rounded. Unter Windows sieht die Schrift deshalb etwas anders aus.

## Datenschutz

- Die App lädt nichts von fremden Servern (per Content-Security-Policy gesperrt) und sendet nichts.
- Öffentlich im Repository sind nur der Programmcode, die Icons, zwei Fotos von Gizmo und der Weihnachtsgruß.
- Die Originalfotos (`gizmo-fotos/`) und Backup-Dateien stehen in `.gitignore` und werden nicht hochgeladen.
