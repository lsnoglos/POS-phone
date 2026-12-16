// Simulation only. No network listener, no fiscal numbering, no shared SQLite files.
export function commandReceiver(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS stream_versions(
    business TEXT NOT NULL, stream TEXT NOT NULL, version INTEGER NOT NULL, units INTEGER NOT NULL,
    PRIMARY KEY(business,stream)) STRICT;
    CREATE TABLE IF NOT EXISTS command_results(
    sequence INTEGER PRIMARY KEY, business TEXT NOT NULL, operation TEXT NOT NULL, body TEXT NOT NULL,
    result TEXT NOT NULL, UNIQUE(business,operation)) STRICT;`);
  return function apply(session,command) {
    const {business,device,operation,changes}=command;
    if(!business || !device || !session?.canAdjust || session.business!==business || session.device!==device ||
       !session.user || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(operation) ||
       !Array.isArray(changes) || !changes.length || changes.length>400) throw Error("Operación denegada");
    const body=JSON.stringify({user:session.user,device,changes});
    db.exec("BEGIN IMMEDIATE");
    try {
      const old=db.prepare("SELECT body,result FROM command_results WHERE business=? AND operation=?").get(business,operation);
      if(old && old.body!==body) throw Error("Identificador reutilizado");
      if(old) {db.exec("COMMIT");return JSON.parse(old.result);}
      const seen=new Set();
      const next=changes.map(({stream,version,delta})=>{
        if(typeof stream!=="string" || !stream.trim() || seen.has(stream) ||
           !Number.isSafeInteger(version) || version<0 || !Number.isSafeInteger(delta) || !delta)
          throw Error("Cambio inválido");
        seen.add(stream);
        const current=db.prepare("SELECT version,units FROM stream_versions WHERE business=? AND stream=?")
          .get(business,stream)??{version:0,units:0};
        return {stream,current,conflict:current.version!==version,units:current.units+delta};
      });
      const conflicts=next.filter(n=>n.conflict || n.units<0 || !Number.isSafeInteger(n.units));
      const result=conflicts.length ?
        {status:"conflict",review:conflicts.map(({stream,current})=>({stream,...current}))} :
        {status:"accepted",changes:next.map(({stream,current,units})=>({stream,version:current.version+1,units}))};
      for(const row of result.changes??[]) {
        db.prepare(`INSERT INTO stream_versions VALUES(?,?,?,?) ON CONFLICT(business,stream)
          DO UPDATE SET version=excluded.version, units=excluded.units`).run(business,row.stream,row.version,row.units);
      }
      db.prepare("INSERT INTO command_results(business,operation,body,result) VALUES(?,?,?,?)")
        .run(business,operation,body,JSON.stringify(result));
      db.exec("COMMIT");
      return result;
    } catch(e) {db.exec("ROLLBACK");throw e;}
  };
}
