// Pass modular Firebase Auth functions from the host app, never an RPC payload.
export function firebaseProvider(auth, sdk) {
  if (!auth?.app?.options?.projectId || !sdk) throw Error("AUTH_NOT_CONFIGURED");
  const google = () => new sdk.GoogleAuthProvider();
  return {
    email:(email,password)=>sdk.signInWithEmailAndPassword(auth,email,password),
    google:()=>sdk.signInWithPopup(auth,google()),
    recover:email=>sdk.sendPasswordResetEmail(auth,email),
    async activate(email,password) {
      const {user}=await sdk.createUserWithEmailAndPassword(auth,email,password);
      await sdk.sendEmailVerification(user);
    },
    async linkGoogle(password) {
      const user=auth.currentUser;
      if (!user?.emailVerified) throw Error("VERIFY_EMAIL");
      await sdk.reauthenticateWithCredential(user,sdk.EmailAuthProvider.credential(user.email,password));
      return sdk.linkWithPopup(user,google());
    },
    async linkPassword(password) {
      const user=auth.currentUser;
      if (!user?.emailVerified) throw Error("VERIFY_EMAIL");
      await sdk.reauthenticateWithPopup(user,google());
      return sdk.linkWithCredential(user,sdk.EmailAuthProvider.credential(user.email,password));
    },
    async token() {
      if (!auth.currentUser) throw Error("LOGIN_REQUIRED");
      return auth.currentUser.getIdToken(true);
    },
    logout:()=>sdk.signOut(auth),
  };
}
