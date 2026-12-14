// Шахматный движок. Всё внутри одной функции, чтобы её можно было запустить и в Web Worker.
function ChessEngine() {
  'use strict';

  // Фигуры: 1 пешка, 2 конь, 3 слон, 4 ладья, 5 ферзь, 6 король. Белые > 0, чёрные < 0.
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const EP = 1, CASTLE = 2, DOUBLE = 4;
  const KNIGHT = [-33, -31, -18, -14, 14, 18, 31, 33];
  const DIAG = [-17, -15, 15, 17];
  const ORTH = [-16, -1, 1, 16];
  const ALL = DIAG.concat(ORTH);
  const VALUE = [0, 100, 320, 330, 500, 900, 0];
  const MATE = 100000;

  // Доска 0x88: индекс = горизонталь * 16 + вертикаль.
  const board = new Int8Array(128);
  let turn = 1, castle = 15, ep = -1, half = 0;
  let kings = [0, 0];
  let h1 = 0, h2 = 0;
  const undo = [];
  const keys = [];

  // ---------- Zobrist-хеш ----------
  let seed = 2463534242;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const Z1 = [], Z2 = [];
  for (let i = 0; i < 13; i++) {
    Z1.push(Int32Array.from({ length: 128 }, rnd));
    Z2.push(Int32Array.from({ length: 128 }, rnd));
  }
  const ZC1 = Int32Array.from({ length: 16 }, rnd), ZC2 = Int32Array.from({ length: 16 }, rnd);
  const ZE1 = Int32Array.from({ length: 128 }, rnd), ZE2 = Int32Array.from({ length: 128 }, rnd);
  const ZT1 = rnd(), ZT2 = rnd();

  function computeHash() {
    h1 = ZC1[castle]; h2 = ZC2[castle];
    for (let s = 0; s < 128; s++) {
      if ((s & 0x88) || !board[s]) continue;
      h1 ^= Z1[board[s] + 6][s]; h2 ^= Z2[board[s] + 6][s];
    }
    if (ep >= 0) { h1 ^= ZE1[ep]; h2 ^= ZE2[ep]; }
    if (turn < 0) { h1 ^= ZT1; h2 ^= ZT2; }
  }

  function load(fen) {
    const [place, side, cr, eps, hm] = fen.split(' ');
    board.fill(0);
    let r = 7, f = 0;
    for (const c of place) {
      if (c === '/') { r--; f = 0; }
      else if (c >= '1' && c <= '8') f += +c;
      else {
        const t = 'pnbrqk'.indexOf(c.toLowerCase()) + 1;
        const s = r * 16 + f++;
        board[s] = c === c.toUpperCase() ? t : -t;
        if (t === K) kings[c === 'K' ? 0 : 1] = s;
      }
    }
    turn = side === 'b' ? -1 : 1;
    castle = (cr.includes('K') ? 1 : 0) | (cr.includes('Q') ? 2 : 0) | (cr.includes('k') ? 4 : 0) | (cr.includes('q') ? 8 : 0);
    ep = eps && eps !== '-' ? (+eps[1] - 1) * 16 + 'abcdefgh'.indexOf(eps[0]) : -1;
    half = +hm || 0;
    undo.length = 0; keys.length = 0;
    computeHash();
  }

  // ---------- Атаки и генерация ходов ----------
  function attacked(sq, by) {
    let s = sq - 15 * by; if (!(s & 0x88) && board[s] === P * by) return true;
    s = sq - 17 * by; if (!(s & 0x88) && board[s] === P * by) return true;
    for (let i = 0; i < 8; i++) {
      s = sq + KNIGHT[i]; if (!(s & 0x88) && board[s] === N * by) return true;
      s = sq + ALL[i]; if (!(s & 0x88) && board[s] === K * by) return true;
    }
    for (let i = 0; i < 8; i++) {
      const d = ALL[i], slider = i < 4 ? B : R;
      for (s = sq + d; !(s & 0x88); s += d) {
        const p = board[s] * by;
        if (board[s]) { if (p === slider || p === Q) return true; break; }
      }
    }
    return false;
  }

  function inCheck() { return attacked(kings[turn > 0 ? 0 : 1], -turn); }

  // Ход упакован в число: from | to<<7 | promo<<14 | flag<<17
  const mk = (from, to, promo, flag) => from | (to << 7) | (promo << 14) | (flag << 17);

  function generate(capturesOnly) {
    const list = [];
    const us = turn;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = board[s] * us;
      if (p <= 0) continue;
      if (p === P) {
        const fwd = 16 * us, last = us > 0 ? 7 : 0, start = us > 0 ? 1 : 6;
        let t = s + fwd;
        if (!(t & 0x88) && !board[t]) {
          if ((t >> 4) === last) {
            list.push(mk(s, t, Q, 0));
            if (!capturesOnly) list.push(mk(s, t, N, 0), mk(s, t, R, 0), mk(s, t, B, 0));
          } else if (!capturesOnly) {
            list.push(mk(s, t, 0, 0));
            if ((s >> 4) === start && !board[t + fwd]) list.push(mk(s, t + fwd, 0, DOUBLE));
          }
        }
        for (const side of [-1, 1]) {
          t = s + fwd + side;
          if (t & 0x88) continue;
          if (board[t] * us < 0) {
            if ((t >> 4) === last) {
              list.push(mk(s, t, Q, 0));
              if (!capturesOnly) list.push(mk(s, t, N, 0), mk(s, t, R, 0), mk(s, t, B, 0));
            } else list.push(mk(s, t, 0, 0));
          } else if (t === ep) list.push(mk(s, t, 0, EP));
        }
      } else if (p === N || p === K) {
        const dirs = p === N ? KNIGHT : ALL;
        for (let i = 0; i < 8; i++) {
          const t = s + dirs[i];
          if (t & 0x88) continue;
          const q = board[t] * us;
          if (q < 0 || (!q && !capturesOnly)) list.push(mk(s, t, 0, 0));
        }
        if (p === K && !capturesOnly) {
          const home = us > 0 ? 4 : 116;
          if (s === home && !attacked(s, -us)) {
            const ks = us > 0 ? 1 : 4, qs = us > 0 ? 2 : 8;
            if ((castle & ks) && !board[s + 1] && !board[s + 2] && board[s + 3] === R * us &&
              !attacked(s + 1, -us) && !attacked(s + 2, -us)) list.push(mk(s, s + 2, 0, CASTLE));
            if ((castle & qs) && !board[s - 1] && !board[s - 2] && !board[s - 3] && board[s - 4] === R * us &&
              !attacked(s - 1, -us) && !attacked(s - 2, -us)) list.push(mk(s, s - 2, 0, CASTLE));
          }
        }
      } else {
        const dirs = p === B ? DIAG : p === R ? ORTH : ALL;
        for (let i = 0; i < dirs.length; i++) {
          const d = dirs[i];
          for (let t = s + d; !(t & 0x88); t += d) {
            if (!board[t]) { if (!capturesOnly) list.push(mk(s, t, 0, 0)); continue; }
            if (board[t] * us < 0) list.push(mk(s, t, 0, 0));
            break;
          }
        }
      }
    }
    return list;
  }

  const rights = new Int32Array(128).fill(15);
  rights[0] = 13; rights[7] = 14; rights[4] = 12;
  rights[112] = 7; rights[119] = 11; rights[116] = 3;

  function xor(piece, sq) { h1 ^= Z1[piece + 6][sq]; h2 ^= Z2[piece + 6][sq]; }

  // Делает ход. Возвращает false (и откатывает), если король остался под шахом.
  function make(m) {
    const from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flag = m >> 17;
    const piece = board[from], us = turn;
    const capSq = flag === EP ? to - 16 * us : to;
    const cap = board[capSq];
    undo.push({ m, cap, castle, ep, half, h1, h2 });
    keys.push(h1);

    if (ep >= 0) { h1 ^= ZE1[ep]; h2 ^= ZE2[ep]; }
    if (cap) { xor(cap, capSq); board[capSq] = 0; }
    xor(piece, from); board[from] = 0;
    const placed = promo ? promo * us : piece;
    board[to] = placed; xor(placed, to);

    if (piece * us === K) {
      kings[us > 0 ? 0 : 1] = to;
      if (flag === CASTLE) {
        const rf = to > from ? from + 3 : from - 4, rt = to > from ? from + 1 : from - 1;
        const rook = board[rf];
        board[rf] = 0; board[rt] = rook; xor(rook, rf); xor(rook, rt);
      }
    }
    h1 ^= ZC1[castle]; h2 ^= ZC2[castle];
    castle &= rights[from] & rights[to];
    h1 ^= ZC1[castle]; h2 ^= ZC2[castle];

    ep = -1;
    // Взятие на проходе учитываем только если оно реально есть (важно для повторения позиций).
    if (flag === DOUBLE && (((!((to - 1) & 0x88)) && board[to - 1] === -P * us) || ((!((to + 1) & 0x88)) && board[to + 1] === -P * us))) {
      ep = from + 16 * us;
      h1 ^= ZE1[ep]; h2 ^= ZE2[ep];
    }
    half = (cap || piece * us === P) ? 0 : half + 1;
    turn = -us;
    h1 ^= ZT1; h2 ^= ZT2;

    if (attacked(kings[us > 0 ? 0 : 1], -us)) { unmake(); return false; }
    return true;
  }

  function unmake() {
    const u = undo.pop(); keys.pop();
    const m = u.m, from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flag = m >> 17;
    turn = -turn;
    const us = turn;
    const piece = promo ? P * us : board[to];
    board[from] = piece; board[to] = 0;
    if (u.cap) board[flag === EP ? to - 16 * us : to] = u.cap;
    if (piece * us === K) {
      kings[us > 0 ? 0 : 1] = from;
      if (flag === CASTLE) {
        const rf = to > from ? from + 3 : from - 4, rt = to > from ? from + 1 : from - 1;
        board[rf] = board[rt]; board[rt] = 0;
      }
    }
    castle = u.castle; ep = u.ep; half = u.half; h1 = u.h1; h2 = u.h2;
  }

  function legalMoves() {
    return generate(false).filter(m => { if (!make(m)) return false; unmake(); return true; });
  }

  function repetitions() {
    let n = 0;
    for (let i = keys.length - 2; i >= 0 && i >= keys.length - half; i -= 2) if (keys[i] === h1) n++;
    return n;
  }

  function insufficient() {
    let minor = 0;
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) continue;
      const t = Math.abs(board[s]);
      if (t === P || t === R || t === Q) return false;
      if (t === N || t === B) minor++;
    }
    return minor <= 1;
  }

  // 'mate' | 'stalemate' | 'fifty' | 'repetition' | 'material' | null
  function status() {
    if (!legalMoves().length) return inCheck() ? 'mate' : 'stalemate';
    if (half >= 100) return 'fifty';
    if (repetitions() >= 2) return 'repetition';
    if (insufficient()) return 'material';
    return null;
  }

  // ---------- Оценка позиции ----------
  // Таблицы записаны «глазами белых»: первая строка — восьмая горизонталь.
  const PST = [null,
    [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,27,27,10,5,5, 0,0,0,25,25,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-25,-25,10,10,5, 0,0,0,0,0,0,0,0],
    [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]];
  const KING_END = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];
  const PASSED = [0, 10, 15, 25, 40, 65, 100, 0];

  const wPawns = new Int32Array(10), bPawns = new Int32Array(10);
  const wLow = new Int32Array(10), bHigh = new Int32Array(10);

  function evaluate() {
    let score = 0, phase = 0, wB = 0, bB = 0;
    wPawns.fill(0); bPawns.fill(0); wLow.fill(8); bHigh.fill(-1);
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = board[s];
      if (p === P) { const f = (s & 7) + 1; wPawns[f]++; wLow[f] = Math.min(wLow[f], s >> 4); }
      else if (p === -P) { const f = (s & 7) + 1; bPawns[f]++; bHigh[f] = Math.max(bHigh[f], s >> 4); }
    }
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = board[s];
      if (!p) continue;
      const t = p > 0 ? p : -p, r = s >> 4, f = s & 7;
      if (t === K) continue;
      const idx = (p > 0 ? 7 - r : r) * 8 + f;
      let v = VALUE[t] + PST[t][idx];
      if (t === N || t === B) phase += 1; else if (t === R) phase += 2; else if (t === Q) phase += 4;
      if (t === B) p > 0 ? wB++ : bB++;
      if (t === P) {
        if (p > 0) {
          if (bHigh[f] <= r && bHigh[f + 1] <= r && bHigh[f + 2] <= r) v += PASSED[r];
          if (wPawns[f + 1] > 1) v -= 12;
          if (!wPawns[f] && !wPawns[f + 2]) v -= 12;
        } else {
          if (wLow[f] >= r && wLow[f + 1] >= r && wLow[f + 2] >= r) v += PASSED[7 - r];
          if (bPawns[f + 1] > 1) v -= 12;
          if (!bPawns[f] && !bPawns[f + 2]) v -= 12;
        }
      } else if (t === R) {
        const own = p > 0 ? wPawns[f + 1] : bPawns[f + 1];
        const opp = p > 0 ? bPawns[f + 1] : wPawns[f + 1];
        if (!own) v += opp ? 12 : 24;
      }
      score += p > 0 ? v : -v;
    }
    if (wB > 1) score += 30;
    if (bB > 1) score -= 30;
    const mg = Math.min(phase, 24) / 24;
    for (let c = 0; c < 2; c++) {
      const s = kings[c], r = s >> 4, f = s & 7, us = c ? -1 : 1;
      const idx = (c ? r : 7 - r) * 8 + f;
      let shield = 0;
      for (let d = -1; d <= 1; d++) {
        const t = s + 16 * us + d;
        if (!(t & 0x88) && board[t] === P * us) shield += 12;
      }
      const v = (PST[K][idx] + shield) * mg + KING_END[idx] * (1 - mg);
      score += us * v;
    }
    // Когда впереди — загоняем чужого короля в угол и подходим своим.
    if (mg < 0.35 && Math.abs(score) > 250) {
      const win = score > 0 ? 0 : 1, lk = kings[1 - win], wk = kings[win];
      const corner = Math.abs((lk & 7) - 3.5) + Math.abs((lk >> 4) - 3.5);
      const dist = Math.abs((lk & 7) - (wk & 7)) + Math.abs((lk >> 4) - (wk >> 4));
      score += (win ? -1 : 1) * (corner * 10 + (14 - dist) * 5);
    }
    return Math.round(score) * turn + 8;
  }

  // ---------- Поиск ----------
  const TT_SIZE = 1 << 20;
  const ttKey = new Int32Array(TT_SIZE), ttScore = new Int32Array(TT_SIZE), ttMove = new Int32Array(TT_SIZE);
  const ttDepth = new Int8Array(TT_SIZE), ttFlag = new Int8Array(TT_SIZE);
  const history = new Int32Array(1 << 14);
  const killers = [];
  let nodes = 0, deadline = 0, stopped = false, rootBest = 0;

  function order(list, first, ply) {
    const k = killers[ply] || [];
    const sc = list.map(m => {
      if (m === first) return 1e9;
      const from = m & 127, to = (m >> 7) & 127;
      const victim = board[to] ? Math.abs(board[to]) : (m >> 17) === EP ? P : 0;
      if (victim) return 1e7 + VALUE[victim] * 10 - Math.abs(board[from]);
      if ((m >> 14) & 7) return 9e6;
      if (m === k[0]) return 8e6;
      if (m === k[1]) return 7e6;
      return history[m & 16383];
    });
    return list.map((m, i) => i).sort((a, b) => sc[b] - sc[a]).map(i => list[i]);
  }

  function timeUp() {
    if ((++nodes & 2047) === 0 && Date.now() > deadline) stopped = true;
    return stopped;
  }

  function quiesce(alpha, beta, ply) {
    if (timeUp()) return 0;
    const stand = evaluate();
    if (stand >= beta || ply > 60) return stand;
    if (stand > alpha) alpha = stand;
    for (const m of order(generate(true), 0, ply)) {
      const victim = Math.abs(board[(m >> 7) & 127]) || P;
      if (!((m >> 14) & 7) && stand + VALUE[victim] + 200 < alpha) continue;
      if (!make(m)) continue;
      const v = -quiesce(-beta, -alpha, ply + 1);
      unmake();
      if (stopped) return 0;
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }

  function hasPieces() {
    for (let s = 0; s < 128; s++) if (!(s & 0x88) && board[s] * turn >= N && board[s] * turn <= Q) return true;
    return false;
  }

  function search(depth, alpha, beta, ply, canNull) {
    if (ply > 0 && (half >= 100 || repetitions() > 0)) return 0;
    const check = inCheck();
    if (check) depth++;
    if (depth <= 0 || ply > 50) return quiesce(alpha, beta, ply);
    if (timeUp()) return 0;

    const slot = (h1 >>> 0) & (TT_SIZE - 1);
    let hashMove = 0;
    if (ttKey[slot] === h2) {
      hashMove = ttMove[slot];
      if (ply > 0 && ttDepth[slot] >= depth) {
        let s = ttScore[slot];
        if (s > MATE - 1000) s -= ply; else if (s < -MATE + 1000) s += ply;
        const f = ttFlag[slot];
        if (f === 0 || (f === 1 && s >= beta) || (f === 2 && s <= alpha)) return s;
      }
    }

    // Пустой ход: если даже пропустив ход мы всё ещё сильно впереди — отсекаем.
    if (canNull && !check && ply > 0 && depth >= 3 && hasPieces() && evaluate() >= beta) {
      const se = ep, s1 = h1, s2 = h2, sh = half;
      if (ep >= 0) { h1 ^= ZE1[ep]; h2 ^= ZE2[ep]; ep = -1; }
      turn = -turn; h1 ^= ZT1; h2 ^= ZT2; half = 0;
      const v = -search(depth - 3, -beta, -beta + 1, ply + 1, false);
      turn = -turn; ep = se; h1 = s1; h2 = s2; half = sh;
      if (stopped) return 0;
      if (v >= beta) return beta;
    }

    let best = -Infinity, bestMove = 0, flag = 2, count = 0;
    for (const m of order(generate(false), hashMove, ply)) {
      const quiet = !board[(m >> 7) & 127] && !((m >> 14) & 7) && (m >> 17) !== EP;
      if (!make(m)) continue;
      count++;
      let v;
      if (count === 1) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      else {
        const red = (quiet && !check && depth >= 3 && count > 4 && !inCheck()) ? (count > 12 ? 2 : 1) : 0;
        v = -search(depth - 1 - red, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && (red || v < beta)) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      }
      unmake();
      if (stopped) return 0;
      if (v > best) { best = v; bestMove = m; }
      if (v > alpha) {
        alpha = v; flag = 0;
        if (ply === 0) rootBest = m;
        if (v >= beta) {
          flag = 1;
          if (quiet) {
            const k = killers[ply] || (killers[ply] = [0, 0]);
            if (k[0] !== m) { k[1] = k[0]; k[0] = m; }
            history[m & 16383] = Math.min(history[m & 16383] + depth * depth, 1e6);
          }
          break;
        }
      }
    }
    if (!count) return check ? -MATE + ply : 0;

    let s = best;
    if (s > MATE - 1000) s += ply; else if (s < -MATE + 1000) s -= ply;
    ttKey[slot] = h2; ttScore[slot] = s; ttMove[slot] = bestMove; ttDepth[slot] = depth; ttFlag[slot] = flag;
    return best;
  }

  function think(ms, maxDepth, opening = true) {
    const legal = legalMoves();
    if (!legal.length) return null;
    deadline = Date.now() + ms; stopped = false; nodes = 0;
    history.fill(0); killers.length = 0;
    let best = legal[0], score = 0, depth = 0;

    // Дебют: выбираем случайно из нескольких хороших ответов, чтобы партии не повторялись.
    if (opening && undo.length < 8) {
      const scored = [];
      for (const m of legal) {
        make(m);
        const v = -search(Math.min(3, maxDepth - 1), -MATE, MATE, 1, true);
        unmake();
        scored.push({ m, v });
      }
      const top = Math.max(...scored.map(x => x.v));
      const good = scored.filter(x => x.v >= top - 18);
      const pick = good[Math.floor(Math.random() * good.length)];
      return { move: pick.m, score: pick.v, depth: 4 };
    }

    for (let d = 1; d <= maxDepth; d++) {
      rootBest = 0;
      const v = search(d, -MATE, MATE, 0, false);
      if (rootBest) best = rootBest;
      if (stopped) break;
      score = v; depth = d;
      if (Math.abs(v) > MATE - 100) break;
    }
    return { move: best, score, depth, nodes };
  }

  function fen() {
    let out = '';
    for (let r = 7; r >= 0; r--) {
      let gap = 0;
      for (let f = 0; f < 8; f++) {
        const p = board[r * 16 + f];
        if (!p) { gap++; continue; }
        if (gap) { out += gap; gap = 0; }
        const c = 'pnbrqk'[Math.abs(p) - 1];
        out += p > 0 ? c.toUpperCase() : c;
      }
      if (gap) out += gap;
      if (r) out += '/';
    }
    const cr = ['K', 'Q', 'k', 'q'].filter((c, i) => castle & (1 << i)).join('') || '-';
    const e = ep >= 0 ? 'abcdefgh'[ep & 7] + ((ep >> 4) + 1) : '-';
    return [out, turn > 0 ? 'w' : 'b', cr, e, half].join(' ');
  }

  // Жульничество: переставить свою фигуру куда угодно. Возвращает false, если такое скрыть невозможно
  // (берётся король или свой король остаётся под ударом).
  function cheat(from, to, force = false) {
    const piece = board[from], us = turn, target = board[to];
    if (piece * us <= 0 || target * us > 0 || Math.abs(target) === K) return false;
    const before = fen();
    board[from] = 0;
    board[to] = Math.abs(piece) === P && (to >> 4) === (us > 0 ? 7 : 0) ? Q * us : piece;
    if (piece * us === K) kings[us > 0 ? 0 : 1] = to;
    castle &= rights[from] & rights[to];
    ep = -1; half = 0; turn = -us;
    if (!force && attacked(kings[us > 0 ? 0 : 1], -us)) { load(before); return false; }
    load(fen());
    return true;
  }

  // Он съедает фигуру, поставленную не по правилам
  function punish(sq) {
    const piece = board[sq], us = turn;
    board[sq] = 0;
    castle &= rights[sq]; ep = -1; half = 0;
    // если после этого его король под ударом, ход переходит к нему
    if (attacked(kings[us > 0 ? 1 : 0], us)) turn = -us;
    load(fen());
    return turn;
  }

  // Пропуск хода. Нельзя, если ходящий под шахом.
  function pass() {
    if (inCheck()) return false;
    turn = -turn; ep = -1;
    load(fen());
    return true;
  }

  function perft(d) {
    if (!d) return 1;
    let n = 0;
    for (const m of generate(false)) if (make(m)) { n += perft(d - 1); unmake(); }
    return n;
  }

  load('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');

  return {
    load, fen, cheat, kingHanging: () => attacked(kings[0], -1), punish, pass, legalMoves, make, unmake, inCheck, status, think, perft, evaluate,
    piece: s => board[s],
    turn: () => turn,
    kingSquare: c => kings[c > 0 ? 0 : 1],
    moves: () => undo.map(u => u.m),
    decode: m => ({ from: m & 127, to: (m >> 7) & 127, promo: (m >> 14) & 7, flag: m >> 17 })
  };
}

if (typeof module !== 'undefined') module.exports = ChessEngine;
