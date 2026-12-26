# MedaLocal — direction visuelle

## Concept
Un atelier de conversion média moderne et coloré, avec des accents pixel art francs. L’interface est désormais un **workbench unique** : aperçu réel du média à gauche, réglages à droite. Aucun rail latéral, compte, espace de travail ou élément décoratif sans fonction.

## Palette
- Encre `#25263A` — textes, contours, panneau d’aperçu
- Brume `#F2F4FA` — fond de page
- Blanc `#FFFFFF` — surfaces
- Cobalt `#5A5FEF` — marque, actions, accent vidéo/son
- Corail `#FF6F61` — images et accents pixel art
- Menthe `#35D0BA` — vidéos, audio, IA et accents pixel art

## Typographie
- Space Grotesk : titres, marque, libellés de formats
- Work Sans : texte courant et descriptions
- Échelle : 56 px / 1,05 ; 40 px / 1,10 ; 24 px / 1,20 ; 16 px / 1,55 ; 13 px / 1,40 ; 11 px / 1,30
- Titres en sentence case, pas de labels en majuscules décoratifs

## Grille et espacement
- Barre supérieure : 80 px, sans navigation de compte ; mode compact de 64 px sur desktop de moins de 850 px de haut
- Contenu principal : marge 32 px, gouttière 24 px ; espacements verticaux compacts pour éviter le défilement desktop
- Module de base : 8 px (8 / 16 / 24 / 32 / 40 / 56)
- Workbench : aperçu 58 % / réglages 42 %
- Contenu aligné à gauche ; largeur de lecture limitée

## Wireframe
```
[ medalocal ]                         [ 100 % local ]
             [ titre + action d'import ]
             [ aperçu réel du média | réglages ]
             [ formats + options IA ]
```

## Principes
- Contours de 2 px, angles droits et ombres décalées pour le pixel art
- Un seul élément marquant : l’aperçu réel du média, avec damier de transparence, comparateur avant/après et graphique RMS audio
- Conversion locale via FFmpeg WASM et modèles ONNX Runtime WASM
- Responsive mobile, focus clavier visible, mouvement réduit respecté
