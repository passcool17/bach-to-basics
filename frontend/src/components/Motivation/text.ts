/** EN + FR texts of the motivation features */
import { currentLang } from "../../i18n";

const T = {
  en: {
    filter: "Filter by level",
    all: "All",
    "very-easy": "Very Easy",
    easy: "Easy",
    intermediate: "Intermediate",
    warmup: "Warm-ups",
    done: "level complete",
    stars: "Stars earned",
    day: (n: number) => n + (n === 1 ? " day" : " days"),
    streak: "Days in a row",
    today: "today",
    goal: "Daily goal: songs finished today",
    crown: "Every note hit",
  },
  fr: {
    filter: "Filtrer par niveau",
    all: "Toutes",
    "very-easy": "Très facile",
    easy: "Facile",
    intermediate: "Intermédiaire",
    warmup: "Échauffements",
    done: "niveau réussi",
    stars: "Étoiles gagnées",
    day: (n: number) => n + (n > 1 ? " jours" : " jour"),
    streak: "Jours de suite",
    today: "aujourd'hui",
    goal: "Objectif du jour : chansons terminées aujourd'hui",
    crown: "Toutes les notes réussies",
  },
};
export const motivationText = () => T[currentLang() === "fr" ? "fr" : "en"];
