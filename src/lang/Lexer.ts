import { TokenType, keywords, type Token } from "./tokens";

/**
 * Lexer: Turns raw source code into an array of tokens.
 * 
 * Handles:
 * - Line & block comments: // ... , /* ... *\/
 * - Strings: "..." with escapes like \" \n \t \\
 * - Numbers (ints & floats)
 * - Identifiers & keywords
 * - Operators & punctuation
 */
export class Lexer {
  // The full source code
  private src: string;
  // Position where the current token starts
  private start = 0;
  // Current scanning position (cursor in the source string)
  private current = 0;
  // Current line and column (for error messages)
  private line = 1;
  private col = 1;

  // Store the source code when creating the lexer
  constructor(src: string) {
    this.src = src;
  }

  /**
   * Main entry point: tokenize the entire source.
   * Returns an array of Token objects.
   */
  tokenize(): Token[] {
    const tokens: Token[] = [];
    while (!this.isAtEnd()) {
      this.start = this.current; // mark the beginning of the next token
      const t = this.scanToken(); // try to scan a token
      if (t) tokens.push(t); // if valid, push it
    }
    // At the end, push an EOF token to mark end of file
    tokens.push(this.makeToken(TokenType.EOF, ""));
    return tokens;
  }

  /** Check if we've reached the end of source */
  private isAtEnd() {
    return this.current >= this.src.length;
  }

  /**
   * Move forward by one character and return it.
   * Also keeps track of line & column numbers.
   */
  private advance(): string {
    const ch = this.src[this.current++];
    if (ch === "\n") {
      this.line++;
      this.col = 1;
    } else {
      this.col++;
    }
    return ch;
  }

  /** Look at the current character without consuming it */
  private peek(): string {
    return this.src[this.current] ?? "\0";
  }

  /** Look ahead one character beyond the current one */
  private peekNext(): string {
    return this.src[this.current + 1] ?? "\0";
  }

  /**
   * If the current character matches `expected`,
   * consume it and return true; else return false.
   */
  private match(expected: string): boolean {
    if (this.isAtEnd()) return false;
    if (this.src[this.current] !== expected) return false;
    this.current++;
    this.col++;
    return true;
  }

  /**
   * Create a Token object.
   * `literal` is an optional actual value (like number or boolean).
   */
  private makeToken(type: TokenType, lexeme: string, literal?: any): Token {
    return { type, lexeme, literal, line: this.line, col: this.col };
  }

  /**
   * Skip whitespace and comments.
   * Handles:
   *  - spaces, tabs, carriage returns, newlines
   *  - // line comments
   *  - /* block comments *\/
   */
  private skipSpaceComments() {
    while (!this.isAtEnd()) {
      const c = this.peek();

      // Whitespace characters
      if (c === " " || c === "\t" || c === "\r" || c === "\n") {
        this.advance();
        continue;
      }

      // Line comment: consume until newline
      if (c === "/" && this.peekNext() === "/") {
        while (this.peek() !== "\n" && !this.isAtEnd()) this.advance();
        continue;
      }

      // Block comment: consume until closing */
      if (c === "/" && this.peekNext() === "*") {
        this.advance(); // consume /
        this.advance(); // consume *
        while (!this.isAtEnd()) {
          if (this.peek() === "*" && this.peekNext() === "/") {
            this.advance(); // *
            this.advance(); // /
            break;
          }
          this.advance();
        }
        continue;
      }

      break; // No more whitespace/comments
    }
  }

  /**
   * Read a string literal until closing quote.
   * Supports escapes like \n, \t, \", and \\.
   */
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
          default: out += n; break; // unrecognized escape, just add raw
        }
      } else {
        out += c;
      }
    }
    if (this.isAtEnd()) throw new Error(`Unterminated string at ${this.line}:${this.col}`);
    this.advance(); // closing quote
    return this.makeToken(TokenType.STRING, out, out);
  }

  /** Read a number (integer or float) */
  private number(): Token {
    // Consume digits before decimal point
    while (/\d/.test(this.peek())) this.advance();

    // If we see a decimal point and more digits, consume them
    if (this.peek() === "." && /\d/.test(this.peekNext())) {
      this.advance(); // consume "."
      while (/\d/.test(this.peek())) this.advance();
    }

    const text = this.src.slice(this.start, this.current);
    return this.makeToken(TokenType.NUMBER, text, Number(text));
  }

  /**
   * Read an identifier or keyword.
   * Identifiers: letters, digits, underscores (but not starting with digit)
   * Keywords: looked up in `keywords` map.
   */
  private identifier(): Token {
    while (/[A-Za-z0-9_]/.test(this.peek())) this.advance();
    const text = this.src.slice(this.start, this.current);
    const kw = keywords[text];

    if (kw !== undefined) {
      // Convert keyword literals directly into JS values
      if (kw === TokenType.TRUE) return this.makeToken(kw, text, true);
      if (kw === TokenType.FALSE) return this.makeToken(kw, text, false);
      if (kw === TokenType.NULL) return this.makeToken(kw, text, null);
      return this.makeToken(kw, text);
    }

    // If not a keyword, it's just an identifier
    return this.makeToken(TokenType.IDENTIFIER, text);
  }

  /**
   * Scan the next token starting at `current`.
   */
  private scanToken(): Token | null {
    this.skipSpaceComments();
    if (this.isAtEnd()) return null;

    this.start = this.current; // mark token start
    const c = this.advance();

    // Single-character tokens and some two-character operators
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

      // Arithmetic operators with optional = suffix
      case "+": 
      if(this.match("+")) return this.makeToken(TokenType.PLUS_PLUS, this.src.slice(this.start, this.current));
      if(this.match("=")) return this.makeToken(TokenType.PLUS_EQUAL, this.src.slice(this.start, this.current));
      return this.makeToken(TokenType.PLUS, this.src.slice(this.start, this.current));
      case "-": 
      if(this.match("-")) return this.makeToken(TokenType.MINUS_MINUS, this.src.slice(this.start, this.current));
      if(this.match("=")) return this.makeToken(TokenType.MINUS_EQUAL, this.src.slice(this.start, this.current));
      return this.makeToken(TokenType.MINUS, this.src.slice(this.start, this.current));
      case "*": return this.makeToken(this.match("=") ? TokenType.STAR_EQUAL : TokenType.STAR, this.src.slice(this.start, this.current));
      case "/": return this.makeToken(this.match("=") ? TokenType.SLASH_EQUAL : TokenType.SLASH, this.src.slice(this.start, this.current));
      case "%": return this.makeToken(this.match("=") ? TokenType.PERCENT_EQUAL : TokenType.PERCENT, this.src.slice(this.start, this.current));

      // Comparison / equality
      case "!": return this.makeToken(this.match("=") ? TokenType.BANG_EQUAL : TokenType.BANG, this.src.slice(this.start, this.current));
      case "=": return this.makeToken(this.match("=") ? TokenType.EQUAL_EQUAL : TokenType.EQUAL, this.src.slice(this.start, this.current));
      case ">": return this.makeToken(this.match("=") ? TokenType.GREATER_EQUAL : TokenType.GREATER, this.src.slice(this.start, this.current));
      case "<": return this.makeToken(this.match("=") ? TokenType.LESS_EQUAL : TokenType.LESS, this.src.slice(this.start, this.current));

      // Logical operators
     case "&":
     if (this.match("&")) return this.makeToken(TokenType.AND_AND, "&&");
     return this.makeToken(TokenType.AMP, "&");

     case "|":
     if (this.match("|")) return this.makeToken(TokenType.OR_OR, "||");
     return this.makeToken(TokenType.PIPE, "|");

      // Strings
      case '"': return this.string();
    }

    // Numbers
    if (/\d/.test(c)) return this.number();

    // Identifiers & keywords
    if (/[A-Za-z_]/.test(c)) return this.identifier();

    // If nothing matched, it's an error
    throw new Error(`Unexpected character '${c}' at ${this.line}:${this.col}`);
  }
}
