export type SocialNetwork = "github" | "linkedin" | "email" | "website";

export interface SocialLink {
  readonly network: SocialNetwork;
  readonly url: string;
}

export interface ExternalLink {
  readonly url: string;
}
