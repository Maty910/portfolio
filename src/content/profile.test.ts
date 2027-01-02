import { describe, expect, it } from "vite-plus/test";
import { getContent, getProfile as getProfileFromIndex } from "./index";
import { getProfile, resolveProfile, profileData } from "./profile";

describe("profile module", () => {
  it("resolves a localized profile without needing the rest of the content", () => {
    for (const locale of ["es", "en"] as const) {
      expect(getProfile(locale)).toEqual(resolveProfile(profileData, locale));
      expect(getProfile(locale).availability).toBe(profileData.availability[locale]);
    }
  });

  it("stays the profile the content index exposes", () => {
    for (const locale of ["es", "en"] as const) {
      expect(getContent(locale).profile).toEqual(getProfile(locale));
      expect(getProfileFromIndex(locale)).toEqual(getProfile(locale));
    }
  });
});
