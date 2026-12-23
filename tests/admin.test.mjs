import test from "node:test";import assert from "node:assert/strict";import fs from "node:fs/promises";
import {onRequest,sign,verify} from "../functions/admin/[[path]].js";
import {validateSite,allowReleaseUrl} from "../shared/schema.mjs";
const env={PRIMARY_ORIGIN:"https://example.pages.dev",GITHUB_CLIENT_ID:"fixtureid",GITHUB_CLIENT_SECRET:"synthetic",SESSION_SECRET:"V".repeat(43),ALLOWED_GITHUB_ID:"987654",SITE_REPO:"owner/aleksura-site",REPO_WRITE_TOKEN:"synthetic-not-a-real-token"};
const origin=env.PRIMARY_ORIGIN;const nonce="n".repeat(43),csrf="c".repeat(43),sha="a".repeat(40);
const now=()=>Math.floor(Date.now()/1000);
const req=(route,options={},e=env)=>onRequest({request:new Request(origin+route,options),env:e});
const validSession=async()=> "__Host-aleks_session="+await sign(env.SESSION_SECRET,{kind:"session",uid:env.ALLOWED_GITHUB_ID,csrf,iat:now(),exp:now()+900});
const data=JSON.parse(await fs.readFile(new URL("../data/site.json",import.meta.url),"utf8"));const site={...data,ownerRepo:env.SITE_REPO,primaryUrl:origin+"/",mirrorUrl:"https://owner.github.io/aleksura-site/"};
const getData=()=>({sha,encoding:"base64",size:Buffer.byteLength(JSON.stringify(site)),content:Buffer.from(JSON.stringify(site)).toString("base64")});
const form=(v={})=>new URLSearchParams({csrf,sha,catalog:JSON.stringify(site),...v});
const posted=async(v={},extra={})=>req("/admin/save",{method:"POST",headers:{origin,"content-type":"application/x-www-form-urlencoded",cookie:await validSession(),...extra},body:form(v)});
test("schema exact release URL; attacker URL or unknown fields fail",()=>{
 assert.equal(validateSite(site),site);const r=site.releases[0],url=`https://github.com/${site.ownerRepo}/releases/download/v1/${r.filename}`;assert.ok(allowReleaseUrl(url,site.ownerRepo,r.filename));
 for(const bad of [url.replace("github.com","github.com.attacker.test"),url+"?x=1",url.replace("/owner/","/other/"),url.replace("https:","http:")])assert.equal(allowReleaseUrl(bad,site.ownerRepo,r.filename),false);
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
 const real=globalThis.fetch;let puts=0,matched=false;
 const record={...site.releases[0],url:`https://github.com/${site.ownerRepo}/releases/download/v1/${site.releases[0].filename}`};
 globalThis.fetch=async (url,options)=>{
  assert.ok(url.startsWith("https://api.github.com/repos/"+env.SITE_REPO));
  if(url.endsWith("/contents/data/site.json?ref=main"))return Response.json(getData());
  if(url.endsWith("/releases/tags/v1"))return Response.json({draft:false,assets:[{name:record.filename,state:"uploaded",size:record.bytes,digest:"sha256:"+(matched?record.sha256:"0".repeat(64)),browser_download_url:record.url}]});
  if(url==="https://api.github.com/repos/"+env.SITE_REPO)return Response.json({private:false});
  assert.equal(url,"https://api.github.com/repos/"+env.SITE_REPO+"/contents/data/site.json");assert.equal(options.method,"PUT");const body=JSON.parse(options.body);assert.equal(body.sha,sha);assert.equal(body.branch,"main");puts++;return Response.json({commit:{sha:"b".repeat(40)}});
 };
 try{
  assert.equal((await posted({sha:"0".repeat(40)})).status,409);assert.equal(puts,0);
  const next={...site,releases:[record,...site.releases.slice(1)]};
  assert.equal((await posted({catalog:JSON.stringify(next)})).status,400);assert.equal(puts,0);
  matched=true;const done=await posted({catalog:JSON.stringify(next)});assert.equal(done.status,200);assert.equal(puts,1);
 }finally{globalThis.fetch=real}
});
