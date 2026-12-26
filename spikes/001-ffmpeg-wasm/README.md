# Spike 001 — ffmpeg.wasm

Question : le core `@ffmpeg/core@0.13.0` peut-il être chargé localement dans Node 22 et exposer les codecs nécessaires ?

Méthode : charger le core WASM auto-hébergé, exécuter `ffmpeg -encoders`, filtrer les codecs utiles.

## Verdict : VALIDATED

### Ce qui a fonctionné
- Chargement du core JS/WASM local dans Node 22.
- Codecs confirmés : PNG, MJPEG, WEBP, BMP, TIFF, GIF, libx264, libvpx-vp9, libmp3lame, pcm_s16le, AAC et libvorbis.
- Conversion réelle WAV → MP3 dans le core WASM.
- Conversions navigateur vérifiées : WAV → MP3, PNG → WEBP ×2 et MP4 → WebM CRF 32.

### Contrainte découverte
Vite 8 refuse l’import `?import` d’un fichier dans `public`. La solution retenue est `toBlobURL()` pour les ressources JS et WASM locales.

## Recommandation pour le build réel
Utiliser `@ffmpeg/ffmpeg`, `@ffmpeg/core` et `@ffmpeg/util` en version `0.13.0`, avec le core auto-hébergé et un worker module.
