const fields=(v,expected)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join('|')===expected.slice().sort().join('|');
const text=(v,n,min=0)=>typeof v==='string'&&v.length>=min&&v.length<=n&&!/[\u0000-\u001f\u007f-\u009f]/u.test(v);
const regex=(v,re)=>typeof v==='string'&&re.test(v);
export function verifyRepo(repo){return repo===''||regex(repo,/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9_.-]{1,100}$/)&&!repo.endsWith('/.')&&!repo.endsWith('/..');}
function base(url){if(url==='')return true;try{const x=new URL(url);return x.protocol==='https:'&&!x.username&&!x.password&&!x.port&&!x.search&&!x.hash&&x.href===url&&url.endsWith('/')&&x.pathname.split('/').every(p=>p!=='.'&&p!=='..')&&url.length<=400;}catch{return false;}}
// Only exact Google viewer and download origins; never untrusted redirects.
export const driveId=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{10,128}$/.test(v);
const resourceKey=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{3,128}$/.test(v);
export function driveFileRef(url){
 if(typeof url!=="string"||url.length>500)return null;
 try{const u=new URL(url);
   if(u.protocol!=="https:"||u.port||u.username||u.password||u.hash||u.href!==url)return null;
   const m=u.hostname==="drive.google.com"&&u.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]{10,128})\/view$/);
   if(m){
     if(!u.search)return {id:m[1],resourceKey:"",kind:"viewer"};
     const keys=u.searchParams.getAll("resourcekey");
     if(keys.length!==1||!resourceKey(keys[0])||u.search!=="?resourcekey="+keys[0])return null;
     return {id:m[1],resourceKey:keys[0],kind:"viewer"};
   }
   if(!((u.hostname==="drive.google.com"&&u.pathname==="/uc")||(u.hostname==="drive.usercontent.google.com"&&u.pathname==="/download")))return null;
   const keys=[...u.searchParams.keys()];
   if(keys.some(k=>!["id","export","resourcekey"].includes(k))||new Set(keys).size!==keys.length||!driveId(u.searchParams.get("id"))||u.searchParams.get("export")!=="download")return null;
   const key=u.searchParams.get("resourcekey")||"";
   if(u.searchParams.has("resourcekey")&&!resourceKey(key))return null;
   // No confirmation/abuse/virus bypass parameter and no redirect destination.
   const plain=keys.map(k=>k+"="+u.searchParams.get(k)).join("&");
   if(u.search!=="?"+plain)return null;
   return {id:u.searchParams.get("id"),resourceKey:key,kind:"download"};
 }catch{return null;}
}
export function allowReleaseUrl(url,repo,filename){return url===""||!!driveFileRef(url);}
// Provider-issued webContentLink must be safe, direct, and bound to the very same ID/key.
export function providerDownloadLink(ref,link){
 const value=driveFileRef(link);
 return value?.kind==="download"&&value.id===ref.id&&value.resourceKey===ref.resourceKey?link:null;
}
// Static public output has no active viewer links; save normalizes provider-verified links.
export function publicDownloadLink(url){return driveFileRef(url)?.kind==="download"?url:"";}
export function validateSite(v,{repo}={}){
 if(!fields(v,['ownerRepo','primaryUrl','mirrorUrl','releases'])||!verifyRepo(v.ownerRepo)||repo!==undefined&&v.ownerRepo!==repo||!base(v.primaryUrl)||!base(v.mirrorUrl)||v.primaryUrl&&v.primaryUrl===v.mirrorUrl||!Array.isArray(v.releases)||v.releases.length<1||v.releases.length>60)throw Error('Некорректная конфигурация сайта.');
 const ids=new Set(), files=new Set(), driveIds=new Set();
 for(const r of v.releases){
  if(!fields(r,['id','platform','edition','version','build','filename','bytes','sha256','url','notes'])||!regex(r.id,/^[a-z0-9-]{1,80}$/)||ids.has(r.id)||!['android','windows'].includes(r.platform)||!text(r.edition,40,1)||!text(r.version,50,1)||!text(r.build,20,1)||!regex(r.filename,/^[A-Za-z0-9_.-]{1,150}\.(apk|exe)$/)||files.has(r.filename)||!r.filename.endsWith(r.platform==='android'?'.apk':'.exe')||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>=2147483648||!regex(r.sha256,/^[0-9a-f]{64}$/)||!allowReleaseUrl(r.url,v.ownerRepo,r.filename)||!Array.isArray(r.notes)||r.notes.length<1||r.notes.length>8||!r.notes.every(t=>text(t,250,1)))throw Error('Некорректная запись релиза: проверьте поля, размер, SHA-256 и URL.');
  const ref=driveFileRef(r.url);if(ref){if(driveIds.has(ref.id))throw Error("Один файл Drive не может представлять несколько релизов.");driveIds.add(ref.id);}ids.add(r.id);files.add(r.filename);
 }
 return v;
}
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
