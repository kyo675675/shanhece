// Fixed geographic references in degrees. Display calibration is separate from simulation.
const SHAtlas=(()=>{
 const version='asia-1',fixed={},sites=[],reserve=[],links=[];
 function group(prefix,rows){
  rows.forEach(([lon,lat,ref],i)=>{const id=prefix+String(i+1).padStart(2,'0');fixed[id]={id,lon,lat,ref}})
 }
 group('C',[[111.5,36.1,'平陽'],[112.45,34.62,'洛陽'],[108.9,34.25,'長安'],[114.3,34.8,'汴梁'],[114.5,36.6,'邯鄲'],[112.55,37.9,'晉陽'],[112.1,32,'襄陽'],[115.25,34.35,'陳留'],[117,36.7,'濟南'],[104.1,30.7,'成都']])
 group('N',[[115,42],[111.7,41],[97,49],[110,40],[123.8,42.6],[129,49]])
 group('S',[[119.2,31.4],[124,22],[120.6,31.2,'吳'],[117.2,29.3],[118.3,27.1],[118.6,24.9],[113.3,23.1,'南海'],[110.3,19.6]])
 group('W',[[82,40],[94.7,40.1],[79.9,37.1],[67,39.7],[57,36],[76,33],[90,40]])
 group('E',[[126.5,38],[135.5,34.6],[127.7,26.2],[107.6,16.5],[104,-3]])
 group('A',[[107,33.1,'漢中'],[105.5,32.3,'劍閣'],[106.5,29.5,'江州'],[102.8,47.2],[108.5,42.5],[123.2,41.1],[128,45.3],[118.7,32.1,'建業'],[110.3,25.3],[108.3,22.8],[83,41.7],[76,39.5],[77.2,28.6],[83,25.3],[89,22.7],[72.6,22.5],[77,17],[64.4,39.8],[59.4,41.6],[71.8,40.4],[51.7,32.7],[44.6,33.1],[52.5,29.6],[46.3,38.1],[56,27.3],[91.1,29.6],[101.8,36.6],[88.9,29.3],[97.2,31.1],[100.2,25.6],[102.7,25],[99.2,25],[104,25.6]])
 // Candidate labels identify historic locations only. Each town serves one village at a time.
 for(const [i,[ref,anchor,lon,lat]] of [
 ['安邑','C01',111.2,35.15],['新安','C02',111.95,34.95],['咸陽','C03',108.3,34.6],['中牟','C04',113.8,34.4],['鄴','C05',114.4,36],['祁縣','C06',112.1,37.3],['新野','C07',112.4,32.6],['睢陽','C08',115.7,34],['平原','C09',116.4,37.2],['河東','C01',110.7,35.6],['偃師','C02',113,34.7],['藍田','C03',109.5,34],['封丘','C04',114.6,35.3],['武安','C05',113.8,36.7],['上黨','C06',113.1,36.2],['宛','C07',112.5,33.1],['定陶','C08',115.6,35.1],['東平','C09',116.3,35.9]
 ].entries()) sites.push({id:'AS-V'+String(i+1).padStart(3,'0'),ref,anchor,lon,lat})
 for(const [i,[ref,lon,lat,kind='聚落']] of [
 ['武威',102.6,37.9],['天水',105.7,34.6],['安定',106.7,35.5],['北平',116.4,40],['薊',117.4,40.2],['南皮',116.7,38],['北海',119.1,36.7],['濮陽',115,35.7],['小沛',116.9,34.7],['下邳',118,34.2],['廣陵',119.4,32.4],['許昌',113.8,34],['壽春',116.8,32.6],['汝南',114.4,33],['江夏',114.3,30.6],['廬江',117.3,31.3],['柴桑',115.9,29.7],['會稽',120.6,30],['江陵',112.2,30.3],['永安',109.5,31],['長沙',113,28.2],['桂陽',112.7,25.7],['零陵',111.6,26.2],['武陵',111.7,29],['梓潼',105.2,31.6],['建寧',103.8,25.5],['交趾',105.8,21],['潼關',110.3,34.5,'關隘'],['虎牢關',113.2,34.85,'關隘'],['白馬津',114.6,35.5,'渡口'],['夏口',114.4,30.5,'港口']
 ].entries())reserve.push({id:'AS-R'+String(i+1).padStart(3,'0'),ref,lon,lat,kind})
 const defaults=sites.slice(0,5).map(x=>x.id);
 const home=s=>sites.find(x=>x.id===s?.atlas?.site)||sites[0];
 const available=(x,s)=>s.towns[x.anchor]?.realm===1&&!m02States().some(v=>v!==s&&home(v).anchor===x.anchor);
 const world=p=>({x:Math.round((p.lon+180)*10000),y:Math.round((90-p.lat)*10000)});
 function snapshot(){return {version,turn:GameState.day,region:'AS',villages:m02States().map(s=>({seat:m02Seat(s),...s.atlas,...world(home(s)),anchor:home(s).anchor})),towns:Object.values(GameState.towns).filter(t=>!t.hidden).map(t=>({id:t.id,realm:t.realm,seat:!!t.seat,...world(fixed[t.id])}))}}
 function route(a,b){
  if(a===b)return [a];if(!ROAD_MAP[a]||!ROAD_MAP[b])return [a,b];
  const d=roadTimes(b),out=[a];while(a!==b&&out.length<100){
   const n=Object.keys(ROAD_MAP[a]).find(v=>d[v]+ROAD_MAP[a][v]===d[a]);if(!n)return [a,b];out.push(n);a=n
  }return out
 }
 return {version,fixed,sites,reserve,defaults,home,available,route,world,snapshot,
 regions:{AS:{active:true,bounds:[25,68,165,-10]}},extensions:{ports:[],seaRoutes:[],crossRegion:[],async:null,selectRealm:false}}
})();
window.SHAtlas=SHAtlas;
