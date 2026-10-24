// Chess.com Web Application Controller & User Interface
document.addEventListener('DOMContentLoaded', () => {
  // Game Instances
  const game = new ChessGame();
  
  // UI State
  let selectedSquare = null; // [r, c]
  let currentLegalMoves = [];
  let isFlipped = false;
  let gameMode = 'bot'; // 'bot' or 'pass'
  let botLevel = 2; // 1 to 4
  let playerColor = 'w';
  let isGameOver = false;
  let pendingPromotion = null; // { from, to }

  // Clock State
  let timeControlMinutes = 10;
  let clocks = { w: 600, b: 600 };
  let clockInterval = null;

  // DOM Elements
  const boardEl = document.getElementById('chessBoard');
  const evalBarWhite = document.getElementById('evalBarWhite');
  const evalBarBlack = document.getElementById('evalBarBlack');
  const evalScoreText = document.getElementById('evalScoreText');
  const movesContainer = document.getElementById('movesContainer');
  const whiteClockEl = document.getElementById('whiteClock');
  const blackClockEl = document.getElementById('blackClock');
  const capturedWhiteEl = document.getElementById('capturedWhite');
  const capturedBlackEl = document.getElementById('capturedBlack');
  const diffWhiteEl = document.getElementById('diffWhite');
  const diffBlackEl = document.getElementById('diffBlack');
  const promotionModal = document.getElementById('promotionModal');
  const gameOverModal = document.getElementById('gameOverModal');
  const soundToggleBtn = document.getElementById('soundToggleBtn');
  const timeControlSelect = document.getElementById('timeControl');
  const botLevelSelect = document.getElementById('botLevel');
  const gameModeSelect = document.getElementById('gameMode');

  // Initialize
  initBoard();
  initEventListeners();
  startNewGame();

  // Create 64 squares in grid
  function initBoard() {
    boardEl.innerHTML = '';
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = document.createElement('div');
        sq.className = 'square';
        sq.dataset.row = r;
        sq.dataset.col = c;

        // Dark / Light pattern
        const isLight = (r + c) % 2 === 0;
        sq.classList.add(isLight ? 'light' : 'dark');

        // Square Coordinates (rank numbers & file letters)
        if (c === 0) {
          const numSpan = document.createElement('span');
          numSpan.className = 'coord coord-num';
          numSpan.textContent = 8 - r;
          sq.appendChild(numSpan);
        }
        if (r === 7) {
          const letterSpan = document.createElement('span');
          letterSpan.className = 'coord coord-letter';
          letterSpan.textContent = String.fromCharCode(97 + c);
          sq.appendChild(letterSpan);
        }

        sq.addEventListener('click', () => onSquareClick(r, c));
        boardEl.appendChild(sq);
      }
    }
  }

  // Update Board Visuals
  function renderBoard() {
    const squares = boardEl.querySelectorAll('.square');
    const lastMove = game.history.length > 0 ? game.history[game.history.length - 1].move : null;
    const inCheck = game.inCheck(game.turn);
    const checkedKingPos = inCheck ? game.findKing(game.turn) : null;

    squares.forEach(sq => {
      let r = parseInt(sq.dataset.row, 10);
      let c = parseInt(sq.dataset.col, 10);

      // Account for flipped board
      const displayR = isFlipped ? 7 - r : r;
      const displayC = isFlipped ? 7 - c : c;

      // Update coordinates
      const numSpan = sq.querySelector('.coord-num');
      if (numSpan) numSpan.textContent = isFlipped ? r + 1 : 8 - r;
      const letterSpan = sq.querySelector('.coord-letter');
      if (letterSpan) letterSpan.textContent = String.fromCharCode(isFlipped ? 104 - c : 97 + c);

      // Clean classes
      sq.classList.remove('selected', 'last-move', 'check');
      const oldPiece = sq.querySelector('.chess-piece');
      if (oldPiece) oldPiece.remove();
      const oldHint = sq.querySelector('.move-hint-dot, .move-hint-ring');
      if (oldHint) oldHint.remove();

      // Highlight selected
      if (selectedSquare && selectedSquare[0] === displayR && selectedSquare[1] === displayC) {
        sq.classList.add('selected');
      }

      // Highlight last move
      if (lastMove) {
        if ((lastMove.from[0] === displayR && lastMove.from[1] === displayC) ||
            (lastMove.to[0] === displayR && lastMove.to[1] === displayC)) {
          sq.classList.add('last-move');
        }
      }

      // Highlight check
      if (checkedKingPos && checkedKingPos[0] === displayR && checkedKingPos[1] === displayC) {
        sq.classList.add('check');
      }

      // Render Piece
      const piece = game.board[displayR][displayC];
      if (piece) {
        const pieceContainer = document.createElement('div');
        pieceContainer.className = 'chess-piece';
        pieceContainer.innerHTML = getPieceSvg(piece);
        sq.appendChild(pieceContainer);
      }

      // Render Legal Move Hints for selected square
      const isLegalDest = currentLegalMoves.find(m => m.to[0] === displayR && m.to[1] === displayC);
      if (isLegalDest) {
        if (piece) {
          const ring = document.createElement('div');
          ring.className = 'move-hint-ring';
          sq.appendChild(ring);
        } else {
          const dot = document.createElement('div');
          dot.className = 'move-hint-dot';
          sq.appendChild(dot);
        }
      }
    });

    updateEvaluationBar();
    updateCapturedPieces();
    updateClockHighlights();
  }

  // Handle Square Selection & Moves
  function onSquareClick(clickR, clickC) {
    if (isGameOver) return;
    if (gameMode === 'bot' && game.turn !== playerColor) return;

    const r = isFlipped ? 7 - clickR : clickR;
    const c = isFlipped ? 7 - clickC : clickC;
    const piece = game.board[r][c];

    // If already selected a piece, check if this is a legal move
    if (selectedSquare) {
      const matchMove = currentLegalMoves.find(m => m.to[0] === r && m.to[1] === c);
      if (matchMove) {
        // Check for promotion
        const movingPiece = game.board[selectedSquare[0]][selectedSquare[1]];
        const isPawn = movingPiece && movingPiece.toLowerCase() === 'p';
        const isPromRow = (game.turn === 'w' && r === 0) || (game.turn === 'b' && r === 7);

        if (isPawn && isPromRow) {
          pendingPromotion = { from: selectedSquare, to: [r, c] };
          showPromotionDialog(game.turn);
          return;
        }

        // Execute regular move
        executePlayerMove(selectedSquare, [r, c], 'Q');
        selectedSquare = null;
        currentLegalMoves = [];
        renderBoard();
        return;
      }
    }

    // Select piece
    if (piece && game.getPieceColor(piece) === game.turn) {
      selectedSquare = [r, c];
      const allLegal = game.getLegalMoves();
      currentLegalMoves = allLegal.filter(m => m.from[0] === r && m.from[1] === c);
    } else {
      selectedSquare = null;
      currentLegalMoves = [];
    }

    renderBoard();
  }

  // Execute Move and proceed turn
  function executePlayerMove(from, to, promotion = 'Q') {
    const isCapture = !!game.board[to[0]][to[1]] || (game.enPassant && game.enPassant[0] === to[0] && game.enPassant[1] === to[1]);
    const res = game.makeMove(from, to, promotion);
    if (!res) return;

    // Play Sound
    if (res.isCheckmate) {
      chessSound.playGameEnd(true);
    } else if (res.inCheck) {
      chessSound.playCheck();
    } else if (isCapture) {
      chessSound.playCapture();
    } else if (res.move.isCastle) {
      chessSound.playCastle();
    } else {
      chessSound.playMove();
    }

    renderBoard();
    updateMoveHistory(res.san);

    if (res.isCheckmate || res.isDraw) {
      handleGameOver(res);
      return;
    }

    // Trigger AI if playing vs Bot
    if (gameMode === 'bot' && game.turn !== playerColor && !isGameOver) {
      setTimeout(() => {
        executeBotTurn();
      }, 450);
    }
  }

  // Execute Bot Turn
  function executeBotTurn() {
    if (isGameOver) return;
    const bestMove = chessAI.findBestMove(game, botLevel);
    if (!bestMove) return;

    const isCapture = !!game.board[bestMove.to[0]][bestMove.to[1]] || bestMove.isEnPassant;
    const res = game.makeMove(bestMove.from, bestMove.to, bestMove.promotion || 'q');
    if (!res) return;

    if (res.isCheckmate) {
      chessSound.playGameEnd(false);
    } else if (res.inCheck) {
      chessSound.playCheck();
    } else if (isCapture) {
      chessSound.playCapture();
    } else if (res.move.isCastle) {
      chessSound.playCastle();
    } else {
      chessSound.playMove();
    }

    renderBoard();
    updateMoveHistory(res.san);

    if (res.isCheckmate || res.isDraw) {
      handleGameOver(res);
    }
  }

  // Update Move Notation Table
  function updateMoveHistory(san) {
    const moveIndex = game.history.length;
    const turnNum = Math.ceil(moveIndex / 2);

    if (moveIndex % 2 === 1) {
      // White move
      const row = document.createElement('div');
      row.className = 'move-row';
      row.id = `turn-${turnNum}`;

      const numEl = document.createElement('div');
      numEl.className = 'move-num';
      numEl.textContent = `${turnNum}.`;

      const wEl = document.createElement('div');
      wEl.className = 'move-white move-active';
      wEl.textContent = san;

      const bEl = document.createElement('div');
      bEl.className = 'move-black';

      row.appendChild(numEl);
      row.appendChild(wEl);
      row.appendChild(bEl);
      movesContainer.appendChild(row);
    } else {
      // Black move
      const row = document.getElementById(`turn-${turnNum}`);
      if (row) {
        const prevActive = movesContainer.querySelector('.move-active');
        if (prevActive) prevActive.classList.remove('move-active');

        const bEl = row.querySelector('.move-black');
        bEl.textContent = san;
        bEl.classList.add('move-active');
      }
    }

    movesContainer.scrollTop = movesContainer.scrollHeight;
  }

  // Update Evaluation Bar
  function updateEvaluationBar() {
    const winRate = chessAI.getWinPercentage(game);
    evalBarWhite.style.height = `${winRate}%`;
    evalBarBlack.style.height = `${100 - winRate}%`;

    const displayText = chessAI.getEvalDisplayText(game);
    evalScoreText.textContent = displayText;

    if (displayText.startsWith('-') || displayText === '#B') {
      evalScoreText.classList.add('black-lead');
    } else {
      evalScoreText.classList.remove('black-lead');
    }
  }

  // Update Captured Pieces List & Material Advantage
  function updateCapturedPieces() {
    capturedWhiteEl.innerHTML = '';
    capturedBlackEl.innerHTML = '';

    const capturedByWhite = game.capturedPieces.w;
    const capturedByBlack = game.capturedPieces.b;

    // Render Mini SVG icons
    capturedByWhite.forEach(p => {
      const span = document.createElement('span');
      span.className = 'captured-piece-mini';
      span.innerHTML = getPieceSvg(p);
      capturedWhiteEl.appendChild(span);
    });

    capturedByBlack.forEach(p => {
      const span = document.createElement('span');
      span.className = 'captured-piece-mini';
      span.innerHTML = getPieceSvg(p);
      capturedBlackEl.appendChild(span);
    });

    // Material difference
    let valW = 0;
    let valB = 0;
    capturedByWhite.forEach(p => valW += chessAI.pieceValues[p.toLowerCase()] || 0);
    capturedByBlack.forEach(p => valB += chessAI.pieceValues[p.toLowerCase()] || 0);

    const diff = Math.round((valW - valB) / 100);
    if (diff > 0) {
      diffWhiteEl.textContent = `+${diff}`;
      diffBlackEl.textContent = '';
    } else if (diff < 0) {
      diffBlackEl.textContent = `+${Math.abs(diff)}`;
      diffWhiteEl.textContent = '';
    } else {
      diffWhiteEl.textContent = '';
      diffBlackEl.textContent = '';
    }
  }

  // Clock Countdown Timer
  function startClocks() {
    clearInterval(clockInterval);
    if (timeControlMinutes <= 0) {
      whiteClockEl.textContent = '∞';
      blackClockEl.textContent = '∞';
      return;
    }

    clocks = { w: timeControlMinutes * 60, b: timeControlMinutes * 60 };
    renderClocks();

    clockInterval = setInterval(() => {
      if (isGameOver) {
        clearInterval(clockInterval);
        return;
      }

      const activeColor = game.turn;
      clocks[activeColor]--;

      if (clocks[activeColor] <= 0) {
        clocks[activeColor] = 0;
        clearInterval(clockInterval);
        handleTimeout(activeColor);
      }

      renderClocks();
    }, 1000);
  }

  function renderClocks() {
    whiteClockEl.textContent = formatTime(clocks.w);
    blackClockEl.textContent = formatTime(clocks.b);

    if (clocks.w <= 30) whiteClockEl.classList.add('danger');
    else whiteClockEl.classList.remove('danger');

    if (clocks.b <= 30) blackClockEl.classList.add('danger');
    else blackClockEl.classList.remove('danger');
  }

  function updateClockHighlights() {
    if (game.turn === 'w') {
      whiteClockEl.classList.add('active');
      blackClockEl.classList.remove('active');
    } else {
      blackClockEl.classList.add('active');
      whiteClockEl.classList.remove('active');
    }
  }

  function formatTime(secs) {
    if (timeControlMinutes <= 0) return '∞';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  function handleTimeout(timedOutColor) {
    isGameOver = true;
    const winner = timedOutColor === 'w' ? 'Black' : 'White';
    showGameOverModal('Time Out', `${winner} wins on time!`);
    chessSound.playGameEnd(winner === 'White');
  }

  function handleGameOver(res) {
    isGameOver = true;
    clearInterval(clockInterval);
    if (res.isCheckmate) {
      const winner = game.turn === 'w' ? 'Black' : 'White';
      showGameOverModal('Checkmate!', `${winner} wins by checkmate!`);
    } else if (res.isDraw) {
      showGameOverModal('Game Drawn', 'Drawn by stalemate or rule condition.');
    }
  }

  function showGameOverModal(title, subtitle) {
    document.getElementById('gameOverTitle').textContent = title;
    document.getElementById('gameOverSubtitle').textContent = subtitle;
    document.getElementById('statTotalMoves').textContent = game.history.length;
    gameOverModal.classList.add('active');
  }

  // Pawn Promotion Dialog
  function showPromotionDialog(color) {
    const pieces = ['Q', 'R', 'B', 'N'];
    const container = document.getElementById('promotionPieces');
    container.innerHTML = '';

    pieces.forEach(p => {
      const char = color === 'w' ? p : p.toLowerCase();
      const btn = document.createElement('div');
      btn.className = 'prom-piece-btn';
      btn.innerHTML = getPieceSvg(char);
      btn.addEventListener('click', () => {
        promotionModal.classList.remove('active');
        if (pendingPromotion) {
          executePlayerMove(pendingPromotion.from, pendingPromotion.to, char);
          pendingPromotion = null;
        }
      });
      container.appendChild(btn);
    });

    promotionModal.classList.add('active');
  }

  // Start New Game
  function startNewGame() {
    game.reset();
    isGameOver = false;
    selectedSquare = null;
    currentLegalMoves = [];
    movesContainer.innerHTML = '';
    gameOverModal.classList.remove('active');
    promotionModal.classList.remove('active');
    timeControlMinutes = parseInt(timeControlSelect.value, 10);
    botLevel = parseInt(botLevelSelect.value, 10);
    gameMode = gameModeSelect.value;
    startClocks();
    renderBoard();
  }

  // Event Listeners for UI Actions
  function initEventListeners() {
    // New Game Buttons
    document.getElementById('newGameBtn').addEventListener('click', startNewGame);
    document.getElementById('modalNewGameBtn').addEventListener('click', startNewGame);

    // Flip Board
    document.getElementById('flipBoardBtn').addEventListener('click', () => {
      isFlipped = !isFlipped;
      renderBoard();
    });

    // Undo Move
    document.getElementById('undoMoveBtn').addEventListener('click', () => {
      if (isGameOver) return;
      if (gameMode === 'bot') {
        // Undo both bot move and player move
        game.undo();
        game.undo();
      } else {
        game.undo();
      }
      // Rebuild notation list
      movesContainer.innerHTML = '';
      const historyCopy = [...game.history];
      game.history = [];
      historyCopy.forEach(h => updateMoveHistory(h.san));
      selectedSquare = null;
      currentLegalMoves = [];
      renderBoard();
    });

    // Best Move Hint
    document.getElementById('hintBtn').addEventListener('click', () => {
      if (isGameOver) return;
      const hint = chessAI.findBestMove(game, 3);
      if (hint) {
        selectedSquare = hint.from;
        const allLegal = game.getLegalMoves();
        currentLegalMoves = allLegal.filter(m => m.from[0] === hint.from[0] && m.from[1] === hint.from[1]);
        renderBoard();
        chessSound.playMove();
      }
    });

    // Resign
    document.getElementById('resignBtn').addEventListener('click', () => {
      if (isGameOver) return;
      if (confirm('Are you sure you want to resign this match?')) {
        isGameOver = true;
        clearInterval(clockInterval);
        showGameOverModal('Resignation', 'White resigned. Black wins!');
        chessSound.playGameEnd(false);
      }
    });

    // Offer Draw
    document.getElementById('drawBtn').addEventListener('click', () => {
      if (isGameOver) return;
      if (confirm('Offer a draw to opponent?')) {
        isGameOver = true;
        clearInterval(clockInterval);
        showGameOverModal('Draw Agreed', 'Mutual draw agreed by players.');
        chessSound.playGameEnd(false);
      }
    });

    // Sound Mute Toggle
    soundToggleBtn.addEventListener('click', () => {
      const isMuted = chessSound.toggleMute();
      document.getElementById('soundIcon').textContent = isMuted ? '🔇' : '🔊';
      soundToggleBtn.style.opacity = isMuted ? '0.6' : '1';
    });

    // Settings Change
    timeControlSelect.addEventListener('change', startNewGame);
    botLevelSelect.addEventListener('change', () => {
      botLevel = parseInt(botLevelSelect.value, 10);
    });
    gameModeSelect.addEventListener('change', startNewGame);

    // Modal Close on click outside
    window.addEventListener('click', (e) => {
      if (e.target === gameOverModal) {
        gameOverModal.classList.remove('active');
      }
    });
  }
});
