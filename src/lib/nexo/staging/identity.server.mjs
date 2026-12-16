// Private Node boundary. Firebase Admin SDK verifies signature, key rotation and revocation.
export async function firebaseIdentity(adminAuth,project,token) {
  if (!adminAuth || !project || !token || typeof token!=="string" ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST) throw Error("ACCESS_CLOSED");
  const p=await adminAuth.verifyIdToken(token,true);
  const now=Math.floor(Date.now()/1000);
  if (p.iss!=="https://securetoken.google.com/"+project || p.aud!==project ||
      !p.sub || typeof p.sub!=="string" || p.sub.length>128 || p.uid!==p.sub ||
      ![p.exp,p.iat,p.auth_time].every(Number.isSafeInteger) || p.exp<=now ||
      p.iat>now || p.auth_time>now || p.email_verified!==true ||
      !["google.com","password"].includes(p.firebase?.sign_in_provider))
    throw Error("INVALID_IDENTITY");
  return {provider:"firebase",subject:p.sub};
}
