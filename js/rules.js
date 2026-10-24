// Complete Standalone Chess Rules Engine
class ChessGame {
  constructor(fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1') {
    this.board = Array(8).fill(null).map(() => Array(8).fill(null));
    this.turn = 'w';
    this.castling = { K: true, Q: true, k: true, q: true };
    this.enPassant = null; // [r, c] or null
    this.halfMoves = 0;
    this.fullMoves = 1;
    this.history = [];
    this.capturedPieces = { w: [], b: [] }; // Pieces captured BY white and BY black
    this.loadFen(fen);
  }

  reset() {
    this.loadFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    this.history = [];
    this.capturedPieces = { w: [], b: [] };
  }

  loadFen(fen) {
    const parts = fen.trim().split(/\s+/);
    const rows = parts[0].split('/');
    this.board = Array(8).fill(null).map(() => Array(8).fill(null));

    for (let r = 0; r < 8; r++) {
      let c = 0;
      for (const char of rows[r]) {
        if (/\d/.test(char)) {
          c += parseInt(char, 10);
        } else {
          this.board[r][c] = char;
          c++;
        }
      }
    }

    this.turn = parts[1] || 'w';
    const cast = parts[2] || '-';
    this.castling = {
      K: cast.includes('K'),
      Q: cast.includes('Q'),
      k: cast.includes('k'),
      q: cast.includes('q')
    };

    if (parts[3] && parts[3] !== '-') {
      const col = parts[3].charCodeAt(0) - 97;
      const row = 8 - parseInt(parts[3][1], 10);
      this.enPassant = [row, col];
    } else {
      this.enPassant = null;
    }

    this.halfMoves = parseInt(parts[4] || '0', 10);
    this.fullMoves = parseInt(parts[5] || '1', 10);
  }

  getFen() {
    let fen = '';
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      for (let c = 0; c < 8; c++) {
        const piece = this.board[r][c];
        if (!piece) {
          empty++;
        } else {
          if (empty > 0) {
            fen += empty;
            empty = 0;
          }
          fen += piece;
        }
      }
      if (empty > 0) fen += empty;
      if (r < 7) fen += '/';
    }

    fen += ` ${this.turn} `;
    let cast = '';
    if (this.castling.K) cast += 'K';
    if (this.castling.Q) cast += 'Q';
    if (this.castling.k) cast += 'k';
    if (this.castling.q) cast += 'q';
    fen += cast.length ? cast : '-';

    if (this.enPassant) {
      const colName = String.fromCharCode(97 + this.enPassant[1]);
      const rowName = 8 - this.enPassant[0];
      fen += ` ${colName}${rowName} `;
    } else {
      fen += ' - ';
    }

    fen += `${this.halfMoves} ${this.fullMoves}`;
    return fen;
  }

  isWhite(piece) {
    return piece && piece === piece.toUpperCase();
  }

  isBlack(piece) {
    return piece && piece === piece.toLowerCase();
  }

  getPieceColor(piece) {
    if (!piece) return null;
    return this.isWhite(piece) ? 'w' : 'b';
  }

  inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  // Generate pseudo-legal moves for a piece at (r, c)
  getPseudoMoves(r, c) {
    const piece = this.board[r][c];
    if (!piece) return [];
    const color = this.getPieceColor(piece);
    const enemy = color === 'w' ? 'b' : 'w';
    const moves = [];
    const type = piece.toLowerCase();

    // 1. PAWN
    if (type === 'p') {
      const dir = color === 'w' ? -1 : 1;
      const startRow = color === 'w' ? 6 : 1;
      const promRow = color === 'w' ? 0 : 7;

      // 1-step forward
      const f1 = r + dir;
      if (this.inBounds(f1, c) && !this.board[f1][c]) {
        if (f1 === promRow) {
          ['q', 'r', 'b', 'n'].forEach(pr => moves.push({ from: [r, c], to: [f1, c], promotion: color === 'w' ? pr.toUpperCase() : pr }));
        } else {
          moves.push({ from: [r, c], to: [f1, c] });
          // 2-step forward
          const f2 = r + 2 * dir;
          if (r === startRow && !this.board[f2][c]) {
            moves.push({ from: [r, c], to: [f2, c], isDoublePawn: true });
          }
        }
      }

      // Diagonal captures
      for (const dc of [-1, 1]) {
        const nr = r + dir;
        const nc = c + dc;
        if (this.inBounds(nr, nc)) {
          const target = this.board[nr][nc];
          if (target && this.getPieceColor(target) === enemy) {
            if (nr === promRow) {
              ['q', 'r', 'b', 'n'].forEach(pr => moves.push({ from: [r, c], to: [nr, nc], promotion: color === 'w' ? pr.toUpperCase() : pr, captured: target }));
            } else {
              moves.push({ from: [r, c], to: [nr, nc], captured: target });
            }
          } else if (this.enPassant && this.enPassant[0] === nr && this.enPassant[1] === nc) {
            // En Passant
            moves.push({ from: [r, c], to: [nr, nc], isEnPassant: true, captured: color === 'w' ? 'p' : 'P' });
          }
        }
      }
    }

    // 2. KNIGHT
    else if (type === 'n') {
      const offsets = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1]
      ];
      for (const [dr, dc] of offsets) {
        const nr = r + dr;
        const nc = c + dc;
        if (this.inBounds(nr, nc)) {
          const t = this.board[nr][nc];
          if (!t) {
            moves.push({ from: [r, c], to: [nr, nc] });
          } else if (this.getPieceColor(t) === enemy) {
            moves.push({ from: [r, c], to: [nr, nc], captured: t });
          }
        }
      }
    }

    // 3. BISHOP
    else if (type === 'b') {
      const dirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      this._rayMoves(r, c, dirs, enemy, moves);
    }

    // 4. ROOK
    else if (type === 'r') {
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      this._rayMoves(r, c, dirs, enemy, moves);
    }

    // 5. QUEEN
    else if (type === 'q') {
      const dirs = [
        [-1, -1], [-1, 1], [1, -1], [1, 1],
        [-1, 0], [1, 0], [0, -1], [0, 1]
      ];
      this._rayMoves(r, c, dirs, enemy, moves);
    }

    // 6. KING
    else if (type === 'k') {
      const dirs = [
        [-1, -1], [-1, 0], [-1, 1],
        [0, -1],           [0, 1],
        [1, -1],  [1, 0],  [1, 1]
      ];
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (this.inBounds(nr, nc)) {
          const t = this.board[nr][nc];
          if (!t) {
            moves.push({ from: [r, c], to: [nr, nc] });
          } else if (this.getPieceColor(t) === enemy) {
            moves.push({ from: [r, c], to: [nr, nc], captured: t });
          }
        }
      }

      // Castling
      if (color === 'w' && r === 7 && c === 4) {
        // Kingside O-O
        if (this.castling.K && !this.board[7][5] && !this.board[7][6] && this.board[7][7] === 'R') {
          if (!this.isSquareAttacked(7, 4, 'b') && !this.isSquareAttacked(7, 5, 'b') && !this.isSquareAttacked(7, 6, 'b')) {
            moves.push({ from: [7, 4], to: [7, 6], isCastle: 'K' });
          }
        }
        // Queenside O-O-O
        if (this.castling.Q && !this.board[7][3] && !this.board[7][2] && !this.board[7][1] && this.board[7][0] === 'R') {
          if (!this.isSquareAttacked(7, 4, 'b') && !this.isSquareAttacked(7, 3, 'b') && !this.isSquareAttacked(7, 2, 'b')) {
            moves.push({ from: [7, 4], to: [7, 2], isCastle: 'Q' });
          }
        }
      } else if (color === 'b' && r === 0 && c === 4) {
        // Kingside O-O
        if (this.castling.k && !this.board[0][5] && !this.board[0][6] && this.board[0][7] === 'r') {
          if (!this.isSquareAttacked(0, 4, 'w') && !this.isSquareAttacked(0, 5, 'w') && !this.isSquareAttacked(0, 6, 'w')) {
            moves.push({ from: [0, 4], to: [0, 6], isCastle: 'k' });
          }
        }
        // Queenside O-O-O
        if (this.castling.q && !this.board[0][3] && !this.board[0][2] && !this.board[0][1] && this.board[0][0] === 'r') {
          if (!this.isSquareAttacked(0, 4, 'w') && !this.isSquareAttacked(0, 3, 'w') && !this.isSquareAttacked(0, 2, 'w')) {
            moves.push({ from: [0, 4], to: [0, 2], isCastle: 'q' });
          }
        }
      }
    }

    return moves;
  }

  _rayMoves(r, c, dirs, enemy, moves) {
    for (const [dr, dc] of dirs) {
      let step = 1;
      while (true) {
        const nr = r + dr * step;
        const nc = c + dc * step;
        if (!this.inBounds(nr, nc)) break;
        const t = this.board[nr][nc];
        if (!t) {
          moves.push({ from: [r, c], to: [nr, nc] });
        } else {
          if (this.getPieceColor(t) === enemy) {
            moves.push({ from: [r, c], to: [nr, nc], captured: t });
          }
          break;
        }
        step++;
      }
    }
  }

  // Is square (r, c) under attack by attackerColor ('w' or 'b')
  isSquareAttacked(r, c, attackerColor) {
    // 1. Attacked by pawns
    const pDir = attackerColor === 'w' ? 1 : -1;
    const pawnChar = attackerColor === 'w' ? 'P' : 'p';
    for (const dc of [-1, 1]) {
      const pr = r + pDir;
      const pc = c + dc;
      if (this.inBounds(pr, pc) && this.board[pr][pc] === pawnChar) return true;
    }

    // 2. Attacked by knights
    const knightChar = attackerColor === 'w' ? 'N' : 'n';
    const knightOffsets = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1]
    ];
    for (const [dr, dc] of knightOffsets) {
      const nr = r + dr;
      const nc = c + dc;
      if (this.inBounds(nr, nc) && this.board[nr][nc] === knightChar) return true;
    }

    // 3. Attacked along diagonals (bishops / queens)
    const bChar = attackerColor === 'w' ? 'B' : 'b';
    const qChar = attackerColor === 'w' ? 'Q' : 'q';
    const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dr, dc] of diagDirs) {
      let s = 1;
      while (true) {
        const nr = r + dr * s;
        const nc = c + dc * s;
        if (!this.inBounds(nr, nc)) break;
        const t = this.board[nr][nc];
        if (t) {
          if (t === bChar || t === qChar) return true;
          break;
        }
        s++;
      }
    }

    // 4. Attacked along straight lines (rooks / queens)
    const rChar = attackerColor === 'w' ? 'R' : 'r';
    const straightDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of straightDirs) {
      let s = 1;
      while (true) {
        const nr = r + dr * s;
        const nc = c + dc * s;
        if (!this.inBounds(nr, nc)) break;
        const t = this.board[nr][nc];
        if (t) {
          if (t === rChar || t === qChar) return true;
          break;
        }
        s++;
      }
    }

    // 5. Attacked by king
    const kChar = attackerColor === 'w' ? 'K' : 'k';
    const kingDirs = [
      [-1, -1], [-1, 0], [-1, 1],
      [0, -1],           [0, 1],
      [1, -1],  [1, 0],  [1, 1]
    ];
    for (const [dr, dc] of kingDirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (this.inBounds(nr, nc) && this.board[nr][nc] === kChar) return true;
    }

    return false;
  }

  findKing(color) {
    const kChar = color === 'w' ? 'K' : 'k';
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (this.board[r][c] === kChar) return [r, c];
      }
    }
    return null;
  }

  inCheck(color = this.turn) {
    const kingPos = this.findKing(color);
    if (!kingPos) return false;
    const enemyColor = color === 'w' ? 'b' : 'w';
    return this.isSquareAttacked(kingPos[0], kingPos[1], enemyColor);
  }

  // Get ALL strictly legal moves for the active side
  getLegalMoves() {
    const legal = [];
    const color = this.turn;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = this.board[r][c];
        if (piece && this.getPieceColor(piece) === color) {
          const pseudo = this.getPseudoMoves(r, c);
          for (const m of pseudo) {
            if (this.isMoveLegal(m)) {
              legal.push(m);
            }
          }
        }
      }
    }
    return legal;
  }

  // Test if a pseudo move doesn't leave the king in check
  isMoveLegal(move) {
    const undoData = this._applyTemporaryMove(move);
    const checked = this.inCheck(undoData.movingColor);
    this._undoTemporaryMove(undoData);
    return !checked;
  }

  _applyTemporaryMove(move) {
    const [fr, fc] = move.from;
    const [tr, tc] = move.to;
    const piece = this.board[fr][fc];
    const target = this.board[tr][tc];
    const movingColor = this.getPieceColor(piece);

    // Save state
    const undoData = {
      from: [fr, fc],
      to: [tr, tc],
      piece,
      target,
      movingColor,
      castling: { ...this.castling },
      enPassant: this.enPassant ? [...this.enPassant] : null,
      halfMoves: this.halfMoves,
      epCapture: null
    };

    this.board[tr][tc] = move.promotion ? move.promotion : piece;
    this.board[fr][fc] = null;

    // En Passant capture removal
    if (move.isEnPassant) {
      const epRow = movingColor === 'w' ? tr + 1 : tr - 1;
      undoData.epCapture = { row: epRow, col: tc, piece: this.board[epRow][tc] };
      this.board[epRow][tc] = null;
    }

    // Castling rook move
    if (move.isCastle) {
      if (move.isCastle === 'K') {
        this.board[7][5] = 'R';
        this.board[7][7] = null;
      } else if (move.isCastle === 'Q') {
        this.board[7][3] = 'R';
        this.board[7][0] = null;
      } else if (move.isCastle === 'k') {
        this.board[0][5] = 'r';
        this.board[0][7] = null;
      } else if (move.isCastle === 'q') {
        this.board[0][3] = 'r';
        this.board[0][0] = null;
      }
    }

    return undoData;
  }

  _undoTemporaryMove(u) {
    this.board[u.from[0]][u.from[1]] = u.piece;
    this.board[u.to[0]][u.to[1]] = u.target;

    if (u.epCapture) {
      this.board[u.epCapture.row][u.epCapture.col] = u.epCapture.piece;
    }

    if (u.piece.toLowerCase() === 'k') {
      if (u.from[1] === 4 && u.to[1] === 6) {
        const r = u.from[0];
        this.board[r][7] = this.board[r][5];
        this.board[r][5] = null;
      } else if (u.from[1] === 4 && u.to[1] === 2) {
        const r = u.from[0];
        this.board[r][0] = this.board[r][3];
        this.board[r][3] = null;
      }
    }

    this.castling = u.castling;
    this.enPassant = u.enPassant;
    this.halfMoves = u.halfMoves;
  }

  // Make permanent legal move
  makeMove(from, to, promotion = 'Q') {
    const legalMoves = this.getLegalMoves();
    const move = legalMoves.find(m =>
      m.from[0] === from[0] && m.from[1] === from[1] &&
      m.to[0] === to[0] && m.to[1] === to[1] &&
      (!m.promotion || m.promotion.toLowerCase() === promotion.toLowerCase())
    );

    if (!move) return null;

    // Build SAN notation before updating board
    const san = this.moveToSan(move);

    const [fr, fc] = move.from;
    const [tr, tc] = move.to;
    const piece = this.board[fr][fc];
    const isCapture = !!this.board[tr][tc] || move.isEnPassant;
    const capturedPiece = move.isEnPassant ? (this.turn === 'w' ? 'p' : 'P') : this.board[tr][tc];

    if (capturedPiece) {
      this.capturedPieces[this.turn].push(capturedPiece);
    }

    // Save for undo
    this.history.push({
      fenBefore: this.getFen(),
      move,
      san,
      captured: capturedPiece
    });

    // Execute on board
    this.board[tr][tc] = move.promotion ? move.promotion : piece;
    this.board[fr][fc] = null;

    if (move.isEnPassant) {
      const epRow = this.turn === 'w' ? tr + 1 : tr - 1;
      this.board[epRow][tc] = null;
    }

    if (move.isCastle) {
      if (move.isCastle === 'K') { this.board[7][5] = 'R'; this.board[7][7] = null; }
      if (move.isCastle === 'Q') { this.board[7][3] = 'R'; this.board[7][0] = null; }
      if (move.isCastle === 'k') { this.board[0][5] = 'r'; this.board[0][7] = null; }
      if (move.isCastle === 'q') { this.board[0][3] = 'r'; this.board[0][0] = null; }
    }

    // Update En Passant square
    if (move.isDoublePawn) {
      this.enPassant = [(fr + tr) / 2, fc];
    } else {
      this.enPassant = null;
    }

    // Update Castling Rights
    if (piece === 'K') { this.castling.K = false; this.castling.Q = false; }
    if (piece === 'k') { this.castling.k = false; this.castling.q = false; }
    if (fr === 7 && fc === 0) this.castling.Q = false;
    if (fr === 7 && fc === 7) this.castling.K = false;
    if (fr === 0 && fc === 0) this.castling.q = false;
    if (fr === 0 && fc === 7) this.castling.k = false;

    // If a rook was captured
    if (tr === 7 && tc === 0) this.castling.Q = false;
    if (tr === 7 && tc === 7) this.castling.K = false;
    if (tr === 0 && tc === 0) this.castling.q = false;
    if (tr === 0 && tc === 7) this.castling.k = false;

    // Switch turns
    this.turn = this.turn === 'w' ? 'b' : 'w';
    if (this.turn === 'w') this.fullMoves++;

    if (piece.toLowerCase() === 'p' || isCapture) {
      this.halfMoves = 0;
    } else {
      this.halfMoves++;
    }

    return {
      move,
      san,
      inCheck: this.inCheck(this.turn),
      isCheckmate: this.isCheckmate(),
      isDraw: this.isDraw()
    };
  }

  undo() {
    if (this.history.length === 0) return false;
    const last = this.history.pop();
    this.loadFen(last.fenBefore);
    if (last.captured) {
      const capturer = this.turn === 'w' ? 'b' : 'w';
      this.capturedPieces[capturer].pop();
    }
    return true;
  }

  isCheckmate() {
    return this.inCheck(this.turn) && this.getLegalMoves().length === 0;
  }

  isStalemate() {
    return !this.inCheck(this.turn) && this.getLegalMoves().length === 0;
  }

  isDraw() {
    // 1. Stalemate
    if (this.isStalemate()) return true;
    // 2. 50-move rule
    if (this.halfMoves >= 100) return true;
    // 3. Insufficient material
    if (this.hasInsufficientMaterial()) return true;
    return false;
  }

  hasInsufficientMaterial() {
    const pieces = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = this.board[r][c];
        if (p) pieces.push(p);
      }
    }
    // King vs King
    if (pieces.length === 2) return true;
    // King + Bishop vs King or King + Knight vs King
    if (pieces.length === 3) {
      const minor = pieces.find(p => ['b', 'n', 'B', 'N'].includes(p));
      if (minor) return true;
    }
    return false;
  }

  moveToSan(move) {
    if (move.isCastle) {
      return move.to[1] === 6 ? 'O-O' : 'O-O-O';
    }

    const [fr, fc] = move.from;
    const [tr, tc] = move.to;
    const piece = this.board[fr][fc];
    const type = piece.toLowerCase();
    const dest = `${String.fromCharCode(97 + tc)}${8 - tr}`;
    const isCap = !!this.board[tr][tc] || move.isEnPassant;

    let san = '';
    if (type === 'p') {
      if (isCap) {
        san = `${String.fromCharCode(97 + fc)}x${dest}`;
      } else {
        san = dest;
      }
      if (move.promotion) {
        san += `=${move.promotion.toUpperCase()}`;
      }
    } else {
      san = piece.toUpperCase();
      if (isCap) san += 'x';
      san += dest;
    }

    // Check checkmate / check suffix
    const undoData = this._applyTemporaryMove(move);
    const enemy = undoData.movingColor === 'w' ? 'b' : 'w';
    const isEnemyChecked = this.inCheck(enemy);
    
    // Switch turn temporarily to test mate
    const origTurn = this.turn;
    this.turn = enemy;
    const hasLegalMoves = this.getLegalMoves().length > 0;
    this.turn = origTurn;
    
    if (isEnemyChecked) {
      san += hasLegalMoves ? '+' : '#';
    }

    this._undoTemporaryMove(undoData);
    return san;
  }
}
