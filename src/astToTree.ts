import type { RawNodeDatum } from "react-d3-tree";
import type { ASTNode } from "./lang/Ast";

export function astToTree(node: ASTNode): RawNodeDatum {
  const name = (node as any).type;
  const attrs: Record<string, string> = {};
  const children: RawNodeDatum[] = [];
  const add = (n?: ASTNode | ASTNode[]) => {
    if (!n) return;
    if (Array.isArray(n)) n.forEach(x => children.push(astToTree(x)));
    else children.push(astToTree(n));
  };

  // small labels
  if ("name" in (node as any)) attrs.name = String((node as any).name);
  if ("value" in (node as any)) attrs.value = String((node as any).value);
  if ("operator" in (node as any)) attrs.op = String((node as any).operator);
  if ("op" in (node as any)) attrs.op = String((node as any).op);
  if ("kind" in (node as any)) attrs.kind = String((node as any).kind);

  switch (node.type) {
    case "Program": add((node as any).body); break;
    case "Block": add((node as any).body); break;
    case "VarDecl": add((node as any).name); add((node as any).initializer); break;
    case "ConstDecl": add((node as any).name); add((node as any).initializer); break;
    case "ExprStmt": add((node as any).expression); break;
    case "Print": add((node as any).expression); break;
    case "If": add((node as any).condition); add((node as any).thenBranch); add((node as any).elseBranch); break;
    case "While": add((node as any).condition); add((node as any).body); break;
    case "For": add((node as any).init); add((node as any).condition); add((node as any).update); add((node as any).body); break;
    case "Return": add((node as any).argument); break;
    case "FunctionDecl": add((node as any).name); add((node as any).params); add((node as any).body); break;
    case "Call": add((node as any).callee); add((node as any).args); break;
    case "Assign": add((node as any).target); add((node as any).value); break;
    case "Binary": add((node as any).left); add((node as any).right); break;
    case "Unary": add((node as any).right); break;
    case "Ternary": add((node as any).test); add((node as any).consequent); add((node as any).alternate); break;
    case "Grouping": add((node as any).expression); break;
    case "Array": add((node as any).elements); break;
    case "Object": add((node as any).properties.map((p:any)=>p.value)); break;
    case "Member": add((node as any).object); add((node as any).property); break;
    case "Index": add((node as any).object); add((node as any).index); break;
    default: /* literals/identifiers */ break;
  }

  const datum: RawNodeDatum = { name, attributes: attrs };
  if (children.length) (datum as any).children = children;
  return datum;
}
