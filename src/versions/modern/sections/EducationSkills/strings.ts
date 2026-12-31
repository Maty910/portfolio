import type { Lang } from "../../i18n";

/** UI strings of the Education + Skills section. Course and skill names come from the content. */
export interface LoomStrings {
  readonly title: string;
  readonly lead: string;
  readonly educationLabel: string;
  readonly skillsLabel: string;
  readonly softLabel: string;
  /** Word that closes an ongoing range: "2021 — presente". */
  readonly present: string;
  readonly kind: {
    readonly degree: string;
    readonly course: string;
    readonly certification: string;
  };
  readonly viewCertificate: string;
  readonly viewCertificateOf: (title: string) => string;
  readonly closeCertificate: string;
  readonly certificateOf: (institution: string) => string;
}

const es: LoomStrings = {
  title: "Formación y habilidades",
  lead: "Cada curso es una trama que cruza las cuerdas de lo que aprendí. Tocalas.",
  educationLabel: "Formación",
  skillsLabel: "Habilidades",
  softLabel: "Habilidades blandas",
  present: "presente",
  kind: { degree: "Carrera", course: "Curso", certification: "Certificación" },
  viewCertificate: "Ver certificado",
  viewCertificateOf: (title) => `Ver certificado: ${title}`,
  closeCertificate: "Cerrar certificado",
  certificateOf: (institution) => `Certificado de ${institution}`,
};

const en: LoomStrings = {
  title: "Education and skills",
  lead: "Every course is a weft crossing the strings of what I learned. Pluck them.",
  educationLabel: "Education",
  skillsLabel: "Skills",
  softLabel: "Soft skills",
  present: "present",
  kind: { degree: "Degree", course: "Course", certification: "Certification" },
  viewCertificate: "View certificate",
  viewCertificateOf: (title) => `View certificate: ${title}`,
  closeCertificate: "Close certificate",
  certificateOf: (institution) => `Certificate from ${institution}`,
};

export const loomStrings: Readonly<Record<Lang, LoomStrings>> = { es, en };
