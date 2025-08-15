export class Environment {
  // A map that stores variables in the current scope
  // Key: variable name
  // Value: { value: any, constant: boolean } — holds the actual value & whether it’s a constant (like `const` in JS)
  private values = new Map<string, { value: any; constant: boolean }>();

  // The constructor optionally takes a parent Environment
  // This allows scope chaining (like nested blocks or function scopes)
  constructor(public readonly parent?: Environment) {}

  // Declare a new variable in the current scope
  declare(name: string, value: any, constant = false) {
    // If variable already exists in this scope, throw error
    if (this.values.has(name)) 
      throw new Error(`Variable '${name}' already declared in this scope`);

    // Otherwise, store it in this scope
    this.values.set(name, { value, constant });
  }

  // Assign a new value to an existing variable
  assign(name: string, value: any): void {
    // If variable exists in current scope
    if (this.values.has(name)) {
      const slot = this.values.get(name)!; // Get stored {value, constant} object

      // If it's constant, disallow re-assignment
      if (slot.constant) 
        throw new Error(`Cannot assign to const '${name}'`);

      // Otherwise, update the value
      slot.value = value;
      return; // Done
    }

    // If not in current scope, try assigning in the parent scope
    if (this.parent) 
      return this.parent.assign(name, value);

    // If variable not found anywhere, throw error
    throw new Error(`Undefined variable '${name}'`);
  }

  // Retrieve a variable's value
  get(name: string): any {
    // If variable exists in current scope
    if (this.values.has(name)) 
      return this.values.get(name)!.value;

    // If not, try getting it from parent scope
    if (this.parent) 
      return this.parent.get(name);

    // If still not found, throw error
    throw new Error(`Undefined variable '${name}'`);
  }

  // Check if variable exists only in THIS scope (no parents)
  hasHere(name: string) { 
    return this.values.has(name); 
  }
}
