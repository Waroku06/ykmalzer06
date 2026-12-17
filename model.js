// A hand is stored in entry order. Sorting for display never changes the winning tile.
(function (root, core) {
  'use strict';
  const kinds = { hand: '手牌', chi: '吃', pon: '碰', kan: '明杠', ankan: '暗杠', dora: '宝牌' };
  const size = (hand) => hand.tiles.length + hand.melds.length * 3;
  const five = (id) => id < 27 && id % 9 === 4;
  const sorted = (tiles) => tiles.slice().sort((a, b) => a.id - b.id || Number(a.red) - Number(b.red));
  const empty = (sanma = false, roundWind = 27, seatWind = 28) => ({
    tiles: [],
    melds: [],
    dora: [],
    kita: 0,
    sanma,
    roundWind,
    seatWind,
  });
  function options(hand) {
    const { tiles, melds, dora, kita, sanma, roundWind, seatWind } = hand;
    const doraCounts = Array(34).fill(0);
    const indicatorCounts = Array(34).fill(0);
    for (const id of dora) {
      doraCounts[id]++;
      indicatorCounts[core.indicatorForDora(id, sanma)]++;
    }
    const fixed = core.fixedCounts(melds, false);
    const reds = tiles.filter((t) => t.red);
    const redFiveCounts = [4, 13, 22].map(
      (id) => reds.filter((t) => t.id === id).length + melds.filter((m) => m.redTileId === id).length,
    );
    const redFiveAvailable = [4, 13, 22].map(
      (id, s) =>
        !redFiveCounts[s] &&
        core.allowedTile(id, sanma) &&
        fixed[id] + indicatorCounts[id] + tiles.filter((t) => t.id === id).length < 4,
    );
    return {
      doraCounts,
      indicatorCounts,
      redCount: reds.length,
      redFiveCounts,
      redFiveAvailable,
      kita,
      sanma,
      roundWind,
      seatWind,
    };
  }
  function error(hand) {
    if (size(hand) > 14) return '有效牌数超过 14 张，请先移除手牌';
    if (hand.sanma && hand.seatWind === 30) return '三麻没有北家';
    const opts = options(hand);
    // The core also checks for a final 13/14 tile hand. Partial edits are allowed.
    const errors = core.validate(hand.tiles, hand.melds, opts, { partial: true }).errors;
    if (errors.length) return errors[0];
    const fixed = core.fixedCounts(hand.melds, false);
    for (const [s, id] of [4, 13, 22].entries()) {
      if (opts.redFiveCounts[s] > 1) return '每门花色只有一张赤五';
      if (hand.tiles.filter((t) => t.id === id).length + fixed[id] - opts.redFiveCounts[s] > 3)
        return '每门花色只有三张普通五，请选赤五';
    }
    return '';
  }
  function add(hand, mode, id, red = false) {
    if (!core.allowedTile(id, hand.sanma)) return '三麻不使用二至八万';
    if (mode === 'hand') hand.tiles.push({ id, red });
    else if (mode === 'dora') hand.dora.push(id);
    else {
      if (mode === 'chi' && (hand.sanma || id >= 27 || id % 9 > 6)) return '请选择顺子的第一张牌';
      const kan = mode === 'kan' || mode === 'ankan';
      const tiles = mode === 'chi' ? [id, id + 1, id + 2] : Array(kan ? 4 : 3).fill(id);
      const redTileId = red || kan ? (tiles.find(five) ?? null) : null;
      if (red && redTileId === null) return '这组牌没有五';
      hand.melds.push({ type: mode, tiles, start: id, redTileId, redCount: Number(redTileId !== null) });
    }
    return error(hand);
  }
  function parse(text) {
    const str = text.toLowerCase().replace(/\s+/g, '');
    if (!/^(?:[0-9]+[mps]|[1-7]+z)+$/.test(str) || str.length > 28)
      throw Error('请按 123m456p789s1122z 的格式输入，字牌使用 1–7z');
    const tiles = [];
    for (const [, digits, suit] of str.matchAll(/(\d+)([mpsz])/g)) {
      for (const digit of digits)
        tiles.push({ id: 'mpsz'.indexOf(suit) * 9 + (Number(digit) || 5) - 1, red: digit === '0' });
    }
    return tiles;
  }
  function notation(tiles) {
    let out = '',
      last = '';
    for (const { id, red } of tiles) {
      const suit = 'mpsz'[Math.floor(id / 9)];
      if (last !== suit) out += last;
      out += red ? '0' : String((id % 9) + 1);
      last = suit;
    }
    return out + last;
  }
  function meldTiles(meld) {
    return meld.tiles.map((id, i) => ({ id, red: meld.redTileId === id && meld.tiles.indexOf(id) === i }));
  }
  function summary(hand) {
    const parts = [
      notation(hand.tiles),
      ...hand.melds.map((m) => kinds[m.type] + '(' + notation(meldTiles(m)) + ')'),
    ];
    if (hand.dora.length) parts.push('宝牌 ' + notation(hand.dora.map((id) => ({ id }))));
    if (hand.sanma) parts.push('三麻 拔北 ' + hand.kita);
    parts.push(core.tileLabel(hand.roundWind) + '场 ' + core.tileLabel(hand.seatWind) + '家');
    return parts.join(' · ');
  }
  // Plain notation edits the concealed tiles only. A copied record restores the entire table.
  function importRecord(text, current) {
    if (!text.includes('·')) return { ...current, tiles: parse(text) };
    const fields = text.split('·').map((s) => s.trim());
    const winds = fields.pop().match(/^([东南西])场 ([东南西北])家$/);
    if (!winds) throw Error('请粘贴完整牌谱，或只输入手牌');
    const wind = (name) => '东南西北'.indexOf(name) + 27;
    const result = empty(false, wind(winds[1]), wind(winds[2]));
    const first = fields.shift();
    result.tiles = first ? parse(first) : [];
    for (const field of fields) {
      const kita = field.match(/^三麻 拔北 ([0-4])$/);
      if (kita) {
        result.sanma = true;
        result.kita = Number(kita[1]);
        continue;
      }
      if (field.startsWith('宝牌 ')) {
        result.dora = parse(field.slice(3)).map((t) => t.id);
        continue;
      }
      const group = field.match(/^(吃|碰|明杠|暗杠)\((.+)\)$/);
      if (!group) throw Error('无法识别副露或场况');
      const tiles = parse(group[2]);
      const kind = Object.keys(kinds).find((k) => kinds[k] === group[1]);
      const why = add(
        result,
        kind,
        tiles[0].id,
        tiles.some((t) => t.red),
      );
      if (why) throw Error(why);
      if (notation(meldTiles(result.melds.at(-1))) !== notation(tiles)) throw Error('副露牌型有误');
    }
    return result;
  }
  function analyze(hand, route = false) {
    const { tiles, melds, sanma, kita } = hand;
    const opts = options(hand);
    const validation = core.validate(tiles, melds, opts);
    if (!validation.valid) throw Error(validation.errors.join(' '));
    const counts = core.countsFromTiles(tiles);
    const full = size(hand) === 14;
    if (route) return core.yakumanDistance(counts, melds, sanma, full, opts);
    if (full) {
      const analysis = core.analyzeScore(counts, melds, { ...opts, winningTile: tiles.at(-1).id });
      if (analysis.complete) return { kind: 'complete', analysis };
      return { kind: 'discard', ...core.bestDiscards(tiles, melds, sanma, opts.indicatorCounts, kita) };
    }
    const waits = core.findWaits(counts, melds, opts);
    if (waits.length) return { kind: 'wait', waits };
    return { kind: 'draw', ...core.improvingDraws(counts, melds, sanma, opts.indicatorCounts, kita) };
  }
  root.HandModel = {
    kinds,
    size,
    five,
    sorted,
    empty,
    options,
    error,
    add,
    parse,
    notation,
    meldTiles,
    summary,
    importRecord,
    analyze,
  };
})(globalThis, globalThis.MahjongCore);
