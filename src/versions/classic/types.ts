export type Section =
  | "home"
  | "experience"
  | "projects"
  | "skills"
  | "education"
  | "contact"
  | "projectpage";

export type SetActive = React.Dispatch<React.SetStateAction<Section>>;
