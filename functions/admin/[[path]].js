import {esc,verifyRepo,validateSite} from "../../shared/schema.mjs";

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
 return {origin,id:env.GITHUB_CLIENT_ID,oauthSecret:env.GITHUB_CLIENT_SECRET,secret:env.SESSION_SECRET,owner:env.ALLOWED_GITHUB_ID,repo:env.SITE_REPO,token:env.REPO_WRITE_TOKEN};
}
function headers(extra={}){return new Headers({"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store, private","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY","Permissions-Policy":"camera=(), microphone=(), geolocation=()","Content-Security-Policy":"default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'","Strict-Transport-Security":"max-age=31536000",...extra});}
function html(status,title,content,cookies=[]){const h=headers();cookies.forEach(c=>h.append("Set-Cookie",c));return new Response(`<!doctype html><html lang="ru" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · ALEKSURA</title><link rel="stylesheet" href="/assets/style.css"><link rel="icon" href="/assets/logo.png"></head><body><header class="top"><div class="wrap top-inner"><a class="brand" href="/"><img src="/assets/logo.png" alt="">ALEKSURA</a><a href="/">На сайт</a></div></header><main class="wrap admin"><p class="eyebrow">Панель владельца</p><h1>${esc(title)}</h1><div class="admin-box">${content}</div></main></body></html>`,{status,headers:h});}
function redirect(location,cookies=[]){const h=headers({"Location":location});cookies.forEach(c=>h.append("Set-Cookie",c));return new Response(null,{status:303,headers:h});}
function denied(status,msg){return html(status,"Доступ ограничен",`<p>${esc(msg)}</p><p><a href="/admin/">Вернуться</a></p>`);}
function login(){return html(401,"Управление ALEKSURA",`<p>Авторизация через GitHub. Доступ разрешён только владельцу, указанному в настройках сервера.</p><p><a class="button" href="/admin/login">Войти через GitHub</a></p><p>Здесь нет формы пароля, секретов в браузере или самостоятельной регистрации.</p>`);}
const githubHeaders=token=>({"Authorization":"Bearer "+token,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"ALEKSURA-Site-Admin"});
async function githubJson(url,{method="GET",token,body}={}){
 const response=await fetch(url,{method,headers:{...githubHeaders(token),...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined,redirect:"error"});
 if(!response.ok)throw new Error("GitHub request failed");
 const text=await response.text();if(text.length>500000)throw Error("GitHub response too large");return JSON.parse(text);
}
const repoApi=c=>`https://api.github.com/repos/${c.repo}/contents/${fixedPath}`;
async function readConfig(c){const f=await githubJson(repoApi(c)+"?ref=main",{token:c.token});if(!/^[0-9a-f]{40}$/.test(f.sha)||f.encoding!=="base64"||typeof f.content!=="string"||f.size>100000)throw Error("Invalid repository file");const bytes=Uint8Array.from(atob(f.content.replace(/\s/g,"")),v=>v.charCodeAt(0));return {sha:f.sha,value:validateSite(JSON.parse(decoder.decode(bytes)),{repo:c.repo})};}
/** A public link becomes active only when GitHub itself reports exact
 * uploaded asset name, byte count, URL and SHA-256 of a published release.
 * Bounded tag calls keep the free edge invocation within subrequest limits. */
async function verifyPublicAssets(c,site){
 const active=site.releases.filter(r=>r.url);
 if(!active.length)return;
 const tags=new Map();
 for(const r of active){const tag=new URL(r.url).pathname.split("/")[5];if(!tags.has(tag))tags.set(tag,[]);tags.get(tag).push(r);}
 if(tags.size>20)throw Error("Too many release tags to verify");
 const repo=await githubJson(`https://api.github.com/repos/${c.repo}`,{token:c.token});if(repo.private!==false)throw Error("Expected public repository");
 for(const [tag,records] of tags){
   const release=await githubJson(`https://api.github.com/repos/${c.repo}/releases/tags/${encodeURIComponent(tag)}`,{token:c.token});
   if(release.draft!==false||!Array.isArray(release.assets))throw Error("Release is not published");
   for(const r of records){
     const found=release.assets.filter(a=>a.name===r.filename&&a.state==="uploaded"&&a.size===r.bytes&&a.digest==="sha256:"+r.sha256&&a.browser_download_url===r.url);
     if(found.length!==1)throw Error("Release bytes or digest mismatch");
   }
 }
}
function adminPage(c,s,config,message=""){return html(200,"Управление релизами",`<p>Вход подтверждён для владельца GitHub. Сессия действует 15 минут. Сохраняются только разрешённые поля каталога и адресов.</p>${message?`<p class="status">${esc(message)}</p>`:""}<p><a class="button secondary" href="https://github.com/${esc(c.repo)}/releases/new">Создать релиз / загрузить APK или EXE</a></p><p>Сначала загрузите проверенный файл в GitHub Release, затем укажите точный адрес файла, размер и SHA-256 в каталоге. Пустой URL означает «не опубликовано».</p><form method="post" action="/admin/save"><label for="catalog">Каталог релизов и адреса (JSON)</label><textarea id="catalog" name="catalog" required maxlength="100000" spellcheck="false">${esc(JSON.stringify(config.value,null,2))}</textarea><input type="hidden" name="csrf" value="${esc(s.csrf)}"><input type="hidden" name="sha" value="${esc(config.sha)}"><button class="button" type="submit">Сохранить и запустить публикацию</button></form><p>Записывается только data/site.json в ветке main. GitHub Pages и Cloudflare Pages обновятся после успешных сборок. При изменении файла другим редактором запись отклоняется.</p><form method="post" action="/admin/logout"><input type="hidden" name="csrf" value="${esc(s.csrf)}"><button class="button secondary" type="submit">Выйти</button></form>`);}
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
 if(request.method!=="POST"||!["/admin/save","/admin/logout"].includes(p))return denied(405,"Метод или адрес не поддерживается.");
 if(request.headers.get("Origin")!==c.origin||request.headers.get("Sec-Fetch-Site")&&request.headers.get("Sec-Fetch-Site")!=="same-origin")return denied(403,"Некорректный источник запроса.");
 let f;try{f=await form(request);}catch{return denied(400,"Некорректная форма.");}
 if(!constant(f.get("csrf"),session.csrf))return denied(403,"Проверка CSRF не пройдена.");
 if(p==="/admin/logout")return redirect(c.origin+"/admin/",[cookie(SESSION,"",0),cookie(STATE,"",0)]);
 try{
  const raw=f.get("catalog"),expected=f.get("sha");if(!raw||raw.length>100000||!expected||!(/^[0-9a-f]{40}$/).test(expected))return denied(400,"Неверный каталог или версия файла.");
  const next=validateSite(JSON.parse(raw),{repo:c.repo});if(next.primaryUrl!==c.origin+"/")return denied(400,"Основной адрес должен совпадать с защищённым сервером.");
  const current=await readConfig(c);if(current.sha!==expected)return denied(409,"Каталог уже изменён. Откройте заново; данные не были перезаписаны.");
  await verifyPublicAssets(c,next);
  const bytes=encoder.encode(JSON.stringify(next,null,2)+"\n");if(bytes.length>100000)return denied(400,"Каталог слишком большой.");
  // Fixed repository, branch, path. GitHub enforces optimistic SHA update.
  let binary="";for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  await githubJson(repoApi(c),{method:"PUT",token:c.token,body:{message:"Update ALEKSURA release catalog",branch:"main",content:btoa(binary),sha:expected}});
  return html(200,"Каталог сохранён","<p>Коммит принят GitHub. Публикация на основном сайте и зеркале завершится после успешных сборок. Проверьте их статус в панели платформы.</p><p><a class='button' href='/admin/'>Открыть каталог</a></p>");
 }catch{return denied(400,"Каталог не сохранён: ошибка проверки, конфликт версии или GitHub недоступен.");}
}
