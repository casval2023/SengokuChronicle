import {houses, castles, roads} from './world.js';
import {AB} from './roster.js?v=030';
import {rng, hash, empty, simulateGame, liveGame, verifyGame, teamPlayers} from './engine.js?v=032e';
import {skillLabels} from './chronicle-events.js?v=032e';
import {createPlayers, transferPlayer} from './sengoku-roster.js?v=012';

export {houses, roads};

export function createState(selected = 'oda', seed = 2026) {
  if (!houses.some(h => h.id === selected)) throw Error('勢力不明');
  return initializeProvisions({
    version: 1, seed, selected, year: 1, month: 4, turn: 0, serial: 0,
    teams: houses, players: createPlayers(seed), castles: structuredClone(castles),
    lineups: Object.fromEntries(houses.map(h => [h.id, {dh: 'auto'}])),
    treasury: Object.fromEntries(houses.map(h =>
      [h.id, 160 + castles.filter(c => c.owner === h.id).reduce((a, c) => a + c.commerce, 0)])),
    stats: {}, yearStats: {}, history: [], log: [], wars: [], pending: null, alliances: {},
    eventSettings: {effect: 'standard'}, focus: 'contact',
  });
}
export const holdings=(s,id)=>s.castles.filter(c=>c.owner===id);
export const house=(id)=>houses.find(h=>h.id===id);

export const castleHarvest = c => Math.floor((c.fertility + c.koku) / 20);
export const provisionIncome = (s, id) => holdings(s, id).reduce((a, c) => a + castleHarvest(c), 0);
export function initializeProvisions(s) {
  s.provisions ??= Object.fromEntries(houses.map(h => [h.id, provisionIncome(s, h.id)]));
  return s;
}

export const training = {gold: 40, provisions: 6, gain: 2};
export const preparation = {gold: 25, provisions: 4, bonus: 4};
const pitchSkills = ['velocity', 'control', 'stamina', 'break'];

function spendingBlock(s, expense) {
  if (s.treasury[s.selected] < expense.gold) return '資金不足';
  if (s.provisions[s.selected] < expense.provisions) return '兵糧不足';
  return '';
}

function pay(s, expense) {
  s.treasury[s.selected] -= expense.gold;
  s.provisions[s.selected] -= expense.provisions;
}

export function trainingBlock(s) {
  if (!holdings(s, s.selected).length) return '領地がありません';
  if (s.pending) return '合戦中';
  if (s.lastTrainingTurn === s.turn) return '今月は特訓済み';
  return spendingBlock(s, training);
}

export function trainingOptions(player) {
  return [...AB, ...(player.pitch ? pitchSkills : [])].map(skill => {
    const batting = AB.includes(skill);
    const current = (batting ? player.ratings : player.pitch)[skill];
    const maximum = (batting ? player.potential : player.pitchPotential)[skill];
    return {skill, current, after: Math.min(maximum, current + training.gain)};
  });
}

export function trainPlayer(s, id, skill) {
  const block = trainingBlock(s);
  if (block) throw Error(block);
  const player = s.players[id];
  if (!player?.active || player.team !== s.selected) throw Error('自家の在籍選手を選んでください');
  const option = trainingOptions(player).find(x => x.skill === skill);
  if (!option || option.after <= option.current) throw Error('特訓で伸ばせる能力を選んでください');

  pay(s, training);
  const ratings = AB.includes(skill) ? player.ratings : player.pitch;
  ratings[skill] = option.after;
  s.lastTrainingTurn = s.turn;
  s.log.unshift(`${player.name}が特訓 · ${skillLabels[skill]} ${option.current} → ${option.after}`);
  return option;
}

export function preparationBlock(s) {
  if (!s.pending || ![s.pending.attacker, s.pending.defender].includes(s.selected)) return '自家の合戦がありません';
  if (s.pending.preparedFor) return 'この試合は支度済み';
  return spendingBlock(s, preparation);
}

export function prepareGame(s) {
  const block = preparationBlock(s);
  if (block) throw Error(block);
  pay(s, preparation);
  s.pending.preparedFor = s.selected;
}

export function matchState(s) {
  const team = s.pending?.preparedFor;
  if (!team) return s;
  const players = {...s.players};
  for (const player of teamPlayers(s, team)) {
    players[player.id] = {
      ...player,
      ratings: {...player.ratings, contact: Math.min(120, player.ratings.contact + preparation.bonus)},
      pitch: player.pitch ? {...player.pitch, control: Math.min(120, player.pitch.control + preparation.bonus)} : null,
    };
  }
  return {...s, players};
}

export const pairKey=(a,b)=>[a,b].sort().join('/');
export const allied=(s,a,b)=>(s.alliances[pairKey(a,b)]??0)>s.turn;
export function adjacent(s,id){const own=new Set(holdings(s,id).map(c=>c.id)),targets=new Set();for(const [a,b] of roads){if(own.has(a)&&!own.has(b))targets.add(b);if(own.has(b)&&!own.has(a))targets.add(a);}return s.castles.filter(c=>targets.has(c.id));}
export const cost=c=>20+Math.ceil(c.defense/10);
export const needed=c=>c.defense>=100?4:c.defense>=80?3:c.defense>=60?2:1;
export function attackBlock(s, castle, attacker = s.selected,
    near = adjacent(s, attacker).some(c => c.id === castle?.id)) {
  if (!castle || !near) return '自領と道でつながっていません';
  if (allied(s, attacker, castle.owner)) return '同盟中';
  if (s.pending) return '合戦中';
  if (attacker === s.selected && s.lastAttackTurn === s.turn) return '今月は出陣済み';
  if (s.treasury[attacker] < cost(castle)) return '資金不足';
  return '';
}

export function startWar(s, target, attacker = s.selected) {
  const castle = s.castles.find(c => c.id === target);
  const block = attackBlock(s, castle, attacker);
  if (block) throw Error(`出陣できません（${block}）`);
  s.treasury[attacker] -= cost(castle);
  if (attacker === s.selected) s.lastAttackTurn = s.turn;
  s.pending = {target, attacker, defender: castle.owner, need: needed(castle),
    wins: [0, 0], games: [], index: s.serial++};
  return s.pending;
}
export function match(s){const w=s.pending;if(!w)throw Error('合戦なし');const n=w.games.length;return {away:n%2?w.defender:w.attacker,home:n%2?w.attacker:w.defender,round:n+1};}
export function begin(s, state = matchState(s)) {
  return liveGame(state, match(s), s.pending.index);
}
function sum(dst,src){for(const k of ['b','p','f'])src[k].forEach((v,i)=>dst[k][i]+=v);}
export function commit(s, game) {
  const w = s.pending;
  const m = match(s);
  if (game.index !== w.index || game.teams[0] !== m.away || game.teams[1] !== m.home) {
    throw Error('試合不一致');
  }
  verifyGame(game);
  for (const [id, stats] of Object.entries(game.stat)) {
    sum(s.stats[id] ??= empty(), stats);
    sum(s.yearStats[id] ??= empty(), stats);
  }
  const winner = game.winner === null ? null : game.teams[game.winner];
  if (winner) w.wins[winner === w.attacker ? 0 : 1]++;
  const preparedFor = w.preparedFor;
  w.games.push({score: game.score, teams: game.teams, winner, ...(preparedFor ? {preparedFor} : {})});
  s.last = preparedFor ? {...game, preparedFor} : game;
  delete w.preparedFor;

  if (!w.wins.includes(w.need)) {
    w.index = s.serial++;
    return null;
  }

  const castle = s.castles.find(c => c.id === w.target);
  const conquered = w.wins[0] === w.need;
  const winningHouse = conquered ? w.attacker : w.defender;
  const losingHouse = conquered ? w.defender : w.attacker;
  if (conquered) {
    castle.owner = w.attacker;
    s.treasury[w.attacker] += Math.round(castle.commerce / 2);
  }
  const eliminated = !holdings(s, losingHouse).length;
  const transfer = transferPlayer(s, losingHouse, winningHouse, w.index, eliminated);
  if (eliminated) s.log.unshift(`${house(losingHouse).name}が滅亡`);
  if (transfer.reserve) s.log.unshift(`${house(losingHouse).name}が${transfer.reserve.name}を補充`);
  s.log.unshift(`${transfer.name}が${house(losingHouse).name}から${house(winningHouse).name}へ移籍`);
  const summary = {...w, won: conquered, year: s.year, month: s.month, castle: castle.name, transfer};
  s.wars.unshift(summary);
  s.log.unshift(`${house(w.attacker).name} ${conquered ? '攻略成功' : '撤退'}：${castle.name} ${w.wins.join('−')}`);
  s.pending = null;
  return summary;
}
export function quick(s) {
  return commit(s, simulateGame(matchState(s), match(s), s.pending.index));
}
export const investmentCost = 35;
export const investments = [
  { id: 'farm', name: '開墾', label: '石高指数', field: 'koku', increase: 8, limit: c => c.fertility * 2 },
  { id: 'shop', name: '商業', label: '商業', field: 'commerce', increase: 5, limit: () => 120 },
  { id: 'facility', name: '施設整備', label: '練習施設Lv.', field: 'level', increase: 1, limit: () => 10 },
];

export function investmentValue(castle, investment) {
  const current = castle[investment.field];
  return Math.max(current, Math.min(investment.limit(castle), current + investment.increase));
}

export function invest(s, id, kind) {
  const castle = holdings(s, s.selected).find(c => c.id === id);
  const investment = investments.find(option => option.id === kind);
  if (!castle || !investment) throw Error('投資先または内政の種類が無効です');
  if (s.pending) throw Error('合戦中は投資を予約できません');
  if (castle.plannedInvestment) throw Error('この拠点は今月の投資を予約済みです');
  if (investmentValue(castle, investment) <= castle[investment.field]) throw Error('上限に達しています');
  if (s.treasury[s.selected] < investmentCost) throw Error('資金が不足しています');

  s.treasury[s.selected] -= investmentCost;
  castle.plannedInvestment = kind;
}

function completeInvestments(s) {
  for (const castle of s.castles) {
    const investment = investments.find(option => option.id === castle.plannedInvestment);
    if (!investment) continue;
    const before = castle[investment.field];
    const after = investmentValue(castle, investment);
    castle[investment.field] = after;
    delete castle.plannedInvestment;
    s.log.unshift(`${castle.name}の${investment.name}が完了 · ${investment.label} ${before} → ${after}`);
  }
}
export function ally(s,id){if(s.pending||!adjacent(s,s.selected).some(c=>c.owner===id)||s.treasury[s.selected]<50||allied(s,s.selected,id))throw Error('同盟不可');s.treasury[s.selected]-=50;s.alliances[pairKey(s.selected,id)]=s.turn+6;}
export function advance(s) {
  if (s.pending) throw Error('合戦中');
  if (!holdings(s, s.selected).length) throw Error('滅亡');
  initializeProvisions(s);
  s.turn++;
  s.month++;
  if (s.month === 13) {
    s.month = 1;
    s.year++;
    s.history.push({ year: s.year - 1, stats: s.yearStats });
    s.yearStats = {};
  }
  completeInvestments(s);

  for (const h of houses) {
    const cs = holdings(s, h.id);
    if (!cs.length) continue;
    s.treasury[h.id] += Math.round(cs.reduce((a, c) => a + c.koku * .12 + c.commerce * .15, 0));
    s.provisions[h.id] += provisionIncome(s, h.id);
    const level = cs.reduce((a, c) => a + c.level, 0) / cs.length;
    const r = rng(hash(`${s.seed}/train/${s.turn}/${h.id}`));
    for (const p of Object.values(s.players).filter(p => p.team === h.id)) {
      const k = h.id === s.selected ? s.focus : AB[Math.floor(r() * AB.length)];
      const obj = AB.includes(k) ? p.ratings : p.pitch;
      const cap = AB.includes(k) ? p.potential : p.pitchPotential;
      if (!obj || !cap || !(obj[k] < cap[k])) continue;
      const rate = obj[k] < 60 ? .7 : obj[k] < 80 ? .35 : obj[k] < 90 ? .12 : .04;
      if (r() < Math.min(.9, rate * (1 + level * .08))) obj[k]++;
    }
  }

  const r = rng(hash(`${s.seed}/AI/${s.turn}`));
  const eligible = houses.filter(h => h.id !== s.selected && holdings(s, h.id).length &&
    adjacent(s, h.id).some(c => !allied(s, h.id, c.owner) && s.treasury[h.id] >= cost(c)));
  if (eligible.length && r() < .75) {
    const h = eligible[Math.floor(r() * eligible.length)];
    const cs = adjacent(s, h.id).filter(c => !allied(s, h.id, c.owner) && s.treasury[h.id] >= cost(c));
    startWar(s, cs[Math.floor(r() * cs.length)].id, h.id);
    if (s.pending.defender !== s.selected) {
      let n = 0;
      while (s.pending && n++ < 25) quick(s);
    }
  }
}
export function lineup(s,order,fields,rot){if(s.pending)throw Error('合戦中は編成不可');const ids=Object.values(fields).filter(Boolean);if(new Set(ids).size!==ids.length||new Set(rot).size!==rot.length||ids.some(id=>s.players[id]?.team!==s.selected)||rot.some(id=>s.players[id]?.team!==s.selected||!s.players[id]?.pitch))throw Error('重複・無効選手');s.lineups[s.selected]={dh:'auto',order,...fields,rotation:rot};}
