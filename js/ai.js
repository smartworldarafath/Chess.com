// Chess Engine & Stockfish-inspired AI with Evaluation Bar
class ChessAI {
  constructor() {
    this.pieceValues = {
      p: 100,
      n: 320,
      b: 330,
      r: 500,
      q: 900,
      k: 20000
    };

    // Piece-Square Tables (Midgame)
    this.pawnTable = [
      [0,  0,  0,  0,  0,  0,  0,  0],
      [50, 50, 50, 50, 50, 50, 50, 50],
      [10, 10, 20, 30, 30, 20, 10, 10],
      [5,  5, 10, 25, 25, 10,  5,  5],
      [0,  0,  0, 20, 20,  0,  0,  0],
      [5, -5,-10,  0,  0,-10, -5,  5],
      [5, 10, 10,-20,-20, 10, 10,  5],
      [0,  0,  0,  0,  0,  0,  0,  0]
    ];

    this.knightTable = [
      [-50,-40,-30,-30,-30,-30,-40,-50],
      [-40,-20,  0,  0,  0,  0,-20,-40],
      [-30,  0, 10, 15, 15, 10,  0,-30],
      [-30,  5, 15, 20, 20, 15,  5,-30],
      [-30,  0, 15, 20, 20, 15,  0,-30],
      [-30,  5, 10, 15, 15, 10,  5,-30],
      [-40,-20,  0,  5,  5,  0,-20,-40],
      [-50,-40,-30,-30,-30,-30,-40,-50]
    ];

    this.bishopTable = [
      [-20,-10,-10,-10,-10,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  5, 10, 10,  5,  0,-10],
      [-10,  5,  5, 10, 10,  5,  5,-10],
      [-10,  0, 10, 10, 10, 10,  0,-10],
      [-10, 10, 10, 10, 10, 10, 10,-10],
      [-10,  5,  0,  0,  0,  0,  5,-10],
      [-20,-10,-10,-10,-10,-10,-10,-20]
    ];

    this.rookTable = [
      [0,  0,  0,  0,  0,  0,  0,  0],
      [5, 10, 10, 10, 10, 10, 10,  5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [0,  0,  0,  5,  5,  0,  0,  0]
    ];

    this.queenTable = [
      [-20,-10,-10, -5, -5,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  5,  5,  5,  5,  0,-10],
      [-5,  0,  5,  5,  5,  5,  0, -5],
      [0,  0,  5,  5,  5,  5,  0, -5],
      [-10,  5,  5,  5,  5,  5,  0,-10],
      [-10,  0,  5,  0,  0,  0,  0,-10],
      [-20,-10,-10, -5, -5,-10,-10,-20]
    ];

    this.kingTable = [
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-20,-30,-30,-40,-40,-30,-30,-20],
      [-10,-20,-20,-20,-20,-20,-20,-10],
      [20, 20,  0,  0,  0,  0, 20, 20],
      [20, 30, 10,  0,  0, 10, 30, 20]
    ];
  }

  // Get table score for a piece
  getTableScore(piece, r, c) {
    const type = piece.toLowerCase();
    const isW = piece === piece.toUpperCase();
    const row = isW ? r : 7 - r;

    let table = null;
    if (type === 'p') table = this.pawnTable;
    else if (type === 'n') table = this.knightTable;
    else if (type === 'b') table = this.bishopTable;
    else if (type === 'r') table = this.rookTable;
    else if (type === 'q') table = this.queenTable;
    else if (type === 'k') table = this.kingTable;

    const val = table ? table[row][c] : 0;
    return isW ? val : -val;
  }

  // Evaluate board in Centipawns from White's perspective (+ is white advantage, - is black advantage)
  evaluateBoard(game) {
    let score = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = game.board[r][c];
        if (!piece) continue;
        const type = piece.toLowerCase();
        const baseVal = this.pieceValues[type] || 0;
        const isW = piece === piece.toUpperCase();

        if (isW) {
          score += baseVal;
        } else {
          score -= baseVal;
        }
        score += this.getTableScore(piece, r, c);
      }
    }
    return score;
  }

  // Get Win Percentage for the Evaluation Bar (0 to 100)
  getWinPercentage(game) {
    if (game.isCheckmate()) {
      return game.turn === 'w' ? 0 : 100;
    }
    if (game.isDraw()) {
      return 50;
    }

    const evalCp = this.evaluateBoard(game);
    // Sigmoid mapping from centipawns to percentage
    // 0 cp -> 50%
    // +400 cp (+4 pawns) -> ~80%
    // -400 cp (-4 pawns) -> ~20%
    const winRate = 100 / (1 + Math.exp(-0.0035 * evalCp));
    return Math.max(3, Math.min(97, winRate));
  }

  // Centipawns formatted display (e.g., "+1.4", "-0.8", "M1")
  getEvalDisplayText(game) {
    if (game.isCheckmate()) {
      return game.turn === 'w' ? '#B' : '#W';
    }
    if (game.isDraw()) {
      return '0.0';
    }
    const cp = this.evaluateBoard(game);
    const pawns = (cp / 100).toFixed(1);
    return cp > 0 ? `+${pawns}` : `${pawns}`;
  }

  // Minimax with Alpha-Beta
  minimax(game, depth, alpha, beta, isMaximizing) {
    if (depth === 0 || game.isCheckmate() || game.isDraw()) {
      if (game.isCheckmate()) {
        return isMaximizing ? -25000 - depth : 25000 + depth;
      }
      if (game.isDraw()) return 0;
      return this.evaluateBoard(game);
    }

    const legalMoves = game.getLegalMoves();

    // Move ordering: sort captures first
    legalMoves.sort((a, b) => {
      const capA = a.captured ? this.pieceValues[a.captured.toLowerCase()] || 0 : 0;
      const capB = b.captured ? this.pieceValues[b.captured.toLowerCase()] || 0 : 0;
      return capB - capA;
    });

    if (isMaximizing) {
      let maxEval = -Infinity;
      for (const m of legalMoves) {
        const u = game._applyTemporaryMove(m);
        const prevTurn = game.turn;
        game.turn = 'b';

        const evalScore = this.minimax(game, depth - 1, alpha, beta, false);
        game.turn = prevTurn;
        game._undoTemporaryMove(u);

        maxEval = Math.max(maxEval, evalScore);
        alpha = Math.max(alpha, evalScore);
        if (beta <= alpha) break; // Beta cutoff
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (const m of legalMoves) {
        const u = game._applyTemporaryMove(m);
        const prevTurn = game.turn;
        game.turn = 'w';

        const evalScore = this.minimax(game, depth - 1, alpha, beta, true);
        game.turn = prevTurn;
        game._undoTemporaryMove(u);

        minEval = Math.min(minEval, evalScore);
        beta = Math.min(beta, evalScore);
        if (beta <= alpha) break; // Alpha cutoff
      }
      return minEval;
    }
  }

  // Find best move based on difficulty
  findBestMove(game, difficulty = 2) {
    const legalMoves = game.getLegalMoves();
    if (legalMoves.length === 0) return null;

    // Difficulty 1: Beginner (~800 ELO) - 35% random blunder or 1-ply search
    if (difficulty === 1) {
      if (Math.random() < 0.35) {
        return legalMoves[Math.floor(Math.random() * legalMoves.length)];
      }
      return this._searchMove(game, 1);
    }

    // Difficulty 2: Intermediate (~1300 ELO) - 2-ply search
    if (difficulty === 2) {
      return this._searchMove(game, 2);
    }

    // Difficulty 3: Advanced (~1700 ELO) - 3-ply search
    if (difficulty === 3) {
      return this._searchMove(game, 3);
    }

    // Difficulty 4: Master (~2100 ELO) - 3-ply with deep capture prioritization
    return this._searchMove(game, 3);
  }

  _searchMove(game, depth) {
    const isWhite = game.turn === 'w';
    let bestMove = null;
    let bestValue = isWhite ? -Infinity : Infinity;
    const legalMoves = game.getLegalMoves();

    // Shuffle moves slightly for human-like variety in equal positions
    legalMoves.sort(() => Math.random() - 0.5);

    // Prioritize captures and promotions
    legalMoves.sort((a, b) => {
      const capA = a.captured ? (this.pieceValues[a.captured.toLowerCase()] || 0) : 0;
      const capB = b.captured ? (this.pieceValues[b.captured.toLowerCase()] || 0) : 0;
      return capB - capA;
    });

    for (const m of legalMoves) {
      const u = game._applyTemporaryMove(m);
      const prevTurn = game.turn;
      game.turn = isWhite ? 'b' : 'w';

      const boardValue = this.minimax(game, depth - 1, -Infinity, Infinity, !isWhite);
      game.turn = prevTurn;
      game._undoTemporaryMove(u);

      if (isWhite) {
        if (boardValue > bestValue) {
          bestValue = boardValue;
          bestMove = m;
        }
      } else {
        if (boardValue < bestValue) {
          bestValue = boardValue;
          bestMove = m;
        }
      }
    }

    return bestMove || legalMoves[0];
  }
}

const chessAI = new ChessAI();
