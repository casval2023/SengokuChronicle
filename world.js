// Mixed-era historical fantasy. Castle coordinates approximate; values are game assumptions.
// id, house, capital, province, lat, lon, fertility, commerce, defense, style, historical players
export const houses=[
['nan','南部','三戸','陸奥',40.38,141.26,49,42,75,'horse','南部晴政 南部信直 九戸政実'],
['mog','最上','山形','出羽',38.25,140.33,66,55,65,'tech','最上義光 氏家守棟 鮭延秀綱'],
['dat','伊達','米沢','出羽',37.91,140.10,72,61,65,'gun','伊達政宗 片倉小十郎 伊達成実 鬼庭綱元'],
['sat','佐竹','太田','常陸',36.54,140.52,72,56,68,'horse','佐竹義重 佐竹義宣 真壁氏幹'],
['ues','上杉','春日山','越後',37.15,138.21,74,64,93,'horse','上杉謙信 直江兼続 柿崎景家 甘粕景持 宇佐美定満'],
['hoj','北条','小田原','相模',35.25,139.15,85,90,115,'def','北条氏康 北条氏政 北条綱成 北条幻庵'],
['satomi','里見','館山','安房',34.98,139.85,60,65,60,'tech','里見義堯 里見義弘 正木時茂'],
['tak','武田','躑躅ヶ崎館','甲斐',35.69,138.58,55,50,55,'horse','武田信玄 山本勘助 山県昌景 馬場信春 内藤昌豊 高坂昌信 武田勝頼'],
['san','真田','上田','信濃',36.40,138.25,53,45,90,'tech','真田昌幸 真田幸村 真田信之 矢沢頼綱'],
['ima','今川','駿府','駿河',34.98,138.38,85,82,72,'tech','今川義元 太原雪斎 岡部元信 朝比奈泰朝'],
['tok','徳川','岡崎','三河',34.96,137.16,76,64,70,'def','徳川家康 本多忠勝 井伊直政 服部半蔵 酒井忠次 榊原康政 鳥居元忠'],
['oda','織田','清洲','尾張',35.22,136.85,96,89,65,'gun','織田信長 豊臣秀吉 明智光秀 前田利家 柴田勝家 石田三成 黒田官兵衛 竹中半兵衛 加藤清正 福島正則 大谷吉継 森蘭丸 滝川一益 丹羽長秀 島左近'],
['asa','朝倉','一乗谷','越前',35.99,136.30,78,77,78,'tech','朝倉義景 朝倉宗滴 山崎吉家'],
['aza','浅井','小谷','近江',35.46,136.27,78,69,92,'def','浅井長政 磯野員昌 赤尾清綱'],
['hon','本願寺','石山','摂津',34.69,135.53,70,115,110,'gun','顕如 下間頼廉 下間仲孝'],
['miy','三好','芥川山','摂津',34.88,135.60,84,96,82,'tech','三好長慶 松永久秀 三好義賢 岩成友通'],
['suz','雑賀','雑賀','紀伊',34.20,135.16,45,83,62,'gun','鈴木重秀 鈴木重朝 土橋守重'],
['uku','宇喜多','岡山','備前',34.67,133.94,82,77,77,'tech','宇喜多直家 宇喜多秀家 戸川秀安'],
['ama','尼子','月山富田','出雲',35.36,133.18,63,62,95,'def','尼子晴久 山中鹿介 尼子経久'],
['mor','毛利','吉田郡山','安芸',34.67,132.71,57,56,87,'tech','毛利元就 吉川元春 小早川隆景 毛利隆元 安国寺恵瓊'],
['cho','長宗我部','岡豊','土佐',33.60,133.64,57,43,70,'horse','長宗我部元親 吉良親貞 香宗我部親泰'],
['oto','大友','府内','豊後',33.24,131.61,65,91,65,'gun','大友宗麟 立花宗茂 高橋紹運 立花道雪'],
['ryu','龍造寺','佐嘉','肥前',33.25,130.30,85,68,67,'power','龍造寺隆信 鍋島直茂 成松信勝'],
['sag','相良','人吉','肥後',32.21,130.77,57,48,76,'def','相良義陽 相良晴広 深水長智'],
['shi','島津','内城','薩摩',31.60,130.55,60,70,74,'power','島津義弘 島津義久 島津歳久 島津家久 伊集院忠棟'],
['ito','伊東','都於郡','日向',32.07,131.39,67,49,72,'horse','伊東義祐 伊東祐兵 伊東義益']
].map(([id,name,capital,province,lat,lon,fertility,commerce,defense,style,names],i)=>({id,name:name+'家',short:name,color:`hsl(${Math.round(i*137.508)%360} 58% 48%)`,capital,province,lat,lon,fertility,commerce,defense,style,names:names.split(' ')}));
const more=[['nan','盛岡','陸奥',39.70,141.15,65,52,62],['mog','天童','出羽',38.36,140.38,66,52,60],['dat','仙台','陸奥',38.25,140.85,76,69,70],['sat','水戸','常陸',36.37,140.48,82,66,65],['ues','新発田','越後',37.95,139.33,83,65,66],['hoj','八王子','武蔵',35.65,139.25,70,65,88],['hoj','河越','武蔵',35.92,139.49,90,77,75],['hoj','韮山','伊豆',35.05,138.96,60,58,70],['tak','高遠','信濃',35.83,138.06,52,44,85],['tak','松本','信濃',36.24,137.97,65,55,74],['ima','掛川','遠江',34.77,138.02,76,67,72],['tok','吉田','三河',34.77,137.39,77,65,62],['oda','稲葉山','美濃',35.43,136.78,85,75,95],['oda','那古野','尾張',35.18,136.90,92,84,60],['aza','佐和山','近江',35.28,136.27,72,76,80],['miy','勝瑞','阿波',34.14,134.53,71,68,65],['miy','堺','和泉',34.58,135.47,30,120,60],['hon','尾山御坊','加賀',36.57,136.66,74,82,80],['uku','天神山','備前',34.88,134.12,65,45,85],['ama','白鹿','出雲',35.51,133.04,62,46,75],['mor','山口','周防',34.18,131.47,71,84,65],['mor','銀山','安芸',34.45,132.50,45,83,73],['mor','石見銀山','石見',35.11,132.44,25,110,70],['mor','門司','豊前',33.96,130.96,45,87,72],['cho','中村','土佐',32.99,132.93,66,47,63],['oto','臼杵','豊後',33.12,131.80,60,88,77],['oto','博多','筑前',33.59,130.41,65,115,65],['ryu','村中','肥前',33.23,130.30,76,67,65],['shi','出水','薩摩',32.08,130.35,61,54,68],['shi','国分','大隅',31.74,130.76,65,60,66]];
export const castles=[...houses.map(h=>({id:h.id+'0',owner:h.id,name:h.capital,province:h.province,lat:h.lat,lon:h.lon,fertility:h.fertility,commerce:h.commerce,defense:h.defense})),...more.map(([owner,name,province,lat,lon,fertility,commerce,defense],i)=>({id:'c'+i,owner,name,province,lat,lon,fertility,commerce,defense}))].map(c=>({...c,koku:Math.round(c.fertility*1.2),level:1}));
// Roads: each house internally connected; hand-authored cross-border routes incl. sea routes.
const cross='nan-mog nan-dat mog-dat mog-ues dat-sat dat-ues sat-hoj sat-satomi sat-tak satomi-hoj hoj-tak hoj-ima tak-san tak-ues tak-ima tak-tok tak-oda san-ues san-oda ues-hon ues-asa hon-asa asa-aza aza-oda aza-miy oda-tok tok-ima oda-miy miy-hon miy-suz miy-uku miy-cho hon-suz uku-ama uku-mor ama-mor mor-oto mor-cho oto-ryu oto-sag oto-ito ryu-sag sag-shi sag-ito ito-shi cho-oto'.split(' ');
const distance=(a,b)=>Math.hypot((a.lon-b.lon)*.82,a.lat-b.lat);
export const roads=[];for(const h of houses){const cs=castles.filter(c=>c.owner===h.id);for(const c of cs.slice(1))roads.push([cs[0].id,c.id]);}for(const pair of cross){const [a,b]=pair.split('-');let best=null,d=Infinity;for(const x of castles.filter(c=>c.owner===a))for(const y of castles.filter(c=>c.owner===b)){const z=distance(x,y);if(z<d){d=z;best=[x.id,y.id];}}if(best)roads.push(best);}
