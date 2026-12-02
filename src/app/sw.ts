/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, RouteMatchCallback, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import { Serwist, StaleWhileRevalidate } from "serwist";
import { db, ecrireReglages, fuseauLocal, lireReglagesSansEcrire } from "@/lib/db";
import { enUnites, nombrePrevu } from "@/lib/dose";
import { nomPersonne, profilsVisibles } from "@/lib/profils";
import { confirmationPrise, nomsEnListe, notificationPour, texteFait, texteGenerique, texteRappelCycle, texteReveil } from "@/lib/textesNotifications";
import { ajouterPrise, verifier } from "@/lib/actions";
import { replanifier } from "@/lib/rappels/client";
import { MINUTE } from "@/lib/calcul/types";
import { estLibre } from "@/lib/modele";
import { nomDuLien } from "@/lib/sync/liens";
import { ficheDuJeton } from "@/lib/sync/prevenirRegles";
import { ADRESSE_SYNCHRO, adresseCarte, CARTE_CYCLE } from "@/lib/navigation";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

/**
 * Les règles de cache de Serwist, pour nos propres adresses seulement. Une requête vers une autre
 * origine (le relais, Umami) n'est jamais interceptée : l'attente de synchro, longue, garderait
 * l'ancien service worker occupé et bloquerait l'arrivée d'une nouvelle version, et rien n'en est à garder.
 */
const surNotreOrigine = ({ matcher, ...r }: RuntimeCaching): RuntimeCaching => {
  const correspond: RouteMatchCallback =
    typeof matcher === "function" ? matcher : matcher instanceof RegExp ? ({ url }) => matcher.test(url.href) : ({ url }) => url.href === matcher;
  return { ...r, matcher: (ctx) => ctx.sameOrigin && Boolean(correspond(ctx)) };
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // Base des médicaments et lecteur de codes : chargés au premier usage, gardés pour le hors-ligne,
    // et remis à jour en arrière-plan après chaque déploiement.
    { matcher: ({ url }) => url.pathname.startsWith("/bdpm/") || url.pathname.startsWith("/vendor/"), handler: new StaleWhileRevalidate({ cacheName: "a-la-demande" }) },
    ...defaultCache.map(surNotreOrigine),
  ],
  fallbacks: { entries: [{ url: "/", matcher: ({ request }) => request.destination === "document" }] },
});
serwist.addEventListeners();


/**
 * Le relais n'envoie qu'un jeton opaque. C'est ici, sur le téléphone, qu'on
 * retrouve le médicament correspondant dans la base locale.
 */
self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let j = "";
      let reveil = "";
      try {
        const charge = event.data?.json() as { j?: string; r?: string } | undefined;
        j = charge?.j ?? "";
        reveil = charge?.r ?? "";
      } catch {
        /* charge vide */
      }
      // Un proche veut se synchroniser : le nom vient de la base locale, jamais du relais.
      if (reveil) {
        const pairs = await db.pairs.toArray();
        const profils = await db.profils.toArray();
        // Une fiche suivie vient d'être faite sur le téléphone d'un proche (décision 79) : le texte vient d'ici.
        const fait = ficheDuJeton(pairs, reveil);
        const fiche = fait ? await db.medicaments.get(fait.ficheId) : undefined;
        if (fait && fiche && !fiche.supprimeLe) {
          const profil = profils.find((p) => p.id === fiche.profilId);
          const texte = texteFait(profil ? nomPersonne(profil) : nomDuLien(fait.pair, profils), fiche.nom, estLibre(fiche));
          await self.registration.showNotification(texte.title, { body: texte.body, tag: `fait-${fiche.id}`, lang: "fr", data: { medicamentId: fiche.id, url: adresseCarte(fiche.id) }, icon: "/icons/icone-192.png", badge: "/icons/badge-96.png" });
          return;
        }
        const pair = pairs.find((p) => p.monReveil === reveil);
        const texte = texteReveil((await lireReglagesSansEcrire())?.tonNotifications, pair ? nomDuLien(pair, profils) : "Un proche");
        await self.registration.showNotification(texte.title, { body: texte.body, tag: "reveil", lang: "fr", data: { url: ADRESSE_SYNCHRO }, icon: "/icons/icone-192.png", badge: "/icons/badge-96.png" });
        return;
      }
      const rappel = j ? await db.rappels.get(j) : undefined;
      // Ce rappel est passé : on confie le suivant au relais (heures fixes du lendemain, après une plaquette…).
      const suivant = replanifier().catch(() => undefined);
      if (rappel?.type === "cycle") {
        const r = await lireReglagesSansEcrire();
        const texte = texteRappelCycle(r?.tonNotifications, r?.moi.nom);
        await self.registration.showNotification(texte.title, { body: texte.body, tag: "cycle", lang: "fr", data: { url: adresseCarte(CARTE_CYCLE) }, icon: "/icons/icone-192.png", badge: "/icons/badge-96.png" });
        await suivant;
        return;
      }
      const med = rappel ? await db.medicaments.get(rappel.medicamentId) : undefined;
      // Heure fixe partagée par plusieurs médicaments : une seule notification, « J'ai tout pris ».
      const groupe = rappel?.groupe && rappel.groupe.length > 1
        ? (await db.medicaments.bulkGet(rappel.groupe)).filter((m) => m && !m.supprimeLe)
        : [];
      if (!rappel || !med) {
        // iOS exige d'afficher une notification à chaque push.
        const r = await lireReglagesSansEcrire();
        const texte = texteGenerique(r?.tonNotifications, r?.moi.nom);
        await self.registration.showNotification(texte.title, { body: texte.body, tag: "memedoc", lang: "fr", icon: "/icons/icone-192.png", badge: "/icons/badge-96.png" });
        await suivant;
        return;
      }
      const reglages = await lireReglagesSansEcrire();
      const libre = estLibre(med);
      const profils = profilsVisibles(await db.profils.toArray());
      const profil = profils.find((p) => p.id === med.profilId);
      const ids = groupe.length > 1 ? groupe.map((m) => m!.id) : [med.id];
      // Une dose qui change selon l'heure se dit dans le titre : « Lamaline, 2 gélules » (décision 83).
      const prevu = !libre && groupe.length <= 1 && med.unite ? nombrePrevu(med, rappel.envoyerA, fuseauLocal()) : null;
      const texte = notificationPour({
        ton: reglages?.tonNotifications,
        type: rappel.type,
        nomMedicament: groupe.length > 1 ? nomsEnListe(groupe.map((m) => m!.nom)) : prevu ? `${med.nom}, ${enUnites(prevu, med.unite)}` : med.nom,
        surnom: reglages?.moi.nom,
        // Téléphone pas encore passé aux personnes suivies : le prénom du proche des réglages.
        profil: profil ?? (reglages?.procheNom ? { estMoi: false, prenom: reglages.procheNom } : undefined),
        plusieurs: profils.length > 1,
        libre,
      });
      await self.registration.showNotification(texte.title, {
        body: texte.body,
        tag: `med-${ids.join("-")}`,
        lang: "fr",
        data: { medicamentId: med.id, medicamentIds: ids, libre, url: adresseCarte(med.id) },
        icon: "/icons/icone-192.png",
        badge: "/icons/badge-96.png",
        // Les boutons d'action ne sont pas affichés sur iPhone : un appui ouvre alors l'app.
        actions: [
          { action: "pris", title: libre ? "C’est fait" : ids.length > 1 ? "J’ai tout pris" : "J’ai pris" },
          { action: "plus-tard", title: "Plus tard (30 min)" },
        ],
      } as NotificationOptions);
      await suivant;
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  const { medicamentId, medicamentIds, libre } =
    (event.notification.data as { medicamentId?: string; medicamentIds?: string[]; libre?: boolean } | null) ?? {};
  const ids = medicamentIds?.length ? medicamentIds : medicamentId ? [medicamentId] : [];
  event.notification.close();
  event.waitUntil(
    (async () => {
      if (medicamentId && event.action === "pris") {
        // Même contrôle que dans l'app : si une prise ne respecte plus les réglages, on ouvre l'app
        // sans rien noter (on ne note pas la moitié d'un groupe).
        const a = Date.now();
        // Chaque fiche se note avec le nombre prévu à cette heure. Une dose qui varie sans heure fixe :
        // le nombre se choisit dans l'app, qui s'ouvre sans rien noter.
        const fuseau = fuseauLocal();
        const nombres = await Promise.all(ids.map(async (id) => {
          const m = await db.medicaments.get(id);
          return m && !estLibre(m) ? nombrePrevu(m, a, fuseau) : 1;
        }));
        const problemes = nombres.includes(null) ? [null] : (await Promise.all(ids.map((id, i) => verifier(id, a, undefined, nombres[i]!)))).flat();
        if (!problemes.length) {
          for (const [i, id] of ids.entries()) await ajouterPrise(id, a, { origine: "notification", nombre: nombres[i]! });
          const profils = profilsVisibles(await db.profils.toArray());
          const med = await db.medicaments.get(medicamentId);
          const profil = profils.find((p) => p.id === med?.profilId);
          await self.registration.showNotification(confirmationPrise(Boolean(libre), profil, profils.length > 1, ids.length), {
            body: (await lireReglagesSansEcrire())?.tonNotifications === "mamie-vous" ? "Vous pouvez l’annuler dans l’app." : "Tu peux l’annuler dans l’app.",
            tag: `med-${ids.join("-")}`,
            lang: "fr",
            data: { url: adresseCarte(medicamentId) },
          });
          return;
        }
      }
      if (medicamentId && event.action === "plus-tard") {
        for (const id of ids) await db.reports.add({ medicamentId: id, a: Date.now() + 30 * MINUTE, creeLe: Date.now() });
        await replanifier();
        return;
      }
      // L'app s'ouvre sur la personne concernée par le rappel, à l'endroit dont parle la notification.
      const profilId = medicamentId ? (await db.medicaments.get(medicamentId))?.profilId : undefined;
      if (profilId) await ecrireReglages({ profilActifId: profilId });
      const url = (event.notification.data as { url?: string } | null)?.url ?? "/";
      const ouverte = (await self.clients.matchAll({ type: "window", includeUncontrolled: true }))[0];
      if (ouverte) {
        // L'app déjà ouverte (souvent sur iPhone) va elle-même à cette adresse, sans se recharger.
        await ouverte.focus();
        ouverte.postMessage({ type: "ouvrir", url });
      } else await self.clients.openWindow(url);
    })(),
  );
});

// L'abonnement a changé (renouvelé par le navigateur) : on redonne les rappels au relais.
self.addEventListener("pushsubscriptionchange", (event) => {
  (event as ExtendableEvent).waitUntil(replanifier());
});
