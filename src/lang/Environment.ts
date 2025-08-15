export class Environment {
  private values = new Map<string, { value: any; constant: boolean }>();
  constructor(public readonly parent?: Environment) {}

  declare(name: string, value: any, constant = false) {
    if (this.values.has(name)) throw new Error(`Variable '${name}' already declared in this scope`);
    this.values.set(name, { value, constant });
  }

  assign(name: string, value: any): void {
    if (this.values.has(name)) {
      const slot = this.values.get(name)!;
      if (slot.constant) throw new Error(`Cannot assign to const '${name}'`);
      slot.value = value;
      return;
    }
    if (this.parent) return this.parent.assign(name, value);
    throw new Error(`Undefined variable '${name}'`);
  }

  get(name: string): any {
    if (this.values.has(name)) return this.values.get(name)!.value;
    if (this.parent) return this.parent.get(name);
    throw new Error(`Undefined variable '${name}'`);
  }

  hasHere(name: string) { return this.values.has(name); }
}
