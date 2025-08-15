export type ASTNode =
  | ProgramNode
  | BlockNode
  | VarDeclNode
  | ConstDeclNode
  | ExprStmtNode
  | PrintNode
  | IfNode
  | WhileNode
  | ForNode
  | BreakNode
  | ContinueNode
  | ReturnNode
  | FunctionDeclNode
  | CallNode
  | AssignmentNode
  | BinaryOpNode
  | UnaryOpNode
  | TernaryNode
  | NumberNode
  | StringNode
  | BooleanNode
  | NullNode
  | IdentifierNode
  | GroupingNode
  | ArrayNode
  | ObjectNode
  | MemberNode      // obj.prop
  | IndexNode;      // thing[expr]

export interface ProgramNode { type: "Program"; body: ASTNode[]; }
export interface BlockNode { type: "Block"; body: ASTNode[]; }

export interface VarDeclNode { type: "VarDecl"; kind: "let"|"var"; name: IdentifierNode; initializer?: ASTNode; }
export interface ConstDeclNode { type: "ConstDecl"; name: IdentifierNode; initializer: ASTNode; }

export interface ExprStmtNode { type: "ExprStmt"; expression: ASTNode; }
export interface PrintNode { type: "Print"; expression: ASTNode; }

export interface IfNode { type: "If"; condition: ASTNode; thenBranch: BlockNode; elseBranch?: BlockNode; }
export interface WhileNode { type: "While"; condition: ASTNode; body: BlockNode; }
export interface ForNode { type: "For"; init?: ASTNode; condition?: ASTNode; update?: ASTNode; body: BlockNode; }
export interface BreakNode { type: "Break"; }
export interface ContinueNode { type: "Continue"; }

export interface ReturnNode { type: "Return"; argument?: ASTNode; }

export interface FunctionDeclNode { type: "FunctionDecl"; name?: IdentifierNode; params: IdentifierNode[]; body: BlockNode; }
export interface CallNode { type: "Call"; callee: ASTNode; args: ASTNode[]; }

export interface AssignmentNode { type: "Assign"; op: string; target: IdentifierNode|MemberNode|IndexNode; value: ASTNode; }

export interface BinaryOpNode { type: "Binary"; operator: string; left: ASTNode; right: ASTNode; }
export interface UnaryOpNode { type: "Unary"; operator: string; right: ASTNode; }
export interface TernaryNode { type: "Ternary"; test: ASTNode; consequent: ASTNode; alternate: ASTNode; }

export interface NumberNode { type: "Number"; value: number; }
export interface StringNode { type: "String"; value: string; }
export interface BooleanNode { type: "Boolean"; value: boolean; }
export interface NullNode { type: "Null"; }

export interface IdentifierNode { type: "Identifier"; name: string; }
export interface GroupingNode { type: "Grouping"; expression: ASTNode; }

export interface ArrayNode { type: "Array"; elements: ASTNode[]; }
export interface ObjectProp { key: string; value: ASTNode; }
export interface ObjectNode { type: "Object"; properties: ObjectProp[]; }

export interface MemberNode { type: "Member"; object: ASTNode; property: IdentifierNode; }
export interface IndexNode { type: "Index"; object: ASTNode; index: ASTNode; }
