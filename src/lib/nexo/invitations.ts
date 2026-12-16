export function inviteToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), n=>n.toString(16).padStart(2,"0")).join("");
}

export async function invitationKey(subject:string,token:string) {
  const clean=token.trim().toLowerCase();
  if(!subject.trim() || !/^[0-9a-f]{40}$/.test(clean)) throw Error("Solicite una invitación nueva para su cuenta");
  const value=new TextEncoder().encode(JSON.stringify(["nexo-v2",subject.trim(),clean]));
  const digest=await crypto.subtle.digest("SHA-256",value);
  return "v2:"+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
}
