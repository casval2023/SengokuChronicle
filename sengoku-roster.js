import {houses} from './world.js';
import {createRoster, AB, POS} from './roster.js?v=030';
import {rng, hash, clamp, teamPlayers} from './engine.js?v=032e';

const styles = {
  gun: ['arm', 'velocity'],
  horse: ['speed', 'stamina'],
  tech: ['contact', 'eye', 'control', 'break'],
  def: ['field', 'catch', 'control'],
  power: ['power', 'arm', 'stamina'],
};
const positions = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
const special = {
  鈴木重秀: {velocity: 163, control: 100, stamina: 83, break: 12},
  伊達政宗: {velocity: 157, control: 80, stamina: 82, break: 14},
  山県昌景: {speed: 102},
  服部半蔵: {speed: 110, field: 105},
  島左近: {power: 90},
};
const surnames = ('秋庭 芦沢 有坂 飯沼 石坂 磯辺 犬飼 浦沢 大井 大熊 大森 小沢 小野寺 貝塚 笠原 片瀬 ' +
  '金子 神谷 川窪 川原 岸田 木曾 久世 久保田 倉田 栗原 小泉 小出 小菅 小早瀬 坂井 榊原 桜井 ' +
  '佐々原 沢井 柴崎 篠原 新庄 諏訪 関口 芹沢 高瀬 高梨 立花 谷川 千葉 土屋 寺尾 富永 長尾 ' +
  '中根 中原 西尾 新田 沼田 野尻 野々村 萩原 橋場 畠山 羽鳥 花房 平井 広瀬 福原 藤沢 古田 ' +
  '細井 本間 真壁 松枝 三上 水野 三輪 村上 森川 柳沢 柳田 山岸 山上 山村 横瀬 横田 吉岡 渡辺').split(' ');
const givenNames = ('景綱 景久 景頼 景房 景治 昌政 昌親 昌房 昌信 昌景 直冬 直高 直房 直久 直頼 ' +
  '信重 信清 信房 信宗 信成 頼景 頼久 頼忠 頼直 頼長 義澄 義能 義綱 義定 義衡 氏純 氏久 ' +
  '氏真 氏頼 氏房 元治 元景 元綱 元直 元重 盛房 盛高 盛景 盛久 盛直 秀定 秀澄 秀房 秀久 ' +
  '秀直 清能 清景 清頼 清次 清房 重親 重房 重次 重久 重藤 守景 守綱 守直 守久 守恒 隆景 ' +
  '隆頼 隆久 隆重 隆房 長治 長景 長久 長盛 長頼 政綱 政房 政景 政恒 政久 定政 定景 定久 定重 定信').split(' ');
const historicalNames = houses.flatMap(h => h.names);

function availableName(seed, id, used) {
  const size = surnames.length * givenNames.length;
  const start = hash(`${seed}/name/${id}`) % size;
  for (let i = 0; i < size; i++) {
    const index = (start + i) % size;
    const name = surnames[Math.floor(index / givenNames.length)] + givenNames[index % givenNames.length];
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  throw Error('武将の名前を割り当てられません');
}

export function assignRosterNames(s) {
  const players = Object.values(s.players);
  const unnamed = players.filter(p => !p.name || /^架空家臣\d{2}$/.test(p.name));
  if (!unnamed.length) return s;

  const used = new Set([...historicalNames, ...players.map(p => p.name)]);
  unnamed.sort((a, b) => a.id.localeCompare(b.id, 'en'));
  for (const player of unnamed) {
    const oldName = player.name;
    player.name = availableName(s.seed, player.id, used);
    if (player.trait === '架空選手') player.trait = '';
    if (s.last?.names && s.last.names[player.id] === oldName) s.last.names[player.id] = player.name;
  }
  return s;
}

function fillRatings(player, h, slot, historical, random) {
  const balance = historical ? 69 : 49 + (h.fertility + h.commerce) / 18;
  player.age = 18 + Math.floor(random() * 16);
  player.ratings = Object.fromEntries(AB.map(k =>
    [k, clamp(Math.round(balance + random() * 22 - 11 + (styles[h.style].includes(k) ? 10 : 0)), 25, 110)]));
  player.potential = Object.fromEntries(AB.map(k =>
    [k, Math.min(120, player.ratings[k] + 12 + Math.floor(random() * 15))]));
  player.positions = slot >= 16 ? {} : {[positions[slot % 8]]: 100};
  player.pitch = slot >= 16 ? {
    velocity: Math.round(135 + random() * 14 + (h.style === 'gun' ? 7 : 0)),
    control: Math.round(balance + random() * 14),
    stamina: Math.round(balance + random() * 20),
    break: 7 + Math.floor(random() * 9),
  } : null;
  player.pitchPotential = player.pitch ? {
    velocity: Math.min(175, player.pitch.velocity + 8),
    control: Math.min(120, player.pitch.control + 18),
    stamina: Math.min(120, player.pitch.stamina + 18),
    break: Math.min(35, player.pitch.break + 8),
  } : null;
  player.role = slot < 20 ? 'SP' : slot < 23 ? 'RP' : 'CL';
  player.trait = historical ? h.style : '';
  player.trajectory = player.ratings.power >= 90 ? 4 : player.ratings.power >= 65 ? 3 : 2;
}

export function createPlayers(seed) {
  const base = Object.values(createRoster()).filter(p => p.team === 'sg');
  const lookup = new Map(base.map(p => [p.name, p]));
  const players = {};
  for (const h of houses) {
    const random = rng(hash(seed + '/' + h.id));
    for (let i = 0; i < 24; i++) {
      const name = h.names[i] ?? '';
      const old = lookup.get(name);
      const player = structuredClone(old ?? base[i % base.length]);
      Object.assign(player, {id: h.id + '-' + (i + 1), team: h.id, name, number: i + 1, active: true, entry: 1});
      if (!old) fillRatings(player, h, i, Boolean(name), random);

      const q = special[name];
      if (q) {
        for (const k of AB) {
          if (!q[k]) continue;
          player.ratings[k] = q[k];
          player.potential[k] = Math.max(player.potential[k], q[k]);
        }
        if (q.velocity) {
          player.pitch = {...q};
          player.pitchPotential = {
            velocity: Math.min(175, q.velocity + 8),
            control: Math.min(120, q.control + 15),
            stamina: Math.min(120, q.stamina + 15),
            break: Math.min(35, q.break + 8),
          };
          player.twoWay = true;
          player.role = 'SP';
        }
      }
      if (player.pitch && Object.keys(player.positions).length) player.twoWay = true;
      players[player.id] = player;
    }
  }
  return assignRosterNames({seed, players}).players;
}

const minimumRoster = 11;
const minimumPitchers = 2;

function recruitReserve(s, team, index, number, pos) {
  const id = `${team}-r${index}`;
  const random = rng(hash(`${s.seed}/reserve/${id}`));
  const used = new Set([...historicalNames, ...Object.values(s.players).map(p => p.name)]);
  const ratings = Object.fromEntries(AB.map(k => [k, 40 + Math.floor(random() * 12)]));
  const potential = Object.fromEntries(AB.map(k => [k, ratings[k] + 15]));
  return {
    id, team, number, name: availableName(s.seed, id, used), age: 18, active: true, entry: s.year,
    bats: 'R', throws: 'R', type: '普通', trajectory: 2, ratings, potential,
    positions: pos ? {[pos]: 100} : {},
    pitch: pos ? null : {velocity: 132, control: 47, stamina: 62, break: 6},
    pitchPotential: pos ? null : {velocity: 145, control: 68, stamina: 82, break: 13},
    role: pos ? 'SP' : 'RP', trait: '補充', development: 1, peakAge: null,
  };
}

export function transferPlayer(s, from, to, index, eliminated) {
  const roster = teamPlayers(s, from);
  const random = rng(hash(`${s.seed}/transfer/${index}/${from}`));
  const player = roster[Math.floor(random() * roster.length)];
  if (!player) throw Error('敗者の在籍選手が見つかりません');

  const oldNumber = player.number;
  const winnerNumbers = new Set(teamPlayers(s, to).map(p => p.number));
  let number = oldNumber;
  if (winnerNumbers.has(number)) {
    number = 1;
    while (winnerNumbers.has(number)) number++;
  }
  player.team = to;
  player.number = number;
  const config = s.lineups[from];
  if (config) {
    for (const key of [...POS, 'ace', 'closer']) {
      if (config[key] === player.id) delete config[key];
    }
    for (const key of ['rotation', 'middle', 'twoWay']) {
      if (Array.isArray(config[key])) config[key] = config[key].filter(id => id !== player.id);
    }
  }

  const remaining = roster.filter(p => p.id !== player.id);
  const needsPitcher = remaining.filter(p => p.pitch).length < minimumPitchers;
  let reserve;
  if (!eliminated && (remaining.length < minimumRoster || needsPitcher)) {
    const pos = needsPitcher ? null : Object.keys(player.positions)[0] ?? 'C';
    reserve = recruitReserve(s, from, index, oldNumber, pos);
    s.players[reserve.id] = reserve;
  }
  return {
    id: player.id, name: player.name, from, to,
    ...(reserve ? {reserve: {id: reserve.id, name: reserve.name}} : {}),
  };
}
