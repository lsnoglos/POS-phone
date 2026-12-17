package com.nexopos.free.authdev;

import android.app.Activity;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.text.InputType;
import android.widget.*;
import androidx.credentials.*;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.ClearCredentialException;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.google.firebase.FirebaseApp;
import com.google.firebase.auth.*;

public final class AuthActivity extends Activity {
    private FirebaseAuth auth;
    private CredentialManager manager;
    private LinearLayout panel;
    private TextView status;
    private EditText email, password;
    private boolean busy;
    private CancellationSignal requestSignal;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        int pad = (int)(20 * getResources().getDisplayMetrics().density);
        panel.setPadding(pad, pad, pad, pad);
        scroll.addView(panel);
        setContentView(scroll);
        if (FirebaseApp.initializeApp(this) == null ||
                !"nexo-pos-desarrollo".equals(FirebaseApp.getInstance().getOptions().getProjectId())) {
            label("Configuración Firebase ausente o proyecto incorrecto.", 20);
            return;
        }
        auth = FirebaseAuth.getInstance();
        manager = CredentialManager.create(this);
        render();
    }

    private TextView label(String value, int size) {
        TextView v = new TextView(this);
        v.setText(value);
        v.setTextSize(size);
        v.setPadding(0, 12, 0, 12);
        panel.addView(v);
        return v;
    }
    private void button(String text, Runnable action) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setEnabled(!busy);
        b.setOnClickListener(v -> { if (!busy) action.run(); });
        panel.addView(b);
    }
    private EditText field(String hint, int type) {
        EditText v = new EditText(this);
        v.setHint(hint);
        v.setInputType(type);
        v.setSingleLine(true);
        panel.addView(v);
        return v;
    }
    private void message(String text) {
        status.setText(text);
    }
    private void render() {
        if (isFinishing() || isDestroyed()) return;
        busy = false;
        panel.removeAllViews();
        label("NEXO POS Desarrollo", 26);
        label("Prueba de identidad · Sin acceso comercial ni datos de negocios.", 16);
        status = label("", 15);
        FirebaseUser user = auth.getCurrentUser();
        if (user != null) {
            label("Sesión Firebase iniciada", 21);
            label("Correo: " + (user.getEmail() == null ? "No disponible" : user.getEmail()), 16);
            label("Correo verificado: " + (user.isEmailVerified() ? "Sí" : "No"), 16);
            label("Identidad comprobada por Firebase; autorización de NEXO Control pendiente.", 16);
            if (!user.isEmailVerified()) button("Enviar verificación", () -> {
                busy = true;
                user.sendEmailVerification().addOnCompleteListener(this, task -> {
                    busy = false;
                    message(task.isSuccessful() ? "Revisa tu correo." : "No se pudo enviar la verificación.");
                });
            });
            button("Actualizar estado de verificación", () -> {
                busy = true;
                user.reload().addOnCompleteListener(this, task -> {
                    busy = false;
                    render();
                    if (!task.isSuccessful()) message("No se pudo actualizar el estado.");
                });
            });
            button("Cerrar sesión", () -> {
                auth.signOut();
                manager.clearCredentialStateAsync(new ClearCredentialStateRequest(), null, getMainExecutor(),
                    new CredentialManagerCallback<Void, ClearCredentialException>() {
                        @Override public void onResult(Void ignored) {}
                        @Override public void onError(ClearCredentialException ignored) {}
                    });
                render();
            });
            return;
        }
        email = field("Correo electrónico", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        password = field("Contraseña", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        button("Iniciar sesión", () -> {
            String address = email.getText().toString().trim();
            String secret = password.getText().toString();
            if (address.isEmpty() || secret.isEmpty()) { message("Introduce correo y contraseña."); return; }
            busy = true;
            password.setText("");
            auth.signInWithEmailAndPassword(address, secret).addOnCompleteListener(this, task -> {
                busy = false;
                if (task.isSuccessful()) render();
                else message("No se pudo iniciar sesión. Revisa los datos y la conexión.");
            });
        });
        button("Recuperar contraseña", () -> {
            String address = email.getText().toString().trim();
            if (address.isEmpty()) { message("Introduce tu correo."); return; }
            busy = true;
            auth.sendPasswordResetEmail(address).addOnCompleteListener(this, task -> {
                busy = false;
                message("Si la cuenta admite recuperación, revisa tu correo.");
            });
        });
        button("Continuar con Google", this::google);
        label("Las cuentas de correo para pruebas se crean desde Firebase Console. No hay registro comercial abierto.", 14);
    }
    private void google() {
        if (busy) return;
        int id = getResources().getIdentifier("default_web_client_id", "string", getPackageName());
        if (id == 0) { message("Falta el cliente OAuth web en la configuración."); return; }
        busy = true;
        GetGoogleIdOption option = new GetGoogleIdOption.Builder()
            .setServerClientId(getString(id)).setFilterByAuthorizedAccounts(false).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
        requestSignal = new CancellationSignal();
        manager.getCredentialAsync(this, request, requestSignal, getMainExecutor(),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override public void onResult(GetCredentialResponse response) {
                    if (isFinishing() || isDestroyed()) return;
                    try {
                        Credential credential = response.getCredential();
                        if (!(credential instanceof CustomCredential) ||
                            !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                            busy = false; message("Credencial Google no reconocida."); return;
                        }
                        String token = GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken();
                        auth.signInWithCredential(GoogleAuthProvider.getCredential(token, null))
                            .addOnCompleteListener(AuthActivity.this, task -> {
                                busy = false;
                                if (task.isSuccessful()) render();
                                else message("Firebase rechazó el acceso. Revisa la cuenta y configuración OAuth.");
                            });
                    } catch (Exception e) { busy = false; message("No se pudo procesar la credencial."); }
                }
                @Override public void onError(GetCredentialException error) {
                    busy = false;
                    if (!isFinishing() && !isDestroyed()) message("Acceso cancelado o no disponible. Revisa Google Play y la firma registrada.");
                }
            });
    }
    @Override protected void onDestroy() {
        if (requestSignal != null) requestSignal.cancel();
        super.onDestroy();
    }
}
