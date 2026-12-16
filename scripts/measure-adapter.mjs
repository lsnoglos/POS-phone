let database;
export function bind(db){database=db;}
export function getSql(){return (parts,...args)=>withTx(sql=>sql(parts,...args));}
export function withTx(work){
  return database.transaction(tx=>work(async (parts,...args)=>{
    const sql=parts.reduce((text,p,i)=>text+"$"+i+p);
    return (await tx.query(sql,args)).rows;
  }));
}
