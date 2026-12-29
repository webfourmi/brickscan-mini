# BrickScan Mini

PWA mobile en français pour identifier les minifigurines de collection à partir des codes Data Matrix présents sous les boîtes.

## Utilisation

1. Héberger le dossier sur un site HTTPS (GitHub Pages fonctionne).
2. Ouvrir l’adresse sur le téléphone.
3. Autoriser la caméra.
4. Appuyer sur **Scanner** et viser le Data Matrix.
5. Sur Android/Chrome/Samsung Internet, le scanner natif est utilisé quand `BarcodeDetector` prend en charge `data_matrix`.
6. Sinon, un moteur de secours `html5-qrcode` est chargé depuis jsDelivr.

La saisie manuelle fonctionne sans caméra. Les données de collection et l’historique restent dans `localStorage`.

## Séries incluses
Séries 25–29, Dungeons & Dragons, Spider-Man: Across the Spider-Verse.

## Note
Projet indépendant de fan. LEGO® est une marque du groupe LEGO. Les codes sont des données communautaires et peuvent évoluer selon les lots/régions.

## Catalogue Série 30 (71054) — version 4, 29/12/2026

Les 12 identifiants documentés du lot S (Europe) permettent la saisie manuelle et l'identification par le moteur existant. Les identifiants internes des 12 figurines de la préversion sont conservés, y compris le personnage au mohawk rose (Neo Drifter). Les codes d'autres lots, notamment R, ne sont pas ajoutés sans confirmation. Les 12 visuels individuels sont référencés depuis L-Scan, comme les séries récentes déjà en service. Les liens ont été contrôlés et les images rapprochées de leurs figurines ; aucune image n’est recopiée dans le dépôt. Les marques et visuels LEGO restent la propriété de leurs ayants droit.

Sources : [guide des codes S](https://www.collexstash.com/fr/news/lego-minifigures-serie-30-guide-codes), [figurine au mohawk rose](https://www.brickfanatics.com/lego-series-30-neo-drifter-proof-we-need-cyberpunk), [fiche LEGO](https://www.lego.com/fr-fr/product/series-30-71054). Consultation le 29 décembre 2026.

Le catalogue se rafraîchit à l'ouverture en ligne, puis l'application garde la version en cache local. Le moteur reste en 2.12.2. Tests reproductibles sans dépendance : `node --test tests/series30.test.cjs`. Ils exécutent les scripts du catalogue, de la saisie manuelle et de la sauvegarde dans un environnement DOM/stockage simulé. Le scan d'une boîte physique et la réception sur Android restent à vérifier.
