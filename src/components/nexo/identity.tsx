import {useState} from "react";
import {Button,Field,TextInput} from "./ui";

export type IdentityProvider = {
  email:(email:string,password:string)=>Promise<unknown>;
  google:()=>Promise<unknown>;
  activate:(email:string,password:string)=>Promise<void>;
  recover:(email:string)=>Promise<unknown>;
  token:()=>Promise<string>;
  logout:()=>Promise<unknown>;
};
type Mode="login"|"activate"|"recover";
const titles={login:"Iniciar sesión",activate:"Activar cuenta",recover:"Recuperar contraseña"};

export function IdentityScreen({provider,exchange}:{
  provider:IdentityProvider;
  exchange:(token:string)=>Promise<void>;
}) {
  const [mode,setMode]=useState<Mode>("login");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function run(work:()=>Promise<unknown>,success:string) {
    if(busy) return;
    setBusy(true);
    setMessage("");
    try {
      await work();
      if(mode==="login") await exchange(await provider.token());
      setMessage(success);
    } catch {
      if(mode!=="recover") await provider.logout().catch(()=>undefined);
      setMessage(mode==="recover" ? "Si la cuenta existe recibirá instrucciones." :
        "No se pudo validar el acceso. Revise la conexión, sus datos y la verificación del correo.");
    } finally { setBusy(false); }
  }
  return <section className="card space-y-3 p-4">
    <h2 className="font-display text-2xl">{titles[mode]}</h2>
    <form key={mode} className="space-y-3" onSubmit={event=>{
      event.preventDefault();
      const form=event.currentTarget;
      const values=new FormData(form);
      const email=String(values.get("email")).trim();
      const password=String(values.get("password")??"");
      form.reset();
      if(mode==="recover") void run(()=>provider.recover(email),"Si la cuenta existe recibirá instrucciones.");
      if(mode==="activate") void run(async()=>{
        await provider.activate(email,password);
        await provider.logout();
      },"Revise su correo para verificar la cuenta antes de iniciar sesión.");
      if(mode==="login") void run(()=>provider.email(email,password),"Sesión verificada.");
    }}>
      <Field label="Correo electrónico"><TextInput name="email" type="email" required autoComplete="email"/></Field>
      {mode!=="recover" && <Field label="Contraseña"><TextInput name="password" required type="password"
        autoComplete={mode==="activate"?"new-password":"current-password"}/></Field>}
      <Button disabled={busy} type="submit">{titles[mode]}</Button>
    </form>
    {mode==="login" && <Button type="button" disabled={busy} onClick={()=>void run(()=>provider.google(),"Sesión verificada.")}>
      Continuar con Google
    </Button>}
    <div className="flex flex-wrap gap-3">
      {(["login","activate","recover"] as const).filter(key=>key!==mode).map(key=>
        <button type="button" key={key} disabled={busy} className="text-sm text-teal"
          onClick={()=>{setMode(key);setMessage("");}}>{titles[key]}</button>)}
    </div>
    <p role="status" className="text-sm">{message}</p>
  </section>;
}
