export enum TokenType {
  // single
  LEFT_PAREN, RIGHT_PAREN, LEFT_BRACE, RIGHT_BRACE, LEFT_BRACKET, RIGHT_BRACKET,
  COMMA, DOT, SEMICOLON, COLON, QUESTION, // :
  PLUS, MINUS, STAR, SLASH, PERCENT,
  BANG, EQUAL, GREATER, LESS, PIPE,
  AMP,

  // two-char
  BANG_EQUAL, EQUAL_EQUAL, GREATER_EQUAL, LESS_EQUAL,
  AND_AND, OR_OR,
  PLUS_EQUAL, MINUS_EQUAL, STAR_EQUAL, SLASH_EQUAL, PERCENT_EQUAL,
  PLUS_PLUS,MINUS_MINUS,

  // literals
  IDENTIFIER, STRING, NUMBER,

  // keywords
  VAR, LET, CONST, FUNCTION, RETURN, BREAK, CONTINUE,
  IF, ELSE, WHILE, FOR, TRUE, FALSE, NULL, PRINT,
  STRING_TYPE, NUMBER_TYPE, BOOLEAN_TYPE, ANY_TYPE,

  EOF
}

export type Token = {
  type: TokenType;
  lexeme: string;
  literal?: string | number | boolean | null;
  line: number;
  col: number;
};

export const keywords: Record<string, TokenType> = {
  var: TokenType.VAR,
  let: TokenType.LET,
  const: TokenType.CONST,
  function: TokenType.FUNCTION,
  return: TokenType.RETURN,
  break: TokenType.BREAK,
  continue: TokenType.CONTINUE,
  if: TokenType.IF,
  else: TokenType.ELSE,
  while: TokenType.WHILE,
  for: TokenType.FOR,
  true: TokenType.TRUE,
  false: TokenType.FALSE,
  null: TokenType.NULL,
  print: TokenType.PRINT,
  string: TokenType.STRING_TYPE,
  number: TokenType.NUMBER_TYPE,
  boolean: TokenType.BOOLEAN_TYPE,
  any: TokenType.ANY_TYPE, 
};
