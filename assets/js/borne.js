/* Borne panoramique « Ardèche vue de ... » — logique de l'interface */
(function () {
  'use strict';

  var M = window.MOTEUR_BORNE;

  /* Emplacement du dossier des médias par rapport à index.html.
     Défaut : "base/" (index.html posé à côté du dossier base). */
  var BASE_DIR = 'base/';

  var DUREE_DIAPO = 8000;
  var DUREE_INACTIVITE = 90000;

  /* Mode kiosque : actif uniquement si l'adresse contient ?kiosque=1
     (clic droit bloque, plein ecran auto, retour a l'accueil apres inactivite). */
  var MODE_KIOSQUE = /[?&]kiosque=1/.test(location.search);

  function res(u) {
    if (!u) { return u; }
    return String(u).replace(/^(\.\.\/)+base\//, BASE_DIR).replace(/^(\.\.\/)+/, BASE_DIR);
  }

  function $(id) { return document.getElementById(id); }

  function el(tag, classe, texte) {
    var e = document.createElement(tag);
    if (classe) { e.className = classe; }
    if (texte !== undefined && texte !== null) { e.textContent = texte; }
    return e;
  }

  function melange(liste) {
    var copie = liste.slice();
    for (var i = copie.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copie[i]; copie[i] = copie[j]; copie[j] = tmp;
    }
    return copie;
  }

  /* ---------- Carrousel paginé horizontal ---------- */

  function majPoints(conteneur) {
    var points = conteneur.__points;
    if (!points || !points.children.length) { return; }
    var idx = Math.round(conteneur.scrollLeft / Math.max(1, conteneur.clientWidth));
    for (var i = 0; i < points.children.length; i++) {
      points.children[i].classList.toggle('actif', i === idx);
    }
    majFleches(conteneur);
  }

  function majFleches(conteneur) {
    var cadre = conteneur.parentElement;
    var g = cadre.querySelector('.fleche-gauche');
    var d = cadre.querySelector('.fleche-droite');
    var max = conteneur.scrollWidth - conteneur.clientWidth - 4;
    if (g) { g.classList.toggle('invisible', conteneur.scrollLeft <= 4); }
    if (d) { d.classList.toggle('invisible', conteneur.scrollLeft >= max); }
  }

  function vaPage(conteneur, idx) {
    conteneur.scrollTo({ left: idx * conteneur.clientWidth, behavior: 'smooth' });
  }

  function construireCarrousel(conteneur, points, items, fabrique, parPage) {
    conteneur.textContent = '';
    conteneur.scrollLeft = 0;
    if (points) { points.textContent = ''; }
    conteneur.__points = points;
    if (!items.length) { return; }

    var pages = Math.ceil(items.length / parPage);
    for (var p = 0; p < pages; p++) {
      var page = el('div', 'carrousel-page');
      var tranche = items.slice(p * parPage, (p + 1) * parPage);
      for (var i = 0; i < tranche.length; i++) {
        page.appendChild(fabrique(tranche[i]));
      }
      conteneur.appendChild(page);
    }

    if (points && pages > 1) {
      for (var d = 0; d < pages; d++) {
        (function (idx) {
          var b = el('button', 'point');
          b.setAttribute('aria-label', 'Page ' + (idx + 1));
          b.addEventListener('click', function () { vaPage(conteneur, idx); });
          points.appendChild(b);
        })(d);
      }
    }

    if (!conteneur.__ecoute) {
      conteneur.__ecoute = true;
      conteneur.addEventListener('scroll', function () { majPoints(conteneur); }, { passive: true });
    }
    majPoints(conteneur);
  }

  function brancheFleches(conteneur) {
    var cadre = conteneur.parentElement;
    var g = cadre.querySelector('.fleche-gauche');
    var d = cadre.querySelector('.fleche-droite');
    function pageCourante() {
      return Math.round(conteneur.scrollLeft / Math.max(1, conteneur.clientWidth));
    }
    if (g) {
      g.addEventListener('click', function () { vaPage(conteneur, pageCourante() - 1); });
    }
    if (d) {
      d.addEventListener('click', function () { vaPage(conteneur, pageCourante() + 1); });
    }
  }

  /* ---------- Navigation entre écrans ---------- */

  var pileEcrans = [];
  var ecranCourant = 'ecran-accueil';

  function montre(id) {
    var sections = document.querySelectorAll('.ecran');
    for (var i = 0; i < sections.length; i++) {
      sections[i].classList.remove('actif');
    }
    $(id).classList.add('actif');
    ecranCourant = id;
    if (id !== 'ecran-pano' && viewer) {
      viewer.close();
    }
  }

  function va(id, memorise) {
    if (memorise !== false && ecranCourant !== id) {
      pileEcrans.push(ecranCourant);
    }
    if (id === 'ecran-accueil') { pileEcrans = []; }
    montre(id);
  }

  function revient() {
    var precedent = pileEcrans.pop() || 'ecran-accueil';
    montre(precedent);
  }

  /* ---------- Écran d'accueil ---------- */

  var diapoListe = [];
  var diapoIndex = 0;
  var diapoTimer = null;
  var diapoVignetteCourante = null;

  function initAccueil() {
    diapoListe = melange(M.ecrans.accueil.vignettes);
    var stats = M.meta.totaux;
    $('accueil-stats').textContent =
      stats.epcis + ' territoires · ' + stats.communes + ' communes · ' +
      stats.vignettes_total + ' panoramas';
    lanceDiapo();
  }

  function lanceDiapo() {
    if (diapoTimer) { clearInterval(diapoTimer); }
    diapoTimer = setInterval(function () {
      if (ecranCourant !== 'ecran-accueil') { return; }
      diapoIndex = (diapoIndex + 1) % diapoListe.length;
      afficheDiapo();
    }, DUREE_DIAPO);
    afficheDiapo();
  }

  function afficheDiapo() {
    var v = diapoListe[diapoIndex];
    diapoVignetteCourante = v;
    var conteneur = $('diaporama');
    var img = el('img');
    img.alt = (v.commune_nom || '') + ' — ' + (v.epci_nom || '');
    img.decoding = 'async';

    img.addEventListener('load', function () { img.classList.add('visible'); });
    img.addEventListener('error', function () {
      var vide = el('div', 'vignette-placeholder', 'Photo bientôt disponible');
      conteneur.appendChild(vide);
      setTimeout(function () { vide.remove(); }, DUREE_DIAPO - 200);
    });

    var anciens = conteneur.querySelectorAll('img');
    for (var i = 0; i < anciens.length; i++) {
      if (anciens[i] !== img) { anciens[i].classList.remove('visible'); }
    }
    setTimeout(function () {
      var imgs = conteneur.querySelectorAll('img');
      while (imgs.length > 3) {
        imgs[0].remove();
        imgs = conteneur.querySelectorAll('img');
      }
    }, 1500);

    img.src = res(v.url);
    conteneur.appendChild(img);

    var legende = $('diapo-legende');
    legende.style.opacity = 0;
    legende.textContent = '';
    legende.appendChild(el('span', null, v.donnees_panorama.nom_panorama || v.commune_nom || 'Panorama'));
    legende.appendChild(el('span', 'legende-commune', v.commune_nom || ''));
    setTimeout(function () { legende.style.opacity = 1; }, 900);
  }

  $('diaporama').addEventListener('click', function () {
    if (diapoVignetteCourante) { ouvrePanorama(diapoVignetteCourante, diapoListe); }
  });

  /* ---------- Grille des territoires (accueil) ---------- */

  function initEpcis() {
    var epcis = M.ecrans.toutes_les_epci.epcis;
    var grille = $('grille-epcis');
    epcis.forEach(function (e) {
      var cellule = el('div', 'cellule-logo');
      cellule.title = e.nom;
      cellule.appendChild(logoOuInitiales(e.logo ? res(e.logo.url) : null, e.nom, 'logo-vide'));
      cellule.addEventListener('click', function () { ouvreEpci(e); });
      grille.appendChild(cellule);
    });
  }

  function logoOuInitiales(urlLogo, nom, classeVide) {
    if (urlLogo) {
      var img = el('img', 'logo-carte');
      img.alt = '';
      img.addEventListener('error', function () {
        img.replaceWith(initiales(nom, classeVide));
      });
      img.src = urlLogo;
      return img;
    }
    return initiales(nom, classeVide);
  }

  function initiales(nom, classeVide) {
    var mots = String(nom || '?').replace(/^CA\s+|^CC\s+/i, '').split(/[\s-]+/);
    var init = mots.slice(0, 2).map(function (m) { return m.charAt(0).toUpperCase(); }).join('');
    return el('div', classeVide || 'logo-vide-carre', init);
  }

  /* ---------- Textes des territoires ---------- */

  function chargeTexte(url, cible) {
    cible.textContent = '';
    cible.classList.add('cache');
    if (!url) { return; }
    fetch(res(url)).then(function (r) {
      if (!r.ok) { throw new Error('http'); }
      return r.text();
    }).then(function (t) {
      if (!t.trim()) { return; }
      cible.textContent = t.trim();
      cible.classList.remove('cache');
    }).catch(function () { cible.classList.add('cache'); });
  }

  /* ---------- Écran d'un EPCI : uniquement les communes ---------- */

  function ouvreEpci(e) {
    $('epci-nom').textContent = e.nom;
    var logo = $('epci-logo');
    if (e.logo) {
      logo.classList.remove('cache');
      logo.src = res(e.logo.url);
      logo.onerror = function () { logo.classList.add('cache'); };
    } else {
      logo.classList.add('cache');
    }
    chargeTexte(e.textes && e.textes[0] ? e.textes[0].url : null, $('epci-texte'));

    construireCarrousel(
      $('epci-communes'), $('epci-points'),
      e.communes,
      function (c) {
        return carteTerritoire(
          c.nom,
          c.logo ? res(c.logo.url) : null,
          c.galerie_vignettes.length ? c.galerie_vignettes.length + ' panorama' +
            (c.galerie_vignettes.length > 1 ? 's' : '') : null,
          function () { ouvreCommune(c, e); }
        );
      },
      12
    );

    va('ecran-epci');
    construitMiniCarteEpci(e);
  }

  function carteTerritoire(nom, logoUrl, detail, auClic) {
    var carte = el('div', 'carte');
    var corps = el('div', 'carte-corps');
    corps.appendChild(logoOuInitiales(logoUrl, nom, 'logo-vide-carre'));
    var textes = el('div');
    textes.appendChild(el('div', 'carte-nom', nom));
    if (detail) { textes.appendChild(el('div', 'carte-detail', detail)); }
    corps.appendChild(textes);
    carte.appendChild(corps);
    carte.addEventListener('click', auClic);
    return carte;
  }

  /* ---------- Écran d'une commune ---------- */

  function ouvreCommune(c, epci) {
    $('commune-nom').textContent = c.nom;
    $('commune-epci').textContent = epci ? epci.nom : (c.epci_nom || '');
    var logo = $('commune-logo');
    if (c.logo) {
      logo.classList.remove('cache');
      logo.src = res(c.logo.url);
      logo.onerror = function () { logo.classList.add('cache'); };
    } else {
      logo.classList.add('cache');
    }
    chargeTexte(c.textes && c.textes[0] ? c.textes[0].url : null, $('commune-texte'));

    var vignettes = c.galerie_vignettes;
    construireCarrousel(
      $('commune-vignettes'), $('commune-points'),
      vignettes.length ? vignettes : [null],
      function (v) {
        if (!v) {
          var vide = el('div', 'carte');
          vide.appendChild(el('div', 'vignette-placeholder', 'Aucun panorama pour cette commune'));
          return vide;
        }
        return carteVignette(v, vignettes);
      },
      8
    );

    va('ecran-commune');
    construitMiniCarteCommune(c, epci);
  }

  function ligneExif(d) {
    var parties = [];
    if (d.resolution_px) { parties.push(d.resolution_px); }
    if (d.resolution_totale_mp !== undefined) {
      parties.push(String(d.resolution_totale_mp).replace('.', ',') + ' MP');
    }
    if (d.largeur_reelle_cm !== undefined && d.hauteur_reelle_cm !== undefined) {
      parties.push('tirage ' + d.largeur_reelle_cm + ' × ' + d.hauteur_reelle_cm + ' cm');
    }
    return parties.join(' · ');
  }

  function carteVignette(v, groupe) {
    var carte = el('div', 'carte vignette-carte');
    var img = el('img', 'vignette-img');
    img.alt = v.donnees_panorama.nom_panorama || '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', function () {
      img.replaceWith(el('div', 'vignette-placeholder', 'Photo bientôt disponible'));
    });
    img.src = res(v.url);
    carte.appendChild(img);
    var corps = el('div', 'carte-corps');
    corps.appendChild(el('div', 'carte-nom', v.donnees_panorama.nom_panorama || 'Panorama'));
    corps.appendChild(el('div', 'carte-detail', ligneExif(v.donnees_panorama || {})));
    carte.appendChild(corps);
    carte.addEventListener('click', function () { ouvrePanorama(v, groupe); });
    return carte;
  }

  /* ---------- Visionneuse panoramique ---------- */

  var viewer = null;
  var groupeCourant = [];
  var indexCourant = -1;

  function initViewer() {
    viewer = OpenSeadragon({
      element: $('osd'),
      prefixUrl: '',
      showNavigationControl: false,
      showNavigator: true,
      navigatorPosition: 'BOTTOM_RIGHT',
      navigatorSizeRatio: 0.18,
      maxZoomPixelRatio: 4,
      visibilityRatio: 0.9,
      constrainDuringPan: false,
      zoomPerScroll: 1.4,
      zoomPerClick: 1.6,
      animationTime: 0.6,
      blendTime: 0.3,
      gestureSettingsTouch: {
        pinchToZoom: true,
        flickEnabled: true,
        dblClickToZoom: true
      }
    });

    viewer.addHandler('open', function () {
      $('pano-erreur').classList.add('cache');
    });
    viewer.addHandler('open-failed', function () {
      $('pano-erreur').classList.remove('cache');
    });
  }

  function ouvrePanorama(v, groupe) {
    groupeCourant = (groupe && groupe.length > 1) ? groupe : [];
    indexCourant = groupeCourant.indexOf(v);

    $('pano-prec').classList.toggle('cache', indexCourant <= 0);
    $('pano-suiv').classList.toggle('cache',
      indexCourant < 0 || indexCourant >= groupeCourant.length - 1);

    var d = v.donnees_panorama || {};
    $('pano-nom').textContent = d.nom_panorama || v.commune_nom || 'Panorama';
    $('pano-territoire-texte').textContent = (v.commune_nom || '') +
      (v.epci_nom ? ' — ' + v.epci_nom : '');

    var info = $('pano-info');
    info.textContent = '';
    info.appendChild(el('h3', null, 'Informations'));
    var dl = el('dl');
    function ligne(term, val) {
      if (val === undefined || val === null || val === '') { return; }
      dl.appendChild(el('dt', null, term));
      dl.appendChild(el('dd', null, String(val)));
    }
    ligne('Commune', v.commune_nom);
    ligne('Territoire', v.epci_nom);
    ligne('Résolution', d.resolution_px);
    if (d.resolution_totale_mp !== undefined) {
      ligne('Définition', String(d.resolution_totale_mp).replace('.', ',') + ' millions de pixels');
    }
    if (d.largeur_reelle_cm !== undefined && d.hauteur_reelle_cm !== undefined) {
      ligne('Taille réelle du tirage', d.largeur_reelle_cm + ' × ' + d.hauteur_reelle_cm + ' cm');
    }
    info.appendChild(dl);

    $('pano-erreur').classList.add('cache');
    info.classList.add('cache');
    va('ecran-pano');
    if (MODE_KIOSQUE) { pleinEcran(true); }

    if (!viewer) { initViewer(); }
    viewer.open(res(v.dzi_url));
  }

  function pleinEcran(actif) {
    try {
      if (actif && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(function () {});
      } else if (!actif && document.fullscreenElement) {
        document.exitFullscreen().catch(function () {});
      }
    } catch (e) { /* ignore */ }
  }

  $('btn-zoom-plus').addEventListener('click', function () {
    if (viewer) { viewer.viewport.zoomBy(1.4); viewer.viewport.applyConstraints(); }
  });
  $('btn-zoom-moins').addEventListener('click', function () {
    if (viewer) { viewer.viewport.zoomBy(1 / 1.4); viewer.viewport.applyConstraints(); }
  });
  $('btn-cadre').addEventListener('click', function () {
    if (viewer) { viewer.viewport.goHome(); }
  });
  $('btn-plein').addEventListener('click', function () {
    pleinEcran(!document.fullscreenElement);
  });
  $('btn-info').addEventListener('click', function () {
    $('pano-info').classList.toggle('cache');
  });
  $('pano-prec').addEventListener('click', function () {
    if (indexCourant > 0) { ouvrePanorama(groupeCourant[indexCourant - 1], groupeCourant); }
  });
  $('pano-suiv').addEventListener('click', function () {
    if (indexCourant > -1 && indexCourant < groupeCourant.length - 1) {
      ouvrePanorama(groupeCourant[indexCourant + 1], groupeCourant);
    }
  });

  /* ---------- Carte de l'Ardèche (SVG dessiné à partir des données GeoJSON) ---------- */

  var CD = window.CARTE_DATA || null;
  var SVG_NS = 'http://www.w3.org/2000/svg';

  var MOTS_VIDES = { de: 1, du: 1, des: 1, le: 1, la: 1, les: 1, l: 1, d: 1, en: 1, a: 1, et: 1 };

  function normaliseNom(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function cleEpci(s) {
    return normaliseNom(s).split(' ').filter(function (m) {
      return m && !MOTS_VIDES[m];
    }).join(' ');
  }
  function cleCommune(s) { return normaliseNom(s); }

  var indexEpcis = null;
  var indexCommunes = null;
  var geoEpcis = null;
  var geoCommunes = null;
  var proj = null;

  function initIndexCarte() {
    if (indexEpcis || !CD) { return; }
    indexEpcis = {};
    geoEpcis = {};
    geoCommunes = {};
    M.ecrans.toutes_les_epci.epcis.forEach(function (e) {
      indexEpcis[cleEpci(e.nom)] = e;
    });
    CD.epcis.forEach(function (g) {
      geoEpcis[cleEpci(g.nom)] = g;
    });
    CD.communes.forEach(function (g) {
      geoCommunes[cleCommune(g.nom)] = g;
    });
    indexCommunes = {};
    M.ecrans.toutes_les_epci.epcis.forEach(function (e) {
      (e.communes || []).forEach(function (c) {
        indexCommunes[cleCommune(c.nom)] = { commune: c, epci: e };
      });
    });
  }

  function geoEpciParNom(nom) {
    if (!CD) { return null; }
    initIndexCarte();
    return geoEpcis[cleEpci(nom)] || null;
  }

  function geoCommuneParNom(nom) {
    if (!CD) { return null; }
    initIndexCarte();
    return geoCommunes[cleCommune(nom)] || null;
  }

  function initProjection() {
    if (proj || !CD) { return; }
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    CD.departement.polygones.forEach(function (poly) {
      poly.forEach(function (anneau) {
        anneau.forEach(function (pt) {
          if (pt[0] < x0) { x0 = pt[0]; }
          if (pt[0] > x1) { x1 = pt[0]; }
          if (pt[1] < y0) { y0 = pt[1]; }
          if (pt[1] > y1) { y1 = pt[1]; }
        });
      });
    });
    var marge = 0.05;
    var dLon = (x1 - x0) * (1 + marge * 2);
    var dLat = (y1 - y0) * (1 + marge * 2);
    var cosLat = Math.cos((y0 + y1) / 2 * Math.PI / 180);
    var largeur = 1000;
    var echelle = largeur / (dLon * cosLat);
    proj = {
      x0: x0 - (x1 - x0) * marge,
      y1: y1 + (y1 - y0) * marge,
      echelle: echelle,
      w: largeur,
      h: Math.round(dLat * echelle)
    };
  }

  function px(lon) { return Math.round((lon - proj.x0) * proj.echelle * 10) / 10; }
  function py(lat) { return Math.round((proj.y1 - lat) * proj.echelle * 10) / 10; }

  function cheminPolygones(polygones) {
    initProjection();
    var d = '';
    polygones.forEach(function (poly) {
      poly.forEach(function (anneau) {
        d += 'M';
        anneau.forEach(function (pt, i) {
          d += (i ? 'L' : '') + px(pt[0]) + ' ' + py(pt[1]);
        });
        d += 'Z';
      });
    });
    return d;
  }

  function svgEl(tag) { return document.createElementNS(SVG_NS, tag); }

  function polyPath(d, classe, titre, auClic) {
    var p = svgEl('path');
    p.setAttribute('d', d);
    if (classe) { p.setAttribute('class', classe); }
    if (titre) {
      var t = svgEl('title');
      t.textContent = titre;
      p.appendChild(t);
    }
    if (auClic) { p.addEventListener('click', auClic); }
    return p;
  }

  function svgCarte() {
    initProjection();
    var svg = svgEl('svg');
    svg.setAttribute('viewBox', '0 0 ' + proj.w + ' ' + proj.h);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    return svg;
  }

  function fondDepartement(svg) {
    svg.appendChild(polyPath(cheminPolygones(CD.departement.polygones), 'carte-dept'));
  }

  function nbPanoramas(e) {
    var n = 0;
    (e.communes || []).forEach(function (c) {
      n += (c.galerie_vignettes || []).length;
    });
    return n;
  }

  /* Grande carte : écran dédié, liste des territoires synchronisée */

  function construitGrandeCarte() {
    if (!CD) { return; }
    initIndexCarte();
    var svg = $('carte-svg');
    if (svg.__construit) { return; }
    svg.__construit = true;
    initProjection();
    svg.setAttribute('viewBox', '0 0 ' + proj.w + ' ' + proj.h);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    fondDepartement(svg);
    CD.epcis.forEach(function (g) {
      var e = indexEpcis[cleEpci(g.nom)];
      if (!e) {
        svg.appendChild(polyPath(cheminPolygones(g.polygones), 'poly-epci-vide',
          g.nom + ' \u2014 aucun panorama')); 
        return;
      }
      var p = polyPath(cheminPolygones(g.polygones), 'poly-epci', e.nom, function () {
        ouvreEpci(e);
      });
      p.__cle = cleEpci(e.nom);
      svg.appendChild(p);
    });
  }

  function construitListeCarte() {
    if (!CD) { return; }
    initIndexCarte();
    var liste = $('carte-liste');
    if (liste.__construit) { return; }
    liste.__construit = true;
    M.ecrans.toutes_les_epci.epcis.forEach(function (e) {
      var item = el('button', 'carte-item');
      item.__cle = cleEpci(e.nom);
      var nb = nbPanoramas(e);
      item.appendChild(el('span', 'carte-item-nom', e.nom));
      item.appendChild(el('span', 'carte-item-nb',
        nb ? nb + ' pano' + (nb > 1 ? 's' : '') : ''));
      item.addEventListener('click', function () { ouvreEpci(e); });
      item.addEventListener('pointerenter', function () { surligneEpci(e.nom); });
      item.addEventListener('pointerleave', function () { surligneEpci(null); });
      liste.appendChild(item);
    });
  }

  function surligneEpci(nom) {
    var svg = $('carte-svg');
    if (!svg || !svg.__construit) { return; }
    var cible = nom ? cleEpci(nom) : null;
    var paths = svg.querySelectorAll('.poly-epci');
    for (var i = 0; i < paths.length; i++) {
      paths[i].classList.toggle('actif', cible !== null && paths[i].__cle === cible);
    }
    var items = $('carte-liste').querySelectorAll('.carte-item');
    for (var j = 0; j < items.length; j++) {
      items[j].classList.toggle('actif', cible !== null && items[j].__cle === cible);
    }
  }

  /* Mini-carte d'un EPCI : communes cliquables */

  function construitMiniCarteEpci(e) {
    var cont = $('mini-carte-epci');
    if (!CD || !cont) { return; }
    initIndexCarte();
    cont.textContent = '';
    var svg = svgCarte();
    fondDepartement(svg);
    var cleCourant = cleEpci(e.nom);
    CD.epcis.forEach(function (g) {
      var cle = cleEpci(g.nom);
      if (cle === cleCourant) { return; }
      svg.appendChild(polyPath(cheminPolygones(g.polygones),
        indexEpcis[cle] ? 'poly-autre' : 'poly-autre-vide', g.nom));
    });
    var geo = geoEpcis[cleCourant];
    if (geo) {
      svg.appendChild(polyPath(cheminPolygones(geo.polygones), 'poly-epci actif', e.nom));
    }
    (e.communes || []).forEach(function (c) {
      var g = geoCommunes[cleCommune(c.nom)];
      if (!g) { return; }
      svg.appendChild(polyPath(cheminPolygones(g.polygones), 'poly-commune', c.nom,
        function () { ouvreCommune(c, e); }));
    });
    cont.appendChild(svg);
  }

  /* Mini-carte "vous êtes ici" d'une commune */

  function construitMiniCarteCommune(c, e) {
    var cont = $('mini-carte-commune');
    if (!CD || !cont) { return; }
    initIndexCarte();
    cont.textContent = '';
    var svg = svgCarte();
    fondDepartement(svg);
    var cleE = e ? cleEpci(e.nom) : cleEpci(c.epci_nom || '');
    var geoE = geoEpcis[cleE];
    CD.epcis.forEach(function (g) {
      var cle = cleEpci(g.nom);
      if (cle === cleE) { return; }
      svg.appendChild(polyPath(cheminPolygones(g.polygones),
        indexEpcis[cle] ? 'poly-autre' : 'poly-autre-vide', g.nom));
    });
    if (geoE) {
      svg.appendChild(polyPath(cheminPolygones(geoE.polygones), 'poly-epci actif',
        e ? e.nom : (c.epci_nom || '')));
    }
    (e ? e.communes || [] : []).forEach(function (autre) {
      var cleC = cleCommune(autre.nom);
      if (cleC === cleCommune(c.nom)) { return; }
      var g = geoCommunes[cleC];
      if (!g) { return; }
      svg.appendChild(polyPath(cheminPolygones(g.polygones), 'poly-commune', autre.nom,
        function () { ouvreCommune(autre, e); }));
    });
    var geoC = geoCommunes[cleCommune(c.nom)];
    if (geoC) {
      svg.appendChild(polyPath(cheminPolygones(geoC.polygones), 'poly-commune actif', c.nom));
    }
    cont.appendChild(svg);
  }

  /* ---------- Boutons communs ---------- */

  document.querySelectorAll('[data-nav="accueil"]').forEach(function (b) {
    b.addEventListener('click', function () { va('ecran-accueil'); });
  });
  document.querySelectorAll('[data-nav="carte"]').forEach(function (b) {
    b.addEventListener('click', function () {
      va('ecran-carte');
      construitGrandeCarte();
      construitListeCarte();
    });
  });
  document.querySelectorAll('[data-action="retour"]').forEach(function (b) {
    b.addEventListener('click', revient);
  });

  /* ---------- Inactivité ---------- */

  function resetInactivite() {
    if (!MODE_KIOSQUE) { return; }
    clearTimeout(window.__idleTimer);
    window.__idleTimer = setTimeout(function () {
      if (ecranCourant !== 'ecran-accueil') {
        pleinEcran(false);
        va('ecran-accueil');
        diapoIndex = 0;
        afficheDiapo();
      }
    }, DUREE_INACTIVITE);
  }
  if (MODE_KIOSQUE) {
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (evt) {
      document.addEventListener(evt, resetInactivite, { passive: true });
    });
  }

  /* ---------- Empêcher le menu contextuel (écran tactile, kiosque) ---------- */
  if (MODE_KIOSQUE) {
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  /* ---------- Démarrage ---------- */
  initAccueil();
  initEpcis();
  resetInactivite();
})();
