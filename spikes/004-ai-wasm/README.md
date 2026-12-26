# Spike 004 — modèles ONNX en WASM

Question : Real-ESRGAN general x4v3 et U²-Net-p s’exécutent-ils dans `onnxruntime-web` avec le backend WASM ?

Méthode : page de test servie par Vite, modèles auto-hébergés dans `public/models`, runtime WASM dans `public/ai/ort`.

## Verdict : VALIDATED

- Real-ESRGAN : entrée `[1,3,32,32]`, sortie `[1,3,128,128]`.
- U²-Net-p : entrée `[1,3,320,320]`, sept sorties `[1,1,320,320]` ; la première est utilisée.
- Les Blob URLs pour `ort-wasm-simd-threaded.mjs` et `.wasm` contournent l’échec Vite `?import` sur `public/`.
- `numThreads = 1` évite les en-têtes de cross-origin isolation.
- Conversions applicatives vérifiées : upscaling 32×24 → 128×96 et détourage d’un portrait 256×256 avec alpha transparent.
- Regression corrigée : extraction du canal alpha RGBA avant la conversion NCHW → RGBA de l’upscaling.
- Comparateur avant/après vérifié avec curseur, métadonnées de dimensions/transparence et repli FFmpeg pour le PPM.
