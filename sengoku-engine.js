import {houses,castles,roads} from './world.js';
import {createRoster,AB} from './roster.js?v=030';
import {rng,hash,clamp,empty,simulateGame,liveGame,verifyGame} from './engine.js?v=032e';
export {houses,roads};
const clone=structuredClone;
const styles={gun:['arm','velocity'],horse:['speed','stamina'],tech:['contact','eye','control','break'],def:['field','catch','control'],power:['power','arm','stamina']};
const positions=['C','1B','2B','3B','SS','LF','CF','RF'];
const special={鈴木重秀:{velocity:163,control:100,stamina:83,break:12},伊達政宗:{velocity:157,control:80,stamina:82,break:14},山県昌景:{speed:102},服部半蔵:{speed:110,field:105},島左近:{power:90}};
function roster(seed){const base=Object.values(createRoster()).filter(p=>p.team==='sg'),lookup=new Map(base.map(p=>[p.name,p])),players={};for(const h of houses){const r=rng(hash(seed+'/'+h.id)),names=[...h.names];const all=Array.from({length:24},(_,i)=>{const name=names[i]??`架空家臣${String(i+1).padStart(2,'0')}`,old=lookup.get(name);const p=old?clone(old):clone(base[i%base.length]);p.id=h.id+'-'+(i+1);p.team=h.id;p.name=name;p.number=i+1;p.active=true;p.entry=1;if(!old){const b=names[i]?69:49+(h.fertility+h.commerce)/18;p.age=18+Math.floor(r()*16);p.ratings=Object.fromEntries(AB.map(k=>[k,clamp(Math.round(b+r()*22-11+(styles[h.style].includes(k)?10:0)),25,110)]));p.potential=Object.fromEntries(AB.map(k=>[k,Math.min(120,p.ratings[k]+12+Math.floor(r()*15))]));p.positions=i>=16?{}:{[positions[i%8]]:100};p.pitch=i>=16?{velocity:Math.round(135+r()*14+(h.style==='gun'?7:0)),control:Math.round(b+r()*14),stamina:Math.round(b+r()*20),break:7+Math.floor(r()*9)}:null;p.pitchPotential=p.pitch?{velocity:Math.min(175,p.pitch.velocity+8),control:Math.min(120,p.pitch.control+18),stamina:Math.min(120,p.pitch.stamina+18),break:Math.min(35,p.pitch.break+8)}:null;p.role=i<20?'SP':i<23?'RP':'CL';p.trait=names[i]?h.style:'架空選手';p.trajectory=p.ratings.power>=90?4:p.ratings.power>=65?3:2;}
const q=special[name];if(q){for(const k of AB)if(q[k]){p.ratings[k]=q[k];p.potential[k]=Math.max(p.potential[k],q[k]);}if(q.velocity){p.pitch={velocity:q.velocity,control:q.control,stamina:q.stamina,break:q.break};p.pitchPotential={velocity:Math.min(175,q.velocity+8),control:Math.min(120,q.control+15),stamina:Math.min(120,q.stamina+15),break:Math.min(35,q.break+8)};p.twoWay=true;p.role='SP';}}
if(p.pitch&&Object.keys(p.positions).length)p.twoWay=true;return p;});for(const p of all)players[p.id]=p;}return players;}
export function createState(selected='oda',seed=2026){if(!houses.some(h=>h.id===selected))throw Error('勢力不明');return {version:1,seed,selected,year:1,month:4,turn:0,serial:0,teams:houses,players:roster(seed),castles:clone(castles),lineups:Object.fromEntries(houses.map(h=>[h.id,{dh:'auto'}])),treasury:Object.fromEntries(houses.map(h=>[h.id,160+castles.filter(c=>c.owner===h.id).reduce((a,c)=>a+c.commerce,0)])),stats:{},yearStats:{},history:[],log:[],wars:[],pending:null,alliances:{},eventSettings:{effect:'standard'},focus:'contact'};}
export const holdings=(s,id)=>s.castles.filter(c=>c.owner===id);
export const house=(id)=>houses.find(h=>h.id===id);
export const pairKey=(a,b)=>[a,b].sort().join('/');
export const allied=(s,a,b)=>(s.alliances[pairKey(a,b)]??0)>s.turn;
export function adjacent(s,id){const own=new Set(holdings(s,id).map(c=>c.id)),targets=new Set();for(const [a,b] of roads){if(own.has(a)&&!own.has(b))targets.add(b);if(own.has(b)&&!own.has(a))targets.add(a);}return s.castles.filter(c=>targets.has(c.id));}
export const cost=c=>20+Math.ceil(c.defense/10);
export const needed=c=>c.defense>=100?4:c.defense>=80?3:c.defense>=60?2:1;
export function startWar(s,target,attacker=s.selected){const c=s.castles.find(c=>c.id===target);if(s.pending||(attacker===s.selected&&s.lastAttackTurn===s.turn)||!c||!adjacent(s,attacker).some(x=>x.id===target)||allied(s,attacker,c.owner)||s.treasury[attacker]<cost(c))throw Error('出陣できません');s.treasury[attacker]-=cost(c);if(attacker===s.selected)s.lastAttackTurn=s.turn;s.pending={target,attacker,defender:c.owner,need:needed(c),wins:[0,0],games:[],index:s.serial++};return s.pending;}
export function match(s){const w=s.pending;if(!w)throw Error('合戦なし');const n=w.games.length;return {away:n%2?w.defender:w.attacker,home:n%2?w.attacker:w.defender,round:n+1};}
export function begin(s){return liveGame(s,match(s),s.pending.index);}
function sum(dst,src){for(const k of ['b','p','f'])src[k].forEach((v,i)=>dst[k][i]+=v);}
export function commit(s,g){const w=s.pending,m=match(s);if(!w||g.index!==w.index||g.teams[0]!==m.away||g.teams[1]!==m.home)throw Error('試合不一致');verifyGame(g);for(const [id,st] of Object.entries(g.stat)){sum(s.stats[id]??=empty(),st);sum(s.yearStats[id]??=empty(),st);}let winner=g.winner==null?null:g.teams[g.winner];if(winner)w.wins[winner===w.attacker?0:1]++;w.games.push({score:g.score,teams:g.teams,winner});s.last=g;const c=s.castles.find(c=>c.id===w.target);if(w.wins.includes(w.need)){let won=w.wins[0]===w.need;if(won){c.owner=w.attacker;s.treasury[w.attacker]+=Math.round(c.commerce/2);if(!holdings(s,w.defender).length){s.log.unshift(`${house(w.defender).name}が滅亡（家臣は在籍記録を保持）`);}}const summary={...w,won,year:s.year,month:s.month,castle:c.name};s.wars.unshift(summary);s.log.unshift(`${house(w.attacker).name} ${won?'攻略成功':'撤退'}：${c.name} ${w.wins.join('−')}`);s.pending=null;return summary;}w.index=s.serial++;return null;}
export function quick(s){return commit(s,simulateGame(s,match(s),s.pending.index));}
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
