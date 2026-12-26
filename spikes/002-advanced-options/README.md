# Spike 002 — options avancées

Question : quels réglages qualité JPEG et canaux audio sont réellement supportés par le core WASM ?

Méthode : interroger `ffmpeg -h encoder=...` et `ffmpeg -h full` dans `@ffmpeg/core@0.13.0`.

## Verdict : VALIDATED

### Ce qui a fonctionné
- `-qscale` est disponible pour le quantificateur JPEG.
- `-ac 1` et `-ac 2` sont disponibles pour mono et stéréo.
- Le core expose aussi `-quality` pour WebP, mais l’interface reste volontairement limitée à JPEG pour ne pas surcharger.
- Conversions navigateur vérifiées : JPEG haute qualité et MP3 mono ; le MP3 exporté est confirmé avec `ffprobe` comme `channels=1`, `channel_layout=mono`.

## Recommandation pour le build réel
Exposer les options dans un panneau replié, uniquement lorsque le média et le format les rendent pertinents.
