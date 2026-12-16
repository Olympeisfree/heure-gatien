/* L'heure de Gatien — logique pure : nombres, phrases de l'heure, aiguilles, questions.
   Sans écran : chargé par la page (window.Logique) et par les tests Node (module.exports). */
(function (racine, fabrique) {
  if (typeof module === 'object' && module.exports) { module.exports = fabrique(); }
  else { racine.Logique = fabrique(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- Nombres et heures en toutes lettres ---------- */

  var UNITES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix',
    'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
  var DIZAINES = { 20: 'vingt', 30: 'trente', 40: 'quarante', 50: 'cinquante' };

  /** Nombre de 0 à 59 en lettres ; au féminin pour compter des minutes (« vingt et une »). */
  function nombre(n, feminin) {
    n = Math.round(n);
    if (n < 0 || n > 59) { throw new RangeError('nombre hors de 0 à 59 : ' + n); }
    if (n < 20) { return (n === 1 && feminin) ? 'une' : UNITES[n]; }
    var dizaine = Math.floor(n / 10) * 10, unite = n % 10;
    if (unite === 0) { return DIZAINES[dizaine]; }
    if (unite === 1) { return DIZAINES[dizaine] + ' et ' + (feminin ? 'une' : 'un'); }
    return DIZAINES[dizaine] + '-' + UNITES[unite];
  }

  function modulo(x, n) { return ((x % n) + n) % n; }

  /** Ramène une heure quelconque au chiffre du cadran, de 1 à 12. */
  function heure12(h) { var x = modulo(Math.floor(h), 12); return x === 0 ? 12 : x; }

  /** « trois heures », « une heure », « midi » (ou « minuit », « douze heures » selon opts.douze). */
  function nomHeure(h, opts) {
    h = heure12(h);
    if (h === 12) {
      var douze = opts && opts.douze;
      return douze === 'douze' ? 'douze heures' : douze === 'minuit' ? 'minuit' : 'midi';
    }
    return h === 1 ? 'une heure' : UNITES[h] + ' heures';
  }

  function moinsLeQuart(opts) { return (opts && opts.moinsQuart === 'belge') ? 'moins quart' : 'moins le quart'; }

  /** L'heure comme on la dit : « trois heures et demie », « quatre heures moins le quart », « trois heures dix ». */
  function phraseHeure(h, m, opts) {
    h = heure12(h); m = modulo(Math.round(m), 60);
    var ici = nomHeure(h, opts), apres = nomHeure(h + 1, opts);
    if (m === 0) { return ici; }
    if (m === 15) { return ici + ' et quart'; }
    if (m === 30) { return ici + ((ici === 'midi' || ici === 'minuit') ? ' et demi' : ' et demie'); }
    if (m === 45) { return apres + ' ' + moinsLeQuart(opts); }
    if (m > 30 && m % 5 === 0) { return apres + ' moins ' + nombre(60 - m); }
    return ici + ' ' + nombre(m, true);
  }

  /** L'heure qu'il est vraiment (0 à 23 h), dite comme sur la montre : midi ou minuit selon le moment. */
  function phraseMaintenant(h24, m, opts) {
    h24 = modulo(Math.floor(h24), 24);
    var nommee = (m > 30 && m % 5 === 0) ? (h24 + 1) % 24 : h24;
    var o = { moinsQuart: opts && opts.moinsQuart, douze: nommee === 0 ? 'minuit' : 'midi' };
    return phraseHeure(h24, m, o);
  }

  /** Étiquette courte d'un bouton : « 3 h », « 3 h et demie », « 4 h moins le quart », « 3 h 20 ». */
  function etiquette(h, m, opts) {
    h = heure12(h); m = modulo(Math.round(m), 60);
    function court(x) { x = heure12(x); return x === 12 ? 'midi' : x + ' h'; }
    if (m === 0) { return h === 12 ? 'midi (12 h)' : court(h); }
    if (m === 15) { return court(h) + ' et quart'; }
    if (m === 30) { return court(h) + (h === 12 ? ' et demi' : ' et demie'); }
    if (m === 45) { return court(h + 1) + ' ' + moinsLeQuart(opts); }
    if (m > 30 && m % 5 === 0) { return court(h + 1) + ' moins ' + (60 - m); }
    return court(h) + ' ' + (m < 10 ? '0' + m : m);
  }

  function majuscule(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  /* ---------- Le cadran : minutes depuis midi (0 à 719) et angles des aiguilles ---------- */

  function versTotal(h, m) { return (heure12(h) % 12) * 60 + modulo(Math.round(m), 60); }

  function depuisTotal(t) {
    t = modulo(Math.round(t), 720);
    return { h: heure12(Math.floor(t / 60)), m: t % 60 };
  }

  /** Angles en degrés depuis le 12, dans le sens des aiguilles. */
  function angles(t) { return { heure: modulo(t * 0.5, 360), minute: modulo(t, 60) * 6 }; }

  function ecartAngle(a, b) { var d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; }

  /** Doigt sur la petite aiguille : l'heure change, les minutes restent. */
  function tournerHeures(t, deg) {
    var m = modulo(Math.round(t), 60);
    return modulo(Math.round((deg - m * 0.5) / 30), 12) * 60 + m;
  }

  /** Doigt posé sur la grande aiguille : total continu le plus proche de l'endroit touché. */
  function saisirMinutes(t, deg) {
    var d = deg / 6 - modulo(t, 60);
    if (d > 30) { d -= 60; } else if (d <= -30) { d += 60; }
    return t + d;
  }

  /** La grande aiguille suit le doigt et entraîne la petite, comme sur une vraie montre. */
  function suivreMinutes(brut, degAvant, deg) {
    var d = (deg - degAvant) / 6;
    if (d > 30) { d -= 60; } else if (d < -30) { d += 60; }
    return brut + d;
  }

  /** Cran le plus proche (pas de 5, 15, 30 ou 60 minutes). */
  function aimanter(brut, pas) { return modulo(Math.round(brut / pas) * pas, 720); }

  /** Quelle aiguille le doigt attrape : la plus proche ; quand elles se superposent ou sont loin toutes
      les deux, le centre du cadran prend la petite et le reste la grande (distance : 0 au centre, 1 au bord ;
      la petite aiguille finit vers 0,37, la grande vers 0,53). */
  function choisirAiguille(t, deg, distance) {
    var a = angles(t), dH = ecartAngle(deg, a.heure), dM = ecartAngle(deg, a.minute);
    if (Math.abs(dH - dM) < 14 || (dH > 38 && dM > 38)) { return distance < 0.45 ? 'heure' : 'minute'; }
    return dH < dM ? 'heure' : 'minute';
  }

  /* ---------- Niveaux, questions, pièges ---------- */

  var NIVEAUX = [
    { id: 1, nom: 'Les heures', court: 'pile', pas: 60 },
    { id: 2, nom: 'Et demie', court: 'et demie', pas: 30 },
    { id: 3, nom: 'Les quarts', court: 'les quarts', pas: 15 },
    { id: 4, nom: 'Les minutes', court: 'minutes', pas: 5 }
  ];
  var QUESTIONS_PAR_MANCHE = 5, ETOILES_PAR_TRESOR = 5, REUSSITES_POUR_OUVRIR = 12;

  function niveauValide(n) { n = Math.round(n); return n >= 1 && n <= NIVEAUX.length ? n : 1; }

  function minutesDuNiveau(niveau) {
    var pas = NIVEAUX[niveauValide(niveau) - 1].pas, liste = [];
    for (var m = 0; m < 60; m += pas) { liste.push(m); }
    return liste;
  }

  /** Générateur aléatoire à graine (mulberry32), pour des tests reproductibles. */
  function aleaGraine(graine) {
    var a = graine >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function entier(alea, n) { return Math.min(n - 1, Math.floor(alea() * n)); }

  function melanger(liste, alea) {
    var a = liste.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = entier(alea, i + 1), x = a[i]; a[i] = a[j]; a[j] = x;
    }
    return a;
  }

  /** Minutes d'une question : surtout la nouveauté du niveau, un peu de révision. */
  function tirerMinute(niveau, alea) {
    var r = alea();
    if (niveau <= 1) { return 0; }
    if (niveau === 2) { return r < 0.75 ? 30 : 0; }
    if (niveau === 3) { return r < 0.4 ? 15 : r < 0.8 ? 45 : r < 0.92 ? 30 : 0; }
    if (r < 0.72) { return [5, 10, 20, 25, 35, 40, 50, 55][entier(alea, 8)]; }
    return [0, 15, 30, 45][entier(alea, 4)];
  }

  function tirerHeure(niveau, alea, eviter) {
    var c = null;
    for (var i = 0; i < 60; i++) {
      c = { h: 1 + entier(alea, 12), m: tirerMinute(niveau, alea) };
      if (!eviter || eviter.indexOf(versTotal(c.h, c.m)) < 0) { return c; }
    }
    return c;
  }

  /** Mauvaises réponses plausibles : l'heure voisine, les pièges du niveau, les aiguilles échangées. */
  function distracteurs(h, m, niveau, combien, alea) {
    niveau = niveauValide(niveau);
    var permis = minutesDuNiveau(niveau), vus = {}, proches = [], autres = [];
    vus[versTotal(h, m)] = true;
    function proposer(liste, hh, mm) {
      mm = modulo(mm, 60);
      if (permis.indexOf(mm) < 0) { return; }
      var t = versTotal(hh, mm);
      if (vus[t]) { return; }
      vus[t] = true;
      liste.push({ h: heure12(hh), m: mm });
    }
    proposer(proches, h + 1, m);
    proposer(proches, h - 1, m);
    if (niveau >= 2) { proposer(autres, h, m === 0 ? 30 : 0); proposer(autres, h + 1, 0); }
    if (niveau >= 3) { proposer(autres, h, 60 - m); proposer(autres, h, m + 15); proposer(autres, h, m - 15); }
    if (niveau >= 4) { proposer(autres, h, m + 5); proposer(autres, h, m - 5); }
    proposer(autres, m === 0 ? 12 : Math.round(m / 5), (heure12(h) % 12) * 5);   // aiguilles échangées
    proposer(autres, h + 6, m);                                                // l'heure d'en face

    var choisis = [];
    proches = melanger(proches, alea);
    if (proches.length) { choisis.push(proches.shift()); }
    var reste = melanger(autres.concat(proches), alea);
    while (choisis.length < combien && reste.length) { choisis.push(reste.shift()); }
    for (var garde = 0; choisis.length < combien && garde < 400; garde++) {
      var c = { h: 1 + entier(alea, 12), m: permis[entier(alea, permis.length)] }, t = versTotal(c.h, c.m);
      if (!vus[t]) { vus[t] = true; choisis.push(c); }
    }
    return choisis.slice(0, combien);
  }

  /** Une question : 'trouver' (écouter, toucher la bonne horloge), 'lire' (regarder, choisir l'heure),
      'regler' (écouter, tourner les aiguilles). */
  function genererQuestion(type, niveau, alea, eviter) {
    niveau = niveauValide(niveau);
    var c = tirerHeure(niveau, alea, eviter);
    var q = { type: type, niveau: niveau, h: c.h, m: c.m, total: versTotal(c.h, c.m) };
    if (type === 'regler') {
      var d = null;
      for (var i = 0; i < 60; i++) {
        d = tirerHeure(niveau, alea);
        if (versTotal(d.h, d.m) !== q.total) { break; }
      }
      q.depart = versTotal(d.h, d.m);
      if (q.depart === q.total) { q.depart = modulo(q.total + 180, 720); }
      return q;
    }
    var nb = (type === 'lire' || niveau <= 2) ? 3 : 4;
    q.choix = melanger(distracteurs(c.h, c.m, niveau, nb - 1, alea).concat([{ h: c.h, m: c.m }]), alea);
    q.bonne = -1;
    for (var k = 0; k < q.choix.length; k++) {
      if (versTotal(q.choix[k].h, q.choix[k].m) === q.total) { q.bonne = k; }
    }
    return q;
  }

  /** Une manche de cinq questions, sans deux fois la même heure. */
  function manche(type, niveau, alea, combien) {
    var questions = [], deja = [];
    for (var i = 0; i < (combien || QUESTIONS_PAR_MANCHE); i++) {
      var q = genererQuestion(type, niveau, alea, deja);
      deja.push(q.total);
      questions.push(q);
    }
    return questions;
  }

  /* ---------- La journée : les moments de l'enfant (mots de Belgique : déjeuner, dîner, souper) ---------- */

  var JOURNEE = [
    { id: 'reveil', h: 7, m: 0, image: '🌅', titre: 'Le réveil', tu: 'tu te réveilles', mot: 'Bonjour {prenom} !' },
    { id: 'dejeuner', h: 7, m: 30, image: '🥣', titre: 'Le déjeuner', tu: 'tu prends ton déjeuner', mot: 'Miam !' },
    { id: 'ecole', h: 8, m: 30, image: '🎒', titre: "L'école", tu: "tu pars à l'école", mot: 'En route !' },
    { id: 'diner', h: 12, m: 0, image: '🍽️', titre: 'Le dîner', tu: 'tu manges ton dîner', mot: 'Bon appétit !' },
    { id: 'gouter', h: 16, m: 0, image: '🍪', titre: 'Le goûter', tu: 'tu prends ton goûter', mot: 'Miam miam !' },
    { id: 'jeu', h: 17, m: 0, image: '🧸', titre: 'On joue', tu: 'tu joues', mot: 'Youpi !' },
    { id: 'bain', h: 18, m: 30, image: '🛁', titre: 'Le bain', tu: 'tu prends ton bain', mot: 'Plouf !' },
    { id: 'souper', h: 19, m: 0, image: '🍝', titre: 'Le souper', tu: 'tu manges ton souper', mot: 'Bon appétit !' },
    { id: 'dodo', h: 20, m: 0, image: '🌙', titre: 'Au lit', tu: 'tu vas au lit', mot: 'Bonne nuit {prenom} !' }
  ];

  /** La journée par défaut, avec les heures choisies par les parents ({ id: {h, m, actif} }), dans l'ordre. */
  function journee(reglages) {
    reglages = reglages || {};
    var liste = JOURNEE.map(function (moment) {
      var r = reglages[moment.id] || {}, copie = {};
      for (var k in moment) { copie[k] = moment[k]; }
      if (typeof r.h === 'number' && r.h >= 0 && r.h <= 23) { copie.h = Math.floor(r.h); }
      if (typeof r.m === 'number' && r.m >= 0 && r.m <= 59) { copie.m = Math.floor(r.m); }
      copie.actif = r.actif !== false;
      return copie;
    });
    return liste.sort(function (a, b) { return (a.h * 60 + a.m) - (b.h * 60 + b.m); });
  }

  function periode(h24) {
    h24 = modulo(Math.floor(h24), 24);
    if (h24 === 0 || h24 === 12) { return ''; }
    if (h24 < 12) { return ' du matin'; }
    return h24 < 18 ? " de l'après-midi" : ' du soir';
  }

  /** « sept heures du matin », « midi », « six heures et demie du soir ». */
  function phraseMomentHeure(moment, opts) {
    var nommee = (moment.m > 30 && moment.m % 5 === 0) ? moment.h + 1 : moment.h;
    var o = { moinsQuart: opts && opts.moinsQuart, douze: modulo(nommee, 24) === 0 ? 'minuit' : 'midi' };
    return phraseHeure(moment.h, moment.m, o) + periode(nommee);
  }

  function recitMoment(moment, prenom, opts) {
    return 'Il est ' + phraseMomentHeure(moment, opts) + '. ' + majuscule(moment.tu) + '. ' +
      moment.mot.replace('{prenom}', prenom);
  }

  /** Un moment de la journée qui tombe à l'heure de la question (une fois sur deux), sinon null. */
  function momentPour(q, liste, alea) {
    var bons = (liste || []).filter(function (moment) {
      return moment.actif !== false && versTotal(moment.h, moment.m) === q.total;
    });
    if (!bons.length || alea() < 0.5) { return null; }
    return bons[entier(alea, bons.length)];
  }

  /** Le ciel de la journée : 'nuit', 'aube', 'jour' ou 'soir'. */
  function phaseDuJour(h24, m) {
    var t = modulo(h24, 24) + (m || 0) / 60;
    if (t < 6 || t >= 19.75) { return 'nuit'; }
    if (t < 8.25) { return 'aube'; }
    return t < 17.5 ? 'jour' : 'soir';
  }

  /** Place du soleil (ou de la lune) dans le ciel, en pourcentages. */
  function astre(h24, m) {
    var t = modulo(h24, 24) + (m || 0) / 60;
    if (phaseDuJour(h24, m) === 'nuit') { return { lune: true, x: 74, y: 22 }; }
    var p = Math.max(0, Math.min(1, (t - 6) / 14));
    return { lune: false, x: Math.round(10 + p * 80), y: Math.round(72 - Math.sin(p * Math.PI) * 52) };
  }

  /* ---------- Ce que dit Coucou ---------- */

  /** La consigne d'une question. o : { prenom, opts, variante, moment }. */
  function consigne(q, o) {
    var p = phraseHeure(q.h, q.m, o.opts), v = o.variante || 0, quand;
    if (q.type === 'trouver') {
      if (o.moment) {
        quand = phraseMomentHeure(o.moment, o.opts);
        return 'À ' + quand + ', ' + o.moment.tu + '. Montre-moi ' + p + ' !';
      }
      return [o.prenom + ', montre-moi ' + p + ' !', 'Où est ' + p + ' ?',
        "Touche l'horloge qui montre " + p + '.'][v % 3];
    }
    if (q.type === 'regler') {
      var quoi = q.niveau === 1 ? 'la petite aiguille' : 'les aiguilles';
      if (o.moment) {
        quand = phraseMomentHeure(o.moment, o.opts);
        return 'À ' + quand + ', ' + o.moment.tu + '. Mets ' + quoi + ' sur ' + p + ' !';
      }
      return [o.prenom + ', mets ' + quoi + ' sur ' + p + '.', 'Tourne ' + quoi + ' : il est ' + p + '.',
        'À toi ! Mets ' + quoi + ' sur ' + p + '.'][v % 3];
    }
    return [o.prenom + ', quelle heure est-il ?', "Regarde bien l'horloge. Quelle heure est-il ?",
      'Il est quelle heure ?'][v % 3];
  }

  /** L'aide : où sont les deux aiguilles. o : { petite: 'rouge', grande: 'bleue', opts }. */
  function indice(h, m, o) {
    h = heure12(h); m = modulo(Math.round(m), 60);
    var P = 'La petite aiguille ' + o.petite, G = 'La grande aiguille ' + o.grande, apres = heure12(h + 1);
    if (m === 0) { return G + ' est tout en haut, sur le douze. ' + P + ' montre le ' + nombre(h) + '.'; }
    if (m === 30) {
      return G + " est tout en bas, sur le six : c'est et demie. " + P + ' est entre le ' + nombre(h) +
        ' et le ' + nombre(apres) + '.';
    }
    if (m === 15) { return G + " est sur le trois : c'est et quart. " + P + ' vient de passer le ' + nombre(h) + '.'; }
    if (m === 45) {
      return G + " est sur le neuf : c'est " + moinsLeQuart(o.opts) + '. ' + P + ' arrive bientôt sur le ' +
        nombre(apres) + '.';
    }
    if (m % 5 !== 0) { return G + ' montre les minutes. ' + P + ' a passé le ' + nombre(h) + '.'; }
    if (m < 30) {
      return G + ' est sur le ' + nombre(m / 5) + ' : ça fait ' + nombre(m, true) + ' minutes. ' + P +
        ' a passé le ' + nombre(h) + '.';
    }
    return G + ' est sur le ' + nombre(m / 5) + ' : il manque ' + nombre(60 - m, true) + ' minutes. ' + P +
      ' arrive bientôt sur le ' + nombre(apres) + '.';
  }

  /** Les chiffres du cadran à entourer pour aider : où va chaque aiguille. */
  function cibles(h, m) {
    h = heure12(h); m = modulo(Math.round(m), 60);
    return { petite: m > 30 ? heure12(h + 1) : h, grande: m % 5 === 0 ? (m === 0 ? 12 : m / 5) : 0 };
  }

  /** Après une erreur : dire ce que l'enfant a montré, puis ce qu'on cherche. */
  function retour(q, montre, o) {
    var bon = phraseHeure(q.h, q.m, o.opts), faux = phraseHeure(montre.h, montre.m, o.opts);
    if (q.type === 'trouver') { return "Ça, c'est " + faux + '. Cherche ' + bon + '.'; }
    if (q.type === 'regler') { return 'Là, tu as mis ' + faux + '. Essaie encore : ' + bon + '.'; }
    return "Non, ce n'est pas " + faux + '. Regarde encore.';
  }

  var BRAVOS = ['Bravo {prenom} !', 'Super {prenom} !', "Oui, c'est ça !", 'Génial {prenom} !', 'Exactement !',
    'Trop fort {prenom} !', 'Champion !'];

  function felicitation(q, o) {
    var bravo = BRAVOS[(o.variante || 0) % BRAVOS.length].replace('{prenom}', o.prenom);
    return bravo + ' Il est ' + phraseHeure(q.h, q.m, o.opts) + '.';
  }

  function bilan(etoiles, prenom) {
    if (etoiles <= 0) { return "C'est fini ! Tu as bien cherché, " + prenom + '.'; }
    return 'Bravo ' + prenom + ' ! Tu as gagné ' + nombre(etoiles, true) + (etoiles > 1 ? ' étoiles.' : ' étoile.');
  }

  /* ---------- Récompenses et progression ---------- */

  var TRESORS = [
    ['🦁', 'un lion'], ['🚀', 'une fusée'], ['🦖', 'un dinosaure'], ['🚒', 'un camion de pompiers'],
    ['🐬', 'un dauphin'], ['🚜', 'un tracteur'], ['🦊', 'un renard'], ['🚂', 'une locomotive'],
    ['🐘', 'un éléphant'], ['🏎️', 'une voiture de course'], ['🦉', 'un hibou'], ['🚁', 'un hélicoptère'],
    ['🐢', 'une tortue'], ['⚽', 'un ballon'], ['🦒', 'une girafe'], ['✈️', 'un avion'],
    ['🐙', 'une pieuvre'], ['🏰', 'un château'], ['🐼', 'un panda'], ['🚲', 'un vélo'],
    ['🦈', 'un requin'], ['🌈', 'un arc-en-ciel'], ['🐵', 'un singe'], ['⛵', 'un bateau'],
    ['🐯', 'un tigre'], ['🦕', 'un diplodocus'], ['🐧', 'un manchot'], ['🐉', 'un dragon'],
    ['🦄', 'une licorne'], ['🏆', 'la coupe du champion']
  ].map(function (t) { return { image: t[0], nom: t[1] }; });

  function tresorsGagnes(etoiles) {
    return Math.max(0, Math.min(TRESORS.length, Math.floor(etoiles / ETOILES_PAR_TRESOR)));
  }

  /** Le niveau à ouvrir après assez de réussites du premier coup au niveau le plus haut, sinon 0. */
  function niveauAOuvrir(reussites, ouverts) {
    var haut = Math.max.apply(null, (ouverts && ouverts.length) ? ouverts : [1]);
    if (haut >= NIVEAUX.length) { return 0; }
    return ((reussites && reussites[haut]) || 0) >= REUSSITES_POUR_OUVRIR ? haut + 1 : 0;
  }

  /** Couleurs des aiguilles, accordées au féminin pour « l'aiguille ». */
  var COULEURS = [
    { id: 'rouge', nom: 'rouge', code: '#E8384F' },
    { id: 'bleue', nom: 'bleue', code: '#2B6FF3' },
    { id: 'verte', nom: 'verte', code: '#17A862' },
    { id: 'jaune', nom: 'jaune', code: '#FFC400' },
    { id: 'orange', nom: 'orange', code: '#FF7A1A' },
    { id: 'rose', nom: 'rose', code: '#F0569D' },
    { id: 'violette', nom: 'violette', code: '#8B4FE0' },
    { id: 'noire', nom: 'noire', code: '#1B2559' }
  ];

  function couleur(id, defaut) {
    for (var i = 0; i < COULEURS.length; i++) { if (COULEURS[i].id === id) { return COULEURS[i]; } }
    return defaut ? couleur(defaut) : COULEURS[0];
  }

  return {
    nombre: nombre, heure12: heure12, nomHeure: nomHeure, phraseHeure: phraseHeure,
    phraseMaintenant: phraseMaintenant, etiquette: etiquette, majuscule: majuscule,
    versTotal: versTotal, depuisTotal: depuisTotal, angles: angles, ecartAngle: ecartAngle,
    tournerHeures: tournerHeures, saisirMinutes: saisirMinutes, suivreMinutes: suivreMinutes,
    aimanter: aimanter, choisirAiguille: choisirAiguille,
    NIVEAUX: NIVEAUX, QUESTIONS_PAR_MANCHE: QUESTIONS_PAR_MANCHE, ETOILES_PAR_TRESOR: ETOILES_PAR_TRESOR,
    REUSSITES_POUR_OUVRIR: REUSSITES_POUR_OUVRIR, minutesDuNiveau: minutesDuNiveau, aleaGraine: aleaGraine,
    melanger: melanger, tirerHeure: tirerHeure, distracteurs: distracteurs, genererQuestion: genererQuestion,
    manche: manche,
    JOURNEE: JOURNEE, journee: journee, periode: periode, phraseMomentHeure: phraseMomentHeure,
    recitMoment: recitMoment, momentPour: momentPour, phaseDuJour: phaseDuJour, astre: astre,
    consigne: consigne, indice: indice, cibles: cibles, retour: retour, felicitation: felicitation, bilan: bilan,
    TRESORS: TRESORS, tresorsGagnes: tresorsGagnes, niveauAOuvrir: niveauAOuvrir,
    COULEURS: COULEURS, couleur: couleur
  };
});
