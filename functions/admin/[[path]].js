import {esc,verifyRepo,validateSite} from "../../shared/schema.mjs";
import {dashboard,editor,preview,loginPanel} from "../../shared/admin-ui.mjs";
import {verifyDrivePublicAssets,driveReady} from "../../shared/drive-verify.mjs";

const STATE="__Host-aleks_oauth",SESSION="__Host-aleks_session";
const TTL=15*60,STATE_TTL=5*60;
const encoder=new TextEncoder();
const decoder=new TextDecoder("utf-8",{fatal:true});
const bytesTo64=v=>btoa(String.fromCharCode(...v)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
function toBytes(v){const x=v.replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(x+"=".repeat((4-x.length%4)%4)),c=>c.charCodeAt(0));}
function random(){return bytesTo64(crypto.getRandomValues(new Uint8Array(32)));}
function constant(a,b){if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let z=0;for(let i=0;i<a.length;i++)z|=a.charCodeAt(i)^b.charCodeAt(i);return z===0;}
function cookie(name,value,maxAge){return `${name}=${value}; Max-Age=${maxAge}; Path=/; Secure; HttpOnly; SameSite=Lax`;}
function getCookie(request,name){const items=(request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).filter(x=>x.startsWith(name+"="));return items.length===1?items[0].slice(name.length+1):"";}
async function mac(secret,text){const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return bytesTo64(new Uint8Array(await crypto.subtle.sign("HMAC",key,encoder.encode(text))));}
export async function sign(secret,obj){const payload=bytesTo64(encoder.encode(JSON.stringify(obj)));return payload+"."+await mac(secret,payload);}
export async function verify(secret,value,kind,now=Math.floor(Date.now()/1000)){
 try{if(typeof value!=="string"||value.length>2000)return null;const parts=value.split(".");if(parts.length!==2||!parts.every(p=>/^[A-Za-z0-9_-]+$/.test(p))||!constant(await mac(secret,parts[0]),parts[1]))return null;const decoded=JSON.parse(decoder.decode(toBytes(parts[0])));if(decoded.kind!==kind||!Number.isSafeInteger(decoded.exp)||!Number.isSafeInteger(decoded.iat)||decoded.iat>now+5||decoded.exp<=now||decoded.exp-decoded.iat>(kind==="state"?STATE_TTL:TTL)||decoded.exp<=decoded.iat)return null;return decoded;}catch{return null;}
}
const fixedPath="data/site.json";
function cfg(env){
 const origin=env.PRIMARY_ORIGIN||"";try{const u=new URL(origin);if(u.protocol!=="https:"||u.origin!==origin||u.port||u.username||u.password||u.pathname!=="/"||u.search||u.hash)return null;}catch{return null;}
 if(!env.GITHUB_CLIENT_ID||!env.GITHUB_CLIENT_SECRET||!env.SESSION_SECRET||env.SESSION_SECRET.length<43||!env.REPO_WRITE_TOKEN||!/^[1-9][0-9]{0,18}$/.test(env.ALLOWED_GITHUB_ID||"")||!verifyRepo(env.SITE_REPO)||!env.SITE_REPO)return null;
 return {origin,id:env.GITHUB_CLIENT_ID,oauthSecret:env.GITHUB_CLIENT_SECRET,secret:env.SESSION_SECRET,owner:env.ALLOWED_GITHUB_ID,repo:env.SITE_REPO,token:env.REPO_WRITE_TOKEN,driveConfigured:driveReady(env)};
}
function headers(extra={}){return new Headers({"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store, private","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY","Permissions-Policy":"camera=(), microphone=(), geolocation=()","Content-Security-Policy":"default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'","Strict-Transport-Security":"max-age=31536000",...extra});}
function html(status,title,content,cookies=[]){const h=headers();cookies.forEach(c=>h.append("Set-Cookie",c));return new Response(`<!doctype html><html lang="ru" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · ALEKSURA</title><link rel="stylesheet" href="/assets/style.css"><link rel="stylesheet" href="/assets/admin.css"><link rel="icon" href="/assets/logo.png"></head><body><header class="top"><div class="wrap top-inner"><a class="brand owner-brand" href="/"><img class="owner-logo-dark" src="/assets/logo.png" alt=""><img class="owner-logo-light" src="/assets/logo-light.png" alt="">ALEKSURA</a><a href="/">На сайт</a></div></header><main class="wrap owner-main admin"><p class="eyebrow">ALEKSURA / УПРАВЛЕНИЕ</p><h1 class="owner-page-title">${esc(title)}</h1><div class="admin-box owner-shell">${content}</div></main></body></html>`,{status,headers:h});}
function redirect(location,cookies=[]){const h=headers({"Location":location});cookies.forEach(c=>h.append("Set-Cookie",c));return new Response(null,{status:303,headers:h});}
function denied(status,msg){return html(status,"Доступ ограничен",`<p>${esc(msg)}</p><p><a href="/admin/">Вернуться</a></p>`);}
function login(){return html(401,"Управление ALEKSURA",loginPanel());}
const githubHeaders=token=>({"Authorization":"Bearer "+token,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"ALEKSURA-Site-Admin"});
async function githubJson(url,{method="GET",token,body}={}){
 const response=await fetch(url,{method,headers:{...githubHeaders(token),...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined,redirect:"error"});
 if(!response.ok)throw new Error("GitHub request failed");
 const text=await response.text();if(text.length>500000)throw Error("GitHub response too large");return JSON.parse(text);
}
const repoApi=c=>`https://api.github.com/repos/${c.repo}/contents/${fixedPath}`;
async function readConfig(c){const f=await githubJson(repoApi(c)+"?ref=main",{token:c.token});if(!/^[0-9a-f]{40}$/.test(f.sha)||f.encoding!=="base64"||typeof f.content!=="string"||f.size>100000)throw Error("Invalid repository file");const bytes=Uint8Array.from(atob(f.content.replace(/\s/g,"")),v=>v.charCodeAt(0));return {sha:f.sha,value:validateSite(JSON.parse(decoder.decode(bytes)),{repo:c.repo})};}
function adminPage(c,s,config){return html(200,"Управление релизами",dashboard(c,s,config));}
const NEW_RECORD={id:"",platform:"android",edition:"Classic",version:"",build:"",filename:"",bytes:0,sha256:"",url:"",notes:[]};
const digest=async(text)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(text))),x=>x.toString(16).padStart(2,"0")).join("");
function recordFromForm(f){
 const bytes=f.get("bytes")||"",build=f.get("build")||"";
 if(!/^[0-9]{1,10}$/.test(bytes)||!/^\d{1,15}$/.test(build)||!Number.isSafeInteger(Number(build)))throw Error("Номер сборки и размер должны быть целыми числами.");
 return {id:f.get("id")||"",platform:f.get("platform")||"",edition:(f.get("edition")||"").trim(),version:(f.get("version")||"").trim(),build,filename:(f.get("filename")||"").trim(),bytes:Number(bytes),sha256:(f.get("sha256")||"").trim().toLowerCase(),url:(f.get("url")||"").trim(),notes:(f.get("notes")||"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean)};
}
function diffCatalog(old,next){
 const previous=new Map(old.releases.map(r=>[r.id,r])),after=new Map(next.releases.map(r=>[r.id,r]));
 const add=next.releases.filter(r=>!previous.has(r.id)),remove=old.releases.filter(r=>!after.has(r.id)),changed=next.releases.filter(r=>previous.has(r.id)&&JSON.stringify(r)!==JSON.stringify(previous.get(r.id)));
 const keys={platform:"Платформа",edition:"Редакция",version:"Версия",build:"Сборка",filename:"Имя файла",bytes:"Размер, байт",sha256:"SHA-256",url:"URL",notes:"Что нового"};
 const stringify=x=>Array.isArray(x)?x.join(" · "):String(x||"—");
 const labels=[...add.map(r=>"Добавление: "+r.edition+" "+r.version),...remove.map(r=>"Удаление: "+r.edition+" "+r.version)];
 for(const r of changed){const was=previous.get(r.id);for(const k of Object.keys(keys))if(JSON.stringify(was[k])!==JSON.stringify(r[k]))labels.push(r.edition+" "+r.version+" / "+keys[k]+": "+stringify(was[k])+" → "+stringify(r[k]));}
 const addresses=old.mirrorUrl!==next.mirrorUrl;if(addresses)labels.push("Зеркало: "+old.mirrorUrl+" → "+next.mirrorUrl);
 return {added:add.length,removed:remove.length,changed:changed.length,addresses,labels,active:next.releases.filter(r=>r.url).length};
}
async function form(request,max=180000){
 const type=request.headers.get("Content-Type")||"";if(!type.toLowerCase().startsWith("application/x-www-form-urlencoded"))throw Error("Wrong content type");
 const len=request.headers.get("Content-Length");if(len&&(!/^\d+$/.test(len)||Number(len)>max))throw Error("Too large");
 const reader=request.body?.getReader();if(!reader)throw Error("Missing form");let size=0,parts=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max)throw Error("Too large");parts.push(value);}}finally{await reader.cancel().catch(()=>{});}
 const bytes=new Uint8Array(size);let at=0;for(const p of parts){bytes.set(p,at);at+=p.length}
 const out=new URLSearchParams(decoder.decode(bytes));for(const key of out.keys())if(out.getAll(key).length!==1)throw Error("Duplicate field");return out;
}
function sessionValid(s,c){return !!s&&s.uid===c.owner&&typeof s.csrf==="string"&&/^[A-Za-z0-9_-]{43}$/.test(s.csrf);}
export async function onRequest({request,env}){
 const c=cfg(env);if(!c)return denied(503,"Панель ещё не настроена. Сайт и зеркало остаются доступны; администратор должен настроить секреты Cloudflare.");
 const u=new URL(request.url);if(u.origin!==c.origin)return denied(403,"Вход возможен только на основном HTTPS-адресе.");
 const p=u.pathname.replace(/\/$/,"");const now=Math.floor(Date.now()/1000);
 if(request.method==="GET"&&p==="/admin/login"){
  const nonce=random(),state=await sign(c.secret,{kind:"state",nonce,iat:now,exp:now+STATE_TTL});
  const link=new URL("https://github.com/login/oauth/authorize");link.searchParams.set("client_id",c.id);link.searchParams.set("redirect_uri",c.origin+"/admin/callback");link.searchParams.set("scope","read:user");link.searchParams.set("state",nonce);
  return redirect(link.href,[cookie(STATE,state,STATE_TTL)]);
 }
 if(request.method==="GET"&&p==="/admin/callback"){
  const st=await verify(c.secret,getCookie(request,STATE),"state",now);const nonce=u.searchParams.getAll("state"),code=u.searchParams.getAll("code");
  if(!st||nonce.length!==1||code.length!==1||!constant(st.nonce,nonce[0])||!/^[-A-Za-z0-9_]{1,250}$/.test(code[0]))return denied(403,"Не удалось проверить состояние входа. Начните вход заново.");
  try{
   const r=await fetch("https://github.com/login/oauth/access_token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"},body:new URLSearchParams({client_id:c.id,client_secret:c.oauthSecret,code:code[0],redirect_uri:c.origin+"/admin/callback"}),redirect:"error"});
   if(!r.ok)throw Error("OAuth exchange failed");const token=await r.json();if(typeof token.access_token!=="string"||token.access_token.length>1000)throw Error("OAuth credentials unavailable");
   const user=await githubJson("https://api.github.com/user",{token:token.access_token});if(!Number.isSafeInteger(user.id)||String(user.id)!==c.owner)return html(403,"Доступ запрещён","<p>Эта учётная запись не является владельцем сайта.</p>",[cookie(STATE,"",0)]);
   const session=await sign(c.secret,{kind:"session",uid:c.owner,csrf:random(),iat:now,exp:now+TTL});
   return redirect(c.origin+"/admin/",[cookie(STATE,"",0),cookie(SESSION,session,TTL)]);
  }catch{return html(403,"Вход не завершён","<p>Авторизация GitHub недоступна. Попробуйте заново.</p>",[cookie(STATE,"",0)]);}
 }
 const session=await verify(c.secret,getCookie(request,SESSION),"session",now);
 if(!sessionValid(session,c))return login();
 if(request.method==="GET"&&p==="/admin"){try{return adminPage(c,session,await readConfig(c));}catch{return denied(503,"Не удалось открыть каталог репозитория. Проверьте ограниченный серверный токен и настройки.");}}
 if(request.method==="GET"&&p==="/admin/edit"){
   try{
     const config=await readConfig(c),ids=u.searchParams.getAll("id"),adds=u.searchParams.getAll("new");
     if(adds.length===1&&adds[0]==="1"&&!ids.length&&config.value.releases.length<60)return html(200,"Новый релиз",editor(session,config,NEW_RECORD,true));
     if(ids.length!==1||adds.length)return denied(400,"Укажите одну запись каталога.");
     const r=config.value.releases.find(r=>r.id===ids[0]);return r?html(200,"Редактор релиза",editor(session,config,r,false)):denied(404,"Запись не найдена.");
   }catch{return denied(503,"Не удалось открыть редактор. Попробуйте ещё раз.");}
 }
 if(request.method!=="POST"||!["/admin/preview","/admin/save","/admin/logout"].includes(p))return denied(405,"Метод или адрес не поддерживается.");
 if(request.headers.get("Origin")!==c.origin||request.headers.get("Sec-Fetch-Site")&&request.headers.get("Sec-Fetch-Site")!=="same-origin")return denied(403,"Некорректный источник запроса.");
 let f;try{f=await form(request);}catch{return denied(400,"Некорректная форма.");}
 if(!constant(f.get("csrf"),session.csrf))return denied(403,"Проверка CSRF не пройдена.");
 if(p==="/admin/logout")return redirect(c.origin+"/admin/",[cookie(SESSION,"",0),cookie(STATE,"",0)]);
 if(p==="/admin/preview"){
   try{
     const expected=f.get("sha");if(!expected||!(/^[0-9a-f]{40}$/).test(expected))return denied(400,"Неверная версия каталога.");
     const current=await readConfig(c);if(current.sha!==expected)return denied(409,"Каталог уже изменён. Откройте его заново; данные не были перезаписаны.");
     const mode=f.get("mode");let next;
     if(mode==="raw"){
       const raw=f.get("catalog");if(!raw||raw.length>100000)return denied(400,"Пустой или слишком большой каталог.");next=validateSite(JSON.parse(raw),{repo:c.repo});
     }else if(mode==="edit"||mode==="new"){
       let r;
       try{r=recordFromForm(f);const ix=current.value.releases.findIndex(x=>x.id===r.id),releases=[...current.value.releases];
         if(mode==="edit"){if(ix<0)return denied(404,"Запись не найдена.");releases[ix]=r;}else{if(ix>=0)throw Error("Такой ID уже существует.");releases.unshift(r);}
         next=validateSite({...current.value,releases},{repo:c.repo});
       }catch{ // Preserve submitted safe text rather than forcing re-entry.
         const fallback=r||{id:f.get("id")||"",platform:f.get("platform")||"android",edition:f.get("edition")||"",version:f.get("version")||"",build:f.get("build")||"",filename:f.get("filename")||"",bytes:f.get("bytes")||"",sha256:f.get("sha256")||"",url:f.get("url")||"",notes:(f.get("notes")||"").split(/\r?\n/).slice(0,8)};
         return html(400,"Проверьте поля",editor(session,current,fallback,mode==="new","Проверьте ID, номер сборки, размер, SHA-256, имя файла, строки нововведений и точную ссылку Google Drive."));
       }
     }else return denied(400,"Неизвестный тип редактирования.");
     if(next.primaryUrl!==c.origin+"/")return denied(400,"Основной адрес должен совпадать с защищённым сервером.");
     const raw=JSON.stringify(next);if(encoder.encode(raw).length>100000)return denied(400,"Каталог слишком большой.");
     if(next.releases.some(r=>r.url)&&!driveReady(env))return denied(400,"Хранилище релизов Google Drive ещё не настроено. Пока оставьте поле ссылки пустым.");
     const diff=diffCatalog(current.value,next);
     if(!diff.added&&!diff.changed&&!diff.removed&&!diff.addresses)return adminPage(c,session,current);
     const token=await sign(c.secret,{kind:"confirm",uid:c.owner,csrf:session.csrf,sha:expected,digest:await digest(raw),iat:now,exp:Math.min(now+300,session.exp)});
     return html(200,"Предпросмотр релизов",preview(session,current,next,token,diff));
   }catch{return denied(400,"Не удалось проверить каталог. Убедитесь в корректности полей и доступности GitHub.");}
 }

 try{
  const raw=f.get("catalog"),expected=f.get("sha");if(!raw||raw.length>100000||!expected||!(/^[0-9a-f]{40}$/).test(expected))return denied(400,"Неверный каталог или версия файла.");
  const next=validateSite(JSON.parse(raw),{repo:c.repo});
  const confirmation=await verify(c.secret,f.get("confirm"),"confirm",now);
  if(f.get("approved")!=="yes"||!confirmation||confirmation.uid!==c.owner||!constant(confirmation.csrf,session.csrf)||!constant(confirmation.sha,expected)||!constant(confirmation.digest,await digest(JSON.stringify(next))))return denied(403,"Сначала откройте предпросмотр и подтвердите именно эти изменения.");
  if(next.primaryUrl!==c.origin+"/")return denied(400,"Основной адрес должен совпадать с защищённым сервером.");
  const current=await readConfig(c);if(current.sha!==expected)return denied(409,"Каталог уже изменён. Откройте заново; данные не были перезаписаны.");
  const verifiedNext=validateSite(await verifyDrivePublicAssets(env,next),{repo:c.repo});
  const bytes=encoder.encode(JSON.stringify(verifiedNext,null,2)+"\n");if(bytes.length>100000)return denied(400,"Каталог слишком большой.");
  // Fixed repository, branch, path. GitHub enforces optimistic SHA update.
  let binary="";for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  await githubJson(repoApi(c),{method:"PUT",token:c.token,body:{message:"Update ALEKSURA release catalog",branch:"main",content:btoa(binary),sha:expected}});
  return html(200,"Каталог сохранён","<p>Коммит принят GitHub. Публикация на основном сайте и зеркале завершится после успешных сборок. Проверьте их статус в панели платформы.</p><p><a class='button' href='/admin/'>Открыть каталог</a></p>");
 }catch{return denied(400,"Каталог не сохранён: ошибка проверки, конфликт версии или GitHub недоступен.");}
}
