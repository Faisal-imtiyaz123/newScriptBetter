import { Environment } from "./Environment";

export class BreakSignal { }
export class ContinueSignal { }
export class ReturnSignal { constructor(public value: any) {} }

export type BuiltinFn = (...args: any[]) => any;

export function createGlobalEnv(): Environment {
  const env = new Environment();

  // console-like
  env.declare("print", (v: any) => { console.log(v); return v; });

  // basics
  env.declare("len", (x: any) => (x == null ? 0 : (Array.isArray(x) || typeof x === "string") ? x.length : Object.keys(x).length));
  env.declare("typeOf", (x: any) => (x === null ? "null" : Array.isArray(x) ? "array" : typeof x));
  env.declare("clock", () => (Date.now() / 1000));

  // range(n) / range(a,b,step)
  env.declare("range", (a: number, b?: number, step?: number) => {
    let start = 0, end: number, st = 1;
    if (b === undefined) { end = a; }
    else { start = a; end = b; st = step ?? 1; }
    const out = [];
    if (st === 0) throw new Error("range step cannot be 0");
    if (st > 0) for (let i = start; i < end; i += st) out.push(i);
    else for (let i = start; i > end; i += st) out.push(i);
    return out;
  });

  // array helpers
  env.declare("push", (arr: any[], v: any) => { arr.push(v); return arr.length; });
  env.declare("pop", (arr: any[]) => arr.pop());

  // testing
  env.declare("assert", (cond: any, msg?: string) => { if (!cond) throw new Error(msg ?? "assert failed"); return true; });

  return env;
}
