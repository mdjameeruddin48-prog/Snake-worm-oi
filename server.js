const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const web=http.createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(path.join(__dirname,'index.html')).pipe(r)});
const wss=new WebSocketServer({server:web,maxPayload:4096});
let id=0;
wss.on('connection',ws=>{
  if(wss.clients.size>30)return ws.close();
  ws.id='p'+(++id);ws.state={};ws.count=0;
  ws.on('message',d=>{
    if(++ws.count>20)return;            // spam limit: 20 per second
    try{const m=JSON.parse(d);if(m.w)ws.state.w=m.w;if(m.m)ws.state.m=m.m}catch(e){}
  });
  ws.on('error',()=>{});
});
setInterval(()=>wss.clients.forEach(c=>c.count=0),1000);
setInterval(()=>{
  const all=[...wss.clients].filter(c=>c.readyState===1&&c.state);
  for(const c of all)if(c.bufferedAmount<65536)c.send(JSON.stringify(all.filter(o=>o!==c).map(o=>({peer:o.id,presence:o.state}))));
},100);
web.listen(process.env.PORT||3000,()=>console.log('Snake Worm Zone server chalu hai'));
