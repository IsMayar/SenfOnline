// Process-memory only. A successful preflight permits showing the next screen,
// never authorizes reset: the server checks expiry and consumes atomically.
export class RecoveryTokenState {
  private verified: { token: string; until: number } | null = null;
  private generation = 0;

  clear() { this.generation++; this.verified = null; }

  async verify(token: string, validate: (token: string) => Promise<unknown>): Promise<boolean> {
    this.clear();
    const generation = this.generation;
    await validate(token);
    if (generation !== this.generation) return false;
    this.verified = { token, until: Date.now() + 15 * 60_000 };
    return true;
  }

  getToken(): string | null {
    if (this.verified && this.verified.until <= Date.now()) this.clear();
    return this.verified?.token ?? null;
  }
}
