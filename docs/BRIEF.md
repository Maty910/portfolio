# Brief: qué pidió Mati para el portafolio 2027

Contexto para sesiones de Claude Code (sobre todo en la nube, sin acceso a Engram). Complementa `CLAUDE.md`.

## Objetivo

- Actualizar el portafolio (mchacon.dev) con un diseño nuevo: moderno, llamativo, impactante, memorable,
  profesional y ÚNICO. Nada "barato" ni "quemado"/de template.
- Mismo dominio, dos versiones: la nueva 2027 por defecto y un botón para volver a la 2026 (la anterior).
- Contenido actualizado desde GitHub (github.com/Maty910), LinkedIn y su perfil de búsqueda laboral.

## Dirección de diseño elegida: "HILOS"

- Se rechazaron tres prototipos por "demasiado típicos": Simetría (manchas Rorschach), Riso Zine y
  Panteón operativo. De Panteón le gustó la sección "Cómo trabajo" (diagrama de orquestación de agentes),
  que se mantiene como pieza central.
- Le encanta "Hilos": un campo vivo de hilos luminosos (WebGL) detrás de HTML real, que cambia de forma
  por sección al scrollear.
- Todo animado, fluido y optimizado. Libertad creativa total: arriesgarse y llamar la atención.
- Colores de marca: violeta `#7C3AED`, índigo `#6353F2`, crema `#FCF9E8`, sobre negro con tinte violeta.
- Usar las skills de diseño: `impeccable` y las de Emil Kowalski (`emil-design-eng`, `choreograph`,
  `interrupt-ui`, `fix-layout-shift`, `break-ui`, `mobile-native`, `animation-performance`).
  Buscar referencias modernas, no las típicas.
- Su última queja: al scrollear se veía trabado. Se arregló en general; la sección Proyectos sigue pesada.

## Stack y arquitectura

- TypeScript 7 + Vite+ (hecho). Clean Code y Clean Architecture. Design system propio (tokens en la versión
  moderna).
- Rune (Anomaly) se descartó para web: renderiza todo en un canvas, malo para SEO y accesibilidad.

## Reglas de trabajo

- UN COMMIT POR ARCHIVO, siempre. Commits en inglés con Conventional Commits. Nada de amend ni squash.
- Nunca push a `main`: rama + PR (PR #6 sobre `feat/portfolio-2027`).
- Responder en español rioplatense neutro. Tono natural, sin grandilocuencia.

## Reglas de contenido

- NO mencionar nunca que fue profesor o dio clases de inglés. Sí puede figurar el nivel de inglés C1.
- Sin teléfono ni expectativa salarial en ningún lado.
- ForIT: dic 2025 – mar 2026, part-time. El ascenso a "Full Stack Developer — Quality" va como un logro
  dentro del puesto.
- Experiencia: Mentelem (abr 2026 – hoy, full-time, remoto; SaaS de salud mental laboral, contenido general
  y sin datos sensibles) y Freelance Web Developer (ene 2024 – hoy).
- Proyectos: Hemogram (destacado; escrito en Blood, lente de solo lectura sobre OpenCode, Engram y
  Obsidian), Pantheon, odin-voice, KipuBankV3, Portafolio Marraccini (https://joaquinmarraccini.com/),
  SC Refrigeración y Hotel Now. También se quedan tasklist, Portafolio-Lu, inventory y KipuBank.
- Estudia Psicología en la UBA (2021, en curso).
- Bio: bio anterior + "Acerca de" de LinkedIn (entender para quién es el código, Psicología en la UBA, TDD,
  Clean Architecture, code reviews, agentes de IA con criterio, Pantheon y Hemogram).
- Contacto: contact@mchacon.dev, LinkedIn `matias-chacon-t934`, GitHub `Maty910`. Castelar, Buenos Aires.
  Disponible para trabajo remoto full-time.
- CV según idioma: es → `public/CV/CV Matias Chacon.pdf`, en → `public/CV/Resume Matías Chacón.pdf`.

## Pendientes (en orden)

1. Rendimiento de Proyectos con `?gl=0`: p50 ≈ 33 ms, objetivo 16.7 ms como el resto, sin cambiar el look.
2. Menú fijo ilegible cuando pasan títulos grandes por debajo (por ejemplo en Educación). Reforzar el fondo
   sin `backdrop-filter`.
3. Limpiar los timers de `dimPage` en `sections/Projects/dialog.ts` al desmontar; `aria-label` duplicado
   en el Nav.
4. Pulido general con las skills de Emil y revisión independiente final antes de mergear.
5. A futuro: foto nueva para el hero (la de LinkedIn) si el diseño la usa; confirmar en un dispositivo
   real que el botón de versión en mobile se oculta al bajar y reaparece al subir.
