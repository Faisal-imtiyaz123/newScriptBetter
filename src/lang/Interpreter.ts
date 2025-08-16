// Import AST node type definitions
import type { 
  ArrayNode, AssignmentNode, ASTNode, BinaryOpNode, BlockNode, BooleanNode, CallNode, 
  ConstDeclNode, ExprStmtNode, ForNode, FunctionDeclNode, GroupingNode, IdentifierNode, 
  IfNode, IndexNode, MemberNode, NumberNode, ObjectNode, PostfixNode, PrintNode, ProgramNode, 
  ReturnNode, StringNode, TernaryNode, UnaryOpNode, VarDeclNode, WhileNode 
} from "./Ast";

// Import the Environment (scope) class
import { Environment } from "./Environment";

// Import runtime signals and a helper to create global environment
import { BreakSignal, ContinueSignal, ReturnSignal, createGlobalEnv } from "./Runtime";

// Structure representing a user-defined function
type FnValue = { 
  params:{name:string,type:string}[];       // parameter names
  body: BlockNode;        // function body block
  closure: Environment;   // environment at function definition (for closures)
  name?: string;     
  returnType?: string;   // optional return type
};

export class Interpreter {
  private global: Environment;    // Global scope
  private env: Environment;       // Current scope (can be nested)
  private out: (s: string) => void; // Output function (e.g., console.log or UI hook)

  constructor(out?: (s: string) => void) {
    // Create global environment (with built-in functions)
    this.global = createGlobalEnv();

    // Start current environment as the global scope
    this.env = this.global;

    // Output function (defaults to console.log if not given)
    this.out = out ?? ((s) => console.log(s));

    // Override the global "print" so it also sends output to UI
    this.global.assign("print", (v: any) => { 
      this.out(String(v)); 
      return v; 
    });
  }

  // Entry point — run a program (AST root node)
  run(program: ProgramNode) { 
    this.eval(program); 
  }

  // Helpeers
  private typeToString(t: any): string {
  switch (t.type) {
    case "NumberType": return "number";
    case "StringType": return "string";
    case "BooleanType": return "boolean";
    case "AnyType": return "any";
    default: return "any";
  }
}
  private withEnv<T>(fn: () => T, parent?: Environment): T {
    const prev = this.env;                       // Remember current env
    this.env = parent ?? new Environment(this.env); // Use given parent or create child scope
    try { 
      return fn();                               // Run the code in new env
    }
    finally { 
      this.env = prev;                           // Restore old env after running
    }
  }

  // ----------- Main evaluation dispatcher -----------
  private eval(node: ASTNode): any {
    switch (node.type) {
      // === Program root ===
      case "Program":
        // Evaluate each statement in program body
        for (const s of (node as ProgramNode).body) this.eval(s);
        return;

      // === Block { ... } ===
      case "Block": 
        return this.withEnv(() => {
          for (const s of (node as BlockNode).body) this.eval(s);
        });

      // === Variable declaration ===
      case "VarDecl": {
        const n = node as VarDeclNode;
        const value = n.initializer ? this.eval(n.initializer) : null;
        const type = n.varType ? this.typeToString(n.varType) : undefined; // Get type if exists
        if(type!=="any" && value!==null && typeof value !== type) {
          throw new Error(`Type mismatch: expected ${type}, got ${typeof value}`);
        }
        this.env.declare(n.name.name, value, false,type); // false → not constant
        return;
      }

      // === Constant declaration ===
      case "ConstDecl": {
        const n = node as ConstDeclNode;
        const value = this.eval(n.initializer);
        const type = n.varType ? this.typeToString(n.varType) : undefined; // Get type if exists
        if (type !== "any" && typeof value !== type) {
          throw new Error(`Type error: const ${n.name.name} is declared as ${type} but got ${typeof value}`);
        }
        this.env.declare(n.name.name, value, true,type); // true → constant
        return;
      }

      // === Expression statement ===
      case "ExprStmt": 
        return this.eval((node as ExprStmtNode).expression);

      // === Print statement ===
      case "Print": {
        const v = this.eval((node as PrintNode).expression);
        this.out(String(v));
        return;
      }

      // === If statement ===
      case "If": {
        const n = node as IfNode;
        if (this.truthy(this.eval(n.condition))) return this.eval(n.thenBranch);
        if (n.elseBranch) return this.eval(n.elseBranch);
        return;
      }

      // === While loop ===
      case "While": {
        const n = node as WhileNode;
        loop: while (this.truthy(this.eval(n.condition))) {
          try { 
            this.eval(n.body); 
          }
          catch (sig) {
            if (sig instanceof BreakSignal) break loop;
            if (sig instanceof ContinueSignal) continue loop;
            throw sig; // Other signals (like return) bubble up
          }
        }
        return;
      }

      // === For loop ===
     case "For": {
  const n = node as ForNode;
  return this.withEnv(() => {
    if (n.init) this.eval(n.init);

    while (n.condition ? this.truthy(this.eval(n.condition)) : true) {
      try {
        this.eval(n.body);
      }
      catch (sig) {
        if (sig instanceof BreakSignal) break; // break out of the while
        if (sig instanceof ContinueSignal) {
          if (n.update) this.eval(n.update); // run update on continue
          continue; // go to next iteration
        }
        throw sig;
      }

      if (n.update) this.eval(n.update);
    }
  });
}
      // === Loop control signals ===
      case "Break": throw new BreakSignal();
      case "Continue": throw new ContinueSignal();

      // === Return statement ===
      case "Return": {
        const n = node as ReturnNode;
        const v = n.argument ? this.eval(n.argument) : null;
        throw new ReturnSignal(v); // Use signal to exit from function
      }

      // === Function declaration ===
      case "FunctionDecl": {
        const n = node as FunctionDeclNode;
        // Create function object with parameters, body, closure, and name
        const fn: FnValue = { 
          params: n.params.map(p => ({ name: p.id.name, type: p.paramType ? this.typeToString(p.paramType) : "any" })), 
          body: n.body, 
          closure: this.env, 
          returnType: n.returnType ? this.typeToString(n.returnType) : "any",
          name: n.name?.name 
        };

        // Wrap in callable wrapper
        const value = this.makeCallable(fn);
        // Store in current scope if named
        if (n.name) this.env.declare(n.name.name, value, false,"function");

        return value;
      }
      
      // === Function call ===
      case "Call": {
        const n = node as CallNode;
        const callee = this.eval(n.callee);         // Evaluate function expression
        const args = n.args.map(a => this.eval(a)); // Evaluate arguments
        console.log(n)
        // If it's a JS-native function, just call it
        if (typeof callee === "function") {
          return callee(...args);
        }
        // If it's a wrapped user-defined function
        if (callee && callee.__callable === true) {
          const fn: FnValue = callee.__fn;
          return this.callUserFn(fn, args);
        }

        // Otherwise, error
        throw new Error("Attempted to call non-function");
      }

      // === Assignment ===
      case "Assign": {
        const n = node as AssignmentNode;
        const right = this.eval(n.value);

        // Helper to apply assignment operators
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

        // Variable assignment
        if (n.target.type === "Identifier") {
          const name = (n.target as IdentifierNode).name;
          const cur = getOrThrow(() => this.env.get(name));
          const value = assignOp(cur, n.op, right);
          this.env.assign(name, value);
          return value;
        } 
        // Object property assignment: obj.key = value
        else if (n.target.type === "Member") {
          const m = n.target as MemberNode;
          const obj = this.eval(m.object);
          const key = m.property.name;
          const cur = obj?.[key];
          const value = assignOp(cur, n.op, right);
          obj[key] = value;
          return value;
        } 
        // Array / index assignment: arr[i] = value
        else if (n.target.type === "Index") {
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

      // === Binary operation ===
      case "Binary": {
        const n = node as BinaryOpNode;
        if (n.operator === "&&") { 
          const l = this.eval(n.left); 
          return this.truthy(l) ? this.eval(n.right) : l; 
        }
        if (n.operator === "||") { 
          const l = this.eval(n.left); 
          return this.truthy(l) ? l : this.eval(n.right); 
        }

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

      // === Unary operation ===
      case "Unary": {
        const n = node as UnaryOpNode;
        const v = this.eval(n.right);
        switch (n.operator) {
          case "-": return -v;
          case "!": return !this.truthy(v);
          case "++":{
            if(n.right.type !== "Identifier") {
              throw new Error("Invalid operand for ++ operator");
            }
            const name = (n.right as IdentifierNode).name;
            const cur = getOrThrow(() => this.env.get(name));
            this.env.assign(name, cur + 1);
            return cur + 1;
          }
          case "--": {
            if(n.right.type !== "Identifier") {
              throw new Error("Invalid operand for -- operator");
            }
            const name = (n.right as IdentifierNode).name;
            const cur = getOrThrow(() => this.env.get(name));
            this.env.assign(name, cur - 1);
            return cur - 1;
          }
          default: throw new Error(`Unknown unary ${n.operator}`);
        }
      }
      case "Postfix": {
        const n = node as PostfixNode;
        if (n.operator === "++" || n.operator === "--") {
          if (n.operand.type !== "Identifier") {
            throw new Error(`Invalid operand for ${n.operator} operator`);
          }
          const name = (n.operand as IdentifierNode).name;
          const cur = getOrThrow(() => this.env.get(name));
          this.env.assign(name, n.operator === "++" ? cur + 1 : cur - 1);
        }else {
          throw new Error(`Unknown postfix operator ${n.operator}`);
        }
        break;
      }
      // === Ternary ===
      case "Ternary": {
        const n = node as TernaryNode;
        return this.truthy(this.eval(n.test)) ? this.eval(n.consequent) : this.eval(n.alternate);
      }

      // === Literals ===
      case "Number": return (node as NumberNode).value;
      case "String": return (node as StringNode).value;
      case "Boolean": return (node as BooleanNode).value;
      case "Null":   return null;

      // === Identifier (variable) ===
      case "Identifier": {
        const name = (node as IdentifierNode).name;
        return this.env.get(name);
      }

      // === Grouping (parentheses) ===
      case "Grouping": return this.eval((node as GroupingNode).expression);

      // === Array literal ===
      case "Array": {
        const n = node as ArrayNode;
        return n.elements.map(e => this.eval(e));
      }

      // === Object literal ===
      case "Object": {
        const n = node as ObjectNode;
        const o: any = {};
        for (const p of n.properties) o[p.key] = this.eval(p.value);
        return o;
      }

      // === Object property access ===
      case "Member": {
        const n = node as MemberNode;
        const obj = this.eval(n.object);
        return obj?.[n.property.name];
      }

      // === Array index access ===
      case "Index": {
        const n = node as IndexNode;
        const obj = this.eval(n.object);
        const k = this.eval(n.index);
        return obj?.[k];
      }

      // === Unhandled node type (error) ===
      default: {
        const never: never = node as never;
        throw new Error(`Unhandled node ${(never as any)?.type}`);
      }
    }
  }

  // Convert any value to boolean (truthy/falsy)
  private truthy(v: any) { return !!v; }

  // Wraps a user-defined function in a callable JS function
  private makeCallable(fn: FnValue) {
    const callable = (...args: any[]) => this.callUserFn(fn, args); // Wrapper function
    Object.defineProperty(callable, "__callable", { value: true }); // Tag it as callable
    Object.defineProperty(callable, "__fn", { value: fn });         // Store the function data
    if (fn.name) Object.defineProperty(callable, "name", { value: fn.name }); // Optional name
    return callable;
  }

  // Actually execute a user-defined function
  private callUserFn(fn: FnValue, args: any[]) {
    if (args.length !== fn.params.length) {
    throw new Error(`Function ${fn.name ?? "<anon>"} expected ${fn.params.length} args, got ${args.length}`);
  }
    const callEnv = new Environment(fn.closure); // Create scope linked to closure

    // Declare each parameter in the function's scope
    fn.params.forEach((p, i) => {
    if (p.type !== "any" && typeof args[i] !== p.type) {
      throw new Error(`Type error: parameter ${p.name} expects ${p.type}, got ${typeof args[i]}`);
    }
    callEnv.declare(p.name, args[i], false, p.type);
  });
    try {
      this.withEnv(() => {
        this.eval(fn.body);  // Execute body
        return null;         // If no return signal, return null
      }, callEnv);
    } 
    catch (sig) {
      if (sig instanceof ReturnSignal) {
        // Handle return
        if(sig.value !== undefined && fn.returnType !== "any" && typeof sig.value !== fn.returnType) {
          throw new Error(`Type error: function ${fn.name ?? "<anon>"} declared to return ${fn.returnType}, got ${typeof sig.value}`);
        }
        return sig.value;
      }
      throw sig; // Other signals bubble up
    }
  }
}

// Helper to get variable safely without throwing
function getOrThrow<T>(fn: () => T,errorMsg?:string): T {
  try { return fn(); } catch { throw new Error(errorMsg ?? "Variable not found"); }
}
