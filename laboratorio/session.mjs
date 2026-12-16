import {refreshOnline} from "./guard.mjs";

export function licenseSession(db,scope,keys,renew) {
  const expected=Object.freeze({...scope});
  const fields=["business","user","membership","device","fingerprint","platform"];
  if(fields.some(k=>!expected[k])) throw Error("Vínculo incompleto");
  const key=JSON.stringify(fields.map(k=>expected[k]));
  db.exec(`CREATE TABLE IF NOT EXISTS local_licenses (
    scope TEXT PRIMARY KEY, envelope TEXT, last INTEGER NOT NULL, issued INTEGER NOT NULL,
    revision INTEGER NOT NULL) STRICT`);
  db.prepare("INSERT OR IGNORE INTO local_licenses VALUES(?,NULL,0,0,1)").run(key);
  function load() {
    const row=db.prepare("SELECT * FROM local_licenses WHERE scope=?").get(key);
    return {expected,keys,envelope:JSON.parse(row.envelope),
      clock:{last:row.last,issued:row.issued,revision:row.revision}};
  }
  function write(prev,next,envelope) {
    const updated=db.prepare(`UPDATE local_licenses SET last=?, issued=?, revision=revision+1,
      envelope=COALESCE(?,envelope) WHERE scope=? AND revision=? AND last<=? AND issued<=?`)
      .run(next.last,next.issued,envelope,key,prev.revision,next.last,next.issued);
    if(!updated.changes) throw Error("Sesión obsoleta");
  }
  return {load,renew,advance:(prev,next)=>write(prev,next,null),
    replace:(envelope,next,prev)=>write(prev,next,JSON.stringify(envelope)),
    revoke:()=>db.prepare("UPDATE local_licenses SET envelope=NULL,revision=revision+1 WHERE scope=?").run(key)};
}

// Revalidate on startup and reconnect. Retry temporary transport errors without extending expiry.
export function watchLicense(session,network,notify,clock=Date.now,timer=setTimeout,cancel=clearTimeout) {
  let stopped=false,job,running=false,again=false;
  async function tick() {
    if(stopped) return;
    if(running){again=true;return;}
    running=true;
    cancel(job);
    let delay=60000;
    try {
      const result=await refreshOnline(session,network.online(),clock());
      delay=Math.max(60000,Math.min(86400000,result.claims.renew-clock()));
      if(!stopped) notify("vigente",result.claims.expires);
    } catch {
      if(!stopped) notify("revalidar");
    } finally {
      running=false;
      if(!stopped) job=timer(tick,again?0:delay);
      again=false;
    }
  }
  const unsubscribe=network.onConnect(tick);
  void tick();
  return ()=>{stopped=true;cancel(job);unsubscribe();};
}
