/* L'heure de Gatien — l'horloge à aiguilles, dessinée en SVG : affichage, mouvement, aiguilles à tourner au doigt. */
(function (racine) {
  'use strict';
  var L = racine.Logique, NS = 'http://www.w3.org/2000/svg';

  function calme() {
    return !!(racine.matchMedia && racine.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function svg(nom, attrs, parent) {
    var e = document.createElementNS(NS, nom);
    for (var k in attrs) { e.setAttribute(k, attrs[k]); }
    if (parent) { parent.appendChild(e); }
    return e;
  }

  function surCercle(deg, rayon) {
    var a = deg * Math.PI / 180;
    return { x: +(rayon * Math.sin(a)).toFixed(2), y: +(-rayon * Math.cos(a)).toFixed(2) };
  }

  /** La part de gâteau balayée par la grande aiguille depuis le 12. */
  function cheminPart(deg, rayon) {
    if (deg < 0.5) { return ''; }
    if (deg > 359.5) { return 'M0,' + (-rayon) + ' A' + rayon + ',' + rayon + ' 0 1 1 -0.01,' + (-rayon) + ' Z'; }
    var p = surCercle(deg, rayon);
    return 'M0,0 L0,' + (-rayon) + ' A' + rayon + ',' + rayon + ' 0 ' + (deg > 180 ? 1 : 0) + ' 1 ' + p.x + ',' + p.y + ' Z';
  }

  /**
   * Crée une horloge dans `hote`.
   * options : mini (petit format des choix), chiffres ('tous' | 'quatre'), petite / grande (couleurs),
   *           total (minutes depuis midi), minutes (couronne 5, 10, 15…), part (part de gâteau),
   *           surChange(total, aiguille), surLache(total, aiguille).
   */
  function creerHorloge(hote, options) {
    var o = { mini: false, chiffres: 'tous', petite: '#E8384F', grande: '#2B6FF3', total: 0, minutes: false, part: false };
    for (var cle in options) { o[cle] = options[cle]; }
    var total = o.total, mode = null, saisie = null, anim = 0, finAnim = null;

    var dessin = svg('svg', {
      viewBox: '-112 -112 224 224', 'class': 'horloge' + (o.mini ? ' horloge--mini' : ''),
      'aria-hidden': 'true', focusable: 'false'
    });
    dessin.style.setProperty('--h-petite', o.petite);
    dessin.style.setProperty('--h-grande', o.grande);

    svg('circle', { r: 110, 'class': 'h-boitier' }, dessin);
    svg('circle', { r: 96, 'class': 'h-cadran' }, dessin);
    var part = svg('path', { 'class': 'h-part', d: '' }, dessin);

    var traits = svg('g', {}, dessin);
    for (var i = 0; i < 60; i++) {
      var gros = i % 5 === 0;
      if (o.mini && !gros) { continue; }
      svg('line', {
        x1: 0, y1: gros ? -89.5 : -91.5, x2: 0, y2: -94,
        'class': gros ? 'h-trait h-trait--heure' : 'h-trait', transform: 'rotate(' + (i * 6) + ')'
      }, traits);
    }

    var couronne = svg('g', { 'class': 'h-couronne' }, dessin);
    for (var m5 = 1; m5 <= 12; m5++) {
      var pm = surCercle(m5 * 30, 103);
      svg('text', { x: pm.x, y: pm.y, dy: '0.36em', 'class': 'h-minute' }, couronne).textContent = String(m5 * 5);
    }
    couronne.style.display = (o.minutes && !o.mini) ? '' : 'none';

    /* Les chiffres sont près du bord et les aiguilles s'arrêtent avant eux : une aiguille montre son
       chiffre sans jamais le cacher. */
    var halos = {}, rayonChiffres = o.mini ? 73 : 75;
    var groupeChiffres = svg('g', {}, dessin);
    for (var n = 1; n <= 12; n++) {
      var pc = surCercle(n * 30, rayonChiffres);
      halos[n] = svg('circle', { cx: pc.x, cy: pc.y, r: o.mini ? 16 : 15, 'class': 'h-halo' }, groupeChiffres);
      if (o.chiffres === 'quatre' && n % 3 !== 0) {
        svg('circle', { cx: pc.x, cy: pc.y, r: 3.6, 'class': 'h-point' }, groupeChiffres);
      } else {
        svg('text', { x: pc.x, y: pc.y, dy: '0.36em', 'class': 'h-chiffre' }, groupeChiffres).textContent = String(n);
      }
    }

    function aiguille(nom, longueur, queue) {
      var g = svg('g', { 'class': 'h-aiguille h-aiguille--' + nom }, dessin);
      svg('line', { x1: 0, y1: queue, x2: 0, y2: -longueur, 'class': 'h-contour' }, g);
      svg('line', { x1: 0, y1: queue, x2: 0, y2: -longueur, 'class': 'h-couleur' }, g);
      return g;
    }
    /* La petite aiguille est dessinée par-dessus la grande : à midi, quand elles se superposent, on voit
       encore les deux (la grande dépasse au bout). */
    var LONGUE = o.mini ? 55 : 59;
    var aigGrande = aiguille('grande', LONGUE, 12);
    var aigPetite = aiguille('petite', o.mini ? 37 : 41, 9);
    var trotteuse = svg('line', { x1: 0, y1: 18, x2: 0, y2: -66, 'class': 'h-trotteuse' }, dessin);
    trotteuse.style.display = 'none';
    svg('circle', { r: 8.5, 'class': 'h-axe' }, dessin);
    svg('circle', { r: 3, 'class': 'h-axe-point' }, dessin);

    hote.appendChild(dessin);

    function dessiner() {
      var a = L.angles(total);
      aigPetite.setAttribute('transform', 'rotate(' + a.heure.toFixed(2) + ')');
      aigGrande.setAttribute('transform', 'rotate(' + a.minute.toFixed(2) + ')');
      if (o.part) { part.setAttribute('d', cheminPart(a.minute, LONGUE)); }
    }

    function arreterAnimation() {
      if (anim) { cancelAnimationFrame(anim); anim = 0; }
      if (finAnim) { var f = finAnim; finAnim = null; f(); }
    }

    /** Met l'horloge à l'heure, d'un coup. */
    function regler(t) {
      arreterAnimation();
      total = ((t % 720) + 720) % 720;
      dessiner();
    }

    /** Fait tourner les aiguilles jusqu'à l'heure voulue, comme une vraie montre. Rend une promesse. */
    function allerA(cible, reglages) {
      arreterAnimation();
      reglages = reglages || {};
      cible = ((Math.round(cible) % 720) + 720) % 720;
      var depart = ((total % 720) + 720) % 720, delta = cible - depart;
      if (reglages.sens === 'court') { if (delta > 360) { delta -= 720; } else if (delta < -360) { delta += 720; } }
      else if (delta < 0) { delta += 720; }
      var duree = reglages.duree != null ? reglages.duree : Math.min(2400, 600 + Math.abs(delta) * 7);
      if (calme() || duree <= 0 || delta === 0) { total = cible; dessiner(); return Promise.resolve(); }
      return new Promise(function (resoudre) {
        var debut = 0;
        finAnim = resoudre;
        function pas(maintenant) {
          if (!debut) { debut = maintenant; }
          var p = Math.min(1, (maintenant - debut) / duree);
          var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          total = depart + delta * e;
          dessiner();
          if (p < 1) { anim = requestAnimationFrame(pas); }
          else { anim = 0; finAnim = null; total = cible; dessiner(); resoudre(); }
        }
        anim = requestAnimationFrame(pas);
      });
    }

    function position(ev) {
      var r = dessin.getBoundingClientRect(), dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2);
      var deg = Math.atan2(dx, -dy) * 180 / Math.PI;
      return { deg: deg < 0 ? deg + 360 : deg, dist: Math.sqrt(dx * dx + dy * dy) / (r.width / 2 || 1) };
    }

    function bouger(ev) {
      if (!saisie || ev.pointerId !== saisie.id) { return; }
      var p = position(ev), avant = total;
      if (p.dist < 0.1) { return; }
      if (saisie.quelle === 'heure') { total = L.tournerHeures(total, p.deg); }
      else {
        saisie.brut = L.suivreMinutes(saisie.brut, saisie.deg, p.deg);
        saisie.deg = p.deg;
        total = L.aimanter(saisie.brut, mode.pas);
      }
      if (total !== avant) {
        dessiner();
        if (o.surChange) { o.surChange(total, saisie.quelle); }
      }
      if (ev.cancelable) { ev.preventDefault(); }
    }

    function debuter(ev) {
      if (!mode || saisie || (ev.button != null && ev.button > 0)) { return; }
      var p = position(ev);
      if (p.dist > 1.2) { return; }
      arreterAnimation();
      total = L.aimanter(total, 1);
      var quelle = mode.aiguilles === 'heure' ? 'heure' : L.choisirAiguille(total, p.deg, p.dist);
      saisie = { id: ev.pointerId, quelle: quelle, deg: p.deg, brut: L.saisirMinutes(total, p.deg) };
      try { dessin.setPointerCapture(ev.pointerId); } catch (e) { /* pointeur déjà parti */ }
      dessin.classList.add('horloge--tenue');
      (quelle === 'heure' ? aigPetite : aigGrande).classList.add('h-aiguille--tenue');
      bouger(ev);
    }

    function lacher(ev) {
      if (!saisie || ev.pointerId !== saisie.id) { return; }
      var quelle = saisie.quelle;
      saisie = null;
      dessin.classList.remove('horloge--tenue');
      aigPetite.classList.remove('h-aiguille--tenue');
      aigGrande.classList.remove('h-aiguille--tenue');
      if (o.surLache) { o.surLache(total, quelle); }
    }

    dessin.addEventListener('pointerdown', debuter);
    dessin.addEventListener('pointermove', bouger);
    dessin.addEventListener('pointerup', lacher);
    dessin.addEventListener('pointercancel', lacher);

    /** Rend les aiguilles tournables : { pas: 60 | 30 | 15 | 5, aiguilles: 'heure' | 'deux' }, ou null pour figer. */
    function interactif(reglage) {
      mode = reglage || null;
      if (!mode && saisie) { lacher({ pointerId: saisie.id }); }
      dessin.classList.toggle('horloge--tactile', !!mode);
    }

    /** Entoure des chiffres du cadran : { petite: 3, grande: 6 } ; rien pour tout effacer. */
    function surligner(quoi) {
      for (var k = 1; k <= 12; k++) { halos[k].setAttribute('class', 'h-halo'); }
      if (!quoi) { return; }
      if (quoi.grande && halos[quoi.grande]) { halos[quoi.grande].setAttribute('class', 'h-halo h-halo--grande'); }
      if (quoi.petite && halos[quoi.petite]) {
        halos[quoi.petite].setAttribute('class', 'h-halo ' +
          (quoi.petite === quoi.grande ? 'h-halo--deux' : 'h-halo--petite'));
      }
      if (quoi.compte && halos[quoi.compte]) { halos[quoi.compte].setAttribute('class', 'h-halo h-halo--compte'); }
    }

    /** Fait clignoter une aiguille pour la montrer : 'petite' ou 'grande'. */
    function pulser(quelle) {
      var g = quelle === 'petite' ? aigPetite : aigGrande;
      g.classList.remove('h-aiguille--pulse');
      void g.getBoundingClientRect();
      g.classList.add('h-aiguille--pulse');
      setTimeout(function () { g.classList.remove('h-aiguille--pulse'); }, 1900);
    }

    dessiner();

    return {
      element: dessin,
      total: function () { return ((Math.round(total) % 720) + 720) % 720; },
      regler: regler,
      allerA: allerA,
      interactif: interactif,
      surligner: surligner,
      pulser: pulser,
      part: function (oui) { o.part = !!oui; part.setAttribute('d', ''); dessiner(); },
      couronne: function (oui) { couronne.style.display = (oui && !o.mini) ? '' : 'none'; },
      couleurs: function (petite, grande) {
        dessin.style.setProperty('--h-petite', petite);
        dessin.style.setProperty('--h-grande', grande);
      },
      /** La trotteuse des secondes (0 à 59), ou null pour la cacher. Les aiguilles suivent l'heure exacte. */
      heureExacte: function (h, m, s) {
        total = (h % 12) * 60 + m + s / 60;
        trotteuse.style.display = '';
        trotteuse.setAttribute('transform', 'rotate(' + (s * 6) + ')');
        dessiner();
      },
      detruire: function () { arreterAnimation(); if (dessin.parentNode) { dessin.parentNode.removeChild(dessin); } }
    };
  }

  racine.creerHorloge = creerHorloge;
})(window);
