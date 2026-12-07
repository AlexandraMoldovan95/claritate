// Cheia de editare a unui dashboard (review de securitate, 6.12.2026). Linkul /d/:id e pentru văzut;
// schimbarea rolurilor coloanelor cere și cheia, pe care o primește doar browserul care a urcat fișierul.
// Fișier separat, fără pachete npm, ca testele Deno să-l poată importa direct.

/** 16 octeți aleși de criptografia sistemului, scriși ca 32 de caractere hex. */
export function newEditKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Cheia trimisă se potrivește cu cea salvată? Compară fiecare caracter, fără să se oprească la primul
 * diferit, ca timpul răspunsului să nu spună cât din cheie e corect. Fără cheie salvată (dashboard-uri
 * urcate înainte de 7.12.2026) răspunsul e mereu „nu”: rolurile lor nu se mai pot schimba.
 */
export function editKeyMatches(stored: string | undefined, given: string | null | undefined): boolean {
  if (!stored || !given || stored.length !== given.length) return false;
  let diff = 0;
  for (let i = 0; i < stored.length; i++) diff |= stored.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}
