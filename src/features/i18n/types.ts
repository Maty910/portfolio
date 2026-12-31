// TypeScript interfaces for translation structure
// Ensures type safety across all languages

export interface Translations {
  nav: {
    toggleMenu: string;
    toggleLang: string;
    home: string;
    experience: string;
    projects: string;
    skills: string;
    education: string;
    contact: string;
    closeMenu: string;
    openMenu: string;
    skipToContent: string;
  };
  header: {
    downloadCv: string;
    headlinePrefix: string;
    headlineHighlight: string;
    available: string;
  };
  alt: {
    profile: string;
    logo: string;
  };
  home: {
    viewProjects: string;
    techStackAria: string;
  };
  projects: {
    title: string;
    cta: string;
    viewAll: string;
    viewDetails: string;
    showArchive: string;
    hideArchive: string;
    links: {
      code: string;
      live: string;
      extra: string;
    };
  };
  experience: {
    title: string;
    subtitle: string;
    responsibilities: string;
    viewMore: string;
    visitWebsite: string;
    present: string;
    remote: string;
    partTime: string;
    fullTime: string;
    freelance: string;
    hybrid: string;
    onSite: string;
    duration: {
      months: string;
      month: string;
      years: string;
      year: string;
    };
  };
  education: {
    title: string;
    subtitle: string;
    description: string;
    skills: string;
    certificates: string;
    clickToView: string;
    clickToViewCertificate: string;
    visitInstitution: string;
    viewMore: string;
    closeModalAria: string;
    closeCertificateAria: string;
    certificateFullscreenAlt: string;
  };
  skills: {
    title: string;
    sub: string;
    sub2: string;
    sub3: string;
    projects: string;
  };
  contact: {
    title: string;
    sub: string;
    sendMessage: string;
    cardTitle: string;
    cardSubtitle: string;
    sendEmail: string;
    copyEmail: string;
    linkedinTitle: string;
    githubTitle: string;
    linkedin: string;
    github: string;
    visitLinkedIn: string;
    visitGitHub: string;
    emailCopied: string;
    copyEmailAria: string;
  };
  page: {
    contribs: string;
    publicRepos: string;
    building: string;
    alwaysLearning: string;
    available: string;
    location: string;
    openToWork: string;
    statusLocation: string;
    typingWords: string[];
    timezoneSuffix: string;
    years: string;
    projects: string;
    githubStats: string;
    mainStack: string;
    lifetime: string;
    active: string;
    connect: string;
  };
  intro: {
    loading: string;
  };
  projectModal: {
    closeAria: string;
    closeTitle: string;
    technologies: string;
    viewCode: string;
    viewLive: string;
    previousImage: string;
    nextImage: string;
    goToImageAria: string;
  };
  theme: {
    light: string;
    dark: string;
    toggle: string;
  };
  versionSwitch: {
    toClassic: string;
    toModern: string;
  };
  footer: {
    copyRight: string;
  };
  emptyState: {
    errorTitle: string;
    retry: string;
  };
}
