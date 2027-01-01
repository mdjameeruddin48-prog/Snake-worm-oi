const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const web=http.createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(path.join(__dirname,'index.html')).pipe(r)});
const wss=new WebSocketServer({server:web,maxPayload:4096});
let id=0;
const top=new Map(); // sabka leaderboard (server restart par khaali hota hai)
wss.on('connection',(ws,req)=>{
  ws.room=(new URL(req.url,'http://x').searchParams.get('room')||'').toUpperCase().slice(0,4);
  if(wss.clients.size>30)return ws.close();
  ws.id='p'+(++id);ws.state={};ws.count=0;
  ws.on('message',d=>{
    if(++ws.count>20)return;            // spam limit: 20 per second
    try{const m=JSON.parse(d);if(m.w){ws.state.w=m.w;const n=String(m.w.n||'').slice(0,12),s=Math.min(1e6,m.w.s|0);if(m.w.a&&n&&s>(top.get(n)||0)){top.set(n,s);if(top.size>50)top.delete([...top].sort((a,b)=>a[1]-b[1])[0][0])}}if(m.m)ws.state.m=m.m}catch(e){}
  });
  ws.on('error',()=>{});
});
setInterval(()=>wss.clients.forEach(c=>c.count=0),1000);
// Server bots: hamesha online, sab players ko ek jaise dikhte hain
const W=3000,R=Math.random,NAMES=['Chintu','Golu','Pinky','Sheru','Bablu','Mithu','Raja','Tara'];
function spawn(b){const x=200+R()*(W-400),y=200+R()*(W-400);return Object.assign(b,{x,y,a:R()*6.28,s:R()*300,t:[[x,y]],wait:0,turn:0})}
const bots=NAMES.map((n,i)=>spawn({id:'bot'+i,n:' '+n,k:i%7,d:0}));
const radius=s=>10+Math.min(16,Math.sqrt(s||0)/3);
function bodies(skip){
  const list=bots.filter(o=>o!==skip&&o.wait<=0).map(o=>({s:o.s,p:o.t}));
  for(const c of wss.clients){if(c.room)continue;const w=c.state&&c.state.w;if(!w||!w.a||!Array.isArray(w.p))continue;
    const p=[];for(let i=0;i+1<Math.min(80,w.p.length);i+=2)p.push([w.p[i],w.p[i+1]]);list.push({s:w.s,p})}
  return list;
}
function stepBots(){
  for(const b of bots){
    if(b.wait>0){if(--b.wait===0)spawn(b);continue}
    if(R()<.05)b.turn=R()*.3-.15;
    if(b.x<200||b.y<200||b.x>W-200||b.y>W-200){const g=Math.atan2(W/2-b.y,W/2-b.x);b.a+=Math.sin(g-b.a)>0?.25:-.25}else b.a+=b.turn;
    b.x+=Math.cos(b.a)*14;b.y+=Math.sin(b.a)*14;b.s=Math.min(1500,b.s+.3);
    b.t.unshift([b.x,b.y]);while(b.t.length>(20+b.s/4)*.45)b.t.pop();
    const dead=b.x<0||b.y<0||b.x>W||b.y>W||bodies(b).some(o=>o.p.some(q=>Math.hypot(q[0]-b.x,q[1]-b.y)<(radius(b.s)+radius(o.s))*.75));
    if(dead){b.d++;b.wait=20}
  }
}
const botPeers=()=>bots.map(b=>{const p=[],n=Math.min(40,b.t.length);for(let i=0;i<n;i++){const q=b.t[n>1?Math.floor(i*(b.t.length-1)/(n-1)):0];p.push(q[0]|0,q[1]|0)}
  return{peer:b.id,presence:{w:{a:b.wait>0?0:1,s:b.s|0,k:b.k,n:b.n,d:b.d,p}}}});

setInterval(()=>{
  stepBots();
  const fake=botPeers();
  const board={peer:'bot_top',presence:{top:[...top].sort((a,b)=>b[1]-a[1]).slice(0,10)}};
  const all=[...wss.clients].filter(c=>c.readyState===1&&c.state);
  for(const c of all)if(c.bufferedAmount<65536)c.send(JSON.stringify(all.filter(o=>o!==c&&o.room===c.room).map(o=>({peer:o.id,presence:o.state})).concat(c.room?[]:fake,board)));
},100);
web.listen(process.env.PORT||3000,()=>console.log('Snake Worm Zone server chalu hai'));
