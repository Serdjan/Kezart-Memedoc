"use client";

import { useEffect, useRef } from "react";
import { BarController, BarElement, CategoryScale, Chart, Filler, LinearScale, LineController, LineElement, PointElement, Tooltip } from "chart.js";

Chart.register(BarController, BarElement, CategoryScale, Filler, LinearScale, LineController, LineElement, PointElement, Tooltip);

const jeton = (nom: string) => getComputedStyle(document.documentElement).getPropertyValue(nom).trim();
const jourCourt = (j: string) => new Date(`${j}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

/**
 * Une seule série par graphique (jamais deux échelles) : courbe pour une tendance, barres pour des
 * événements comptés. Couleurs lues dans les jetons du thème, redessiné quand le thème change.
 */
export function Graphique({ titre, jours, valeurs, forme, unite }: { titre: string; jours: string[]; valeurs: number[]; forme: "courbe" | "barres"; unite: string }) {
  const toile = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!toile.current) return;
    let graphique: Chart | null = null;
    const dessiner = () => {
      graphique?.destroy();
      const accent = jeton("--accent");
      const discret = jeton("--muted");
      const trait = jeton("--line");
      const surface = jeton("--surface");
      const texte = jeton("--fg");
      graphique = new Chart(toile.current!, {
        type: forme === "courbe" ? "line" : "bar",
        data: {
          labels: jours.map(jourCourt),
          datasets: [
            forme === "courbe"
              ? { label: titre, data: valeurs, borderColor: accent, borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, pointHoverBackgroundColor: accent, pointHoverBorderColor: surface, pointHoverBorderWidth: 2, tension: 0.25, fill: false }
              : { label: titre, data: valeurs, backgroundColor: accent, borderRadius: { topLeft: 4, topRight: 4 }, borderSkipped: "bottom", maxBarThickness: 16, categoryPercentage: 0.8, barPercentage: 0.9 },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          // Aucune animation : les chiffres s'affichent tels quels, et un changement de thème ne rejoue rien.
          animation: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: surface,
              titleColor: texte,
              bodyColor: texte,
              borderColor: trait,
              borderWidth: 1,
              padding: 10,
              displayColors: false,
              callbacks: { label: (c) => `${c.parsed.y} ${unite}` },
            },
          },
          scales: {
            x: { grid: { display: false }, border: { color: trait }, ticks: { color: discret, maxRotation: 0, autoSkipPadding: 16 } },
            y: { beginAtZero: true, grid: { color: trait }, border: { display: false }, ticks: { color: discret, precision: 0, maxTicksLimit: 5 } },
          },
        },
      });
    };
    dessiner();
    // Le thème suit le système ou le réglage de l'app : on redessine dans les deux cas.
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", dessiner);
    const obs = new MutationObserver(dessiner);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      mq.removeEventListener("change", dessiner);
      obs.disconnect();
      graphique?.destroy();
    };
  }, [titre, jours, valeurs, forme, unite]);

  return (
    <figure className="app-stats-graphique m-0 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
      <figcaption className="font-bold">{titre}</figcaption>
      <div className="relative h-56 min-w-0">
        <canvas ref={toile} role="img" aria-label={`${titre} : ${valeurs.reduce((a, b) => a + b, 0)} ${unite} sur la période. Le détail est dans le tableau plus bas.`} />
      </div>
    </figure>
  );
}
