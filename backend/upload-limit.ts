// Limita de încărcări (review de securitate, 6.12.2026): fără ea, oricine putea urca fișiere în
// buclă și umple cota gratuită Upstash (fiecare fișier stă 90 de zile). Numărăm în același Redis
// în care stau fișierele, cu INCR + EXPIRE: pe client (IP) pe oră și, ca plasă, pe toată aplicația
// pe zi. Fișier separat, fără alte importuri, ca să poată fi testat în tests/core_test.ts.

export const UPLOAD_LIMITS = { perClientPerHour: 30, perDay: 1000 };

/** „client” = prea multe de la același client în ora asta, „day” = prea multe azi în total, null = are voie. */
export type LimitResult = "client" | "day" | null;

/** Ce folosim din clientul Upstash Redis (îl are deja aplicația, pentru fișiere). */
export interface CounterLike {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<unknown>;
}

export function kvUploadLimiter(kv: CounterLike, limits = UPLOAD_LIMITS, now = () => new Date()) {
  const bump = async (key: string, seconds: number) => {
    const n = await kv.incr(key);
    if (n === 1) await kv.expire(key, seconds);   // prima numărare din fereastră îi pune sfârșitul
    return n;
  };
  return {
    async check(client: string): Promise<LimitResult> {
      const hour = now().toISOString().slice(0, 13);   // ex. 2026-12-06T10, în UTC
      if (await bump(`upload_rl:client:${client}:${hour}`, 3600) > limits.perClientPerHour) return "client";
      if (await bump(`upload_rl:day:${hour.slice(0, 10)}`, 86400) > limits.perDay) return "day";
      return null;
    },
  };
}
