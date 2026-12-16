/* L'heure de Gatien — la voix et les sons.
   La voix est celle du téléphone (synthèse vocale en français, sans réseau). Dans une page Claude sans voix
   française, celle de Claude prend le relais. Les sons sont fabriqués par le navigateur : aucun fichier. */
(function (racine) {
  'use strict';

  var synthese = null;
  try { synthese = racine.speechSynthesis || null; } catch (e) { synthese = null; }

  var reglages = { voix: true, lente: true, voixURI: '', sons: true, remplacements: [] };
  var voixFrancaises = [], toutesChargees = false, jeton = 0, enCours = null, minuterie = 0, finCourante = null;
  var claude = null, debloquee = false, aParle = false, ecouteurs = [];

  /* Essais sur le PC : sur le serveur d'essai (localhost), tout se tait, la voix comme les sons, pour que
     les tests automatiques ne fassent aucun bruit (demandé le 16/12). « ?son » au bout de l'adresse fait
     entendre quand même. Sur un téléphone ou dans une page Claude, rien ne change : la page publiée sonne,
     donc un essai automatique sur ce PC n'y déclenche ni son ni phrase (tests : tests/voix.test.js). */
  var muet = false;
  try {
    muet = /^(localhost|.+\.localhost|127\.0\.0\.1|\[::1\])$/.test(racine.location.hostname) &&
      !/[?&]son(=|&|$)/.test(racine.location.search);
    if (muet && racine.console) {
      racine.console.info("L'heure de Gatien : essai sur localhost, voix et sons coupés (?son pour entendre).");
    }
  } catch (e) { muet = false; }

  /* ---------- Les voix de l'appareil ---------- */

  function lireVoix() {
    if (!synthese) { return; }
    var liste = [];
    try { liste = synthese.getVoices() || []; } catch (e) { liste = []; }
    toutesChargees = liste.length > 0;
    voixFrancaises = liste.filter(function (v) { return /^fr([-_]|$)/i.test(v.lang || ''); });
    ecouteurs.forEach(function (f) { try { f(); } catch (e) { /* écouteur fautif ignoré */ } });
  }
  if (synthese) {
    lireVoix();
    try {
      if (synthese.addEventListener) { synthese.addEventListener('voiceschanged', lireVoix); }
      else { synthese.onvoiceschanged = lireVoix; }
    } catch (e) { /* pas d'événement : la liste lue au départ suffit */ }
  }

  /* La voix de Claude, seulement dans une page Claude qui l'offre. */
  try {
    if (racine.claude && typeof racine.claude.use === 'function') {
      racine.claude.use('tts').then(function (t) {
        claude = t || null;
        ecouteurs.forEach(function (f) { try { f(); } catch (e) { /* ignoré */ } });
      }, function () { claude = null; });
    }
  } catch (e) { claude = null; }

  /** Vrai quand l'appareil a des voix mais aucune en français : mieux vaut se taire que lire avec un accent. */
  function sansFrancais() { return !!synthese && toutesChargees && voixFrancaises.length === 0; }

  /** 'appareil', 'claude' ou 'aucune'. L'appareil d'abord : immédiat et sans réseau. */
  function moteur() {
    if (synthese && !sansFrancais()) { return 'appareil'; }
    return claude ? 'claude' : 'aucune';
  }

  function voixChoisie() {
    if (!reglages.voixURI) { return null; }
    for (var i = 0; i < voixFrancaises.length; i++) {
      if (voixFrancaises[i].voiceURI === reglages.voixURI || voixFrancaises[i].name === reglages.voixURI) {
        return voixFrancaises[i];
      }
    }
    return null;
  }

  function oral(texte) {
    var t = String(texte);
    reglages.remplacements.forEach(function (r) { t = t.split(r[0]).join(r[1]); });
    return t.replace(/\s+/g, ' ').trim();
  }

  function dureeLecture(texte) { return Math.min(9000, 700 + texte.length * 62); }

  function finir(valeur) {
    if (minuterie) { clearTimeout(minuterie); minuterie = 0; }
    var f = finCourante;
    finCourante = null; enCours = null;
    if (f) { f(valeur); }
  }

  /** Arrête la voix tout de suite. */
  function taire() {
    jeton++;
    try { if (synthese) { synthese.cancel(); } } catch (e) { /* rien à arrêter */ }
    try { if (claude) { claude.stop(); } } catch (e) { /* rien à arrêter */ }
    finir(false);
  }

  /**
   * Dit une phrase. Une nouvelle phrase coupe la précédente. La promesse se résout quand la phrase est
   * finie (true) ou coupée (false) ; sans voix, après le temps de la lire à l'écran.
   */
  function dire(texte) {
    var occupee = false;
    try { occupee = !!(synthese && (synthese.speaking || synthese.pending)); } catch (e) { occupee = false; }
    taire();
    var moi = ++jeton, parle = oral(texte);
    return new Promise(function (resoudre) {
      finCourante = resoudre;
      var m = (reglages.voix && parle) ? moteur() : 'aucune';
      function fin(valeur) { if (moi === jeton && finCourante === resoudre) { finir(valeur); } }

      if (m === 'aucune') { minuterie = setTimeout(function () { fin(true); }, dureeLecture(parle) * 0.75); return; }

      if (m === 'claude') {
        minuterie = setTimeout(function () { fin(true); }, dureeLecture(parle) + 6000);
        try {
          claude.speak(parle, { language: 'fr', rate: reglages.lente ? 0.9 : 1 })
            .then(function () { fin(true); }, function () { fin(false); });
        } catch (e) { fin(false); }
        return;
      }

      var enonce;
      try { enonce = new racine.SpeechSynthesisUtterance(parle); } catch (e) { fin(false); return; }
      var v = voixChoisie();
      if (v) { enonce.voice = v; enonce.lang = v.lang; } else { enonce.lang = 'fr-FR'; }
      enonce.rate = reglages.lente ? 0.88 : 1;
      enonce.pitch = 1.05;
      if (muet) { enonce.volume = 0; }               // essai sur le PC : la phrase se déroule, sans un bruit
      enonce.onend = function () { fin(true); };
      enonce.onerror = function () { fin(false); };
      enCours = enonce;                              // gardé en mémoire : sinon la fin se perd sur certains navigateurs
      minuterie = setTimeout(function () { fin(true); }, dureeLecture(parle) + 2500);
      function parler() {
        if (moi !== jeton) { return; }
        aParle = true;
        try { synthese.resume(); synthese.speak(enonce); } catch (e) { fin(false); }
      }
      // Voix libre : parler tout de suite, dans le geste du doigt (les iPhone y tiennent). Après avoir coupé
      // une phrase, laisser passer un instant : sans cela Chrome Android avale la nouvelle.
      if (occupee) { setTimeout(parler, 70); } else { parler(); }
    });
  }

  /* ---------- Les sons ---------- */

  var contexte = null;
  function audio() {
    if (!contexte) {
      var C = racine.AudioContext || racine.webkitAudioContext;
      if (!C) { return null; }
      try { contexte = new C(); } catch (e) { return null; }
    }
    if (contexte.state === 'suspended') { try { contexte.resume().catch(function () {}); } catch (e) { /* plus tard */ } }
    return contexte;
  }

  function note(c, frequence, debut, duree, forme, volume, glisse) {
    var osc = c.createOscillator(), gain = c.createGain(), t = c.currentTime + debut;
    osc.type = forme;
    osc.frequency.setValueAtTime(frequence, t);
    if (glisse) { osc.frequency.exponentialRampToValueAtTime(glisse, t + duree); }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    osc.connect(gain); gain.connect(c.destination);
    osc.start(t); osc.stop(t + duree + 0.03);
  }

  var SONS = {
    tic: function (c) { note(c, 1500, 0, 0.035, 'square', 0.035); },
    touche: function (c) { note(c, 520, 0, 0.07, 'triangle', 0.12, 700); },
    ok: function (c) { note(c, 659, 0, 0.16, 'triangle', 0.2); note(c, 988, 0.11, 0.28, 'triangle', 0.2); },
    etoile: function (c) {
      note(c, 784, 0, 0.14, 'triangle', 0.2); note(c, 988, 0.09, 0.14, 'triangle', 0.2);
      note(c, 1319, 0.18, 0.34, 'triangle', 0.2); note(c, 2637, 0.2, 0.3, 'sine', 0.06);
    },
    non: function (c) { note(c, 330, 0, 0.16, 'sine', 0.2, 262); note(c, 247, 0.14, 0.24, 'sine', 0.18, 208); },
    fanfare: function (c) {
      [[523, 0], [659, 0.13], [784, 0.26], [1047, 0.39], [784, 0.56], [1047, 0.69]].forEach(function (n) {
        note(c, n[0], n[1], n[0] === 1047 ? 0.36 : 0.16, 'triangle', 0.2);
      });
    },
    tresor: function (c) {
      [[659, 0], [784, 0.08], [988, 0.16], [1319, 0.24], [1568, 0.32]].forEach(function (n) {
        note(c, n[0], n[1], 0.3, 'sine', 0.14);
      });
    }
  };

  function son(nom) {
    if (muet || !reglages.sons || !SONS[nom]) { return; }
    var c = audio();
    if (!c) { return; }
    try { SONS[nom](c); } catch (e) { /* un son manqué ne casse rien */ }
  }

  /** À appeler à la fin du premier toucher : les téléphones n'autorisent la voix qu'après un geste. Si ce
      toucher a déjà fait parler la voix, il n'y a rien à faire ; sinon une phrase muette ouvre la voie. */
  function debloquer() {
    if (debloquee) { return; }
    debloquee = true;
    audio();
    if (!aParle && synthese && racine.SpeechSynthesisUtterance) {
      try {
        var silence = new racine.SpeechSynthesisUtterance(' ');
        silence.volume = 0; silence.lang = 'fr-FR';
        synthese.speak(silence);
      } catch (e) { /* la première vraie phrase fera l'affaire */ }
    }
  }

  racine.Voix = {
    dire: dire,
    taire: taire,
    son: son,
    debloquer: debloquer,
    moteur: moteur,
    sansFrancais: sansFrancais,
    /** Vrai sur le serveur d'essai du PC, où la voix et les sons sont coupés. */
    muet: function () { return muet; },
    /** Les voix françaises de l'appareil : [{ nom, uri, langue }]. */
    voix: function () {
      return voixFrancaises.map(function (v) { return { nom: v.name, uri: v.voiceURI || v.name, langue: v.lang }; });
    },
    regler: function (r) { for (var k in r) { reglages[k] = r[k]; } },
    quandChange: function (f) { ecouteurs.push(f); }
  };
})(window);
