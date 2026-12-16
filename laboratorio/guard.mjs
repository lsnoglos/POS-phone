import {verifyLicense} from "./license.mjs";
const operations = new Map(Object.entries({
  "sale.create":["VENTAS","sell"], "sale.return":["VENTAS","refund"],
  "inventory.read":["INVENTARIO","products"], "inventory.write":["INVENTARIO","stock"],
  "reports.export":["REPORTES_BASICOS","reports"], "cash.open":["CAJA","cash"],
  "settings.write":["VENTAS","settings"], "team.edit":["EMPLEADOS","team"],
  "fiscal.read":["NEXO_FISCAL","fiscal.read"], "fiscal.configure":["NEXO_FISCAL","fiscal.configure"],
  "fiscal.reports":["NEXO_FISCAL","fiscal.reports"],"fiscal.export":["NEXO_FISCAL","fiscal.export"],
}));
export function allowed(p,action) {
  const pair=operations.get(action);
  return !!pair && p.modules.includes(pair[0]) && p.permissions.includes(pair[1]) &&
    (action!=="team.edit" || p.role==="owner");
}

// Scope and trusted keys come from server storage. The request supplies only the action and input.
export function protectedService(session,handlers) {
  return async (action,input)=>{
    const {keys,expected,clock,envelope}=await session.load();
    const result=await verifyLicense(envelope,keys,expected,clock);
    await session.advance(clock,result.clock);
    const p=result.claims;
    if (action==="menu") return [...operations.keys()].filter(key=>allowed(p,key));
    if (!allowed(p,action) || !handlers.has(action)) throw Error("Operación restringida");
    return handlers.get(action)({business:p.business,user:p.user,membership:p.membership},input);
  };
}

export async function refreshOnline(session,connected,now=Date.now()) {
  const state=await session.load();
  if (!connected && !state.envelope) throw Error("Primer acceso requiere conexión");
  if (connected) {
    const next=await session.renew(state.expected);
    if (!next) {
      await session.revoke();
      throw Error("Acceso revocado");
    }
    const result=await verifyLicense(next,state.keys,state.expected,state.clock,Math.max(now,Date.now()));
    await session.replace(next,result.clock,state.clock);
    return result;
  }
  const result=await verifyLicense(state.envelope,state.keys,state.expected,state.clock,now);
  await session.advance(state.clock,result.clock);
  return result;
}
