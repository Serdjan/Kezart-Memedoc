/**
 * Défilement de l'app. Dans l'app, la fenêtre ne défile jamais : c'est le corps de la page qui défile,
 * sous une barre du bas immobile (voir globals.css). Les pages publiques, elles, font défiler la fenêtre.
 */

/** Position de défilement de l'écran : le corps dans l'app, la fenêtre sur une page publique. */
export const defilement = () => document.body.scrollTop || window.scrollY;

/** Fait défiler l'écran jusqu'à `y`. Dans l'app, seul le corps bouge : la fenêtre reste en haut. */
export function defiler(y: number) {
  document.body.scrollTop = y;
  if (!document.querySelector(".app-onglets")) window.scrollTo({ top: y });
}

/** Un champ où l'on tape, qui ouvre le clavier : tant qu'il a le focus, iOS a le droit de décaler la fenêtre. */
function clavierOuvert() {
  const el = document.activeElement;
  if (el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable)) return true;
  return el instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "reset", "range", "color", "file"].includes(el.type);
}

/**
 * Garde la fenêtre de l'app à sa place (iOS 26 et 27, app installée).
 * Après le clavier, parfois après un retour ou un menu, iOS laisse la fenêtre décalée vers le haut
 * (`window.scrollY` ou `visualViewport.offsetTop` au-dessus de zéro) : la barre du haut sort de l'écran
 * et, surtout, les touchers tombent à côté des boutons, si bien que plus rien ne répond (décision 72).
 * Dès que le clavier est fermé, on remet la fenêtre en haut ; le corps garde son propre défilement.
 * Renvoie la fonction qui arrête la garde.
 */
export function garderFenetreEnPlace() {
  const vv = window.visualViewport;
  let image = 0;
  const verifier = () => {
    cancelAnimationFrame(image);
    // Une image plus tard : le focus et la taille de l'écran ont fini de changer.
    image = requestAnimationFrame(() => {
      // Clavier ouvert ou écran agrandi aux doigts : le décalage est voulu, on n'y touche pas.
      // Hors de l'app (parcours d'entrée), c'est la fenêtre qui défile : on n'y touche pas non plus.
      if (!document.querySelector(".app-onglets") || clavierOuvert() || (vv && Math.abs(vv.scale - 1) > 0.01)) return;
      if (window.scrollY !== 0 || document.documentElement.scrollTop !== 0 || (vv && Math.abs(vv.offsetTop) > 0.5)) {
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
      }
    });
  };
  const evenements: [EventTarget, string][] = [
    [window, "scroll"],
    [window, "focusout"],
    [window, "pageshow"],
    [window, "orientationchange"],
    [document, "visibilitychange"],
    ...(vv ? ([[vv, "resize"], [vv, "scroll"]] as [EventTarget, string][]) : []),
  ];
  for (const [cible, nom] of evenements) cible.addEventListener(nom, verifier, { passive: true });
  verifier();
  return () => {
    cancelAnimationFrame(image);
    for (const [cible, nom] of evenements) cible.removeEventListener(nom, verifier);
  };
}
