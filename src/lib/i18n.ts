export type Language = "en" | "fr";

export const translations = {
  en: {
    "home.hero.alt": "An archival Super 8 time-lapse of a pea plant growing, rendered live as ASCII characters.",
    "projects.reversetapes.long":
      "Website and shop for Reverse Tapes, an independent label in Tours, France. Design, development of the public site and back office, infrastructure setup and management.",
    "projects.turcane.long":
      "Complete redesign of La Turcane, a bed-and-breakfast in Turquant. The goal was to create a warm, elegant digital experience that reflects the authenticity of the place, with refined typography, smooth interactions, and an interface that feels as welcoming as the property itself.",
    "projects.flavie.long":
      "Portfolio website for Flavie Herbreteau, photographer and videographer. The design steps out of the way and lets her visual work breathe: a minimal, clean layout with smooth navigation that keeps the focus on the images.",
    "projects.martin.long":
      "Portfolio website for Martin Adeline, artist. Clean and refined, a site that presents his work with the attention to detail it deserves.",
    "about.years_old": "years old",
    "about.p1":
      "I create simple, refined digital experiences, with close attention to detail and aesthetics.",
    "about.job.label": "Full-stack Developer",
  },
  fr: {
    "home.hero.alt": "Un time-lapse d'archive en Super 8 d'un plant de petit pois qui pousse, rendu en direct en caractères ASCII.",
    "projects.reversetapes.long":
      "Site et boutique de Reverse Tapes, label indépendant à Tours. Design, développement du site public et du back-office, mise en place et gestion de l'infrastructure.",
    "projects.turcane.long":
      "Refonte complète du site de La Turcane, des chambres d'hôtes à Turquant. L'objectif : créer une expérience digitale chaleureuse et élégante, à l'image de l'authenticité du lieu : typographie soignée, interactions fluides, interface aussi accueillante que l'endroit lui-même.",
    "projects.flavie.long":
      "Site portfolio pour Flavie Herbreteau, photographe et vidéaste. Le design s'efface pour laisser respirer le travail visuel, avec une mise en page épurée et navigation fluide qui gardent le focus sur les images.",
    "projects.martin.long":
      "Site portfolio pour Martin Adeline, artiste. Sobre et raffiné, un site qui présente son travail avec l'attention aux détails qu'il mérite.",
    "about.years_old": "ans",
    "about.p1":
      "Je crée des expériences numériques simples et soignées, avec une attention particulière portée aux détails et à l'esthétique.",
    "about.job.label": "Développeur full-stack",
  },
} satisfies Record<Language, Record<string, string>>;

export type TranslationKey = keyof (typeof translations)["en"];
