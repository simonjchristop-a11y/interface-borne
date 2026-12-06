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
├── model-epci.HTML             ← maquette d'origine du design
├── communes.geojson            ← contours des 335 communes (source carte)
├── epci.geojson                ← contours des 19 territoires (source carte)
├── departement.geojson         ← contour du département (source carte)
├── assets/
│   ├── css/borne.css
│   ├── fonts/                  ← polices Charm + Montserrat (hors ligne)
│   ├── img/                    ← fond de la borne + logos du bandeau
│   ├── js/carte-data.js        ← contours convertis pour la carte (SVG)
│   ├── js/borne.js             ← logique de l'interface
│   └── js/openseadragon.min.js ← visionneuse zoom/panoramique (embarquée, hors ligne)
└── base/                       ← médias (vignettes, dzi, logos, txt)
```

## Fonctionnement

- **Accueil** : bandeau avec les 2 logos et le titre de l'exposition, grille
  des 19 territoires (logos), texte de bienvenue et diaporama légendé des
  270 vignettes (clic sur le diaporama = ouverture du panorama).
- **Territoires** : clic sur un logo EPCI → ses communes.
- **Carte de l'Ardèche** : bouton sur l'accueil → grande carte des 19
  territoires (dessinée en SVG, sans connexion internet) avec liste
  synchronisée ; clic sur un territoire → ses communes. Chaque page de
  territoire et de commune affiche une mini-carte : communes cliquables
  directement sur la carte, surlignage or de l'endroit où l'on se trouve.
  Source : `communes.geojson` + `epci.geojson`, convertis en
  `assets/js/carte-data.js`. La zone « CC de Cèze Cévennes » est grisée
  (aucun panorama dans l'exposition).
- **Panoramique** : zoom et déplacement au doigt (piurement tactile, molette
  et double-clic fonctionnent aussi), navigation entre panoramas d'une même
  commune, panneau d'informations (résolution, taille réelle du tirage).

Le **mode kiosque** (clic droit bloqué, plein écran automatique, retour à
l'accueil après 90 secondes sans contact) ne s'active que si l'adresse
contient `?kiosque=1` — voir plus bas.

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
2. Pour les tests : ouvrir `index.html` avec Firefox (clic droit, console
   F12 et navigation normales).
3. Pour le mode kiosque (exposition) : créer un raccourci avec pour cible :

```
"C:\Program Files\Mozilla Firefox\firefox.exe" -kiosk "file:///F:/borne/index.html?kiosque=1"
```

Le `?kiosque=1` active les protections visiteur : menu contextuel bloqué,
plein écran automatique, retour à l'accueil après 90 secondes d'inactivité.

## Mettre à jour les données

Quand `moteur_borne.json` est régénéré (nouvelles photos, nouveaux
territoires), regénérer la version embarquée :

```
python -c "open('moteur_borne.js','w',encoding='utf-8').write('window.MOTEUR_BORNE = ' + open('moteur_borne.json',encoding='utf-8').read() + ';')"
```

## Régénérer les données de la carte

Si les fichiers GeoJSON changent, reconvertir :

```
python -c "
import json
src = {k: json.load(open(k + '.geojson', encoding='utf-8')) for k in ('communes', 'epci', 'departement')}
def polygones(g):
    geom = g['geometry']
    return [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']
data = {
    'departement': {'nom': src['departement']['features'][0]['properties']['nom'], 'polygones': polygones(src['departement']['features'][0])},
    'epcis': [{'nom': f['properties']['nom'], 'polygones': polygones(f)} for f in src['epci']['features']],
    'communes': [{'nom': f['properties']['nom'], 'code': f['properties'].get('code_insee'), 'polygones': polygones(f)} for f in src['communes']['features']],
}
open('assets/js/carte-data.js', 'w', encoding='utf-8').write('window.CARTE_DATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
"
```

## Emplacement des médias

Par défaut l'interface cherche les médias dans `base/` à côté de
`index.html`. Si le dossier `base` est ailleurs, ajuster la constante
`BASE_DIR` en haut de `assets/js/borne.js` (par exemple `'../base/'`).
