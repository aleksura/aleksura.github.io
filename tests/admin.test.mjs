import test from "node:test";import assert from "node:assert/strict";import fs from "node:fs/promises";
import {onRequest,sign,verify} from "../functions/admin/[[path]].js";
import {validateSite,allowReleaseUrl,driveFileRef,providerDownloadLink,publicDownloadLink} from "../shared/schema.mjs";
import {verifyDrivePublicAssets} from "../shared/drive-verify.mjs";
const env={PRIMARY_ORIGIN:"https://example.pages.dev",GITHUB_CLIENT_ID:"fixtureid",GITHUB_CLIENT_SECRET:"synthetic",SESSION_SECRET:"V".repeat(43),ALLOWED_GITHUB_ID:"987654",SITE_REPO:"owner/aleksura-site",REPO_WRITE_TOKEN:"synthetic-not-a-real-token",DRIVE_API_KEY:"fakeDriveApiKey1234567890",DRIVE_RELEASE_FOLDER_ID:"testFolderId123456789"};
const origin=env.PRIMARY_ORIGIN;const nonce="n".repeat(43),csrf="c".repeat(43),sha="a".repeat(40);
const now=()=>Math.floor(Date.now()/1000);
const req=(route,options={},e=env)=>onRequest({request:new Request(origin+route,options),env:e});
const validSession=async()=> "__Host-aleks_session="+await sign(env.SESSION_SECRET,{kind:"session",uid:env.ALLOWED_GITHUB_ID,csrf,iat:now(),exp:now()+900});
const data=JSON.parse(await fs.readFile(new URL("../data/site.json",import.meta.url),"utf8"));const site={...data,releases:data.releases.map(r=>({...r,url:""})),ownerRepo:env.SITE_REPO,primaryUrl:origin+"/",mirrorUrl:"https://owner.github.io/aleksura-site/"};
const getData=()=>({sha,encoding:"base64",size:Buffer.byteLength(JSON.stringify(site)),content:Buffer.from(JSON.stringify(site)).toString("base64")});
const form=(v={})=>new URLSearchParams({csrf,sha,catalog:JSON.stringify(site),...v});
const posted=async(v={},extra={},route="/admin/save")=>req(route,{method:"POST",headers:{origin,"content-type":"application/x-www-form-urlencoded",cookie:await validSession(),...extra},body:form(v)});
const preview=async(v={})=>posted({mode:"raw",...v},{},"/admin/preview");
const confirmation=async(v={})=>{const r=await preview(v);assert.equal(r.status,200);const h=await r.text();const m=h.match(/name="confirm" value="([^"]+)"/);assert.ok(m,"preview contains signed confirmation");return {confirm:m[1],approved:"yes"};};
test("schema exact release URL; attacker URL or unknown fields fail",()=>{
 assert.equal(validateSite(site),site);const r=site.releases[0],url="https://drive.google.com/file/d/testFileId123456789/view";assert.ok(allowReleaseUrl(url,site.ownerRepo,r.filename));
 for(const bad of [url.replace("drive.google.com","drive.google.com.attacker.test"),url+"?x=1",url.replace("/file/d/","/folders/"),url.replace("https:","http:"),"https://github.com/owner/repo/releases/download/v1/test.apk",url+"?resourcekey=abc&resourcekey=dup"])assert.equal(allowReleaseUrl(bad,site.ownerRepo,r.filename),false);
 assert.throws(()=>validateSite({...site,extra:"<script>"}));assert.throws(()=>validateSite({...site,releases:[{...r,sha256:"0"}]}));
});
test("no configuration, anonymous, invalid state / forbidden origin",async()=>{
 assert.equal((await req("/admin/",{},{})).status,503);assert.equal((await req("/admin/")).status,401);assert.equal((await req("/admin/callback?state=forge&code=abc")).status,403);
 assert.equal((await onRequest({request:new Request("https://other.pages.dev/admin/"),env})).status,403);
 assert.equal((await req("/admin/save",{method:"POST",body:form()})).status,401);
 const login=await req("/admin/login");assert.equal(login.status,303);const redirect=new URL(login.headers.get("Location"));assert.equal(redirect.origin,"https://github.com");assert.equal(redirect.searchParams.get("scope"),"read:user");assert.match(login.headers.get("Set-Cookie"),/Secure; HttpOnly; SameSite=Lax/);
});
test("session expiry and tampered HMAC; CSRF and cross-origin blocked",async()=>{
 const token=await sign(env.SESSION_SECRET,{kind:"session",uid:env.ALLOWED_GITHUB_ID,csrf,iat:now()-901,exp:now()-1});
 assert.equal(await verify(env.SESSION_SECRET,token,"session"),null);const valid=(await validSession()).split("=")[1];assert.equal(await verify(env.SESSION_SECRET,valid+"x","session"),null);
 const old=globalThis.fetch;globalThis.fetch=()=>{throw Error("network must not occur")};try{
 assert.equal((await posted({csrf:"wrong"})).status,403);assert.equal((await posted({}, {origin:"https://evil.test"})).status,403);
 }finally{globalThis.fetch=old}
});
test("actual OAuth owner check, no browser token; wrong owner denied",async()=>{
 const real=globalThis.fetch;const state=await sign(env.SESSION_SECRET,{kind:"state",nonce,iat:now(),exp:now()+300});let owner=1;
 globalThis.fetch=async url=>{assert.ok(url==="https://github.com/login/oauth/access_token"||url==="https://api.github.com/user");return Response.json(url.includes("access_token")?{access_token:"synthetic-read-user-token"}:{id:owner})};
 try{
  const f=()=>req("/admin/callback?state="+nonce+"&code=abc",{headers:{cookie:"__Host-aleks_oauth="+state}});
  assert.equal((await f()).status,403);owner=Number(env.ALLOWED_GITHUB_ID);const r=await f();assert.equal(r.status,303);assert.match(r.headers.get("Set-Cookie"),/__Host-aleks_session=/);assert.ok(!r.headers.get("Set-Cookie").includes("synthetic-read-user-token"));assert.equal(r.headers.get("Location"),origin+"/admin/");
 }finally{globalThis.fetch=real}
});
test("confirmed save fixed path and SHA; no overwrite when conflict, wrong asset rejected",async()=>{
 const real=globalThis.fetch;let puts=0,matched=false,currentSha=sha;
 const record={...site.releases[0],url:"https://drive.google.com/file/d/testFileId123456789/view"};
 globalThis.fetch=async (url,options)=>{
  if(url.startsWith("https://www.googleapis.com/drive/v3/files/")){
    assert.equal(new URL(url).pathname,"/drive/v3/files/testFileId123456789");
    assert.equal(options.headers["X-Goog-Api-Key"],env.DRIVE_API_KEY);assert.equal(options.headers.Authorization,undefined);
    return Response.json({id:"testFileId123456789",name:record.filename,size:String(record.bytes),sha256Checksum:matched?record.sha256:"0".repeat(64),parents:[env.DRIVE_RELEASE_FOLDER_ID],mimeType:"application/vnd.android.package-archive",trashed:false,webContentLink:"https://drive.google.com/uc?id=testFileId123456789&export=download",capabilities:{canDownload:true}});
  }
  assert.ok(url.startsWith("https://api.github.com/repos/"+env.SITE_REPO));
  if(url.endsWith("/contents/data/site.json?ref=main"))return Response.json({...getData(),sha:currentSha});
  assert.equal(url,"https://api.github.com/repos/"+env.SITE_REPO+"/contents/data/site.json");assert.equal(options.method,"PUT");const body=JSON.parse(options.body);assert.equal(body.sha,sha);assert.equal(body.branch,"main");const saved=JSON.parse(Buffer.from(body.content,"base64"));assert.equal(saved.releases[0].url,"https://drive.google.com/uc?id=testFileId123456789&export=download");puts++;currentSha="b".repeat(40);return Response.json({commit:{sha:"b".repeat(40)}});
 };
 try{
  const next={...site,releases:[record,...site.releases.slice(1)]},value={catalog:JSON.stringify(next)};
  assert.equal((await preview({...value,sha:"0".repeat(40)})).status,409);assert.equal(puts,0);
  assert.equal((await posted(value)).status,403); // No direct save without preview.
  const confirmed=await confirmation(value);assert.equal(puts,0);
  assert.equal((await posted({...value,...confirmed,approved:"no"})).status,403);
  assert.equal((await posted({...value,...confirmed,confirm:confirmed.confirm+"x"})).status,403);
  const tampered={...next,releases:[{...record,version:"tampered"},...next.releases.slice(1)]};
  assert.equal((await posted({catalog:JSON.stringify(tampered),...confirmed})).status,403);assert.equal(puts,0);
  assert.equal((await posted({...value,...confirmed})).status,400);assert.equal(puts,0);
  matched=true;currentSha="c".repeat(40);assert.equal((await posted({...value,...confirmed})).status,409);assert.equal(puts,0);
  currentSha=sha;const done=await posted({...value,...confirmed});assert.equal(done.status,200);assert.equal(puts,1);
  assert.equal((await posted({...value,...confirmed})).status,409);assert.equal(puts,1);
 }finally{globalThis.fetch=real}
});
test("owner dashboard latest-only cards, edit/add server-rendered forms, no credentials",async()=>{
 const real=globalThis.fetch;globalThis.fetch=async url=>{assert.ok(url.endsWith("/contents/data/site.json?ref=main"));return Response.json(getData());};
 try{
  const cookie=await validSession(),r=await req("/admin/",{headers:{cookie}}),h=await r.text();
  assert.equal(r.status,200);assert.equal((h.match(/class="owner-release"/g)||[]).length,3);
  assert.match(h,/Добавить релиз/);assert.match(h,/Архив каталога/);assert.match(h,/Дополнительные настройки · JSON/);assert.doesNotMatch(h,/synthetic-not-a-real-token|<script/);assert.match(r.headers.get("Content-Security-Policy"),/default-src 'none'/);assert.doesNotMatch(r.headers.get("Content-Security-Policy"),/script-src/);
  const e=await req("/admin/edit?id="+site.releases[0].id,{headers:{cookie}});assert.equal(e.status,200);assert.match(await e.text(),/Предпросмотр и проверка/);
  assert.equal((await req("/admin/edit?new=1",{headers:{cookie}})).status,200);
  assert.equal((await req("/admin/edit?id=missing",{headers:{cookie}})).status,404);
  assert.equal((await req("/admin/edit?id=missing")).status,401);
 }finally{globalThis.fetch=real}
});
test("structured edit/add preview safely preserves catalog, validates and rejects malicious inputs",async()=>{
 const real=globalThis.fetch;globalThis.fetch=async url=>{assert.ok(url.endsWith("/contents/data/site.json?ref=main"));return Response.json(getData());};
 const r=site.releases[0],fields={id:r.id,platform:r.platform,edition:r.edition,version:r.version,build:r.build,filename:r.filename,bytes:String(r.bytes),sha256:r.sha256,url:r.url,notes:"Новое описание для пользователя"};
 const send=async(d)=>req("/admin/preview",{method:"POST",headers:{origin,"content-type":"application/x-www-form-urlencoded",cookie:await validSession()},body:new URLSearchParams({csrf,sha,mode:"edit",...d})});
 try{
  const good=await send(fields);assert.equal(good.status,200);const html=await good.text();assert.match(html,/Новое описание для пользователя/);assert.match(html,/name="confirm"/);assert.match(html,/1 изменено/);
  assert.equal((await send({...fields,url:"https://evil.test/unsafe.apk"})).status,400);
  assert.equal((await send({...fields,sha256:"wrong"})).status,400);
  assert.equal((await send({...fields,build:"not-a-number"})).status,400);
  assert.equal((await send({...fields,mode:"new"})).status,400);
  const fresh=await send({...fields,mode:"new",id:"new-entry",filename:"new-entry.apk",build:"999",version:"9.9.9",notes:"<script>alert(1)</script>"});assert.equal(fresh.status,200);
  const f=await fresh.text();assert.match(f,/1 добавлено/);assert.match(f,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);assert.doesNotMatch(f,/<script>/);assert.match(f,/9\.9\.9/);
 }finally{globalThis.fetch=real}
});

test("Drive gate anonymous public metadata, exact project folder/ID/name/size/hash/MIME/key, fail closed",async()=>{
 const record={...site.releases[0],url:"https://drive.google.com/file/d/testFileId123456789/view?resourcekey=0-keyABC"};
 const next={...site,releases:[record,...site.releases.slice(1)]};
 const f={id:"testFileId123456789",name:record.filename,size:String(record.bytes),sha256Checksum:record.sha256,parents:[env.DRIVE_RELEASE_FOLDER_ID],mimeType:"application/vnd.android.package-archive",trashed:false,resourceKey:"0-keyABC",webContentLink:"https://drive.google.com/uc?id=testFileId123456789&export=download&resourcekey=0-keyABC",capabilities:{canDownload:true}};
 let calls=0;const mock=override=>async(url,opts)=>{calls++;assert.equal(new URL(url).origin,"https://www.googleapis.com");assert.equal(opts.redirect,"error");assert.equal(opts.method,"GET");assert.equal(opts.headers["X-Goog-Drive-Resource-Keys"],f.id+"/"+f.resourceKey);assert.equal(opts.headers.Authorization,undefined);assert.ok(!url.includes(env.DRIVE_API_KEY));return Response.json({...f,...override});};
 const verified=await verifyDrivePublicAssets(env,next,mock({}));assert.equal(calls,1);assert.equal(verified.releases[0].url,f.webContentLink);assert.equal(publicDownloadLink(verified.releases[0].url),f.webContentLink);assert.equal(publicDownloadLink(record.url),"");
 for(const bad of [{id:"wrong"},{name:"another.apk"},{size:"123"},{sha256Checksum:undefined},{sha256Checksum:"0".repeat(64)},{parents:["anotherFolderId123"]},{parents:undefined},{mimeType:"application/vnd.google-apps.shortcut"},{trashed:true},{resourceKey:"0-wrong"},{webContentLink:undefined},{webContentLink:"https://evil.test/file"},{webContentLink:f.webContentLink+"&confirm=t"},{webContentLink:f.webContentLink.replace(f.id,"wrongFileId123456789")},{webContentLink:f.webContentLink.replace("0-keyABC","0-wrong")},{capabilities:{canDownload:false}}])await assert.rejects(verifyDrivePublicAssets(env,next,mock(bad)));
 await assert.rejects(verifyDrivePublicAssets({},next,()=>{throw Error("must not request")}));
 await verifyDrivePublicAssets({},site,()=>{throw Error("must not request")});
 assert.throws(()=>validateSite({...next,releases:[record,{...record,id:"same-id",filename:"alt.apk"},...next.releases.slice(1)]}));
 assert.deepEqual(driveFileRef(record.url),{id:f.id,resourceKey:f.resourceKey,kind:"viewer"});
 assert.equal(providerDownloadLink(driveFileRef(record.url),f.webContentLink),f.webContentLink);
});

test("published button uses provider-issued HTTPS Google download only; no confirmation bypass",()=>{
 const viewer="https://drive.google.com/file/d/testFileId123456789/view?resourcekey=0-keyABC",ref=driveFileRef(viewer);
 const safe="https://drive.usercontent.google.com/download?export=download&id=testFileId123456789&resourcekey=0-keyABC";
 assert.equal(providerDownloadLink(ref,safe),safe);assert.equal(publicDownloadLink(safe),safe);assert.equal(publicDownloadLink(viewer),"");
 for(const u of [safe+"&confirm=t",safe+"&acknowledgeAbuse=true",safe+"&authuser=0",safe+"&redirect=https://evil.test",safe+"&id=testFileId123456789",safe.replace("drive.usercontent.google.com","drive.usercontent.google.com.evil.test"),safe.replace("0-keyABC","0-other"),safe.replace("https:","http:")])assert.equal(providerDownloadLink(ref,u),null);
});
