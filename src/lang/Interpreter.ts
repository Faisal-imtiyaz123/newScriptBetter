
import type { ArrayNode, AssignmentNode, ASTNode, BinaryOpNode, BlockNode, BooleanNode, CallNode, ConstDeclNode, ExprStmtNode, ForNode, FunctionDeclNode, GroupingNode, IdentifierNode, IfNode, IndexNode, MemberNode, NumberNode, ObjectNode, PrintNode, ProgramNode, ReturnNode, StringNode, TernaryNode, UnaryOpNode, VarDeclNode, WhileNode } from "./Ast";
import { Environment } from "./Environment";
import { BreakSignal, ContinueSignal, ReturnSignal, createGlobalEnv } from "./Runtime";

type FnValue = { params: string[]; body: BlockNode; closure: Environment; name?: string };

export class Interpreter {
  private global: Environment;
  private env: Environment;
  private out: (s: string) => void;

  constructor(out?: (s: string) => void) {
    this.global = createGlobalEnv();
    this.env = this.global;
    this.out = out ?? ((s) => console.log(s));
    // override global print to also pipe to UI
    this.global.assign("print", (v: any) => { this.out(String(v)); return v; });
  }

  run(program: ProgramNode) { this.eval(program); }

  private withEnv<T>(fn: () => T, parent?: Environment): T {
    const prev = this.env;
    this.env = parent ?? new Environment(this.env);
    try { return fn(); }
    finally { this.env = prev; }
  }

  // ------- evaluation -------
  private eval(node: ASTNode): any {
    switch (node.type) {
      case "Program":
        for (const s of (node as ProgramNode).body) this.eval(s);
        return;

      case "Block": return this.withEnv(() => {
        for (const s of (node as BlockNode).body) this.eval(s);
      });

      case "VarDecl": {
        const n = node as VarDeclNode;
        const value = n.initializer ? this.eval(n.initializer) : null;
        // `var` hoists to function/global: here we keep it lexical but allow re-declare in same scope? no.
        this.env.declare(n.name.name, value, false);
        return;
      }

      case "ConstDecl": {
        const n = node as ConstDeclNode;
        const value = this.eval(n.initializer);
        this.env.declare(n.name.name, value, true);
        return;
      }

      case "ExprStmt": return this.eval((node as ExprStmtNode).expression);

      case "Print": {
        const v = this.eval((node as PrintNode).expression);
        this.out(String(v));
        return;
      }

      case "If": {
        const n = node as IfNode;
        if (this.truthy(this.eval(n.condition))) return this.eval(n.thenBranch);
        if (n.elseBranch) return this.eval(n.elseBranch);
        return;
      }

      case "While": {
        const n = node as WhileNode;
        loop: while (this.truthy(this.eval(n.condition))) {
          try { this.eval(n.body); }
          catch (sig) {
            if (sig instanceof BreakSignal) break loop;
            if (sig instanceof ContinueSignal) continue loop;
            throw sig;
          }
        }
        return;
      }

      case "For": {
        const n = node as ForNode;
        return this.withEnv(() => {
          if (n.init) this.eval(n.init);
          loop: while (n.condition ? this.truthy(this.eval(n.condition)) : true) {
            try { this.eval(n.body); }
            catch (sig) {
              if (sig instanceof BreakSignal) break loop;
              if (sig instanceof ContinueSignal) { if (n.update) this.eval(n.update); continue loop; }
              throw sig;
            }
            if (n.update) this.eval(n.update);
          }
        });
      }

      case "Break": throw new BreakSignal();
      case "Continue": throw new ContinueSignal();

      case "Return": {
        const n = node as ReturnNode;
        const v = n.argument ? this.eval(n.argument) : null;
        throw new ReturnSignal(v);
      }

      case "FunctionDecl": {
        const n = node as FunctionDeclNode;
        const fn: FnValue = { params: n.params.map(p => p.name), body: n.body, closure: this.env, name: n.name?.name };
        const value = this.makeCallable(fn);
        if (n.name) this.env.declare(n.name.name, value, false);
        return value;
      }

      case "Call": {
        const n = node as CallNode;
        const callee = this.eval(n.callee);
        const args = n.args.map(a => this.eval(a));
        if (typeof callee === "function") {
          return callee(...args);
        }
        if (callee && callee.__callable === true) {
          const fn: FnValue = callee.__fn;
          return this.callUserFn(fn, args);
        }
        throw new Error("Attempted to call non-function");
      }

      case "Assign": {
        const n = node as AssignmentNode;
        const right = this.eval(n.value);

        const assignOp = (cur: any, op: string, val: any) => {
          switch (op) {
            case "=": return val;
            case "+=": return cur + val;
            case "-=": return cur - val;
            case "*=": return cur * val;
            case "/=": return cur / val;
            case "%=": return cur % val;
            default: throw new Error(`Unsupported assignment operator ${op}`);
          }
        };

        if (n.target.type === "Identifier") {
          const name = (n.target as IdentifierNode).name;
          const cur = safeGet(() => this.env.get(name));
          const value = assignOp(cur, n.op, right);
          this.env.assign(name, value);
          return value;
        } else if (n.target.type === "Member") {
          const m = n.target as MemberNode;
          const obj = this.eval(m.object);
          const key = m.property.name;
          const cur = obj?.[key];
          const value = assignOp(cur, n.op, right);
          obj[key] = value;
          return value;
        } else if (n.target.type === "Index") {
          const idx = n.target as IndexNode;
          const obj = this.eval(idx.object);
          const k = this.eval(idx.index);
          const cur = obj?.[k];
          const value = assignOp(cur, n.op, right);
          obj[k] = value;
          return value;
        }
        throw new Error("Invalid assignment target");
      }

      case "Binary": {
        const n = node as BinaryOpNode;
        if (n.operator === "&&") { const l = this.eval(n.left); return this.truthy(l) ? this.eval(n.right) : l; }
        if (n.operator === "||") { const l = this.eval(n.left); return this.truthy(l) ? l : this.eval(n.right); }

        const l = this.eval(n.left);
        const r = this.eval(n.right);
        switch (n.operator) {
          case "+": return l + r;
          case "-": return l - r;
          case "*": return l * r;
          case "/": return l / r;
          case "%": return l % r;
          case "==": return l === r;
          case "!=": return l !== r;
          case ">": return l > r;
          case "<": return l < r;
          case ">=": return l >= r;
          case "<=": return l <= r;
          default: throw new Error(`Unknown operator ${n.operator}`);
        }
      }

      case "Unary": {
        const n = node as UnaryOpNode;
        const v = this.eval(n.right);
        switch (n.operator) {
          case "-": return -v;
          case "!": return !this.truthy(v);
          default: throw new Error(`Unknown unary ${n.operator}`);
        }
      }

      case "Ternary": {
        const n = node as TernaryNode;
        return this.truthy(this.eval(n.test)) ? this.eval(n.consequent) : this.eval(n.alternate);
      }

      case "Number": return (node as NumberNode).value;
      case "String": return (node as StringNode).value;
      case "Boolean": return (node as BooleanNode).value;
      case "Null":   return null;

      case "Identifier": {
        const name = (node as IdentifierNode).name;
        return this.env.get(name);
      }

      case "Grouping": return this.eval((node as GroupingNode).expression);

      case "Array": {
        const n = node as ArrayNode;
        return n.elements.map(e => this.eval(e));
      }

      case "Object": {
        const n = node as ObjectNode;
        const o: any = {};
        for (const p of n.properties) o[p.key] = this.eval(p.value);
        return o;
      }

      case "Member": {
        const n = node as MemberNode;
        const obj = this.eval(n.object);
        return obj?.[n.property.name];
      }

      case "Index": {
        const n = node as IndexNode;
        const obj = this.eval(n.object);
        const k = this.eval(n.index);
        return obj?.[k];
      }

      default: {
        const never: never = node as never;
        throw new Error(`Unhandled node ${(never as any)?.type}`);
      }
    }
  }

  private truthy(v: any) { return !!v; }

  private makeCallable(fn: FnValue) {
    const callable = (...args: any[]) => this.callUserFn(fn, args);
    Object.defineProperty(callable, "__callable", { value: true });
    Object.defineProperty(callable, "__fn", { value: fn });
    if (fn.name) Object.defineProperty(callable, "name", { value: fn.name });
    return callable;
  }

  private callUserFn(fn: FnValue, args: any[]) {
    const callEnv = new Environment(fn.closure);
    fn.params.forEach((p, i) => callEnv.declare(p, args[i], false));
    try {
      return this.withEnv(() => {
        this.eval(fn.body);
        return null;
      }, callEnv);
    } catch (sig) {
      if (sig instanceof ReturnSignal) return sig.value;
      throw sig;
    }
  }
}

function safeGet<T>(fn: () => T): T | undefined {
  try { return fn(); } catch { return undefined; }
}
