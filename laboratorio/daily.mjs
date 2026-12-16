import {snapshot} from "./recovery.mjs";
import {syncBackup} from "./backup.mjs";
import {readFileSync} from "node:fs";
import {join} from "node:path";

// Run on launch, on reconnection and periodically while the laboratory host is active.
export function dailyWorker({db,source,dir,business,loadKey,drive,now=()=>new Date(),notify=()=>{}}) {
  if(!/^[a-zA-Z0-9_-]{1,80}$/.test(business)) throw Error("ID de negocio inválido");
  db.exec(`CREATE TABLE IF NOT EXISTS daily_jobs(
    business TEXT NOT NULL, day TEXT NOT NULL, key_id TEXT NOT NULL, status TEXT NOT NULL,
    local_id TEXT, PRIMARY KEY(business,day)) STRICT`);
  const list=()=>db.prepare("SELECT * FROM daily_jobs WHERE business=? ORDER BY day").all(business);
  let pending;
  async function run() {
    const date=now();
    const day=new Date(date.getTime()-21600000).toISOString().slice(0,10);
    const active=await loadKey();
    if(!active?.id || !active.secret) throw Error("Clave no disponible");
    db.prepare("INSERT OR IGNORE INTO daily_jobs VALUES(?,?,?,'pendiente local',NULL)").run(business,day,active.id);
    const rows=list();
    const current=rows.find(row=>row.day===day);
    if(!current.local_id) {
      const key=current.key_id===active.id?active:await loadKey(current.key_id);
      const path=await snapshot(source,dir,business,key.secret,date);
      const id=JSON.parse(readFileSync(path)).header.id;
      db.prepare("UPDATE daily_jobs SET local_id=?,status='local' WHERE business=? AND day=?").run(id,business,day);
    }
    if(drive) for(const row of list().filter(r=>r.local_id && r.status!=="sincronizado")) {
      const path=join(dir,business+"-"+row.day+".nexo");
      let status;
      try {
        const key=await loadKey(row.key_id);
        if(key.id!==row.key_id || JSON.parse(readFileSync(path)).header.id!==row.local_id)
          throw Error("Copia sustituida");
        status=await syncBackup(path,business,key.secret,drive);
      } catch {status="revisar copia o clave";}
      db.prepare("UPDATE daily_jobs SET status=? WHERE business=? AND day=?").run(status,business,row.day);
      if(status==="reautorizar" || status==="sin espacio") break;
    }
    notify(list());
    return list();
  }
  function tick() {
    if(!pending) pending=run().finally(()=>{pending=null;});
    return pending;
  }
  function start(onConnect) {
    const attempt=()=>{void tick().catch(()=>notify(list(),"Error de respaldo local"));};
    const timer=setInterval(attempt,3600000);
    const remove=onConnect(attempt);
    attempt();
    return ()=>{clearInterval(timer);remove();};
  }
  return {tick,start,list};
}
