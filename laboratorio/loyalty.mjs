// Values are supplied by the trusted sale or return service, not by a client.
export function loyalty(db,business) {
  if(!business?.trim()) throw Error("Negocio requerido");
  db.exec(`CREATE TABLE IF NOT EXISTS point_ledger(
    business TEXT NOT NULL, operation TEXT NOT NULL, customer TEXT NOT NULL,
    event TEXT NOT NULL, delta INTEGER NOT NULL, original TEXT, body TEXT NOT NULL,
    created TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(business,operation), UNIQUE(business,original)) STRICT;
    CREATE TRIGGER IF NOT EXISTS point_keep BEFORE DELETE ON point_ledger
    BEGIN SELECT RAISE(ABORT,'Historial protegido'); END;
    CREATE TRIGGER IF NOT EXISTS point_freeze BEFORE UPDATE ON point_ledger
    BEGIN SELECT RAISE(ABORT,'Historial protegido'); END;`);
  const entry=op=>db.prepare("SELECT * FROM point_ledger WHERE business=? AND operation=?").get(business,op);
  const balance=customer=>db.prepare("SELECT COALESCE(SUM(delta),0) AS n FROM point_ledger WHERE business=? AND customer=?").get(business,customer).n;
  function record(customer,operation,event,details) {
    if(!customer?.trim() || !operation?.trim()) throw Error("Falta referencia");
    const body=JSON.stringify({customer,event,details});
    db.exec("BEGIN IMMEDIATE");
    try {
      const prior=entry(operation);
      if(prior && prior.body!==body) throw Error("Conflicto de operación");
      if(!prior) {
        let delta,original=null;
        if(event==="venta") {
          const {netCents,centsPerPoint}=details;
          if(!Number.isSafeInteger(netCents) || netCents<0 || !Number.isSafeInteger(centsPerPoint) || centsPerPoint<=0)
            throw Error("Regla de puntos inválida");
          delta=Number(BigInt(netCents)/BigInt(centsPerPoint));
        } else if(event==="canje") {
          if(!Number.isSafeInteger(details.points) || details.points<=0 || details.points>balance(customer))
            throw Error("Saldo insuficiente");
          delta=-details.points;
        } else if(event==="reversion") {
          original=details.original;
          const source=entry(original);
          if(!source || source.customer!==customer || source.event==="reversion") throw Error("Referencia inválida");
          delta=-source.delta;
        } else throw Error("Evento inválido");
        if(!Number.isSafeInteger(balance(customer)+delta)) throw Error("Saldo fuera de rango");
        db.prepare("INSERT INTO point_ledger(business,operation,customer,event,delta,original,body) VALUES(?,?,?,?,?,?,?)")
          .run(business,operation,customer,event,delta,original,body);
      }
      const result=entry(operation);
      db.exec("COMMIT");
      return result;
    } catch(e) {db.exec("ROLLBACK");throw e;}
  }
  return {balance,record};
}
