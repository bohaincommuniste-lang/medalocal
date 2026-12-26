# MedaLocal

Atelier de conversion média entièrement côté client avec **FFmpeg WASM 0.13.0** et **ONNX Runtime Web WASM 1.21.0**.

## Lancer

```sh
npm install
npm run dev
```

Ouvrir `http://127.0.0.1:5173/`. L’application doit être servie par HTTP ; l’ouverture directe en `file://` ne charge pas les workers.

## Conversions disponibles

- **Images** : PNG, JPEG, WEBP, BMP, TIFF, GIF, APNG, PPM, PGM, PBM.
- **Vidéos** : MP4 (H.264), WebM (VP9), MKV, MOV, AVI (MPEG-4), MPEG-TS, avec compression CRF.
- **Sons** : MP3, WAV, M4A/AAC, OGG/Vorbis, FLAC, OPUS, AAC et WMA.

### Options images et audio
- **Qualité JPEG** : Haute, Moyenne ou Basse, dans les options avancées repliées, traduite en quantificateur FFmpeg `-qscale:v`.
- **Canaux audio** : Stéréo (`-ac 2`) ou Mono (`-ac 1`), dans les options principales de l’onglet Son.
- Le débit audio est masqué pour WAV et FLAC, qui sont sans perte.

### Comparateur avant/après et aperçu audio
- Curseur avant/après accessible au clavier et glissement direct sur l’aperçu.
- Dimensions et pourcentage de pixels avec alpha inférieur à 255 pour l’original et le résultat.
- Lecture audio locale et graphique RMS en décibels dans le temps.
- Aperçu vidéo avec une balise `<video>` et ses contrôles ; une version WebM est préparée localement avec FFmpeg WASM, avec un poster PNG de secours si la lecture ne démarre pas.
- Repli sur une conversion PNG ou WAV avec FFmpeg pour les formats non décodables nativement.

## IA locale
- **Upscaling ×2/×4** : Real-ESRGAN general x4v3, exécuté avec `onnxruntime-web/wasm` dans un Web Worker. Le modèle produit du ×4 ; le ×2 est obtenu par réduction canvas.
- **Suppression d’arrière-plan** : U²-Net-p, mask 320×320 normalisé puis redimensionné et appliqué au canal alpha du PNG original.
- Les images sont d’abord décodées en PNG avec FFmpeg, ce qui permet de traiter aussi BMP, TIFF, etc.
- Après un détourage, « Lancer la conversion » utilise le PNG sans fond comme source ; l’originale reste dans le comparateur.
- Les modèles et le runtime WASM sont auto-hébergés dans `public/models/` et `public/ai/ort/`. Les Blob URLs contournent la restriction Vite `?import` sur les fichiers de `public/`.
- L’inférence est **single-thread** : aucun SharedArrayBuffer ni en-têtes COOP/COEP n’est requis sur GitHub Pages.
- L’upscaling traite l’image en une passe ; les images très grandes peuvent être lentes ou consommer beaucoup de mémoire.

## Client-side et GitHub Pages

Le core FFmpeg (~34 Mo) est auto-hébergé et chargé une seule fois. Les URLs sont construites depuis `document.baseURI`, et Vite utilise `base: './'`, donc le build fonctionne aussi sous un sous-chemin GitHub Pages comme `/repo/`.

`dist/` est généré avec `npm run build`, mais il est ignoré par Git et n’est pas versionné. Le workflow `.github/workflows/pages.yml` installe les dépendances, exécute les tests, reconstruit le site et publie `dist/` via GitHub Actions à chaque push sur `main` (ou via `workflow_dispatch`). Dans les réglages du dépôt, **Settings → Pages → Build and deployment → Source** doit être configuré sur **GitHub Actions**.

```sh
npm run build
# Le déploiement GitHub Pages est automatique ; aucun commit de dist/ n’est nécessaire
```

Le site est publié à `https://bohaincommuniste-lang.github.io/medalocal/`.

Aucun fichier média n’est envoyé à un serveur de conversion ou d’inférence.

## Vérifications

```sh
npm test       # 27 tests, dont une conversion réelle WAV → MP3 avec le core WASM
npm run build  # TypeScript + build de production Vite
```

Des conversions navigateur ont aussi été vérifiées pour les 12 formats ajoutés, l’upscaling ×4 (32×24 → 128×96) et le détourage d’un portrait avec alpha transparent. Le comparateur a été vérifié avec un portrait opaque, une image transparente à 65 % et un PPM via le repli FFmpeg. L’aperçu audio a été vérifié avec un WAV de 1,0 s à 48 kHz mono, son graphique RMS et une conversion MP3 mono. La regression de lecture des canaux couleur comme alpha lors de l’upscaling est couverte par un test unitaire.

## Structure

- `index.html`, `styles.css` : interface simplifiée et direction visuelle
- `src/conversion.ts` : formats, options et construction des arguments FFmpeg
- `src/ffmpeg.ts` : cycle write → exec → read → cleanup dans le worker FFmpeg
- `src/ai-worker.ts`, `src/ai.ts`, `src/ai-utils.ts` : inférence ONNX WASM et utilitaires image
- `src/main.ts` : formulaire, options, comparateur, métadonnées, IA, progression et téléchargement des Blobs
- `src/image-inspector.ts` : analyse RGBA des dimensions et de la transparence
- `src/audio-analysis.ts` : décodage audio, enveloppe RMS et métadonnées
- `public/ffmpeg/`, `public/models/`, `public/ai/ort/` : assets auto-hébergés
- `DESIGN.md` : palette, typographie, grille et hiérarchie
- `spikes/` : validations de faisabilité FFmpeg, formats et modèles IA
