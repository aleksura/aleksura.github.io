import {driveFileRef,driveId,providerDownloadLink} from "./schema.mjs";
// Anonymous public-metadata verification. API key identifies the project only;
// no personal OAuth authorization or service account access to private Drive.
const binaryMimes=new Set(["application/octet-stream","application/vnd.android.package-archive","application/x-msdownload","application/x-msdos-program","application/vnd.microsoft.portable-executable","application/zip"]);
const fields="id,name,size,sha256Checksum,parents,mimeType,trashed,resourceKey,webContentLink,capabilities(canDownload)";
export function driveReady(env){return !!(driveId(env.DRIVE_RELEASE_FOLDER_ID)&&typeof env.DRIVE_API_KEY==="string"&&/^[A-Za-z0-9_-]{20,150}$/.test(env.DRIVE_API_KEY));}
async function metadata(ref,apiKey,fetcher){
 const url=new URL("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(ref.id));
 url.searchParams.set("fields",fields);
 url.searchParams.set("supportsAllDrives","true");
 // Key kept server-side (header); no OAuth Authorization header/cookies.
 const headers={"X-Goog-Api-Key":apiKey,"Accept":"application/json"};
 if(ref.resourceKey)headers["X-Goog-Drive-Resource-Keys"]=ref.id+"/"+ref.resourceKey;
 const response=await fetcher(url.href,{headers,method:"GET",redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw Error("Drive metadata unavailable");
 // Bounded JSON; no binary transfer / media download and no forwarding to user.
 const reader=response.body?.getReader();if(!reader)throw Error("Drive response missing");
 let size=0,parts=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>65536)throw Error("Drive metadata too large");parts.push(value);}}finally{await reader.cancel().catch(()=>{});}
 const bytes=new Uint8Array(size);let at=0;for(const p of parts){bytes.set(p,at);at+=p.length;}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
}
export async function verifyDrivePublicAssets(env,site,fetcher=fetch){
 const active=site.releases.filter(r=>r.url);if(!active.length)return site;
 if(!driveReady(env))throw Error("Project Drive not configured");
 // A fixed project folder only, bounded calls below the serverless subrequest limit.
 if(active.length>20)throw Error("Too many active download entries");
 const ids=new Set(),verified=new Map();
 for(const r of active){
   const ref=driveFileRef(r.url);if(!ref||ids.has(ref.id)||ref.id===env.DRIVE_RELEASE_FOLDER_ID)throw Error("Invalid Drive file reference");
   ids.add(ref.id);const f=await metadata(ref,env.DRIVE_API_KEY,fetcher);
   if(f.id!==ref.id||f.name!==r.filename||f.size!==String(r.bytes)||typeof f.sha256Checksum!=="string"||!/^[a-f0-9]{64}$/.test(f.sha256Checksum)||f.sha256Checksum!==r.sha256||
      f.trashed!==false||!Array.isArray(f.parents)||f.parents.length!==1||f.parents[0]!==env.DRIVE_RELEASE_FOLDER_ID||!binaryMimes.has(f.mimeType)||
      f.capabilities?.canDownload!==true||(f.resourceKey||"")!==ref.resourceKey)throw Error("Drive file metadata, folder or download capability mismatch");
   const download=providerDownloadLink(ref,f.webContentLink);
   if(!download)throw Error("Drive has not provided a safe browser download entry");
   verified.set(r.id,download);
 }
 return {...site,releases:site.releases.map(r=>verified.has(r.id)?{...r,url:verified.get(r.id)}:r)};
}
