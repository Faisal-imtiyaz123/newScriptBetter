// Import the Environment class from another file
import { Environment } from "./Environment";

// Special signal classes for controlling program flow (used in an interpreter)
// `BreakSignal` - used to break out of loops
export class BreakSignal { }

// `ContinueSignal` - used to skip to the next iteration in loops
export class ContinueSignal { }

// `ReturnSignal` - used to return from a function, carrying a return value
export class ReturnSignal {
  constructor(public value: any) {} // store the value being returned
}

// Type alias for built-in functions inside the environment
// BuiltinFn is a function that takes any number of arguments and returns anything
export type BuiltinFn = (...args: any[]) => any;

/**
 * Creates a new global environment preloaded with built-in functions.
 * This is similar to how JavaScript has `console.log`, `Array.length`, etc.
 */
export function createGlobalEnv(): Environment {
  const env = new Environment(); // Create a new empty environment

  // ----------------
  // Console-like function
  // ----------------
  // print(value) → prints the value to console and returns it
  env.declare("print", (v: any) => {
    console.log(v);
    return v; // returning allows print(x) to still give x
  });

  // ----------------
  // Basic utilities
  // ----------------
  // len(x) → returns length of array/string or number of keys in object
  env.declare("len", (x: any) => (
    x == null
      ? 0 // null or undefined → length is 0
      : (Array.isArray(x) || typeof x === "string")
        ? x.length // array or string → length property
        : Object.keys(x).length // object → count its keys
  ));

  // typeOf(x) → returns a string describing the type
  env.declare("typeOf", (x: any) =>
    x === null
      ? "null" // special case for null
      : Array.isArray(x)
        ? "array" // arrays
        : typeof x // everything else (number, string, function, etc.)
  );

  // clock() → returns the current time in seconds
  env.declare("clock", () => (Date.now() / 1000));

  // ----------------
  // range helper
  // ----------------
  // range(n) → [0, 1, 2, ..., n-1]
  // range(a, b, step) → [a, a+step, ..., b-1]
  env.declare("range", (a: number, b?: number, step?: number) => {
    let start = 0, end: number, st = 1;

    if (b === undefined) {
      // Only one argument → range(0, a)
      end = a;
    } else {
      // Two or three arguments → range(a, b, step)
      start = a;
      end = b;
      st = step ?? 1; // default step = 1
    }

    const out = []; // will store the range of numbers

    if (st === 0) throw new Error("range step cannot be 0");

    // If step is positive → count up
    if (st > 0)
      for (let i = start; i < end; i += st) out.push(i);
    else
      // If step is negative → count down
      for (let i = start; i > end; i += st) out.push(i);

    return out;
  });

  // ----------------
  // Array helpers
  // ----------------
  // push(array, value) → pushes value to array, returns new length
  env.declare("push", (arr: any[], v: any) => {
    arr.push(v);
    return arr.length;
  });

  // pop(array) → removes and returns last element of array
  env.declare("pop", (arr: any[]) => arr.pop());

  // ----------------
  // Testing helpers
  // ----------------
  // assert(condition, message) → throws error if condition is false
  env.declare("assert", (cond: any, msg?: string) => {
    if (!cond) throw new Error(msg ?? "assert failed");
    return true;
  });

  // Return the fully prepared environment
  return env;
}
