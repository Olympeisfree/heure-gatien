/* L'heure de Gatien — les écrans : la maison, les jeux, la journée, les trésors, le coin des parents. */
(function () {
  'use strict';

  var L = window.Logique, V = window.Voix, creerHorloge = window.creerHorloge;
  var PRENOM = 'Gatien', CLE = 'heureGatien.v1', VERSION = '1.0';
  var scene = document.getElementById('scene');
  var alea = Math.random;

  /* ---------- Ce que l'appli retient : étoiles, niveaux, réglages des parents ---------- */

  function etatNeuf() {
    return {
      v: 1, etoiles: 0, niveau: 1, ouverts: [1],
      reussites: { 1: 0, 2: 0, 3: 0, 4: 0 }, vues: { 1: 0, 2: 0, 3: 0, 4: 0 }, lecons: {},
      reglages: {
        voix: true, lente: true, voixURI: '', prenomOral: 'Gassien', sons: true,
        petite: 'rouge', grande: 'bleue', bracelet: 'bleue', chiffres: 'tous', moinsQuart: 'le', journee: {}
      }
    };
  }

  function compte(x) { return (typeof x === 'number' && isFinite(x) && x > 0) ? Math.floor(x) : 0; }

  /** Relit un état enregistré sans lui faire confiance : tout ce qui manque ou cloche reprend sa valeur neuve. */
  function fusionner(lu) {
    var e = etatNeuf(), n, k;
    if (!lu || typeof lu !== 'object') { return e; }
    e.etoiles = compte(lu.etoiles);
    if (Array.isArray(lu.ouverts)) {
      var ouverts = [1, 2, 3, 4].filter(function (x) { return lu.ouverts.indexOf(x) >= 0; });
      if (ouverts.length) { e.ouverts = ouverts; }
    }
    e.niveau = e.ouverts.indexOf(lu.niveau) >= 0 ? lu.niveau : e.ouverts[0];
    for (n = 1; n <= 4; n++) {
      e.reussites[n] = compte(lu.reussites && lu.reussites[n]);
      e.vues[n] = compte(lu.vues && lu.vues[n]);
      if (lu.lecons && lu.lecons[n]) { e.lecons[n] = true; }
    }
    var r = (lu.reglages && typeof lu.reglages === 'object') ? lu.reglages : {};
    for (k in e.reglages) {
      if (k !== 'journee' && typeof r[k] === typeof e.reglages[k]) { e.reglages[k] = r[k]; }
    }
    if (r.journee && typeof r.journee === 'object') {
      L.JOURNEE.forEach(function (moment) {
        var m = r.journee[moment.id];
        if (m && typeof m === 'object') { e.reglages.journee[moment.id] = { h: m.h, m: m.m, actif: m.actif !== false }; }
      });
    }
    return e;
  }

  function lire() {
    try { return JSON.parse(window.localStorage.getItem(CLE) || 'null'); } catch (e) { return null; }
  }
  function sauver() {
    try { window.localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) { /* sans mémoire, l'appli marche quand même */ }
  }

  var etat = fusionner(lire());

  function appliquerVoix() {
    var r = etat.reglages, oral = (r.prenomOral || '').trim();
    V.regler({
      voix: r.voix, lente: r.lente, voixURI: r.voixURI, sons: r.sons,
      remplacements: (oral && oral !== PRENOM) ? [[PRENOM, oral]] : []
    });
  }

  function optsPhrase() { return { moinsQuart: etat.reglages.moinsQuart === 'belge' ? 'belge' : 'le' }; }
  function teinte(quelle, defaut) { return L.couleur(etat.reglages[quelle], defaut); }
  function nomsCouleurs() {
    return { petite: teinte('petite', 'rouge').nom, grande: teinte('grande', 'bleue').nom, opts: optsPhrase() };
  }
  function laJournee() { return L.journee(etat.reglages.journee); }
  function optionsHorloge(plus) {
    var o = { chiffres: etat.reglages.chiffres, petite: teinte('petite', 'rouge').code, grande: teinte('grande', 'bleue').code };
    for (var k in plus || {}) { o[k] = plus[k]; }
    return o;
  }

  /* ---------- Petits outils ---------- */

  /** Espaces du français à l'écran : jamais de retour à la ligne avant « ? ! : ; », dans les guillemets ni dans « 3 h 30 ». */
  function typo(t) {
    return String(t).replace(/ ([?!:;»])/g, ' $1').replace(/« /g, '« ')
      .replace(/(\d) h\b/g, '$1 h').replace(/\bh (\d)/g, 'h $1');
  }

  function h(balise, attrs) {
    var e = document.createElement(balise), k, i;
    for (k in attrs || {}) {
      var v = attrs[k];
      if (v === false || v == null) { continue; }
      if (k === 'class') { e.className = v; }
      else if (k === 'texte') { e.textContent = typo(v); }
      else { e.setAttribute(k, v === true ? '' : v); }
    }
    function ajouter(c) {
      if (c == null || c === false) { return; }
      if (Array.isArray(c)) { c.forEach(ajouter); return; }
      e.appendChild(typeof c === 'string' ? document.createTextNode(typo(c)) : c);
    }
    for (i = 2; i < arguments.length; i++) { ajouter(arguments[i]); }
    return e;
  }

  /** Transforme un dessin écrit ici même (jamais une donnée venue d'ailleurs) en élément. */
  function dessin(code) {
    var boite = document.createElement('div');
    boite.innerHTML = code;
    return boite.firstChild;
  }

  function attendre(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  function calme() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

  function rejouerAnimation(element, classe) {
    element.classList.remove(classe);
    void element.offsetWidth;
    element.classList.add(classe);
  }

  /* ---------- Dessins ---------- */

  var TRAITS = {
    maison: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>',
    son: '<path d="M4 9.5v5h3.5l5 4v-13l-5 4z"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M18.6 6.4a8 8 0 0 1 0 11.2"/>',
    valider: '<path d="M4.5 12.5l5 5 10-11"/>',
    cadenas: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    jouer: '<path d="M7.5 4.5v15l12-7.5z"/>',
    arret: '<rect x="6" y="6" width="12" height="12" rx="2.5"/>',
    suivant: '<path d="M9 5l7 7-7 7"/>',
    precedent: '<path d="M15 5l-7 7 7 7"/>',
    fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
    part: '<circle cx="12" cy="12" r="8.5"/><path d="M12 12V3.5M12 12l7.4 4.2"/>',
    encore: '<path d="M5.2 13a7 7 0 1 0 1.9-6.1"/><path d="M5 3.8v4.4h4.4"/>'
  };
  function icone(nom, plein) {
    return dessin('<svg viewBox="0 0 24 24" class="icone' + (plein ? ' icone--plein' : '') + '" aria-hidden="true">' + TRAITS[nom] + '</svg>');
  }

  var CHEMIN_ETOILE = 'M12 2.4l2.95 6 6.6.96-4.78 4.65 1.13 6.57L12 17.5l-5.9 3.1 1.13-6.58-4.78-4.65 6.6-.96z';
  function etoile(classe) {
    return dessin('<svg viewBox="0 0 24 24" aria-hidden="true"><path class="etoile' + (classe ? ' ' + classe : '') + '" d="' + CHEMIN_ETOILE + '"/></svg>');
  }

  var OISEAU = '<svg viewBox="0 0 100 100" aria-hidden="true">' +
    '<path class="oiseau-trait" d="M41 90v7M59 90v7M35 97h11M54 97h11"/>' +
    '<path class="oiseau-corps" d="M43 23c-5-11 4-17 8-7 2-11 14-8 9 4"/>' +
    '<ellipse class="oiseau-corps" cx="50" cy="56" rx="34" ry="36"/>' +
    '<ellipse class="oiseau-ventre" cx="50" cy="69" rx="20" ry="19"/>' +
    '<path class="oiseau-aile" d="M17 52c-10 6-9 22 2 27 6-6 8-17 5-26z"/>' +
    '<path class="oiseau-aile" d="M83 52c10 6 9 22-2 27-6-6-8-17-5-26z"/>' +
    '<g class="oiseau-normal"><circle class="oiseau-oeil" cx="38" cy="45" r="9.5"/><circle class="oiseau-oeil" cx="62" cy="45" r="9.5"/>' +
    '<circle class="oiseau-pupille" cx="40" cy="46" r="4.3"/><circle class="oiseau-pupille" cx="60" cy="46" r="4.3"/></g>' +
    '<g class="oiseau-content"><path class="oiseau-trait" d="M30 47q8-10 16 0M54 47q8-10 16 0"/></g>' +
    '<path class="oiseau-bec" d="M43 55h14l-7 10z"/></svg>';

  var PICTOS = {
    explorer: '<circle class="p-cadran" cx="26" cy="29" r="15"/><path class="p-petite" d="M26 29v-8"/><path class="p-grande" d="M26 29l8 5"/>' +
      '<path class="p-trait" d="M8 19A20.5 20.5 0 0 1 41 11"/><path class="p-trait" d="M42 3.5V11h-7.5"/>',
    trouver: '<circle class="p-cadran" cx="14.5" cy="16" r="10.5"/><path class="p-trait" d="M14.5 16V10M14.5 16l4.5 2.5"/>' +
      '<circle class="p-vert" cx="37.5" cy="16" r="10.5"/><path class="p-trait" d="M37.5 16V10M37.5 16h-5"/>' +
      '<circle class="p-cadran" cx="26" cy="38" r="10.5"/><path class="p-trait" d="M26 38v-6M26 38l-4 3.5"/>',
    regler: '<circle class="p-cadran" cx="23" cy="26" r="16"/><path class="p-grande" d="M23 26V14"/><path class="p-petite" d="M23 26l9.5 5"/>' +
      '<circle class="p-trait" cx="37" cy="34" r="9.5"/><circle class="p-plein" cx="37" cy="34" r="4.5"/>',
    lire: '<circle class="p-cadran" cx="22" cy="29" r="16"/><path class="p-petite" d="M22 29l-6-6"/><path class="p-grande" d="M22 29V18"/>' +
      '<circle class="p-soleil" cx="40" cy="13" r="10.5"/><path class="p-trait" d="M36.8 10.6a3.3 3.3 0 1 1 4.6 3c-1 .5-1.4 1.1-1.4 2.2"/><circle class="p-plein" cx="40" cy="19.3" r="1.7"/>',
    journee: '<circle class="p-soleil" cx="17" cy="18" r="9.5"/><path class="p-trait" d="M17 3.5v2.5M5 9.5l1.8 1.8M2.5 21H5"/>' +
      '<path class="p-lune" d="M45 32a11.5 11.5 0 1 1-12.5-12.5A9.5 9.5 0 0 0 45 32z"/>',
    tresors: '<path class="p-soleil" d="M26 5l6.4 13 14.3 2.1-10.4 10.1 2.5 14.3L26 37.7 13.2 44.5l2.5-14.3L5.3 20.1 19.6 18z"/>'
  };
  function picto(nom) { return dessin('<svg viewBox="0 0 52 52" aria-hidden="true">' + PICTOS[nom] + '</svg>'); }

  var MARQUES_QUARTS = '<path class="n-marque" d="M20 6.5v3M33.5 20h-3M20 33.5v-3M6.5 20h3"/>';
  var PICTOS_NIVEAU = {
    1: '<circle class="n-cadran" cx="20" cy="20" r="16"/>' + MARQUES_QUARTS + '<path class="n-grande" d="M20 20V10"/>',
    2: '<circle class="n-cadran" cx="20" cy="20" r="16"/>' + MARQUES_QUARTS + '<path class="n-grande" d="M20 20v10"/>',
    3: '<circle class="n-cadran" cx="20" cy="20" r="16"/>' + MARQUES_QUARTS + '<path class="n-grande" d="M20 20h10"/>',
    4: '<circle class="n-cadran" cx="20" cy="20" r="16"/>' + MARQUES_QUARTS +
      '<path class="n-marque" d="M26.8 8.3l-1.2 2.1M31.7 13.2l-2.1 1.2M31.7 26.8l-2.1-1.2M26.8 31.7l-1.2-2.1M13.2 31.7l1.2-2.1M8.3 26.8l2.1-1.2M8.3 13.2l2.1 1.2M13.2 8.3l1.2 2.1"/>' +
      '<path class="n-grande" d="M20 20l8.6-5"/>',
    ferme: '<rect class="n-verrou" x="10" y="18" width="20" height="15" rx="3.5"/><path class="n-marque" style="stroke-width:3.4" d="M14 18v-4a6 6 0 0 1 12 0v4"/>'
  };
  function pictoNiveau(n) { return dessin('<svg viewBox="0 0 40 40" aria-hidden="true">' + PICTOS_NIVEAU[n] + '</svg>'); }

  /* ---------- Coucou, l'oiseau qui parle ---------- */

  function creerCoucou() {
    var texte = h('span', { 'class': 'coucou__texte' });
    var bulle = h('button', { 'class': 'coucou__bulle', type: 'button' }, texte, h('span', { 'class': 'coucou__son' }, icone('son')));
    var oiseau = h('button', { 'class': 'coucou__oiseau', type: 'button', 'aria-label': 'Coucou répète' }, dessin(OISEAU));
    var element = h('div', { 'class': 'coucou' }, oiseau, bulle);
    var dernier = '', tour = 0, surTouche = null, retourHumeur = 0;

    function dire(t, reglage) {
      var moi = ++tour;
      dernier = t;
      texte.textContent = typo(t);
      if (reglage && reglage.muet) { return Promise.resolve(true); }
      element.classList.add('coucou--parle');
      return V.dire(t).then(function (fini) {
        if (moi === tour) { element.classList.remove('coucou--parle'); }
        return fini;
      });
    }

    function humeur(nom) {
      clearTimeout(retourHumeur);
      element.classList.remove('coucou--content', 'coucou--pense');
      if (!nom) { return; }
      void element.offsetWidth;
      element.classList.add('coucou--' + nom);
      retourHumeur = setTimeout(function () { element.classList.remove('coucou--' + nom); }, 2600);
    }

    function touche() {
      V.son('touche');
      if (surTouche) { surTouche(); } else if (dernier) { dire(dernier); }
    }
    bulle.addEventListener('click', touche);
    oiseau.addEventListener('click', touche);

    return {
      el: element, dire: dire, humeur: humeur,
      /** Remplace ce que fait un toucher sur l'oiseau ou sa bulle (par défaut : répéter). null pour y revenir. */
      surTouche: function (f) { surTouche = f; }
    };
  }

  function creerCompteur() {
    var nombre = h('span', { texte: String(etat.etoiles) });
    var element = h('div', { 'class': 'compteur', role: 'img', 'aria-label': etat.etoiles + ' étoiles' }, etoile(), nombre);
    return {
      el: element,
      maj: function () {
        nombre.textContent = String(etat.etoiles);
        element.setAttribute('aria-label', etat.etoiles + ' étoiles');
        rejouerAnimation(element, 'compteur--saute');
      }
    };
  }

  function boutonMaison() {
    var b = h('button', { 'class': 'touche rond', type: 'button', 'aria-label': 'Retour à la maison' }, icone('maison'));
    b.addEventListener('click', function () { V.son('touche'); maison(); });
    return b;
  }

  function aide(texte) {
    var ancienne = document.querySelector('.bulle-aide');
    if (ancienne) { ancienne.remove(); }
    var bulle = h('div', { 'class': 'bulle-aide', role: 'status', texte: texte });
    document.body.appendChild(bulle);
    setTimeout(function () { bulle.remove(); }, 2200);
  }

  /* ---------- Passer d'un écran à l'autre ---------- */

  var ECRANS = {}, courant = null, nomCourant = '', dansHistorique = false;

  function fermerVoiles() {
    var restes = document.querySelectorAll('.voile, .confettis, .bulle-aide');
    for (var i = 0; i < restes.length; i++) { restes[i].remove(); }
  }

  function montrer(nom, params) {
    if (courant && courant.quitter) { try { courant.quitter(); } catch (e) { /* l'écran quitté ne bloque pas le suivant */ } }
    V.taire();
    fermerVoiles();
    scene.textContent = '';
    params = params || {};
    document.body.className = 'fond-' + (nom === 'jeu' ? params.type : nom);
    nomCourant = nom;
    courant = ECRANS[nom](params) || {};
    scene.scrollTop = 0;
  }

  /** Depuis la maison vers un écran : le bouton Retour du téléphone ramène à la maison au lieu de fermer l'appli. */
  function aller(nom, params) {
    if (nomCourant === 'accueil' && nom !== 'accueil' && !dansHistorique) {
      try { window.history.pushState({ ecran: nom }, ''); dansHistorique = true; } catch (e) { dansHistorique = false; }
    }
    montrer(nom, params);
  }

  function maison() {
    var revenir = dansHistorique;
    dansHistorique = false;
    montrer('accueil');
    if (revenir) { try { window.history.back(); } catch (e) { /* pas d'historique : on est déjà à la maison */ } }
  }

  window.addEventListener('popstate', function () {
    dansHistorique = false;
    var parents = document.querySelector('.parents');
    if (parents) { parents.remove(); }
    if (nomCourant !== 'accueil') { montrer('accueil'); }
  });

  /* ---------- La maison : la montre de Gatien, à l'heure ---------- */

  ECRANS.accueil = function () {
    var coucou = creerCoucou(), compteur = creerCompteur();
    var bonjour = 'Coucou ' + PRENOM + " ! Touche ta montre : je te dis l'heure.";

    var cadran = h('span', { 'class': 'montre__cadran' });
    var montre = h('button', { 'class': 'montre', type: 'button', 'aria-label': "Ma montre : écouter l'heure qu'il est" }, cadran);
    montre.style.setProperty('--bracelet', teinte('bracelet', 'bleue').code);
    var horloge = creerHorloge(cadran, optionsHorloge());
    function battre() {
      var d = new Date();
      horloge.heureExacte(d.getHours(), d.getMinutes(), d.getSeconds());
    }
    battre();
    var battement = setInterval(battre, 1000);
    montre.addEventListener('click', function () {
      var d = new Date();
      V.son('touche');
      coucou.dire('Il est ' + L.phraseMaintenant(d.getHours(), d.getMinutes(), optsPhrase()) + '.');
    });

    coucou.dire(bonjour, { muet: true });
    // Phrases de la maison : courtes, pour que la bulle garde trois lignes et que tout tienne à l'écran.
    coucou.surTouche(function () { coucou.dire('Touche ta montre, ou choisis un jeu !'); });

    var niveaux = h('div', { 'class': 'niveaux', role: 'group', 'aria-label': 'Les niveaux' });
    function dessinerNiveaux() {
      niveaux.textContent = '';
      L.NIVEAUX.forEach(function (n) {
        var ouvert = etat.ouverts.indexOf(n.id) >= 0, choisi = n.id === etat.niveau;
        var b = h('button', {
          'class': 'touche niveau' + (choisi ? ' niveau--choisi' : '') + (ouvert ? '' : ' niveau--ferme'), type: 'button',
          'aria-pressed': choisi ? 'true' : 'false', 'aria-label': 'Niveau ' + n.id + ' : ' + n.nom + (ouvert ? '' : ', fermé')
        }, pictoNiveau(ouvert ? n.id : 'ferme'), h('span', { texte: n.court }));
        b.addEventListener('click', function () {
          if (!ouvert) {
            V.son('non');
            coucou.humeur('pense');
            coucou.dire("Pas encore ! Gagne d'abord des étoiles.");
            return;
          }
          etat.niveau = n.id;
          sauver();
          V.son('touche');
          dessinerNiveaux();
          coucou.dire('Niveau ' + L.nombre(n.id) + ' : ' + n.nom.toLowerCase() + '.');
        });
        niveaux.appendChild(b);
      });
    }
    dessinerNiveaux();

    function tuile(nom, libelle, action) {
      var b = h('button', { 'class': 'touche jeu-tuile jeu-tuile--' + nom, type: 'button' }, picto(nom), h('span', { texte: libelle }));
      b.addEventListener('click', function () { V.son('touche'); action(); });
      return b;
    }
    var jeux = h('nav', { 'class': 'jeux', 'aria-label': 'Les jeux' },
      tuile('explorer', "J'explore", function () { aller('explorer'); }),
      tuile('trouver', "Trouve l'horloge", function () { aller('jeu', { type: 'trouver' }); }),
      tuile('regler', 'Mets les aiguilles', function () { aller('jeu', { type: 'regler' }); }),
      tuile('lire', 'Quelle heure ?', function () { aller('jeu', { type: 'lire' }); }),
      tuile('journee', 'Ma journée', function () { aller('journee'); }),
      tuile('tresors', 'Mes trésors', function () { aller('tresors'); }));

    scene.appendChild(h('div', { 'class': 'ecran ecran--accueil' },
      h('header', { 'class': 'entete' },
        h('h1', { 'class': 'entete__titre', texte: "L'heure de " + PRENOM }), compteur.el, boutonParents()),
      coucou.el, montre, niveaux, jeux));

    return { quitter: function () { clearInterval(battement); } };
  };

  /* ---------- Les trois jeux : trouver, régler, lire ---------- */

  ECRANS.jeu = function (p) {
    var type = p.type, niveau = etat.niveau, questions = L.manche(type, niveau, alea);
    var no = -1, q = null, essais = 0, gagnees = 0, verrou = true, vivant = true, minuteries = [];
    var horloge = null, hoteHorloge = null, boutons = [], choisi = -1;
    var coucou = creerCoucou(), compteur = creerCompteur();

    var pastilles = questions.map(function () { return h('span', { 'class': 'pastille' }, etoile()); });
    var zone = h('div', { 'class': 'zone zone--' + type });
    var valider = type === 'trouver' ? null :
      h('button', { 'class': 'touche valider', type: 'button', disabled: true }, icone('valider'), h('span', { texte: "C'est bon !" }));
    if (valider) { valider.addEventListener('click', surValider); }

    scene.appendChild(h('div', { 'class': type === 'trouver' ? 'ecran' : 'ecran ecran--cote' },
      h('header', { 'class': 'entete' }, boutonMaison(), h('div', { 'class': 'pastilles', 'aria-hidden': 'true' }, pastilles), compteur.el),
      coucou.el, zone, valider));

    function plusTard(f, ms) { minuteries.push(setTimeout(function () { if (vivant) { f(); } }, ms)); }
    function marquer(classe) {
      pastilles[no].classList.remove('pastille--courante');
      pastilles[no].classList.add(classe);
    }

    function suivante() {
      no++;
      if (no >= questions.length) { terminer(); return; }
      q = questions[no]; essais = 0; choisi = -1; boutons = []; horloge = null; verrou = false;
      pastilles[no].classList.add('pastille--courante');
      coucou.humeur('');
      zone.textContent = '';
      if (type === 'trouver') { dessinerTrouver(); } else if (type === 'regler') { dessinerRegler(); } else { dessinerLire(); }
      var moment = type === 'lire' ? null : L.momentPour(q, laJournee(), alea);
      coucou.dire(L.consigne(q, { prenom: PRENOM, opts: optsPhrase(), variante: Math.floor(alea() * 3), moment: moment }));
    }

    function reussi() {
      verrou = true;
      var premier = essais === 0;
      etat.vues[niveau]++;
      if (premier) { etat.reussites[niveau]++; etat.etoiles++; gagnees++; }
      sauver();
      marquer(premier ? 'pastille--etoile' : 'pastille--faite');
      V.son(premier ? 'etoile' : 'ok');
      if (premier) { compteur.maj(); }
      coucou.humeur('content');
      // Du premier coup : un bravo tiré au sort. Après une erreur : un « oui » tout simple.
      var bravo = coucou.dire(L.felicitation(q, { prenom: PRENOM, opts: optsPhrase(), variante: premier ? Math.floor(alea() * 7) : 2 }));
      Promise.all([bravo, attendre(1500)]).then(function () { plusTard(suivante, 250); });
    }

    function rate(montre, aider) {
      essais++;
      V.son('non');
      coucou.humeur('pense');
      var texte = L.retour(q, montre, { opts: optsPhrase() });
      if (essais >= 2) {
        texte += ' ' + L.indice(q.h, q.m, nomsCouleurs());
        if (aider) { aider(); }
      }
      coucou.dire(texte);
    }

    /* Écouter, puis toucher la bonne horloge. */
    function dessinerTrouver() {
      var grille = h('div', { 'class': 'choix-horloges choix-horloges--' + q.choix.length });
      q.choix.forEach(function (c, i) {
        var b = h('button', { 'class': 'touche choix-horloge', type: 'button', 'aria-label': 'Horloge ' + (i + 1) });
        creerHorloge(b, optionsHorloge({ mini: true, total: L.versTotal(c.h, c.m) }));
        b.addEventListener('click', function () {
          if (verrou || b.disabled) { return; }
          if (i === q.bonne) {
            b.classList.remove('choix-horloge--indice');
            b.classList.add('choix-horloge--bon');
            reussi();
            return;
          }
          b.disabled = true;
          b.classList.add('choix-horloge--faux');
          rate(c, function () { boutons[q.bonne].classList.add('choix-horloge--indice'); });
        });
        boutons.push(b);
        grille.appendChild(b);
      });
      zone.appendChild(grille);
    }

    /* Écouter, puis tourner les aiguilles et valider. */
    function dessinerRegler() {
      hoteHorloge = h('div', { 'class': 'grande-horloge' });
      horloge = creerHorloge(hoteHorloge, optionsHorloge({
        total: q.depart, minutes: niveau === 4, surChange: function () { V.son('tic'); }
      }));
      horloge.interactif({ pas: L.NIVEAUX[niveau - 1].pas, aiguilles: niveau === 1 ? 'heure' : 'deux' });
      zone.appendChild(hoteHorloge);
      valider.disabled = false;
    }

    /* Regarder l'horloge, écouter les réponses, en choisir une et valider. */
    function dessinerLire() {
      hoteHorloge = h('div', { 'class': 'grande-horloge grande-horloge--lire' });
      horloge = creerHorloge(hoteHorloge, optionsHorloge({ total: q.total, minutes: niveau === 4 }));
      var liste = h('div', { 'class': 'reponses', role: 'group', 'aria-label': 'Les réponses' });
      q.choix.forEach(function (c, i) {
        var b = h('button', { 'class': 'touche reponse', type: 'button', 'aria-pressed': 'false' },
          h('span', { 'class': 'reponse__son' }, icone('son')), h('span', { texte: L.etiquette(c.h, c.m, optsPhrase()) }));
        b.addEventListener('click', function () {
          if (verrou || b.disabled) { return; }
          choisi = i;
          boutons.forEach(function (x, k) {
            x.classList.toggle('reponse--choisie', k === i);
            x.setAttribute('aria-pressed', k === i ? 'true' : 'false');
          });
          valider.disabled = false;
          V.dire(L.majuscule(L.phraseHeure(c.h, c.m, optsPhrase())) + '.');
        });
        boutons.push(b);
        liste.appendChild(b);
      });
      zone.appendChild(hoteHorloge);
      zone.appendChild(liste);
      valider.disabled = true;
    }

    function surValider() {
      if (verrou) { return; }
      if (type === 'lire') {
        if (choisi < 0) { return; }
        var b = boutons[choisi], c = q.choix[choisi];
        if (choisi === q.bonne) { b.classList.add('reponse--bonne'); valider.disabled = true; reussi(); return; }
        b.disabled = true;
        b.classList.remove('reponse--choisie');
        b.classList.add('reponse--fausse');
        b.setAttribute('aria-pressed', 'false');
        choisi = -1;
        valider.disabled = true;
        rate(c, function () { horloge.surligner(L.cibles(q.h, q.m)); });
        return;
      }
      var t = horloge.total();
      if (t === q.total) {
        horloge.interactif(null);
        horloge.surligner(null);
        valider.disabled = true;
        rejouerAnimation(hoteHorloge, 'grande-horloge--bonne');
        reussi();
        return;
      }
      if (essais >= 2) {                       // troisième essai manqué : on montre, sans étoile
        verrou = true;
        valider.disabled = true;
        horloge.interactif(null);
        horloge.surligner(null);
        V.son('non');
        coucou.humeur('pense');
        etat.vues[niveau]++;
        sauver();
        var montre = coucou.dire('Regarde bien : voilà ' + L.phraseHeure(q.h, q.m, optsPhrase()) + '.');
        Promise.all([horloge.allerA(q.total, { sens: 'court' }), montre, attendre(2000)]).then(function () {
          if (!vivant) { return; }
          marquer('pastille--faite');
          plusTard(suivante, 500);
        });
        return;
      }
      rate(L.depuisTotal(t), function () { horloge.surligner(L.cibles(q.h, q.m)); });
    }

    function terminer() {
      verrou = true;
      var avant = L.tresorsGagnes(etat.etoiles - gagnees), apres = L.tresorsGagnes(etat.etoiles);
      var ouvre = L.niveauAOuvrir(etat.reussites, etat.ouverts);
      if (ouvre) { etat.ouverts.push(ouvre); etat.ouverts.sort(); }
      sauver();
      montrerFin({
        gagnees: gagnees, sur: questions.length, ouvre: ouvre,
        tresor: apres > avant ? L.TRESORS[apres - 1] : null,
        rejouer: function () { montrer('jeu', { type: type }); }
      });
    }

    suivante();
    return { quitter: function () { vivant = false; minuteries.forEach(clearTimeout); } };
  };

  /* ---------- La fin d'une manche ---------- */

  function confettis() {
    if (calme()) { return; }
    var toile = h('canvas', { 'class': 'confettis', 'aria-hidden': 'true' });
    document.body.appendChild(toile);
    var ctx = toile.getContext('2d'), largeur = toile.width = window.innerWidth, hauteur = toile.height = window.innerHeight;
    var couleurs = ['#E8384F', '#2B6FF3', '#FFC93C', '#2FCB86', '#FF7A3D', '#CDBDFF'], morceaux = [];
    for (var i = 0; i < 70; i++) {
      morceaux.push({
        x: largeur / 2 + (Math.random() - 0.5) * largeur * 0.5, y: hauteur * 0.36,
        vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 11 - 3, r: 5 + Math.random() * 6,
        c: couleurs[i % couleurs.length], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4
      });
    }
    var debut = 0;
    function pas(t) {
      if (!debut) { debut = t; }
      if (!toile.parentNode) { return; }
      ctx.clearRect(0, 0, largeur, hauteur);
      morceaux.forEach(function (m) {
        m.vy += 0.32; m.x += m.vx; m.y += m.vy; m.a += m.va;
        ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.a);
        ctx.fillStyle = m.c; ctx.fillRect(-m.r, -m.r / 2, m.r * 2, m.r);
        ctx.restore();
      });
      if (t - debut < 2600) { requestAnimationFrame(pas); } else { toile.remove(); }
    }
    requestAnimationFrame(pas);
  }

  /** r : { gagnees, sur, tresor, ouvre, rejouer } pour un jeu ; { titre, texte, rejouer } pour la journée. */
  function montrerFin(r) {
    var jeu = typeof r.gagnees === 'number';
    var titre = r.titre || (r.gagnees > 0 ? 'Bravo ' + PRENOM + ' !' : 'Bien joué ' + PRENOM + ' !');
    var texte = r.texte || L.bilan(r.gagnees, PRENOM);

    var etoiles = null;
    if (jeu) {
      etoiles = h('div', { 'class': 'fin__etoiles', role: 'img', 'aria-label': r.gagnees + ' étoiles sur ' + r.sur });
      for (var i = 0; i < r.sur; i++) {
        var e = etoile(i < r.gagnees ? '' : 'etoile--vide');
        if (i < r.gagnees) {
          e.setAttribute('class', 'etoile-gagnee');
          e.style.animationDelay = (0.15 + i * 0.12) + 's';
        }
        etoiles.appendChild(e);
      }
    }
    var tresor = null;
    if (r.tresor) {
      tresor = h('div', { 'class': 'fin__tresor' }, h('b', { texte: r.tresor.image }), h('span', { texte: 'Nouveau trésor : ' + r.tresor.nom + ' !' }));
      texte += ' Tu as un nouveau trésor : ' + r.tresor.nom + ' !';
    }
    var annonce = null;
    if (r.ouvre) {
      var nom = L.NIVEAUX[r.ouvre - 1].nom.toLowerCase();
      annonce = h('p', { 'class': 'fin__niveau', texte: 'Tu ouvres un nouveau niveau : ' + nom + ' !' });
      texte += ' Et tu ouvres un nouveau niveau : ' + nom + ' !';
    }

    var encore = h('button', { 'class': 'touche' + (r.ouvre ? '' : ' touche--suite'), type: 'button' }, icone('encore'), h('span', { texte: 'Encore' }));
    encore.addEventListener('click', function () { V.son('touche'); r.rejouer(); });
    var retour = h('button', { 'class': 'touche', type: 'button' }, icone('maison'), h('span', { texte: 'Maison' }));
    retour.addEventListener('click', function () { V.son('touche'); maison(); });
    var decouvrir = null;
    if (r.ouvre) {
      decouvrir = h('button', { 'class': 'touche touche--suite', type: 'button' }, icone('jouer', true), h('span', { texte: 'Découvrir' }));
      decouvrir.addEventListener('click', function () {
        V.son('touche');
        etat.niveau = r.ouvre;
        sauver();
        montrer('explorer', { lecon: true });
      });
    }

    var carte = h('div', { 'class': 'fin' }, h('h2', { 'class': 'fin__titre', texte: titre }), etoiles, tresor, annonce,
      h('div', { 'class': 'fin__boutons' }, decouvrir, encore, retour));
    document.body.appendChild(h('div', { 'class': 'voile', role: 'dialog', 'aria-modal': 'true', 'aria-label': titre }, carte));
    V.son(r.tresor ? 'tresor' : 'fanfare');
    if (!jeu || r.gagnees >= 3 || r.tresor || r.ouvre) { confettis(); }
    V.dire(texte);
    (decouvrir || encore).focus({ preventScroll: true });
  }

  /* ---------- J'explore : tourner les aiguilles, écouter l'heure, suivre la leçon ---------- */

  function compter(x) {
    var n = 0;
    function suivant() {
      if (!x.encore() || n >= 12) { return Promise.resolve(); }
      n++;
      x.h.surligner({ compte: n });
      V.son('tic');
      return x.c.dire(L.majuscule(L.nombre(n)) + (n < 12 ? '…' : ' !')).then(function () { return attendre(90); }).then(suivant);
    }
    return suivant();
  }

  function compterMinutes(x) {
    var m = 0;
    function suivant() {
      if (!x.encore() || m >= 30) { return Promise.resolve(); }
      m += 5;
      return x.h.allerA(L.versTotal(3, m), { duree: 600 }).then(function () {
        if (!x.encore()) { return null; }
        x.h.surligner({ grande: m / 5 });
        return x.c.dire(L.majuscule(L.nombre(m)) + (m < 30 ? '…' : ' !'));
      }).then(suivant);
    }
    return suivant();
  }

  /* Chaque leçon : une suite de petits pas, chacun rend une promesse (la voix ou le mouvement fini). */
  var LECONS = {
    1: function (x) {
      var H = x.h, c = x.c, n = x.noms;
      return [
        function () { H.regler(0); return c.dire("Voici l'horloge. Elle a douze chiffres. On compte !"); },
        function () { return compter(x); },
        function () { H.surligner(null); H.pulser('petite'); return c.dire('La petite aiguille ' + n.petite + ' montre les heures.'); },
        function () { H.pulser('grande'); return c.dire('La grande aiguille ' + n.grande + ' montre les minutes.'); },
        function () { H.surligner({ grande: 12 }); return c.dire("Quand la grande aiguille est tout en haut, sur le douze, c'est l'heure pile."); },
        function () { H.surligner(null); return H.allerA(L.versTotal(3, 0)); },
        function () { H.surligner({ petite: 3 }); H.pulser('petite'); return c.dire('Regarde. La petite aiguille est sur le trois. Il est trois heures.'); },
        function () { H.surligner(null); return H.allerA(L.versTotal(7, 0)); },
        function () { H.surligner({ petite: 7 }); H.pulser('petite'); return c.dire('Et là ? Elle est sur le sept. Il est sept heures.'); },
        function () { H.surligner(null); return c.dire('À toi, ' + PRENOM + ' ! Tourne la petite aiguille.'); }
      ];
    },
    2: function (x) {
      var H = x.h, c = x.c, n = x.noms;
      return [
        function () { H.part(true); H.regler(L.versTotal(3, 0)); return c.dire('Il est trois heures. La grande aiguille ' + n.grande + ' est tout en haut.'); },
        function () { return H.allerA(L.versTotal(3, 30), { duree: 2600 }); },
        function () { H.surligner({ grande: 6 }); return c.dire('Elle a fait la moitié du tour. Elle est tout en bas, sur le six. On dit : et demie.'); },
        function () { H.pulser('petite'); return c.dire('La petite aiguille ' + n.petite + ' est entre le trois et le quatre. Il est trois heures et demie.'); },
        function () { H.surligner(null); return H.allerA(L.versTotal(4, 0), { duree: 2200 }); },
        function () { H.surligner({ grande: 12 }); return c.dire('Encore un demi-tour : il est quatre heures pile.'); },
        function () { H.surligner(null); return H.allerA(L.versTotal(4, 30), { duree: 2200 }); },
        function () { H.surligner({ grande: 6 }); return c.dire('Et là ? La grande aiguille est en bas. Il est quatre heures et demie.'); },
        function () { H.surligner(null); return c.dire('À toi, ' + PRENOM + ' ! Tourne les aiguilles.'); }
      ];
    },
    3: function (x) {
      var H = x.h, c = x.c, moins = x.opts.moinsQuart === 'belge' ? 'moins quart' : 'moins le quart';
      return [
        function () { H.part(true); H.regler(L.versTotal(3, 0)); return c.dire('Il est trois heures. Regarde bien la grande aiguille.'); },
        function () { return H.allerA(L.versTotal(3, 15), { duree: 2000 }); },
        function () { H.surligner({ grande: 3 }); return c.dire('Elle a fait un quart du tour, comme une part de gâteau. On dit : et quart. Il est trois heures et quart.'); },
        function () { H.surligner(null); return H.allerA(L.versTotal(3, 30), { duree: 2000 }); },
        function () { H.surligner({ grande: 6 }); return c.dire("Deux quarts, c'est la moitié : trois heures et demie."); },
        function () { H.surligner(null); return H.allerA(L.versTotal(3, 45), { duree: 2000 }); },
        function () { H.surligner({ grande: 9 }); return c.dire('Elle est sur le neuf. Il manque un quart pour arriver à quatre heures. On dit : quatre heures ' + moins + '.'); },
        function () { H.surligner(null); return H.allerA(L.versTotal(4, 0), { duree: 2000 }); },
        function () { H.surligner({ grande: 12 }); return c.dire('Et voilà quatre heures pile !'); },
        function () { H.surligner(null); return c.dire('À toi, ' + PRENOM + ' ! Tourne les aiguilles.'); }
      ];
    },
    4: function (x) {
      var H = x.h, c = x.c;
      function vers(m, chiffre, phrase) {
        return [
          function () { H.surligner(null); return H.allerA(L.versTotal(3, m), { duree: 900 }); },
          function () { H.surligner({ grande: chiffre }); return c.dire(phrase); }
        ];
      }
      return [
        function () { H.regler(L.versTotal(3, 0)); return c.dire('Entre deux chiffres, la grande aiguille avance de cinq minutes. On compte de cinq en cinq !'); },
        function () { return compterMinutes(x); },
        function () { return c.dire('Trente minutes : il est trois heures et demie. Après la demie, on dit : moins.'); }
      ].concat(vers(40, 8, 'Quatre heures moins vingt.'), vers(50, 10, 'Quatre heures moins dix.'), vers(55, 11, 'Quatre heures moins cinq.'), [
        function () { H.surligner(null); return H.allerA(L.versTotal(4, 0), { duree: 900 }); },
        function () { H.surligner({ grande: 12 }); return c.dire('Et voilà quatre heures pile !'); },
        function () { H.surligner(null); return c.dire('À toi, ' + PRENOM + ' ! Tourne les aiguilles.'); }
      ]);
    }
  };

  ECRANS.explorer = function (p) {
    var niveau = etat.niveau, def = L.NIVEAUX[niveau - 1], lecon = null, avecPart = false;
    var coucou = creerCoucou(), compteur = creerCompteur();
    var invite = niveau === 1 ? "Tourne la petite aiguille : je te dis l'heure." : "Tourne les aiguilles : je te dis l'heure.";

    var hote = h('div', { 'class': 'grande-horloge' });
    var horloge = creerHorloge(hote, optionsHorloge({
      total: L.versTotal(3, 0), minutes: niveau === 4,
      surChange: function () { V.son('tic'); },
      surLache: function () { annoncer(); }
    }));
    function annoncer() {
      var c = L.depuisTotal(horloge.total());
      coucou.dire('Il est ' + L.phraseHeure(c.h, c.m, optsPhrase()) + '.');
    }
    function liberer() { horloge.interactif({ pas: def.pas, aiguilles: niveau === 1 ? 'heure' : 'deux' }); }

    var libelleLecon = h('span', { texte: 'La leçon' }), dessinLecon = h('span', {}, icone('jouer', true));
    var bLecon = h('button', { 'class': 'touche', type: 'button' }, dessinLecon, libelleLecon);
    function habillerLecon(enCours) {
      bLecon.classList.toggle('touche--active', enCours);
      libelleLecon.textContent = enCours ? 'Stop' : 'La leçon';
      dessinLecon.textContent = '';
      dessinLecon.appendChild(icone(enCours ? 'arret' : 'jouer', true));
    }

    function arreterLecon() {
      if (lecon) { lecon.ok = false; lecon = null; }
      horloge.surligner(null);
      horloge.part(avecPart);
      coucou.surTouche(null);
      habillerLecon(false);
      liberer();
    }

    function lancerLecon() {
      arreterLecon();
      var jeton = { ok: true }, i = 0;
      lecon = jeton;
      horloge.interactif(null);
      coucou.surTouche(function () {});                       // pendant la leçon, toucher Coucou ne coupe rien
      habillerLecon(true);
      var etapes = LECONS[niveau]({ h: horloge, c: coucou, noms: nomsCouleurs(), opts: optsPhrase(), encore: function () { return jeton.ok; } });
      (function suite() {
        if (!jeton.ok) { return; }
        if (i >= etapes.length) {
          etat.lecons[niveau] = true;
          sauver();
          arreterLecon();
          return;
        }
        Promise.resolve(etapes[i++]()).then(function () { return attendre(260); }).then(suite);
      })();
    }

    bLecon.addEventListener('click', function () {
      V.son('touche');
      if (lecon) { arreterLecon(); V.taire(); coucou.dire(invite, { muet: true }); } else { lancerLecon(); }
    });

    var bEcouter = h('button', { 'class': 'touche', type: 'button' }, icone('son'), h('span', { texte: "L'heure" }));
    bEcouter.addEventListener('click', function () { if (!lecon) { V.son('touche'); annoncer(); } });

    var bPart = null;
    if (niveau >= 2) {
      bPart = h('button', { 'class': 'touche', type: 'button', 'aria-pressed': 'false' }, icone('part'), h('span', { texte: 'La part' }));
      bPart.addEventListener('click', function () {
        V.son('touche');
        avecPart = !avecPart;
        bPart.classList.toggle('touche--active', avecPart);
        bPart.setAttribute('aria-pressed', avecPart ? 'true' : 'false');
        if (!lecon) { horloge.part(avecPart); }
      });
    }

    var titre = h('h1', { 'class': 'entete__titre' }, "J'explore", h('small', { texte: 'Niveau ' + niveau + ' : ' + def.nom.toLowerCase() }));
    scene.appendChild(h('div', { 'class': 'ecran ecran--cote' },
      h('header', { 'class': 'entete' }, boutonMaison(), titre, compteur.el),
      coucou.el, h('div', { 'class': 'zone' }, hote), h('div', { 'class': bPart ? 'barre barre--trois' : 'barre' }, bEcouter, bLecon, bPart)));

    liberer();
    if (p.lecon || !etat.lecons[niveau]) { lancerLecon(); } else { coucou.dire(invite); }

    return { quitter: function () { if (lecon) { lecon.ok = false; lecon = null; } horloge.detruire(); } };
  };

  /* ---------- Ma journée : le ciel tourne avec les aiguilles ---------- */

  ECRANS.journee = function () {
    var moments = laJournee().filter(function (m) { return m.actif; });
    if (!moments.length) { moments = L.journee(); }
    var i = 0;
    var coucou = creerCoucou();

    var astre = h('div', { 'class': 'ciel__astre' }), titre = h('div', { 'class': 'ciel__titre' });
    var image = h('button', { 'class': 'ciel__moment', type: 'button', 'aria-label': 'Écouter encore' });
    var ciel = h('div', { 'class': 'ciel' },
      ['aube', 'jour', 'soir', 'nuit'].map(function (n) { return h('div', { 'class': 'ciel__fond ciel__fond--' + n }); }),
      astre, h('div', { 'class': 'ciel__sol' }), titre, image);

    var hote = h('div', { 'class': 'journee-horloge' });
    var horloge = creerHorloge(hote, optionsHorloge({ total: L.versTotal(moments[0].h, moments[0].m) }));
    var avant = h('button', { 'class': 'touche rond fleche', type: 'button', 'aria-label': 'Le moment d\'avant' }, icone('precedent'));
    var apres = h('button', { 'class': 'touche rond fleche fleche--suite', type: 'button', 'aria-label': 'Le moment suivant' }, icone('suivant'));

    function afficher(sens) {
      var m = moments[i], place = L.astre(m.h, m.m);
      ciel.setAttribute('data-phase', L.phaseDuJour(m.h, m.m));
      astre.style.left = place.x + '%';
      astre.style.top = place.y + '%';
      astre.classList.toggle('ciel__astre--lune', place.lune);
      titre.textContent = m.titre;
      image.textContent = m.image;
      avant.disabled = i === 0;
      apres.textContent = '';
      apres.appendChild(icone(i === moments.length - 1 ? 'valider' : 'suivant'));
      apres.setAttribute('aria-label', i === moments.length - 1 ? 'Finir la journée' : 'Le moment suivant');
      var cible = L.versTotal(m.h, m.m);
      if (sens) { horloge.allerA(cible, { sens: sens, duree: 1500 }); } else { horloge.regler(cible); }
      rejouerAnimation(image, 'ciel__moment--saute');
      coucou.dire(L.recitMoment(m, PRENOM, optsPhrase()));
    }

    avant.addEventListener('click', function () {
      if (i === 0) { return; }
      V.son('touche'); i--; afficher('court');
    });
    apres.addEventListener('click', function () {
      V.son('touche');
      if (i < moments.length - 1) { i++; afficher('avant'); return; }
      montrerFin({
        titre: 'Quelle belle journée !', texte: 'Quelle belle journée, ' + PRENOM + ' ! À demain.',
        rejouer: function () { montrer('journee'); }
      });
    });
    image.addEventListener('click', function () {
      V.son('ok');
      rejouerAnimation(image, 'ciel__moment--saute');
      coucou.dire(L.recitMoment(moments[i], PRENOM, optsPhrase()));
    });

    scene.appendChild(h('div', { 'class': 'ecran ecran--cote' },
      h('header', { 'class': 'entete' }, boutonMaison(), h('h1', { 'class': 'entete__titre', texte: 'La journée de ' + PRENOM })),
      coucou.el, ciel, h('div', { 'class': 'journee-bas' }, avant, hote, apres)));

    afficher(null);
    return { quitter: function () { horloge.detruire(); } };
  };

  /* ---------- Mes trésors ---------- */

  ECRANS.tresors = function () {
    var gagnes = L.tresorsGagnes(etat.etoiles), coucou = creerCoucou(), compteur = creerCompteur();
    var dansLeSac = etat.etoiles % L.ETOILES_PAR_TRESOR, reste = L.ETOILES_PAR_TRESOR - dansLeSac;
    var tout = gagnes >= L.TRESORS.length;
    function manque() { return L.nombre(reste, true) + (reste > 1 ? ' étoiles' : ' étoile'); }

    var prochain = null;
    if (!tout) {
      prochain = h('div', { 'class': 'tresors-prochain' });
      for (var k = 0; k < L.ETOILES_PAR_TRESOR; k++) { prochain.appendChild(etoile(k < dansLeSac ? '' : 'etoile--vide')); }
      prochain.appendChild(h('span', { texte: 'Encore ' + manque() + ' pour le prochain trésor' }));
    }

    var grille = h('div', { 'class': 'tresors' });
    L.TRESORS.forEach(function (t, i) {
      var ouvert = i < gagnes;
      var b = h('button', {
        'class': 'tresor' + (ouvert ? '' : ' tresor--cache'), type: 'button',
        'aria-label': ouvert ? t.nom : 'Trésor caché', texte: ouvert ? t.image : '?'
      });
      b.addEventListener('click', function () {
        if (!ouvert) {
          V.son('non');
          coucou.dire(i === gagnes ? 'Encore ' + manque() + ' pour ce trésor !' : 'Celui-là est encore caché.');
          return;
        }
        V.son('tresor');
        rejouerAnimation(b, 'tresor--saute');
        coucou.dire(L.majuscule(t.nom) + ' !');
      });
      grille.appendChild(b);
    });

    scene.appendChild(h('div', { 'class': 'ecran' },
      h('header', { 'class': 'entete' }, boutonMaison(), h('h1', { 'class': 'entete__titre', texte: 'Les trésors de ' + PRENOM }), compteur.el),
      coucou.el, prochain, grille));

    coucou.dire(tout ? 'Tu as tous les trésors, ' + PRENOM + ' ! Tu es un champion.' :
      gagnes === 0 ? (dansLeSac ? 'Encore ' + manque() : 'Gagne ' + manque()) + ' pour ton premier trésor !' :
        'Tu as ' + L.nombre(gagnes) + (gagnes > 1 ? ' trésors. Touche-les !' : ' trésor. Touche-le !'));
    return {};
  };

  /* ---------- Le coin des parents ---------- */

  var inviteInstallation = null;
  window.addEventListener('beforeinstallprompt', function (ev) { ev.preventDefault(); inviteInstallation = ev; });

  var dansUnCadre = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();
  function installee() {
    return !!((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true);
  }
  function surIPhone() {
    var n = window.navigator;
    return /iPad|iPhone|iPod/.test(n.userAgent) || (n.platform === 'MacIntel' && n.maxTouchPoints > 1);
  }

  function boutonParents() {
    var b = h('button', { 'class': 'touche rond parent-bouton', type: 'button', 'aria-label': 'Coin des parents : appuyer longtemps' }, icone('cadenas'));
    var minuterie = 0;
    function lacher(montrerAide) {
      if (!minuterie) { return; }
      clearTimeout(minuterie);
      minuterie = 0;
      b.classList.remove('parent-bouton--appui');
      if (montrerAide) { aide('Parents : appuyez longtemps'); }
    }
    b.addEventListener('pointerdown', function () {
      b.classList.add('parent-bouton--appui');
      minuterie = setTimeout(function () { lacher(false); ouvrirParents(); }, 1200);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (nom) {
      b.addEventListener(nom, function () { lacher(true); });
    });
    b.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    b.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); ouvrirParents(); } });
    return b;
  }

  function puce(libelle, actif, action) {
    var b = h('button', { 'class': 'puce', type: 'button', 'aria-pressed': actif ? 'true' : 'false', texte: libelle });
    b.addEventListener('click', action);
    return b;
  }

  function ouvrirParents() {
    if (document.querySelector('.parents')) { return; }
    V.taire();
    var r = etat.reglages, idSuivant = 0;
    var voile = h('div', { 'class': 'parents', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Coin des parents' });
    document.body.appendChild(voile);

    function fermer() {
      voile.remove();
      appliquerVoix();
      sauver();
      montrer('accueil');
    }
    function changer(f) { return function () { f(); sauver(); appliquerVoix(); dessiner(); }; }
    function id(prefixe) { return prefixe + '-' + (++idSuivant); }

    function sectionNiveaux() {
      return h('section', {}, h('h3', { texte: 'Les niveaux' }),
        h('p', { texte: PRENOM + " joue au niveau choisi sur la page d'accueil. Un niveau s'ouvre tout seul après " + L.REUSSITES_POUR_OUVRIR + " bonnes réponses du premier coup au niveau d'avant. Vous pouvez aussi les ouvrir ou les fermer ici." }),
        h('div', { 'class': 'rangee' }, L.NIVEAUX.map(function (n) {
          var ouvert = etat.ouverts.indexOf(n.id) >= 0;
          return puce(n.id + ' · ' + n.nom, ouvert, changer(function () {
            if (ouvert && etat.ouverts.length > 1) { etat.ouverts = etat.ouverts.filter(function (x) { return x !== n.id; }); }
            else if (!ouvert) { etat.ouverts.push(n.id); etat.ouverts.sort(); }
            if (etat.ouverts.indexOf(etat.niveau) < 0) { etat.niveau = etat.ouverts[0]; }
          }));
        })));
    }

    function sectionVoix() {
      var moteur = V.moteur(), voix = V.voix();
      var champ = h('input', { 'class': 'champ', type: 'text', id: id('prenom'), value: r.prenomOral, maxlength: '24', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false' });
      champ.addEventListener('change', function () { r.prenomOral = champ.value.trim() || PRENOM; sauver(); appliquerVoix(); });
      var ecouter = h('button', { 'class': 'puce', type: 'button', texte: 'Écouter' });
      ecouter.addEventListener('click', function () {
        r.prenomOral = champ.value.trim() || PRENOM;
        sauver(); appliquerVoix();
        V.dire('Bravo ' + PRENOM + ' ! Il est trois heures et demie.');
      });

      var choix = null;
      if (voix.length > 1) {
        var liste = h('select', { 'class': 'champ', id: id('voix') }, h('option', { value: '', texte: 'Automatique' }),
          voix.map(function (v) { return h('option', { value: v.uri, texte: v.nom + ' (' + v.langue + ')', selected: v.uri === r.voixURI }); }));
        liste.addEventListener('change', function () { r.voixURI = liste.value; sauver(); appliquerVoix(); V.dire('Coucou ' + PRENOM + ' !'); });
        choix = h('div', { 'class': 'rangee' }, h('label', { 'for': liste.id, texte: 'Voix du téléphone' }), liste);
      }

      return h('section', {}, h('h3', { texte: 'La voix et les sons' }),
        h('div', { 'class': 'rangee' },
          puce('Voix', r.voix, changer(function () { r.voix = !r.voix; })),
          puce('Voix lente', r.lente, changer(function () { r.lente = !r.lente; })),
          puce('Sons', r.sons, changer(function () { r.sons = !r.sons; }))),
        h('p', {
          texte: moteur === 'appareil' ? "L'appli parle avec la voix française du téléphone, sans internet." :
            moteur === 'claude' ? "Cet appareil n'a pas de voix française : l'appli parle avec la voix de Claude." :
              V.sansFrancais() ? "Cet appareil n'a pas de voix française : les phrases restent écrites dans la bulle. Pour entendre l'appli, ajoutez le français dans les réglages de synthèse vocale de l'appareil." :
                "Cet appareil n'offre pas de voix : les phrases restent écrites dans la bulle."
        }),
        choix,
        h('div', { 'class': 'rangee' }, h('label', { 'for': champ.id, texte: 'La voix dit le prénom ainsi' }), champ, ecouter),
        h('p', { 'class': 'parents__note', texte: "Écrivez le prénom comme il se prononce si la voix le dit mal. « Gassien » se lit ga-sien ; écrivez « Gatien » pour laisser la voix faire." }),
        h('div', { 'class': 'rangee' },
          puce('« moins le quart »', r.moinsQuart !== 'belge', changer(function () { r.moinsQuart = 'le'; })),
          puce('« moins quart »', r.moinsQuart === 'belge', changer(function () { r.moinsQuart = 'belge'; }))));
    }

    function nuancier(titre, cle, defaut) {
      var actuel = teinte(cle, defaut).id;
      return h('div', { 'class': 'nuancier', role: 'group', 'aria-label': titre }, h('span', { 'class': 'nuancier__titre', texte: titre }),
        h('div', { 'class': 'nuancier__teintes' }, L.COULEURS.map(function (c) {
          var b = h('button', { 'class': 'pastille-couleur', type: 'button', 'aria-pressed': c.id === actuel ? 'true' : 'false', 'aria-label': c.nom });
          b.style.setProperty('--teinte', c.code);
          b.addEventListener('click', changer(function () { r[cle] = c.id; }));
          return b;
        })));
    }

    function sectionMontre() {
      var apercu = h('div', { 'class': 'apercu-montre' });
      creerHorloge(apercu, optionsHorloge({ total: L.versTotal(10, 10) }));
      return h('section', {}, h('h3', { texte: 'Sa montre' }),
        h('p', { texte: 'Donnez aux aiguilles les couleurs de sa vraie montre : ' + PRENOM + ' retrouvera les mêmes à l\'écran, et la voix les nomme (« la petite aiguille ' + teinte('petite', 'rouge').nom + ' »).' }),
        h('div', { 'class': 'rangee' }, apercu,
          h('div', { 'class': 'nuanciers' },
            nuancier('Petite aiguille', 'petite', 'rouge'),
            nuancier('Grande aiguille', 'grande', 'bleue'),
            nuancier('Bracelet', 'bracelet', 'bleue'))),
        h('div', { 'class': 'rangee' },
          puce('Tous les chiffres', r.chiffres !== 'quatre', changer(function () { r.chiffres = 'tous'; })),
          puce('12, 3, 6 et 9 seulement', r.chiffres === 'quatre', changer(function () { r.chiffres = 'quatre'; }))));
    }

    function sectionJournee() {
      var grille = h('div', { 'class': 'moments' });
      L.JOURNEE.forEach(function (base) {
        var m = laJournee().filter(function (x) { return x.id === base.id; })[0];
        function noter(champ, valeur) {
          var actuel = r.journee[base.id] || { h: m.h, m: m.m, actif: m.actif };
          actuel[champ] = valeur;
          r.journee[base.id] = actuel;
        }
        var heures = h('select', { 'class': 'champ', 'aria-label': m.titre + ' : heure' },
          Array.apply(null, { length: 24 }).map(function (_, k) { return h('option', { value: String(k), texte: k + ' h', selected: k === m.h }); }));
        var minutes = h('select', { 'class': 'champ', 'aria-label': m.titre + ' : minutes' },
          [0, 15, 30, 45].map(function (k) { return h('option', { value: String(k), texte: k === 0 ? '00' : String(k), selected: k === m.m }); }));
        heures.addEventListener('change', function () { noter('h', Number(heures.value)); sauver(); });
        minutes.addEventListener('change', function () { noter('m', Number(minutes.value)); sauver(); });
        grille.appendChild(h('span', { 'class': 'moments__image', 'aria-hidden': 'true', texte: m.image }));
        grille.appendChild(h('span', { 'class': 'moments__nom', texte: m.titre }));
        grille.appendChild(h('span', { 'class': 'rangee' }, heures, minutes));
        grille.appendChild(puce(m.actif ? 'Oui' : 'Non', m.actif, changer(function () { noter('actif', !m.actif); })));
      });
      return h('section', {}, h('h3', { texte: 'Sa journée' }),
        h('p', { texte: 'Les heures de ' + PRENOM + '. Elles servent dans « Ma journée » et dans les consignes des jeux (« À huit heures du soir, tu vas au lit »).' }),
        grille);
    }

    function sectionInstaller() {
      if (dansUnCadre || installee()) { return null; }
      var contenu;
      if (inviteInstallation) {
        var b = h('button', { 'class': 'puce', type: 'button', texte: "Installer l'appli sur ce téléphone" });
        b.addEventListener('click', function () {
          var invite = inviteInstallation;
          inviteInstallation = null;
          try { invite.prompt(); } catch (e) { aide("L'installation n'a pas pu démarrer"); }
        });
        contenu = h('div', { 'class': 'rangee' }, b);
      } else if (surIPhone()) {
        contenu = h('ol', {}, h('li', { texte: 'Ouvrez cette page dans Safari.' }),
          h('li', { texte: 'Touchez le bouton Partager (le carré avec une flèche).' }),
          h('li', { texte: "Choisissez « Sur l'écran d'accueil », puis « Ajouter »." }));
      } else {
        contenu = h('ol', {}, h('li', { texte: 'Ouvrez le menu du navigateur (les trois points).' }),
          h('li', { texte: "Choisissez « Installer l'application » ou « Ajouter à l'écran d'accueil »." }));
      }
      return h('section', {}, h('h3', { texte: "Mettre l'appli sur l'écran d'accueil" }),
        h('p', { texte: "Une fois installée, l'appli s'ouvre en plein écran comme les autres et marche sans internet." }), contenu);
    }

    function sectionProgres() {
      var lignes = h('div', { 'class': 'progres' },
        h('span', { texte: 'Étoiles' }), h('span', { texte: String(etat.etoiles) }),
        h('span', { texte: 'Trésors' }), h('span', { texte: L.tresorsGagnes(etat.etoiles) + ' sur ' + L.TRESORS.length }));
      L.NIVEAUX.forEach(function (n) {
        lignes.appendChild(h('span', { texte: n.id + ' · ' + n.nom }));
        lignes.appendChild(h('span', { texte: etat.reussites[n.id] + ' du premier coup sur ' + etat.vues[n.id] + ' questions' }));
      });
      var zero = h('button', { 'class': 'puce danger', type: 'button', texte: 'Tout remettre à zéro' });
      var confirmer = h('div', { 'class': 'rangee' }, zero);
      zero.addEventListener('click', function () {
        var oui = h('button', { 'class': 'puce danger', type: 'button', texte: 'Oui, effacer les étoiles et les trésors' });
        var non = h('button', { 'class': 'puce', type: 'button', texte: 'Non, garder' });
        oui.addEventListener('click', function () {
          var gardes = etat.reglages;
          etat = etatNeuf();
          etat.reglages = gardes;
          sauver();
          dessiner();
        });
        non.addEventListener('click', dessiner);
        confirmer.textContent = '';
        confirmer.appendChild(oui);
        confirmer.appendChild(non);
        oui.focus();
      });
      return h('section', {}, h('h3', { texte: 'Ses progrès' }), lignes, confirmer);
    }

    function dessiner() {
      var defilement = voile.scrollTop;
      r = etat.reglages;
      idSuivant = 0;
      voile.textContent = '';
      var bFermer = h('button', { 'class': 'touche rond', type: 'button', 'aria-label': 'Fermer le coin des parents' }, icone('fermer'));
      bFermer.addEventListener('click', fermer);
      voile.appendChild(h('div', { 'class': 'parents__page' },
        h('div', { 'class': 'parents__tete' }, h('h2', { texte: 'Le coin des parents' }), h('claude-share', {}), bFermer),
        sectionNiveaux(), sectionVoix(), sectionMontre(), sectionJournee(), sectionInstaller(), sectionProgres(),
        h('p', { 'class': 'parents__note', texte: "L'heure de " + PRENOM + ', version ' + VERSION + ". Les étoiles et les réglages restent sur cet appareil ; rien n'est envoyé ailleurs." })));
      voile.scrollTop = defilement;
    }

    V.quandChange(function () { if (voile.isConnected && document.activeElement && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'SELECT') { dessiner(); } });
    dessiner();
    voile.querySelector('button').focus({ preventScroll: true });
  }

  /* ---------- Départ ---------- */

  window.addEventListener('click', function () { V.debloquer(); });
  window.addEventListener('keydown', function (ev) {
    V.debloquer();
    if (ev.key === 'Escape' && nomCourant !== 'accueil' && !document.querySelector('.parents')) { maison(); }
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { V.taire(); } });

  function demarrer(repris) {
    if (repris && repris.etat) { etat = fusionner(repris.etat); }
    appliquerVoix();
    montrer('accueil');
  }

  /* Dans une page Claude : garder la partie quand la page est republiée. Ailleurs, `claude` n'existe pas. */
  var chaud = window.claude && window.claude.hot;
  try { if (chaud && chaud.snapshot) { chaud.snapshot(function () { return { etat: etat }; }); } } catch (e) { /* facultatif */ }
  if (chaud && chaud.ready) { chaud.ready(demarrer); } else { demarrer((chaud && chaud.data) || {}); }

  /* Hors ligne : le service worker garde l'appli sur le téléphone (pas dans une page Claude, pas en local). */
  var enLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
  if ('serviceWorker' in window.navigator && !dansUnCadre && (window.location.protocol === 'https:' || (enLocal && /[?&]sw=1/.test(window.location.search)))) {
    window.addEventListener('load', function () { window.navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
