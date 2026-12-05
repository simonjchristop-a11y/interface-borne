/* Borne panoramique — logique de l'interface */
(function () {
  'use strict';

  var M = window.MOTEUR_BORNE;

  /* Emplacement du dossier des médias par rapport à index.html.
     Défaut : "base/" (index.html posé à côté du dossier base). */
  var BASE_DIR = 'base/';

  var DUREE_DIAPO = 7000;
  var DUREE_INACTIVITE = 90000;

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

  /* ---------- Navigation entre écrans ---------- */

  var pileEcrans = [];
  var ecranCourant = 'accueil';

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

    $('btn-explorer').addEventListener('click', function () { va('ecran-epcis'); });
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
      var vide = el('div', 'diapo-vide');
      vide.appendChild(el('div', null, v.commune_nom || 'Panorama'));
      vide.appendChild(el('div', null, 'Photo bientôt disponible'));
      conteneur.appendChild(vide);
      setTimeout(function () { vide.remove(); }, DUREE_DIAPO - 100);
    });

    var anciens = conteneur.querySelectorAll('img');
    for (var i = 0; i < anciens.length; i++) {
      if (anciens[i] !== img) { anciens[i].classList.remove('visible'); }
    }
    setTimeout(function () {
      while (conteneur.children.length > 3) { conteneur.removeChild(conteneur.firstChild); }
    }, 1200);

    img.src = res(v.url);
    conteneur.appendChild(img);

    $('accueil-titre').textContent = v.commune_nom || v.donnees_panorama.nom_panorama || '';
    $('accueil-sous-titre').textContent = v.epci_nom || '';
  }

  $('diaporama').addEventListener('click', function () {
    if (diapoVignetteCourante) { ouvrePanorama(diapoVignetteCourante, diapoListe); }
  });

  /* ---------- Écran des EPCI ---------- */

  function initEpcis() {
    var grille = $('grille-epcis');
    var epcis = M.ecrans.toutes_les_epci.epcis;
    epcis.forEach(function (e) {
      var carte = el('div', 'carte');
      var corps = el('div', 'carte-corps');
      corps.appendChild(logoOuInitiales(e.logo ? res(e.logo.url) : null, e.nom));
      var textes = el('div');
      textes.appendChild(el('div', 'carte-nom', e.nom));
      textes.appendChild(el('div', 'carte-detail',
        e.communes.length + ' communes · ' + e.diaporama_vignettes.length + ' panoramas'));
      corps.appendChild(textes);
      carte.appendChild(corps);
      carte.addEventListener('click', function () { ouvreEpci(e); });
      grille.appendChild(carte);
    });
  }

  function logoOuInitiales(urlLogo, nom) {
    if (urlLogo) {
      var img = el('img', 'logo-carte');
      img.alt = '';
      img.addEventListener('error', function () {
        img.replaceWith(initiales(nom));
      });
      img.src = urlLogo;
      return img;
    }
    return initiales(nom);
  }

  function initiales(nom) {
    var mots = String(nom || '?').replace(/^CA\s+|^CC\s+/i, '').split(/[\s-]+/);
    var init = mots.slice(0, 2).map(function (m) { return m.charAt(0).toUpperCase(); }).join('');
    return el('div', 'logo-vide', init);
  }

  /* ---------- Écran d'un EPCI ---------- */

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

    var titreVignettes = $('epci-titre-vignettes');
    var conteneur = $('epci-vignettes');
    conteneur.textContent = '';
    if (e.diaporama_vignettes.length) {
      titreVignettes.classList.remove('cache');
      e.diaporama_vignettes.forEach(function (v) {
        conteneur.appendChild(carteVignette(v, e.diaporama_vignettes));
      });
    } else {
      titreVignettes.classList.add('cache');
    }

    var grille = $('epci-communes');
    grille.textContent = '';
    e.communes.forEach(function (c) {
      var carte = el('div', 'carte');
      var corps = el('div', 'carte-corps');
      corps.appendChild(logoOuInitiales(c.logo ? res(c.logo.url) : null, c.nom));
      var textes = el('div');
      textes.appendChild(el('div', 'carte-nom', c.nom));
      textes.appendChild(el('div', 'carte-detail', c.galerie_vignettes.length + ' panorama' +
        (c.galerie_vignettes.length > 1 ? 's' : '')));
      corps.appendChild(textes);
      carte.appendChild(corps);
      carte.addEventListener('click', function () { ouvreCommune(c, e); });
      grille.appendChild(carte);
    });

    va('ecran-epci');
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

    var grille = $('commune-vignettes');
    grille.textContent = '';
    if (!c.galerie_vignettes.length) {
      var vide = el('div', 'vignette-placeholder', 'Aucun panorama pour cette commune');
      grille.appendChild(vide);
    }
    c.galerie_vignettes.forEach(function (v) {
      grille.appendChild(carteVignette(v, c.galerie_vignettes));
    });

    va('ecran-commune');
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
    corps.appendChild(el('div', 'carte-detail', v.donnees_panorama.resolution_px || ''));
    carte.appendChild(corps);
    carte.addEventListener('click', function () { ouvrePanorama(v, groupe); });
    return carte;
  }

  /* ---------- Visionneuse panoramique ---------- */

  var viewer = null;
  var groupePanoramas = [];
  var indexPanorama = -1;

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
    groupePanoramas = (groupe && groupe.length > 1) ? groupe : [];
    indexPanorama = groupePanoramas.indexOf(v);

    var d = v.donnees_panorama || {};
    $('pano-nom').textContent = d.nom_panorama || v.commune_nom || 'Panorama';
    $('pano-territoire').textContent = (v.commune_nom || '') +
      (v.epci_nom ? ' — ' + v.epci_nom : '');

    var info = $('pano-info');
    info.textContent = '';
    var h = el('h3', null, 'Informations');
    info.appendChild(h);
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
      ligne('Définition', d.resolution_totale_mp + ' millions de pixels');
    }
    if (d.largeur_reelle_cm !== undefined && d.hauteur_reelle_cm !== undefined) {
      ligne('Taille réelle du tirage', d.largeur_reelle_cm + ' × ' + d.hauteur_reelle_cm + ' cm');
    }
    info.appendChild(dl);

    var nav = $('pano-navigation');
    nav.textContent = '';
    if (groupePanoramas.length > 1) {
      groupePanoramas.forEach(function (autre) {
        var b = el('button', 'btn', autre.donnees_panorama.nom_panorama || 'Panorama');
        if (autre === v) { b.disabled = true; }
        b.addEventListener('click', function () { ouvrePanorama(autre, groupePanoramas); });
        nav.appendChild(b);
      });
    }

    $('pano-erreur').classList.add('cache');
    info.classList.add('cache');
    va('ecran-pano');
    pleinEcran(true);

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

  /* ---------- Boutons communs ---------- */

  document.querySelectorAll('[data-nav="accueil"]').forEach(function (b) {
    b.addEventListener('click', function () { va('ecran-accueil'); });
  });
  document.querySelectorAll('[data-action="retour"]').forEach(function (b) {
    b.addEventListener('click', revient);
  });

  /* ---------- Inactivité ---------- */

  function resetInactivite() {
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
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (evt) {
    document.addEventListener(evt, resetInactivite, { passive: true });
  });

  /* ---------- Empêcher le menu contextuel (écran tactile) ---------- */
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---------- Démarrage ---------- */
  initAccueil();
  initEpcis();
  resetInactivite();
})();
