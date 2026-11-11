export type SaveStatus = 'Salvat' | 'Se salvează…' | 'Nesalvat';

/** Owns the clinical draft independently of full DTO responses from line mutations. */
export class Autosave<T extends object> {
  private baseline: T;
  private values: T;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private pending: Promise<boolean> | undefined;
  private listeners = new Set<() => void>();
  private lastChange = 0;
  private disposed = false;
  private status: SaveStatus = 'Salvat';
  constructor(
    initial: T,
    private save: (patch: Partial<T>) => Promise<void>,
    private validate: (values: T) => boolean,
    private onError: (error: unknown) => void,
  ) {
    this.baseline = { ...initial };
    this.values = { ...initial };
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getStatus = () => this.status;
  get dirty() {
    return Object.keys(this.patch()).length > 0;
  }
  get busy() {
    return this.pending !== undefined;
  }
  private patch(): Partial<T> {
    const patch: Partial<T> = {};
    for (const key of Object.keys(this.values) as (keyof T)[]) {
      if (!Object.is(this.values[key], this.baseline[key])) patch[key] = this.values[key];
    }
    return patch;
  }
  private emit(status: SaveStatus) {
    this.status = status;
    if (!this.disposed) this.listeners.forEach((listener) => listener());
  }
  update(values: T) {
    this.values = { ...values };
    this.lastChange = Date.now();
    this.emit(this.pending ? 'Se salvează…' : this.dirty ? 'Nesalvat' : 'Salvat');
    this.schedule();
  }
  private schedule() {
    clearTimeout(this.timer);
    if (this.disposed || !this.dirty) return;
    this.timer = setTimeout(
      () => {
        void this.attempt();
      },
      Math.max(0, 2000 - (Date.now() - this.lastChange)),
    );
  }
  private attempt(): Promise<boolean> {
    clearTimeout(this.timer);
    if (this.pending) return this.pending;
    if (!this.dirty) return Promise.resolve(true);
    const snapshot = { ...this.values };
    if (!this.validate(snapshot)) {
      this.emit('Nesalvat');
      return Promise.resolve(false);
    }
    const patch = this.patch();
    this.emit('Se salvează…');
    this.pending = (async () => {
      try {
        await this.save(patch);
        this.baseline = { ...this.baseline, ...patch };
        this.emit(this.dirty ? 'Nesalvat' : 'Salvat');
        return true;
      } catch (error) {
        this.emit('Nesalvat');
        if (!this.disposed) this.onError(error);
        return false;
      } finally {
        this.pending = undefined;
      }
    })();
    void this.pending.then((ok) => {
      if (ok && this.dirty) this.schedule();
    });
    return this.pending;
  }
  async flush(): Promise<boolean> {
    clearTimeout(this.timer);
    const ok = await this.attempt();
    if (!ok) return false;
    return this.dirty ? this.flush() : true;
  }
  mount() {
    this.disposed = false;
    if (this.dirty) this.schedule();
  }
  dispose() {
    this.disposed = true;
    clearTimeout(this.timer);
    this.listeners.clear();
  }
}
