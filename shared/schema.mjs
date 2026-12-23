const fields=(v,expected)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join('|')===expected.slice().sort().join('|');
const text=(v,n,min=0)=>typeof v==='string'&&v.length>=min&&v.length<=n&&!/[\u0000-\u001f\u007f-\u009f]/u.test(v);
const regex=(v,re)=>typeof v==='string'&&re.test(v);
export function verifyRepo(repo){return repo===''||regex(repo,/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9_.-]{1,100}$/)&&!repo.endsWith('/.')&&!repo.endsWith('/..');}
function base(url){if(url==='')return true;try{const x=new URL(url);return x.protocol==='https:'&&!x.username&&!x.password&&!x.port&&!x.search&&!x.hash&&x.href===url&&url.endsWith('/')&&x.pathname.split('/').every(p=>p!=='.'&&p!=='..')&&url.length<=400;}catch{return false;}}
export function allowReleaseUrl(url,repo,filename){if(url==='')return true;if(!repo||typeof url!=='string'||url.length>800)return false;try{const u=new URL(url);const a=u.pathname.split('/');return u.protocol==='https:'&&u.hostname==='github.com'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&a.length===7&&a[1]+'/'+a[2]===repo&&a[3]==='releases'&&a[4]==='download'&&/^[A-Za-z0-9._-]{1,80}$/.test(a[5])&&a[5]!=='.'&&a[5]!=='..'&&a[6]===filename&&u.href===url;}catch{return false;}}
export function validateSite(v,{repo}={}){
 if(!fields(v,['ownerRepo','primaryUrl','mirrorUrl','releases'])||!verifyRepo(v.ownerRepo)||repo!==undefined&&v.ownerRepo!==repo||!base(v.primaryUrl)||!base(v.mirrorUrl)||v.primaryUrl&&v.primaryUrl===v.mirrorUrl||!Array.isArray(v.releases)||v.releases.length<1||v.releases.length>60)throw Error('Некорректная конфигурация сайта.');
 const ids=new Set(), files=new Set();
 for(const r of v.releases){
  if(!fields(r,['id','platform','edition','version','build','filename','bytes','sha256','url','notes'])||!regex(r.id,/^[a-z0-9-]{1,80}$/)||ids.has(r.id)||!['android','windows'].includes(r.platform)||!text(r.edition,40,1)||!text(r.version,50,1)||!text(r.build,20,1)||!regex(r.filename,/^[A-Za-z0-9_.-]{1,150}\.(apk|exe)$/)||files.has(r.filename)||!r.filename.endsWith(r.platform==='android'?'.apk':'.exe')||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>=2147483648||!regex(r.sha256,/^[0-9a-f]{64}$/)||!allowReleaseUrl(r.url,v.ownerRepo,r.filename)||!Array.isArray(r.notes)||r.notes.length<1||r.notes.length>8||!r.notes.every(t=>text(t,250,1)))throw Error('Некорректная запись релиза: проверьте поля, размер, SHA-256 и URL.');
  ids.add(r.id);files.add(r.filename);
 }
 return v;
}
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
