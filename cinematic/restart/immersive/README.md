# MASCHINE OS – lokale Medienproduktion
Die Bild-/Video-Ausgabe wird in der vorhandenen Portfolio-Plattform unter design/immersive-media.html im Browser ausgewählt. Die Dateien werden nicht hochgeladen. Die acht Stationen werden per Scrollposition und lokaler Videoposition gesteuert; Laptop nutzt den bestehenden Desktop. Keine Verbindung zu einem kostenpflichtigen KI-Endpunkt.

## Auf dem Mac (manuell einmalig)
1. ComfyUI gemäß https://github.com/Comfy-Org/ComfyUI installieren und ausschließlich auf 127.0.0.1:8188 starten. Keinen öffentlichen Tunnel einrichten.
2. FLUX.1 Schnell für Bilder bzw. ein hardwarekompatibles Wan-/LTX-Modell für Videos wählen. Modelllizenz prüfen, zunächst kleine Auflösung und kurze Clips. Keine Aussage über getestete Laufzeit auf dem M4 Pro.
3. Im ComfyUI-Editor einen lokalen Workflow mit vorhandenen Modellen zusammenstellen, einmal ausführen und als API-JSON exportieren. Nur vertrauenswürdige lokale Nodes installieren; benutzerdefinierte Nodes können Code ausführen.
4. python3 cinematic/restart/immersive/local_comfy.py prüft die Verbindung.
5. python3 cinematic/restart/immersive/local_comfy.py workflow.json prüft die Graphstruktur gegen lokale Node-Infos und lehnt deklarierte API-Nodes ab. Keine Ausführung.
6. Erst nach fachlicher Prüfung: python3 cinematic/restart/immersive/local_comfy.py workflow.json --submit --wait 600. Nur bei bestätigtem Status success gilt die Produktion als fertig. Kein automatischer erneuter Start bei unbekanntem Zustand.
7. Ausgabe in ComfyUI öffnen und als WebP oder MP4 exportieren. In der Scroll-Spirale lokal auswählen. Für kommerzielle Veröffentlichung Inhalte, Modell- und Medienrechte sowie Kosten prüfen.

Keine Garantie, dass beliebige Custom Nodes offline arbeiten; dieser Adapter nutzt selbst nur Loopback und keine Cloud-API. Keine Serverinstallation oder echte KI-Generierung in diesem Commit. CSS-3D ist nicht die vollständige Three.js-Welt. Die bestehenden Programme bleiben unverändert.
