/**
 * Abonnement vide pour `useSyncExternalStore` : la valeur lue (adresse, capacité du navigateur)
 * ne change pas pendant la vie de la page, mais diffère entre le serveur et le navigateur.
 */
export const sAbonnerAucun = () => () => {};
