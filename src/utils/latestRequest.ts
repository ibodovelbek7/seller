/**
 * Faqat oxirgi so‘rov natijasi qabul qilinadi. Eski so‘rov bekor qilinadi, bekor bo‘lmay
 * kech javob qaytarsa ham (muvaffaqiyat yoki xato) e’tiborsiz qoldiriladi.
 */
export class LatestRequest {
  private controller: AbortController | null = null;

  /** Yangi so‘rovni boshlaydi: oldingisi shu zahoti eskiradi. */
  start(): { signal: AbortSignal; isLatest: () => boolean } {
    this.cancel();
    const controller = new AbortController();
    this.controller = controller;
    return { signal: controller.signal, isLatest: () => this.controller === controller };
  }

  cancel(): void {
    this.controller?.abort();
    this.controller = null;
  }

  async run<T>(
    load: (signal: AbortSignal) => Promise<T>,
    done: { ok: (value: T) => void; fail: (error: unknown) => void }
  ): Promise<void> {
    const { signal, isLatest } = this.start();
    try {
      const value = await load(signal);
      if (isLatest()) done.ok(value);
    } catch (error) {
      if (isLatest()) done.fail(error);
    }
  }
}
