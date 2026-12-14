import http from 'node:http'
import {existsSync,readFileSync} from 'node:fs'
import {randomBytes,createHash} from 'node:crypto'
const rooms=new Map(), files={'/':['index.html','text/html; charset=utf-8'],'/icon.png':['icon.png','image/png'],'/manifest.json':['manifest.json','application/manifest+json'],'/StudyPulse.zip':['../../output/StudyPulse.zip','application/zip']}
setInterval(()=>{for(let [k,r] of rooms)if(Date.now()-r.start>86400000)rooms.delete(k)},60000)
http.createServer(async(req,res)=>{
try{
const path=req.url.split('?')[0]
if(Object.hasOwn(files,path)){
let [file,type]=files[path];if(path.endsWith('.zip')&&!existsSync(file)){res.writeHead(404);return res.end()}let body=readFileSync(file)
res.writeHead(200,{'Content-Type':type});return res.end(body)}
if(path!='/room'||req.method!='POST'||!req.headers['content-type']?.startsWith('application/json'))throw Error()
let body=''
for await(let chunk of req){body+=chunk;if(body.length>2048)throw Error()}
let {key,name,minutes,code,leave}=JSON.parse(body),now=Date.now()
if(!/^[a-f0-9-]{36}$/.test(key)||typeof name!='string'||!name.trim())throw Error()
let id=createHash('sha256').update(key).digest('hex')
if(!code){
if(![15,25,50].includes(minutes)||rooms.size>=2000)throw Error()
code=randomBytes(6).toString('hex').toUpperCase()
rooms.set(code,{start:now,end:now+minutes*60000,m:new Map()})}
let r=rooms.get(code)
if(!r)throw Error()
if(leave)r.m.delete(id)
else{
if(!r.m.has(id)&&r.m.size>=20)throw Error()
let p=r.m.get(id)||{score:0,last:now}
p.score+=Math.max(0,Math.min(10000,Math.min(now,r.end)-p.last))
r.m.set(id,{last:now,score:p.score,name:name.slice(0,18)})}
res.setHeader('Cache-Control','no-store')
res.end(JSON.stringify({code,left:Math.max(0,r.end-now),members:[...r.m].map(([k,v])=>({name:v.name,you:k===id,score:Math.floor(v.score/1000),live:now-v.last<11000})).sort((a,b)=>b.score-a.score)}))
}catch{res.writeHead(400);res.end('{}')}
}).listen(process.env.PORT||3000,'0.0.0.0')
