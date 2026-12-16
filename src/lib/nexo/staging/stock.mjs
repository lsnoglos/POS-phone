export function migrateStock(db) {
  db.exec(`BEGIN IMMEDIATE;
    CREATE TABLE IF NOT EXISTS local_stock(
      business TEXT NOT NULL, sku TEXT NOT NULL, milli INTEGER NOT NULL CHECK(milli>=0),
      PRIMARY KEY(business,sku)) STRICT;
    CREATE TABLE IF NOT EXISTS local_codes(
      business TEXT NOT NULL, code TEXT NOT NULL, sku TEXT NOT NULL,
      PRIMARY KEY(business,code),FOREIGN KEY(business,sku) REFERENCES local_stock(business,sku)) STRICT;
    CREATE TABLE IF NOT EXISTS local_orders(
      business TEXT NOT NULL, request TEXT NOT NULL, body TEXT NOT NULL, state TEXT NOT NULL,
      PRIMARY KEY(business,request)) STRICT;
    COMMIT;`);
}

export function inventory(db,business) {
  if(typeof business!=="string" || !business.trim()) throw Error("Negocio inválido");
  const run=(sql,...params)=>db.prepare(sql).run(business,...params);
  const get=(sql,...params)=>db.prepare(sql).get(business,...params);
  function atomic(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {const result=fn();db.exec("COMMIT");return result;}
    catch(e){db.exec("ROLLBACK");throw e;}
  }
  const stock=sku=>get("SELECT milli FROM local_stock WHERE business=? AND sku=?",sku)?.milli;
  const resolve=code=>get("SELECT sku FROM local_codes WHERE business=? AND code=?",code.trim())?.sku;
  function addCode(sku,code) {
    if(!code.trim() || stock(sku)===undefined) throw Error("Código inválido");
    run("INSERT INTO local_codes VALUES(?,?,?)",code.trim(),sku);
  }
  function add(sku,milli,codes=[]) {
    if(!sku.trim() || !Number.isSafeInteger(milli)) throw Error("Producto inválido");
    atomic(()=>{
      run("INSERT INTO local_stock VALUES(?,?,?)",sku,milli);
      for(const code of codes) addCode(sku,code);
    });
  }
  const order=id=>get("SELECT * FROM local_orders WHERE business=? AND request=?",id);
  // Only a trusted catalog supplies the recipe. A presentation can consume multiple base products.
  function consume(request,lines,catalog,reserve=false) {
    if(!request.trim() || !lines.length) throw Error("Solicitud vacía");
    const body=JSON.stringify({lines,reserve});
    return atomic(()=>{
      const previous=order(request);
      if(previous) {
        if(JSON.parse(previous.body).input!==body) throw Error("Conflicto de idempotencia");
        return previous.state;
      }
      const amounts=new Map();
      for(const {presentation,milli} of lines) {
        const recipe=catalog.get(presentation);
        if(!recipe?.length || !Number.isSafeInteger(milli) || milli<=0) throw Error("Cantidad inválida");
        for(const {sku,unitsMilli} of recipe) {
          if(!Number.isSafeInteger(unitsMilli) || unitsMilli<=0) throw Error("Equivalencia inválida");
          const product=BigInt(milli)*BigInt(unitsMilli);
          if(product%1000n) throw Error("Precisión insuficiente");
          const total=(amounts.get(sku)??0)+Number(product/1000n);
          if(!Number.isSafeInteger(total)) throw Error("Cantidad excesiva");
          amounts.set(sku,total);
        }
      }
      for(const [sku,n] of amounts) {
        const result=db.prepare("UPDATE local_stock SET milli=milli-? WHERE business=? AND sku=? AND milli>=?")
          .run(n,business,sku,n);
        if(!result.changes) throw Error("Existencia insuficiente");
      }
      const state=reserve?"apartado":"vendido";
      run("INSERT INTO local_orders VALUES(?,?,?,?)",request,JSON.stringify({input:body,amounts:[...amounts]}),state);
      return state;
    });
  }
  function complete(request,state) {
    return atomic(()=>{
      const row=order(request);
      if(!row || !["vendido","cancelado"].includes(state)) throw Error("Resolución inválida");
      if(row.state===state) return state;
      if(row.state!=="apartado") throw Error("Apartado resuelto");
      if(state==="cancelado") for(const [sku,n] of JSON.parse(row.body).amounts) {
        if(!Number.isSafeInteger(stock(sku)+n)) throw Error("Cantidad excesiva");
        db.prepare("UPDATE local_stock SET milli=milli+? WHERE business=? AND sku=?").run(n,business,sku);
      }
      db.prepare("UPDATE local_orders SET state=? WHERE business=? AND request=?").run(state,business,request);
      return state;
    });
  }
  return {stock,resolve,addCode,add,consume,complete};
}
