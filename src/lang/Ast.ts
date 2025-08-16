// ------------------------------
// AST (Abstract Syntax Tree) Node Definitions
// ------------------------------

// The ASTNode type is a union of all possible node shapes in our language.
// Every piece of parsed code will be represented as one of these node types.
export type ASTNode =
  | ProgramNode      // The top-level program container
  | BlockNode        // A block of statements { ... }
  | VarDeclNode      // let/var variable declaration
  | ConstDeclNode    // const variable declaration
  | ExprStmtNode     // A standalone expression as a statement
  | PrintNode        // print(expression)
  | IfNode           // if (...) { ... } else { ... }
  | WhileNode        // while loop
  | ForNode          // for loop
  | BreakNode        // break statement
  | ContinueNode     // continue statement
  | ReturnNode       // return statement
  | FunctionDeclNode // function definition
  | CallNode         // function call
  | AssignmentNode   // assignment to variable / object / array
  | BinaryOpNode     // binary operation: a + b, a - b, etc.
  | UnaryOpNode      // unary operation: -a, !a, etc.
  | TernaryNode      // conditional expression: cond ? a : b
  | NumberNode       // numeric literal
  | StringNode       // string literal
  | BooleanNode      // boolean literal
  | NullNode         // null literal
  | IdentifierNode   // variable reference
  | GroupingNode     // parentheses: (expression)
  | ArrayNode        // array literal: [a, b, c]
  | ObjectNode       // object literal: { key: value, ... }
  | MemberNode       // property access: obj.prop
  | IndexNode        // index access: obj[expr]
  | PostfixNode      // postfix increment/decrement: expr++, expr--

export type TypeAnnotation =
  | { type: "NumberType" }
  | { type: "StringType" }
  | { type: "BooleanType" }
  | { type: "AnyType" };
// ------------------------------
// Program & Block nodes
// ------------------------------

// The root node of the program: contains a list of top-level statements
export interface ProgramNode {
  type: "Program";
  body: ASTNode[];
}

// A block node: represents `{ statement1; statement2; ... }`
export interface BlockNode {
  type: "Block";
  body: ASTNode[];
}

// ------------------------------
// Variable declarations
// ------------------------------

// A variable declaration: `let x = expr;` or `var x = expr;`
export interface VarDeclNode {
  type: "VarDecl";
  kind: "let" | "var";       // whether it's let or var
  name: IdentifierNode;   
  varType?:TypeAnnotation   // variable name
  initializer?: ASTNode;     // optional initial value
}

// A constant declaration: `const x = expr;`
export interface ConstDeclNode {
  type: "ConstDecl";
  name: IdentifierNode;      // constant name
  varType?: TypeAnnotation;  // optional type annotation
  initializer: ASTNode;      // required initial value
}

// ------------------------------
// Statements
// ------------------------------

// Expression statement: `expr;`
export interface ExprStmtNode {
  type: "ExprStmt";
  expression: ASTNode;
}

// Print statement: `print(expr);`
export interface PrintNode {
  type: "Print";
  expression: ASTNode;
}

// If statement: `if (condition) { ... } else { ... }`
export interface IfNode {
  type: "If";
  condition: ASTNode;
  thenBranch: ASTNode;       // block executed if condition is true
  elseBranch?: ASTNode;      // optional else block
}

// While loop: `while (condition) { ... }`
export interface WhileNode {
  type: "While";
  condition: ASTNode;
  body: BlockNode;
}

// For loop: `for (init; condition; update) { ... }`
export interface ForNode {
  type: "For";
  init?: ASTNode;              // initialization step
  condition?: ASTNode;         // loop condition
  update?: ASTNode;            // update step
  body: ASTNode;              // loop body
}

// Loop control: `break;`
export interface BreakNode {
  type: "Break";
}

// Loop control: `continue;`
export interface ContinueNode {
  type: "Continue";
}

// Return statement: `return expr;`
export interface ReturnNode {
  type: "Return";
  argument?: ASTNode;           // optional value to return
}

// ------------------------------
// Functions
// ------------------------------

// Function declaration: `function name(params) { body }`
export interface FunctionDeclNode {
  type: "FunctionDecl";
  name?: IdentifierNode;        // optional name (anonymous functions have no name)
  params: { id: IdentifierNode; paramType?: TypeAnnotation }[];
  returnType?: TypeAnnotation;  // optional return type
  body: BlockNode;               // function body
}

// Function call: `callee(arg1, arg2, ...)`
export interface CallNode {
  type: "Call";
  callee: ASTNode;               // thing being called
  args: ASTNode[];               // arguments passed
}

// ------------------------------
// Assignments
// ------------------------------

// Assignment: `target = value`, `target += value`, etc.
export interface AssignmentNode {
  type: "Assign";
  op: string;                    // operator (=, +=, -=, etc.)
  target: IdentifierNode | MemberNode | IndexNode; // variable, property, or index
  value: ASTNode;                 // value being assigned
}

// ------------------------------
// Expressions
// ------------------------------

// Binary operation: `a + b`, `a * b`, etc.
export interface BinaryOpNode {
  type: "Binary";
  operator: string;
  left: ASTNode;
  right: ASTNode;
}

// Unary operation: `-a`, `!a`, etc.
export interface UnaryOpNode {
  type: "Unary";
  operator: string;
  right: ASTNode;
}
export interface PostfixNode {
  type: "Postfix";
  operator: string;
  operand: ASTNode;
}
export interface UpdateExpressionNode {
  type: "UpdateExpression";
  operator: "++" | "--";      // which operator
  argument: IdentifierNode;   // what variable is being updated
  prefix: boolean;            // true = ++i, false = i++
}

// Ternary expression: `condition ? value1 : value2`
export interface TernaryNode {
  type: "Ternary";
  test: ASTNode;                  // condition
  consequent: ASTNode;            // if true
  alternate: ASTNode;             // if false
}

// ------------------------------
// Literals
// ------------------------------

// Number literal: `123`
export interface NumberNode {
  type: "Number";
  value: number;
}

// String literal: `"hello"`
export interface StringNode {
  type: "String";
  value: string;
}

// Boolean literal: `true` or `false`
export interface BooleanNode {
  type: "Boolean";
  value: boolean;
}

// Null literal: `null`
export interface NullNode {
  type: "Null";
}

// ------------------------------
// Identifiers & grouping
// ------------------------------

// Variable name reference: `x`
export interface IdentifierNode {
  type: "Identifier";
  name: string;
}

// Parentheses around an expression: `(expr)`
export interface GroupingNode {
  type: "Grouping";
  expression: ASTNode;
}

// ------------------------------
// Collections
// ------------------------------

// Array literal: `[elem1, elem2, ...]`
export interface ArrayNode {
  type: "Array";
  elements: ASTNode[];
}

// Object property definition inside an object literal
export interface ObjectProp {
  key: string;                   // property name
  value: ASTNode;                 // property value
}

// Object literal: `{ key1: value1, key2: value2 }`
export interface ObjectNode {
  type: "Object";
  properties: ObjectProp[];
}

// ------------------------------
// Object/Array Access
// ------------------------------

// Property access by name: `obj.prop`
export interface MemberNode {
  type: "Member";
  object: ASTNode;                // object being accessed
  property: IdentifierNode;       // property name
}

// Index access by expression: `obj[expr]`
export interface IndexNode {
  type: "Index";
  object: ASTNode;                 // object/array being accessed
  index: ASTNode;                  // index/key expression
}
