import {  TokenType, keywords, type Token } from "./tokens";

/**
 * Lexer:
 * - line & block comments: // ... , /* ... *\/
 * - strings: "..." (supports backslash escapes \" \n \t \\ and ${...} passthrough – parser will treat it as a plain string; real templating can be added later)
 */
export class Lexer {
  private src: string;
  private start = 0;
  private current = 0;
  private line = 1;
  private col = 1;

  constructor(src: string) { this.src = src; }

  tokenize(): Token[] {
    const tokens: Token[] = [];
    while (!this.isAtEnd()) {
      this.start = this.current;
      const t = this.scanToken();
      if (t) tokens.push(t);
    }
    tokens.push(this.makeToken(TokenType.EOF, ""));
    return tokens;
  }

  private isAtEnd() { return this.current >= this.src.length; }

  private advance(): string {
    const ch = this.src[this.current++];
    if (ch === "\n") { this.line++; this.col = 1; } else { this.col++; }
    return ch;
  }
  private peek(): string { return this.src[this.current] ?? "\0"; }
  private peekNext(): string { return this.src[this.current + 1] ?? "\0"; }

  private match(expected: string): boolean {
    if (this.isAtEnd()) return false;
    if (this.src[this.current] !== expected) return false;
    this.current++; this.col++;
    return true;
  }

  private makeToken(type: TokenType, lexeme: string, literal?: any): Token {
    return { type, lexeme, literal, line: this.line, col: this.col };
  }

  private skipSpaceComments() {
    while (!this.isAtEnd()) {
      const c = this.peek();
      if (c === " " || c === "\t" || c === "\r" || c === "\n") { this.advance(); continue; }
      if (c === "/" && this.peekNext() === "/") { // line
        while (this.peek() !== "\n" && !this.isAtEnd()) this.advance();
        continue;
      }
      if (c === "/" && this.peekNext() === "*") { // block
        this.advance(); this.advance(); // consume /*
        while (!this.isAtEnd()) {
          if (this.peek() === "*" && this.peekNext() === "/") { this.advance(); this.advance(); break; }
          this.advance();
        }
        continue;
      }
      break;
    }
  }

  private string(): Token {
    let out = "";
    while (!this.isAtEnd() && this.peek() !== '"') {
      const c = this.advance();
      if (c === "\\") {
        const n = this.advance();
        switch (n) {
          case "n": out += "\n"; break;
          case "t": out += "\t"; break;
          case '"': out += '"'; break;
          case "\\": out += "\\"; break;
          default: out += n; break;
        }
      } else {
        out += c;
      }
    }
    if (this.isAtEnd()) throw new Error(`Unterminated string at ${this.line}:${this.col}`);
    this.advance(); // closing "
    return this.makeToken(TokenType.STRING, out, out);
  }

  private number(): Token {
    while (/\d/.test(this.peek())) this.advance();
    if (this.peek() === "." && /\d/.test(this.peekNext())) {
      this.advance();
      while (/\d/.test(this.peek())) this.advance();
    }
    const text = this.src.slice(this.start, this.current);
    return this.makeToken(TokenType.NUMBER, text, Number(text));
  }

  private identifier(): Token {
    while (/[A-Za-z0-9_]/.test(this.peek())) this.advance();
    const text = this.src.slice(this.start, this.current);
    const kw = keywords[text];
    if (kw !== undefined) {
      if (kw === TokenType.TRUE) return this.makeToken(kw, text, true);
      if (kw === TokenType.FALSE) return this.makeToken(kw, text, false);
      if (kw === TokenType.NULL) return this.makeToken(kw, text, null);
      return this.makeToken(kw, text);
    }
    return this.makeToken(TokenType.IDENTIFIER, text);
  }

  private scanToken(): Token | null {
    this.skipSpaceComments();
    if (this.isAtEnd()) return null;

    this.start = this.current;
    const c = this.advance();

    switch (c) {
      case "(": return this.makeToken(TokenType.LEFT_PAREN, c);
      case ")": return this.makeToken(TokenType.RIGHT_PAREN, c);
      case "{": return this.makeToken(TokenType.LEFT_BRACE, c);
      case "}": return this.makeToken(TokenType.RIGHT_BRACE, c);
      case "[": return this.makeToken(TokenType.LEFT_BRACKET, c);
      case "]": return this.makeToken(TokenType.RIGHT_BRACKET, c);
      case ",": return this.makeToken(TokenType.COMMA, c);
      case ".": return this.makeToken(TokenType.DOT, c);
      case ";": return this.makeToken(TokenType.SEMICOLON, c);
      case ":": return this.makeToken(TokenType.COLON, c);
      case "?": return this.makeToken(TokenType.QUESTION, c);
      case "+": return this.makeToken(this.match("=") ? TokenType.PLUS_EQUAL : TokenType.PLUS, this.src.slice(this.start, this.current));
      case "-": return this.makeToken(this.match("=") ? TokenType.MINUS_EQUAL : TokenType.MINUS, this.src.slice(this.start, this.current));
      case "*": return this.makeToken(this.match("=") ? TokenType.STAR_EQUAL : TokenType.STAR, this.src.slice(this.start, this.current));
      case "/": return this.makeToken(this.match("=") ? TokenType.SLASH_EQUAL : TokenType.SLASH, this.src.slice(this.start, this.current));
      case "%": return this.makeToken(this.match("=") ? TokenType.PERCENT_EQUAL : TokenType.PERCENT, this.src.slice(this.start, this.current));

      case "!": return this.makeToken(this.match("=") ? TokenType.BANG_EQUAL : TokenType.BANG, this.src.slice(this.start, this.current));
      case "=": return this.makeToken(this.match("=") ? TokenType.EQUAL_EQUAL : TokenType.EQUAL, this.src.slice(this.start, this.current));
      case ">": return this.makeToken(this.match("=") ? TokenType.GREATER_EQUAL : TokenType.GREATER, this.src.slice(this.start, this.current));
      case "<": return this.makeToken(this.match("=") ? TokenType.LESS_EQUAL : TokenType.LESS, this.src.slice(this.start, this.current));
      case "&": if (this.match("&")) return this.makeToken(TokenType.AND_AND, "&&"); break;
      case "|": if (this.match("|")) return this.makeToken(TokenType.OR_OR, "||"); break;
      case '"': return this.string();
    }

    if (/\d/.test(c)) return this.number();
    if (/[A-Za-z_]/.test(c)) return this.identifier();

    throw new Error(`Unexpected character '${c}' at ${this.line}:${this.col}`);
  }
}
