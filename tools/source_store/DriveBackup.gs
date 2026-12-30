/** Private, standalone Apps Script. No public web app, deletions or sharing. */
function identify() {
  const claims = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(ScriptApp.getIdentityToken().split('.')[1])).getDataAsString());
  if (!claims.aud || !claims.sub) throw Error('No identity');
  const fingerprint = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,claims.aud+'|'+claims.sub).map(b=>(b&255).toString(16).padStart(2,'0')).join('');
  console.log('Binding '+fingerprint);
}

function ensure_(condition,message) {
  if (!condition) throw Error(message);
}

function read_(route,headers) {
  const result=UrlFetchApp.fetch('https://projectodisha.org/_pod-drive/v1/'+route,{
    headers:Object.assign({Authorization:'Bearer '+ScriptApp.getIdentityToken()},headers||{}),
    muteHttpExceptions:true,followRedirects:false
  });
  ensure_(result.getResponseCode()===200,'Export '+route+' HTTP '+result.getResponseCode());
  return result;
}

function folder_(props) {
  let id=props.getProperty('folder');
  if(!id) {
    const folder=Drive.Files.create({name:'Project Odisha - Private Recovery',mimeType:'application/vnd.google-apps.folder'});
    id=folder.id;
    props.setProperty('folder',id);
  }
  const meta=Drive.Files.get(id,{fields:'id,trashed,shared,ownedByMe,webViewLink'});
  ensure_(!meta.trashed && meta.ownedByMe && meta.shared===false,'Backup folder must be private and owned by you');
  console.log('Recovery folder '+meta.webViewLink);
  return id;
}

function inventory_(folder) {
  const seen=new Map();
  let pageToken;
  do {
    const p=Drive.Files.list({q:"'"+folder+"' in parents and trashed=false",pageSize:1000,
      fields:'nextPageToken,incompleteSearch,files(id,name,size,sha256Checksum,shared,ownedByMe)',pageToken:pageToken});
    ensure_(!p.incompleteSearch,'Incomplete Drive search');
    for (const f of p.files||[]) {
      ensure_(f.ownedByMe && f.shared===false && !seen.has(f.name),'Shared or duplicate file in recovery folder');
      seen.set(f.name,f);
    }
    pageToken=p.nextPageToken;
  } while(pageToken);
  return seen;
}

function expected_() {
  const rows=JSON.parse(read_('kit').getContentText());
  const base=JSON.parse(read_('base').getContentText());
  ensure_(rows.length===6 && base.length===125 && base[0][2]==='8f186eba903fbb11a7ba22bcf3645e94b1367e7429810e94d5abbc7a9ac9919d','Unexpected kit or base');
  rows.push(...base);
  // Read receipt names before chunks, so an in-progress backup cannot publish a partial receipt.
  const groups={snap:[],data:[]};
  for (const group of ['snap','data']) {
    let cursor=null;
    do {
      const page=JSON.parse(read_(group,cursor?{'X-Cursor':cursor}:{}).getContentText());
      groups[group].push(...page.rows);
      ensure_(!page.cursor || page.cursor!==cursor,'Repeated cursor');
      cursor=page.cursor;
    } while(cursor);
  }
  ensure_(groups.data.length>=2196 && groups.snap.length>=2,'Incomplete inventory');
  rows.push(...groups.data,...groups.snap.reverse());
  const names=new Set();
  for (const [name,size,hash] of rows) {
    ensure_(/^[A-Za-z0-9._-]+$/.test(name) && !names.has(name) && /^[a-f0-9]{64}$/.test(hash) &&
      Number.isSafeInteger(size) && size>0 && size<=36*1024*1024,'Invalid entry');
    names.add(name);
  }
  return rows;
}

function matches_(f,row) {
  return f && f.name===row[0] && Number(f.size)===row[1] && f.sha256Checksum===row[2] &&
    f.shared===false && f.ownedByMe;
}

function put_(folder,name,blob) {
  const fields='id,name,size,sha256Checksum,shared,ownedByMe';
  const f=Drive.Files.create({name:name,parents:[folder],mimeType:'application/octet-stream'},
    blob.setContentType('application/octet-stream'),{fields:fields});
  return f.sha256Checksum?f:Drive.Files.get(f.id,{fields:fields});
}

function backup() {
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(1000)) return;
  try {
    const deadline=Date.now()+245000;
    const props=PropertiesService.getScriptProperties();
    const folder=folder_(props);
    const rows=expected_();
    const saved=inventory_(folder);
    const current=new Set(rows.map(row=>row[0]));
    for(const name of saved.keys()) {
      if(/^(data-|snap-|base-)/.test(name)) ensure_(current.has(name),'Source inventory regressed');
    }
    const latest=rows[rows.length-1][0];
    ensure_(/^snap-\d{20}-[a-f0-9]{64}$/.test(latest),'Invalid latest receipt');
    const pending=rows.filter(row=>!saved.has(row[0]));
    for(const row of rows) if(saved.has(row[0])) ensure_(matches_(saved.get(row[0]),row),'Existing checksum mismatch');
    const space=Drive.About.get({fields:'storageQuota'}).storageQuota;
    const needed=pending.reduce((n,r)=>n+r[1],0);
    if(space.limit) ensure_(Number(space.limit)-Number(space.usage)>needed+10485760,'Insufficient Drive space');
    let added=0;
    for(const row of pending) {
      if(Date.now()>=deadline) {
        console.log('Checkpoint '+(saved.size+added)+' files present, '+(pending.length-added)+' pending');
        props.setProperty('pending','1');
        return;
      }
      const file=put_(folder,row[0],read_('file',{'X-Name':row[0]}).getBlob());
      ensure_(matches_(file,row),'New file verification failed');
      added++;
    }
    ensure_(folder_(props)===folder,'Destination changed');
    const checked=inventory_(folder);
    ensure_(rows.every(row=>matches_(checked.get(row[0]),row)),'Incomplete Drive readback');
    const receipt='COMPLETE-'+latest+'.json';
    const total=rows.reduce((n,r)=>n+r[1],0);
    if(checked.has(receipt)) {
      const entry=checked.get(receipt);
      ensure_(Number(entry.size)<65536,'Unexpected receipt size');
      const response=UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(entry.id)+'?alt=media',{
        headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},followRedirects:false,muteHttpExceptions:true
      });
      ensure_(response.getResponseCode()===200,'Receipt retrieval failed');
      const prior=response.getBlob();
      const digest=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,prior.getBytes()).map(b=>(b&255).toString(16).padStart(2,'0')).join('');
      const parsed=JSON.parse(prior.getDataAsString());
      ensure_(digest===entry.sha256Checksum && parsed.snapshot===latest &&
        parsed.files<=rows.length && parsed.bytes<=total && parsed.snapshots===rows.filter(r=>r[0].startsWith('snap-')).length &&
        JSON.stringify(parsed.kit)===JSON.stringify(rows.slice(0,6)) && Number.isFinite(Date.parse(parsed.checkedAt)),'Invalid prior receipt');
    } else {
      const report={snapshot:latest,checkedAt:new Date().toISOString(),files:rows.length,bytes:total,
        kit:rows.slice(0,6),snapshots:rows.filter(r=>r[0].startsWith('snap-')).length};
      const blob=Utilities.newBlob(JSON.stringify(report,null,2),'application/json',receipt);
      const sum=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,blob.getBytes()).map(b=>(b&255).toString(16).padStart(2,'0')).join('');
      ensure_(matches_(put_(folder,receipt,blob),[receipt,blob.getBytes().length,sum]),'Completion record mismatch');
    }
    props.setProperties({complete:latest,pending:'0',checkedAt:String(Date.now())});
    console.log('Verified '+rows.length+' files, '+total+' bytes. Added '+added+'. Latest '+latest);
  } finally {lock.releaseLock();}
}

function tick() {
  const p=PropertiesService.getScriptProperties();
  const hour=Number(Utilities.formatDate(new Date(),'Asia/Kolkata','H'));
  if(p.getProperty('pending')==='1'||!p.getProperty('complete')||
    ((hour===4||hour===8) && Date.now()-Number(p.getProperty('checkedAt')||0)>3*3600000)) backup();
}

function install() {
  // Check the signed read before creating any trigger.
  ensure_(JSON.parse(read_('kit').getContentText()).length===6,'Kit unavailable');
  const handlers=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='tick');
  if(handlers.length===0) ScriptApp.newTrigger('tick').timeBased().everyMinutes(10).create();
  ensure_(ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='tick').length===1,'Check trigger count');
  console.log('One recovery trigger installed');
  backup();
}
