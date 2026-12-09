function usableName(value: string | null | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (!trimmed || trimmed.includes("@")) return "";
  return trimmed;
}

/** Premier mot du nom affiché, jamais une adresse électronique. */
export function greetingName(profileName: string | null | undefined, authName: string | null | undefined): string {
  const profile = usableName(profileName).split(/\s+/)[0] ?? "";
  if (profile) return profile;
  return usableName(authName).split(/\s+/)[0] ?? "";
}

export function greetingLine(profileName: string | null | undefined, authName: string | null | undefined): string {
  const name = greetingName(profileName, authName);
  return name ? `Bonjour ${name}` : "Bonjour";
}

function letters(word: string): string[] {
  return [...word].filter((char) => /\p{L}/u.test(char));
}

/** Une ou deux initiales. Sans nom, la première lettre de l'adresse. */
export function accountInitials(displayName: string | null | undefined, email: string | null | undefined): string {
  const parts = usableName(displayName).split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    const first = letters(parts[0] ?? "")[0] ?? "";
    const last = letters(parts[parts.length - 1] ?? "")[0] ?? "";
    return (first + last).toLocaleUpperCase("fr");
  }
  if (parts.length === 1) return letters(parts[0] ?? "").slice(0, 2).join("").toLocaleUpperCase("fr");
  const local = (email ?? "").split("@")[0] ?? "";
  const letter = [...local].find((char) => /\p{L}/u.test(char));
  return letter ? letter.toLocaleUpperCase("fr") : "";
}
