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

  /* ---------- Boutons communs ---------- */

  document.querySelectorAll('[data-nav="accueil"]').forEach(function (b) {
    b.addEventListener('click', function () { va('ecran-accueil'); });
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
