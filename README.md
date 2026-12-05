# interface-borne

Interface publique de borne tactile (écran 27 pouces) pour l'exposition de
photographies panoramiques. Elle lit le fichier `moteur_borne.json` comme
seule source de données.

## Structure

```
interface-borne/
├── index.html                  ← l'interface (point d'entrée)
├── moteur_borne.json           ← base de données générée (source)
├── moteur_borne.js             ← la même base, embarquée pour le navigateur
├── assets/
│   ├── css/borne.css
│   ├── js/borne.js             ← logique de l'interface
│   └── js/openseadragon.min.js ← visionneuse zoom/panoramique (embarquée, hors ligne)
└── base/                       ← médias (vignettes, dzi, logos, txt)
```

## Fonctionnement

- **Accueil** : diaporama aléatoire des 270 vignettes.
- **Explorer les territoires** : les 19 EPCI, puis leurs communes.
- **Panoramique** : zoom et déplacement au doigt (piurement tactile, molette
  et double-clic fonctionnent aussi), navigation entre panoramas d'une même
  commune, panneau d'informations (résolution, taille réelle du tirage).
- Après 90 secondes sans contact, la borne revient d'elle-même à l'accueil.

Les médias absents de `base/` s'affichent comme « photo bientôt disponible » :
l'interface fonctionne avec n'importe quel sous-ensemble du dossier `base`.

## Tester sur un PC

Double-cliquer sur `index.html` avec **Firefox** (recommandé : il autorise la
lecture des fichiers locaux, donc les textes et les panoramas s'affichent).

Avec un serveur local (Chrome/Edge fonctionnent alors aussi) :

```
python -m http.server 8000
```

puis ouvrir http://localhost:8000/

## Installer sur la borne (écran 27 pouces)

1. Copier `index.html`, `moteur_borne.js` et le dossier `assets/` dans
   `F:\borne\` (à côté du dossier `base`).
2. Ouvrir `index.html` avec Firefox.
3. Pour le mode kiosque, créer un raccourci avec pour cible :

```
"C:\Program Files\Mozilla Firefox\firefox.exe" -kiosk file:///F:/borne/index.html
```

## Mettre à jour les données

Quand `moteur_borne.json` est régénéré (nouvelles photos, nouveaux
territoires), regénérer la version embarquée :

```
python -c "open('moteur_borne.js','w',encoding='utf-8').write('window.MOTEUR_BORNE = ' + open('moteur_borne.json',encoding='utf-8').read() + ';')"
```

## Emplacement des médias

Par défaut l'interface cherche les médias dans `base/` à côté de
`index.html`. Si le dossier `base` est ailleurs, ajuster la constante
`BASE_DIR` en haut de `assets/js/borne.js` (par exemple `'../base/'`).
