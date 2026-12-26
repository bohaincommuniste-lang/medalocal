# Spike 003 — formats étendus

Question : quels formats supplémentaires sont réellement présents dans le core FFmpeg WASM ?

Méthode : énumérer `-encoders` et `-muxers` dans `@ffmpeg/core@0.13.0`, puis convertir dans Chromium.

## Verdict : VALIDATED

Formats ajoutés et conversions abouties :
- Images : APNG, PPM, PGM, PBM.
- Vidéos : MKV, MOV, AVI, MPEG-TS.
- Audio : FLAC, OPUS, AAC, WMA.

Les 12 conversions ont produit un Blob non vide dans le navigateur. AVIF n’est pas exposé : le muxer existe, mais l’encodeur AVIF n’est pas présent dans ce core.
