type Binding = {
  value: any;
  constant: boolean;
  type?: string; // e.g. "number" | "string" | "boolean" | "any"
};
export class Environment {
  // A map that stores variables in the current scope
  // Key: variable name
  // Value: { value: any, constant: boolean } — holds the actual value & whether it’s a constant (like `const` in JS)
  private values = new Map<string, Binding>();

  // The constructor optionally takes a parent Environment
  // This allows scope chaining (like nested blocks or function scopes)
  constructor(public readonly parent?: Environment) {}
  private checkType(value: any, type: string) {
    switch (type) {
      case "number": return typeof value === "number";
      case "string": return typeof value === "string";
      case "boolean": return typeof value === "boolean";
      case "any": return true;
      default: return true;
    }
  }
  // Declare a new variable in the current scope
  declare(name: string, value: any, constant:boolean, type?: string) {
    // If variable already exists in this scope, throw error
    if (this.values.has(name)) 
      throw new Error(`Variable '${name}' already declared in this scope`);

    // Otherwise, store it in this scope
    this.values.set(name, { value, constant,type });
  }

  // Assign a new value to an existing variable
  assign(name: string, value: any): void {
    if(!this.values.get(name)) throw new Error(`Variable '${name}' is not declared in this scope`);
    const slot = this.values.get(name);
    if(slot?.constant) throw new Error(`Cannot assign to const '${name}'`);
    if(slot?.type && slot.type!=="any"){
      if(!this.checkType(value, slot.type)) throw new Error(`Type mismatch: expected ${slot.type}, got ${typeof value}`);
    }
    slot!.value = value;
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
