function amount(n) {
  if(!Number.isSafeInteger(n) || n<0) throw Error("Monto inválido");
  return BigInt(n);
}
function cents(n) {
  const value=Number(n);
  amount(value);
  return value;
}
function convert(usd,rate) {
  return (usd*rate+500000n)/1000000n;
}

export function settle({totalNio,cashNio=0,cashUsd=0,cardNio=0,transferNio=0,creditNio=0,
  buyMicros,sellMicros,changeUsd=0,customer=null}) {
  const buy=amount(buyMicros),sell=amount(sellMicros);
  if(!buy || sell<buy || !amount(totalNio)) throw Error("Tasa o total inválido");
  if (creditNio && !customer?.trim()) throw Error("Se requiere cliente");
  const noncash=amount(cardNio)+amount(transferNio)+amount(creditNio);
  if(noncash>amount(totalNio)) throw Error("No se da vuelto sobre pagos no efectivos");
  const received=noncash+amount(cashNio)+convert(amount(cashUsd),buy);
  const returned=convert(amount(changeUsd),sell);
  const changeNio=received-amount(totalNio)-returned;
  if(changeNio<0n) throw Error("Efectivo insuficiente");
  return Object.freeze({totalNio,cashNio,cashUsd,cardNio,transferNio,creditNio,customer,
    buyMicros,sellMicros,changeUsd,changeNio:cents(changeNio),receivedNio:cents(received)});
}

export function countCash(rows) {
  const totals={NIO:0,USD:0};
  const seen=new Set();
  for(const {currency,denomination,count} of rows) {
    const key=currency+"/"+denomination;
    if(!Object.hasOwn(totals,currency) || seen.has(key) || !amount(denomination))
      throw Error("Denominación inválida o repetida");
    seen.add(key);
    totals[currency]=cents(amount(totals[currency])+amount(denomination)*amount(count));
  }
  return totals;
}
