import {  TokenType, type Token } from "./tokens";
import type {
    ASTNode, ProgramNode, BlockNode, VarDeclNode, ConstDeclNode, ExprStmtNode, PrintNode,
    IfNode, WhileNode, ForNode, FunctionDeclNode, NumberNode, StringNode, BooleanNode, NullNode,
    IdentifierNode, GroupingNode, ArrayNode, ObjectNode, ObjectProp,
    TypeAnnotation
} from "./Ast";

/**
 * Grammar (modern core):
 *
 * program      -> declaration* EOF
 * declaration  -> varDecl | constDecl | funDecl | statement
 * varDecl      -> ("var" | "let") IDENT ("=" expression)? ";"
 * constDecl    -> "const" IDENT "=" expression ";"
 * funDecl      -> "function" IDENT? "(" params? ")" block
 * params       -> IDENT ("," IDENT)* 
 *
 * statement   -> printStmt | ifStmt | whileStmt | forStmt | breakStmt | continueStmt | returnStmt
 *              | block | exprStmt 
 * printStmt   -> "print" expression ";" 
 * ifStmt      -> "if" "(" expression ")" block ("else" block)? 
 * whileStmt   -> "while" "(" expression ")" block 
 * forStmt     -> "for" "(" (declaration | exprStmt | ";")
 *                         expression? ";" expression? ")" block
 * breakStmt   -> "break" ";" 
 * continueStmt-> "continue" ";" 
 * returnStmt  -> "return" expression? ";" 
 * block       -> "{" declaration* "}" 
 * exprStmt    -> expression ";" 
 *
 * expression  -> assignment 
 * assignment  -> (callOrMember) ( "=" | "+="|"-="|"*="|"/="|"%=" ) assignment | ternary 
 * ternary     -> logic_or ("?" expression ":" expression)? 
 * logic_or    -> logic_and ( "||" logic_and )* 
 * logic_and   -> equality ( "&&" equality )* 
 * equality    -> comparison ( ("==" | "!=") comparison )* 
 * comparison  -> term ( (">" | ">=" | "<" | "<=") term )* 
 * term        -> factor ( ("+" | "-") factor )* 
 * factor      -> unary ( ("*" | "/" | "%") unary )* 
 * unary       -> ("!" | "-","++" | "--") unary | postfix ;
 * postfix    --> callOrMember ("++"|"--")*
 * callOrMember-> primary ( "(" args? ")" | "." IDENT | "[" expression "]" )* 
 * args        -> expression ("," expression)* ;
 * primary     -> NUMBER | STRING | TRUE | FALSE | NULL | IDENT | "(" expression ")"
 *              | array | object | functionExpr 
 * array       -> "[" elements? "]" 
 * elements    -> expression ("," expression)* 
 * object      -> "{" (IDENT ":" expression) ("," IDENT ":" expression)* "}" | "{}" 
 * functionExpr-> "function" "(" params? ")" block 
 */

export class Parser {
  private tokens: Token[];
  private current = 0;

  constructor(tokens: Token[]) { this.tokens = tokens; }

  parseProgram(): ProgramNode {
    const body: ASTNode[] = [];
    while (!this.isAtEnd()) body.push(this.declaration());
    return { type: "Program", body };
  }

  // helpers
  private peek(): Token { return this.tokens[this.current]; }
  private previous(): Token { return this.tokens[this.current - 1]; }
  private isAtEnd(): boolean { return this.peek().type === TokenType.EOF; }
  private advance(): Token { if (!this.isAtEnd()) this.current++; return this.previous(); }
  private check(type: TokenType): boolean { return !this.isAtEnd() && this.peek().type === type; }
  private match(...types: TokenType[]): boolean { for (const t of types) { if (this.check(t)) { this.advance(); return true; } } return false; }
  private consume(type: TokenType, msg: string): Token { if (this.check(type)) return this.advance(); throw new Error(`${msg} at '${this.peek().lexeme}'`); }
  private parseTypeAnnotation(): TypeAnnotation {
  if (this.match(TokenType.NUMBER_TYPE)) return { type: "NumberType" };
  if (this.match(TokenType.STRING_TYPE)) return { type: "StringType" };
  if (this.match(TokenType.BOOLEAN_TYPE)) return { type: "BooleanType" };
  if (this.match(TokenType.ANY_TYPE)) return { type: "AnyType" };
  throw new Error("Expected type annotation");
}
 private inferType(t: any): TypeAnnotation {
  switch (typeof t) {
    case "number": return {type: "NumberType"};
    case "string": return {type: "StringType"};
    case "boolean": return {type: "BooleanType"};
    default: return {type: "AnyType"};
  }
  }

  private declaration(): ASTNode {
    if (this.match(TokenType.VAR)) return this.varDecl("var");
    if (this.match(TokenType.LET)) return this.varDecl("let");
    if (this.match(TokenType.CONST)) return this.constDecl();
    if (this.match(TokenType.FUNCTION)) return this.funDecl(true);
    return this.statement();
  }

  private varDecl(kind: "var"|"let"): VarDeclNode {
    const nameTok = this.consume(TokenType.IDENTIFIER, "Expected variable name");
    let varType: TypeAnnotation | undefined ;
    if (this.match(TokenType.COLON)) varType = this.parseTypeAnnotation();
    let initializer: ASTNode | undefined;
    if (this.match(TokenType.EQUAL)) initializer = this.expression();
    if(initializer!==undefined && varType===undefined)varType = this.inferType(initializer);
    this.consume(TokenType.SEMICOLON, "Expected ';' after variable declaration");
    return { type: "VarDecl", kind, name: { type: "Identifier", name: nameTok.lexeme }, varType, initializer };
  }

  private constDecl(): ConstDeclNode {
    const nameTok = this.consume(TokenType.IDENTIFIER, "Expected constant name");
    let varType: TypeAnnotation | undefined;
    if (this.match(TokenType.COLON)) varType = this.parseTypeAnnotation();
    this.consume(TokenType.EQUAL, "Expected '=' after const name");
    const init = this.expression();
    if(varType===undefined)varType = this.inferType(init);
    this.consume(TokenType.SEMICOLON, "Expected ';' after const");
    return { type: "ConstDecl", name: { type: "Identifier", name: nameTok.lexeme }, varType, initializer: init };
  }

  private funDecl(named: boolean): FunctionDeclNode {
    let name: IdentifierNode | undefined;
    if (named && this.check(TokenType.IDENTIFIER)) {
      name = { type: "Identifier", name: this.advance().lexeme };
    }
    this.consume(TokenType.LEFT_PAREN, "Expected '(' after function");
    const params: {id:IdentifierNode,paramType?:TypeAnnotation}[] = [];
    if (!this.check(TokenType.RIGHT_PAREN)) {
      do {
        const p = this.consume(TokenType.IDENTIFIER, "Expected parameter name");
        let paramType: TypeAnnotation | undefined;
        if (this.match(TokenType.COLON)) paramType = this.parseTypeAnnotation();
        params.push({ id: { type: "Identifier", name: p.lexeme }, paramType });
      } while (this.match(TokenType.COMMA));
    }
    this.consume(TokenType.RIGHT_PAREN, "Expected ')' after parameters");
    let returnType: TypeAnnotation | undefined;
    if (this.match(TokenType.COLON)) returnType = this.parseTypeAnnotation();
    const body = this.block();
    return { type: "FunctionDecl", name, params, returnType, body };
  }

  private statement(): ASTNode {
    if (this.match(TokenType.PRINT)) return this.printStmt();
    if (this.match(TokenType.IF)) return this.ifStmt();
    if (this.match(TokenType.WHILE)) return this.whileStmt();
    if (this.match(TokenType.FOR)) return this.forStmt();
    if (this.match(TokenType.BREAK)) { this.consume(TokenType.SEMICOLON, "Expected ';' after break"); return { type: "Break" }; }
    if (this.match(TokenType.CONTINUE)) { this.consume(TokenType.SEMICOLON, "Expected ';' after continue"); return { type: "Continue" }; }
    if (this.match(TokenType.RETURN)) {
      let arg: ASTNode | undefined;
      if (!this.check(TokenType.SEMICOLON)) arg = this.expression();
      this.consume(TokenType.SEMICOLON, "Expected ';' after return");
      return { type: "Return", argument: arg };
    }
    if (this.check(TokenType.LEFT_BRACE)) return this.block();
    if (this.check(TokenType.FUNCTION)) return this.funDecl(false);
    return this.exprStmt();
  }

  private printStmt(): PrintNode {
    const expr = this.expression();
    this.consume(TokenType.SEMICOLON, "Expected ';' after print");
    return { type: "Print", expression: expr };
  }

  private ifStmt(): IfNode {
    this.consume(TokenType.LEFT_PAREN, "Expected '(' after 'if'");
    const cond = this.expression();
    this.consume(TokenType.RIGHT_PAREN, "Expected ')' after condition");
    const thenBranch = this.statement();
    let elseBranch: BlockNode | undefined;
    if (this.match(TokenType.ELSE)) {
        elseBranch = this.block();
    }
    return { type: "If", condition: cond, thenBranch, elseBranch };
}

  private whileStmt(): WhileNode {
    this.consume(TokenType.LEFT_PAREN, "Expected '(' after while");
    const cond = this.expression();
    this.consume(TokenType.RIGHT_PAREN, "Expected ')' after condition");
    const body = this.block();
    return { type: "While", condition: cond, body };
  }

  private forStmt(): ForNode {
    this.consume(TokenType.LEFT_PAREN, "Expected '(' after for");

    let init: ASTNode | undefined;
    if (this.match(TokenType.SEMICOLON)) {
      init = undefined;
    } else if (this.match(TokenType.VAR)) {
      init = this.varDecl("var");
    } else if (this.match(TokenType.LET)) {
      init = this.varDecl("let");
    } else if (this.match(TokenType.CONST)) {
      init = this.constDecl();
    } else {
      init = this.exprStmt();
    }

    let condition: ASTNode | undefined;
    if (!this.check(TokenType.SEMICOLON)) condition = this.expression();
    this.consume(TokenType.SEMICOLON, "Expected ';' after for condition");

    let update: ASTNode | undefined;
    if (!this.check(TokenType.RIGHT_PAREN)) update = this.expression();
    this.consume(TokenType.RIGHT_PAREN, "Expected ')' after for clauses");

    const body = this.statement();
    return { type: "For", init, condition, update, body };
  }

  private block(): BlockNode {
    const body: ASTNode[] = [];
    this.consume(TokenType.LEFT_BRACE, "Expected '{' to start block");
    while (!this.check(TokenType.RIGHT_BRACE) && !this.isAtEnd()) body.push(this.declaration());
    this.consume(TokenType.RIGHT_BRACE, "Expected '}' after block");
    return { type: "Block", body };
  }

  private exprStmt(): ExprStmtNode {
    const expr = this.expression();
    this.consume(TokenType.SEMICOLON, "Expected ';' after expression");
    return { type: "ExprStmt", expression: expr };
  }

  // expressions
  private expression(): ASTNode { return this.assignment(); }

  private assignment(): ASTNode {
    const left = this.ternary();
    if (this.match(
      TokenType.EQUAL, TokenType.PLUS_EQUAL, TokenType.MINUS_EQUAL,
      TokenType.STAR_EQUAL, TokenType.SLASH_EQUAL, TokenType.PERCENT_EQUAL
    )) {
      const op = this.previous().lexeme;
      const value = this.assignment();
      if (left.type === "Identifier" || left.type === "Member" || left.type === "Index") {
        return { type: "Assign", op, target: left as any, value };
      }
      throw new Error("Invalid assignment target");
    }
    return left;
  }

  private ternary(): ASTNode {
    let expr = this.logicOr();
    if (this.match(TokenType.QUESTION)) {
      const thenExpr = this.expression();
      this.consume(TokenType.COLON, "Expected ':' in ternary");
      const elseExpr = this.expression();
      expr = { type: "Ternary", test: expr, consequent: thenExpr, alternate: elseExpr };
    }
    return expr;
  }

  private logicOr(): ASTNode {
    let expr = this.logicAnd();
    while (this.match(TokenType.OR_OR)) {
      const right = this.logicAnd();
      expr = { type: "Binary", operator: "||", left: expr, right };
    }
    return expr;
  }

  private logicAnd(): ASTNode {
    let expr = this.equality();
    while (this.match(TokenType.AND_AND)) {
      const right = this.equality();
      expr = { type: "Binary", operator: "&&", left: expr, right };
    }
    return expr;
  }

  private equality(): ASTNode {
    let expr = this.comparison();
    while (this.match(TokenType.EQUAL_EQUAL, TokenType.BANG_EQUAL)) {
      const op = this.previous().lexeme;
      const right = this.comparison();
      expr = { type: "Binary", operator: op, left: expr, right };
    }
    return expr;
  }

  private comparison(): ASTNode {
    let expr = this.term();
    while (this.match(TokenType.GREATER, TokenType.GREATER_EQUAL, TokenType.LESS, TokenType.LESS_EQUAL)) {
      const op = this.previous().lexeme;
      const right = this.term();
      expr = { type: "Binary", operator: op, left: expr, right };
    }
    return expr;
  }

  private term(): ASTNode {
    let expr = this.factor();
    while (this.match(TokenType.PLUS, TokenType.MINUS)) {
      const op = this.previous().lexeme;
      const right = this.factor();
      expr = { type: "Binary", operator: op, left: expr, right };
    }
    return expr;
  }

  private factor(): ASTNode {
    let expr = this.unary();
    while (this.match(TokenType.STAR, TokenType.SLASH, TokenType.PERCENT)) {
      const op = this.previous().lexeme;
      const right = this.unary();
      expr = { type: "Binary", operator: op, left: expr, right };
    }
    return expr;
  }

  private unary(): ASTNode {
    if (this.match(TokenType.BANG, TokenType.MINUS, TokenType.PLUS_PLUS, TokenType.MINUS_MINUS)) {
      const op = this.previous().lexeme;
      const right = this.unary();
      return { type: "Unary", operator: op, right };
    }
    return this.postfix();
  }

  private postfix(): ASTNode {
    let expr = this.callOrMember();
    while (this.match(TokenType.PLUS_PLUS, TokenType.MINUS_MINUS)) {
      const op = this.previous().lexeme;
      expr = { type: "Postfix", operator: op, operand: expr };
    }
    return expr;
  }

  private callOrMember(): ASTNode {
    let expr = this.primary();
    while (true) {
      if (this.match(TokenType.LEFT_PAREN)) {
        const args: ASTNode[] = [];
        if (!this.check(TokenType.RIGHT_PAREN)) {
          do { args.push(this.expression()); } while (this.match(TokenType.COMMA));
        }
        this.consume(TokenType.RIGHT_PAREN, "Expected ')' after arguments");
        expr = { type: "Call", callee: expr, args };
      } else if (this.match(TokenType.DOT)) {
        const name = this.consume(TokenType.IDENTIFIER, "Expected property name after '.'").lexeme;
        expr = { type: "Member", object: expr, property: { type: "Identifier", name } };
      } else if (this.match(TokenType.LEFT_BRACKET)) {
        const index = this.expression();
        this.consume(TokenType.RIGHT_BRACKET, "Expected ']' after index");
        expr = { type: "Index", object: expr, index };
      } else break;
    }
    return expr;
  }

  private array(): ArrayNode {
    const elements: ASTNode[] = [];
    if (!this.check(TokenType.RIGHT_BRACKET)) {
      do { elements.push(this.expression()); } while (this.match(TokenType.COMMA));
    }
    this.consume(TokenType.RIGHT_BRACKET, "Expected ']' after array");
    return { type: "Array", elements };
  }

  private object(): ObjectNode {
    const properties: ObjectProp[] = [];
    if (!this.check(TokenType.RIGHT_BRACE)) {
      do {
        const keyTok = this.consume(TokenType.IDENTIFIER, "Expected object key");
        this.consume(TokenType.COLON, "Expected ':' after key");
        const value = this.expression();
        properties.push({ key: keyTok.lexeme, value });
      } while (this.match(TokenType.COMMA));
    }
    this.consume(TokenType.RIGHT_BRACE, "Expected '}' after object");
    return { type: "Object", properties };
  }

  private functionExpr(): FunctionDeclNode {
    // current token is FUNCTION (already matched by caller)
    this.consume(TokenType.LEFT_PAREN, "Expected '(' after function");
    const params: {id:IdentifierNode,paramType?:TypeAnnotation}[] = [];
    if (!this.check(TokenType.RIGHT_PAREN)) {
      do {
        const p = this.consume(TokenType.IDENTIFIER, "Expected parameter name");
        let paramType: TypeAnnotation | undefined;
        if(this.match(TokenType.COLON)) paramType = this.parseTypeAnnotation();
        params.push({ id: { type: "Identifier", name: p.lexeme }, paramType });
      } while (this.match(TokenType.COMMA));
    }
    this.consume(TokenType.RIGHT_PAREN, "Expected ')' after parameters");
    const body = this.block();
    return { type: "FunctionDecl", params, body };
  }

  private primary(): ASTNode {
    if (this.match(TokenType.FALSE))  return { type: "Boolean", value: false } as BooleanNode;
    if (this.match(TokenType.TRUE))   return { type: "Boolean", value: true } as BooleanNode;
    if (this.match(TokenType.NULL))   return { type: "Null" } as NullNode;

    if (this.match(TokenType.NUMBER)) return { type: "Number", value: Number(this.previous().literal) } as NumberNode;
    if (this.match(TokenType.STRING)) return { type: "String", value: String(this.previous().literal) } as StringNode;
    if (this.match(TokenType.IDENTIFIER)) return { type: "Identifier", name: this.previous().lexeme } as IdentifierNode;

    if (this.match(TokenType.LEFT_PAREN)) {
      const expr = this.expression();
      this.consume(TokenType.RIGHT_PAREN, "Expected ')' after expression");
      return { type: "Grouping", expression: expr } as GroupingNode;
    }

    if (this.match(TokenType.LEFT_BRACKET)) return this.array();
    if (this.match(TokenType.LEFT_BRACE))   return this.object();

    if (this.match(TokenType.FUNCTION)) return this.functionExpr();

    throw new Error(`Expected expression near '${this.peek().lexeme}'`);
  }
}
