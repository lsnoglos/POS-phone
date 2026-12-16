import {openDemo} from "./engine.mjs";

// Server-only. authorize is a trusted projection of fiscalDemo_ and never a client claim.
export function fiscalService(db,path,station,business,branch,authorize) {
  db.exec(`CREATE TABLE IF NOT EXISTS fiscal_drafts(
    business TEXT NOT NULL, branch TEXT NOT NULL, revision INTEGER NOT NULL,
    actor TEXT NOT NULL, body TEXT NOT NULL, created TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(business,branch,revision)) STRICT;
    CREATE TRIGGER IF NOT EXISTS drafts_keep BEFORE DELETE ON fiscal_drafts
      BEGIN SELECT RAISE(ABORT,'Historial protegido'); END;
    CREATE TRIGGER IF NOT EXISTS drafts_freeze BEFORE UPDATE ON fiscal_drafts
      BEGIN SELECT RAISE(ABORT,'Historial protegido'); END;`);
  function scope(action,draft) {
    const grant=authorize(business,branch,draft);
    if(!grant?.demo || grant.real!==false || !grant.available || !grant.contracted ||
       grant.branch!==branch || grant.business!==business || !grant.user ||
       !grant.permissions.includes("fiscal."+action)) throw Error("Fiscal restringido");
    return grant;
  }
  function current() {
    return db.prepare("SELECT revision,body FROM fiscal_drafts WHERE business=? AND branch=? ORDER BY revision DESC LIMIT 1")
      .get(business,branch);
  }
  function read() {
    const {dossier,editable}=scope("read");
    const row=current();
    return {dossier,editable,revision:row?.revision??0,values:row?JSON.parse(row.body).draft:{},real:false};
  }
  function save(revision,input) {
    const draft=structuredClone(input);
    const grant=scope("configure",draft);
    if(!grant.editable || !draft || draft.sucursal!==branch) throw Error("Borrador inválido");
    db.exec("BEGIN IMMEDIATE");
    try {
      if((current()?.revision??0)!==revision) throw Error("Revisión obsoleta");
      db.prepare("INSERT INTO fiscal_drafts(business,branch,revision,actor,body) VALUES(?,?,?,?,?)")
        .run(business,branch,revision+1,grant.user,JSON.stringify({draft,complete:grant.complete}));
      db.exec("COMMIT");
      return {revision:revision+1,complete:grant.complete};
    } catch(error){db.exec("ROLLBACK");throw error;}
  }
  function use(action,work) {
    const row=current();
    if(!row) throw Error("Sin configuración");
    const {draft:d,complete}=JSON.parse(row.body);
    const grant=scope(action);
    if(!complete) throw Error("Configuración incompleta");
    const engine=openDemo(path,{mode:"demo",business,branch,station,name:d.razon,commercial:d.comercial,
      address:d.direccion,ruc:d.ruc,phone:d.telefono,series:d.serie,start:Number(d.inicial),end:Number(d.hasta),
      regime:d.regimen,version:d.version,authorization:d.autorizacion,format:d.formato,draft:d});
    try {return work(engine,grant.user);} finally {engine.close();}
  }
  return {
    read,save,
    history:()=>{
      scope("read");
      return db.prepare("SELECT revision,actor,body,created FROM fiscal_drafts WHERE business=? AND branch=? ORDER BY revision")
        .all(business,branch);
    },
    issue:input=>{
      if(input.mode!=="demo") throw Error("Emisión real bloqueada");
      const action=["devolucion","nota_credito"].includes(input.kind)?"credit":input.kind==="anulacion"?"void":"issue";
      return use(action,(engine,user)=>engine.issue({...input,user}));
    },
    report:(start,end)=>use("reports",engine=>engine.report(start,end,branch)),
    exportJSON:()=>use("export",engine=>engine.exportJSON()),
    reprint:id=>use("issue",(engine,user)=>engine.reprint(id,user)),
  };
}
