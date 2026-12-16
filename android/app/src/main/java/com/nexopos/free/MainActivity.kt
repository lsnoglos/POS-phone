package com.nexopos.free

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Color
import android.graphics.BitmapFactory
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.ColorDrawable
import android.view.WindowManager
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import java.security.MessageDigest
import android.os.Bundle
import android.provider.CalendarContract
import android.text.Editable
import android.text.TextWatcher
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.widget.*
import com.google.android.gms.auth.api.signin.GoogleSignIn
import com.google.android.gms.auth.api.signin.GoogleSignInAccount
import com.google.android.gms.auth.api.signin.GoogleSignInOptions
import com.google.android.gms.common.api.Scope
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.Scopes
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.auth.api.signin.GoogleSignInStatusCodes
import com.google.android.gms.auth.api.signin.GoogleSignInClient
import com.google.zxing.integration.android.IntentIntegrator
import java.math.BigDecimal
import java.math.RoundingMode
import java.util.UUID

class MainActivity : Activity() {
    private lateinit var store: Store
    private lateinit var root: LinearLayout
    private lateinit var body: LinearLayout
    private var tab = "Inicio"
    private var checkoutAfterOpening=false
    private var cashierFromOpening=false
    private var cashierSelection:String?=null
    private var historyCashier:String?=null
    private lateinit var ops:BusinessOps
    private val purchaseCart=linkedMapOf<String,PurchaseItem>()
    private var purchaseSupplierId:String?=null
    private var purchaseMethod="Contado"
    private var purchaseInvoice=""
    private var purchaseFreight="0"
    private val cart = linkedMapOf<String,Long>()
    private var saleQuery=""
    private var chosenCustomer: String? = null
    private var chosenMethod = "Efectivo"
    private var photoUri = ""
    private var photoChanged: ((String)->Unit)? = null
    private var pendingPdf = false
    private var pdfProducts=emptyList<Product>()
    private var pdfOptions=LabelPdf.Layout()
    private var google: GoogleCloud? = null
    private val appearance by lazy { getSharedPreferences("nexo_appearance",Context.MODE_PRIVATE) }
    private val syncHandler=android.os.Handler(android.os.Looper.getMainLooper())
    private var syncInProgress=false
    private var syncStatus:TextView?=null
    private val syncTask=object:Runnable{
        override fun run(){
            val minutes=appearance.getInt("sync_minutes",0)
            if(minutes>=5){syncNow();syncHandler.postDelayed(this,minutes*60000L)}
        }
    }
    private fun scheduleAutoSync(){
        if(showcase)return
        syncHandler.removeCallbacks(syncTask)
        val minutes=appearance.getInt("sync_minutes",0)
        if(minutes>=5)syncHandler.postDelayed(syncTask,minutes*60000L)
    }
    private fun syncNow(){
        if(showcase)return
        if(syncInProgress)return
        val account=GoogleSignIn.getLastSignedInAccount(this)?:return
        val scopes=arrayOf(Scope(GoogleCloud.DRIVE_SCOPE))
        if(!GoogleSignIn.hasPermissions(account,*scopes))return
        syncInProgress=true
        syncStatus?.apply{text="Sincronizando con Google Sheets…";visibility=View.VISIBLE}
        google?.pushToSheets(account,{result->
            runOnUiThread{
                syncInProgress=false
                syncStatus?.apply{text=result;visibility=View.VISIBLE}
            }
        })
    }
    override fun onResume(){super.onResume();scheduleAutoSync()}
    override fun onPause(){syncHandler.removeCallbacks(syncTask);super.onPause()}

    private fun dialogBuilder()=AlertDialog.Builder(this, if(lightTheme()) android.R.style.Theme_Material_Light_Dialog_Alert else android.R.style.Theme_Material_Dialog_Alert)
    private fun lightTheme()=when(appearance.getString("theme","system")){
        "light"->true;"dark"->false;else->(resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK)!=android.content.res.Configuration.UI_MODE_NIGHT_YES
    }
    private val cream get()=if(lightTheme())0xfff7f7f4.toInt() else 0xff101310.toInt()
    private val surface get()=if(lightTheme())0xffffffff.toInt() else 0xff1d211c.toInt()
    private val ink get()=if(lightTheme())0xff1b2520.toInt() else 0xfff8f4eb.toInt()
    private val muted get()=if(lightTheme())0xff57635b.toInt() else 0xffb7aca0.toInt()
    private var swatches=Brand.standard
    private var logoBitmap:android.graphics.Bitmap?=null
    private val brandTones get()=if(appearance.getBoolean("use_logo_colors",false))swatches else Brand.standard
    private val terracotta get()=Brand.readable(brandTones[0],surface,cream)
    private fun accentText()=Brand.text(terracotta)
    private fun loadLogo(uri:Uri){
        val bitmap=readLogo(uri)
        swatches=bitmap.brandColors()
        logoBitmap=bitmap
    }
    private val tabs = listOf("Inicio","Inventario","Finanzas","Más")

    override fun onCreate(savedInstanceState:Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor=cream
        window.navigationBarColor=cream
        window.decorView.systemUiVisibility=if(lightTheme()) View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR else 0
        appearance.getString("logo_uri",null)?.let{runCatching{loadLogo(Uri.parse(it))}}
        store=Store(this)
        ops=BusinessOps(store)
        if(!showcase)google=GoogleCloud(this,store)
        try{
            val json=org.json.JSONObject(getSharedPreferences("nexo_cart",Context.MODE_PRIVATE).getString("pending", "{}")?:"{}")
            val keys=json.keys()
            val known=store.products().map{it.id}.toHashSet()
            while(keys.hasNext()){
                val id=keys.next();val qty=thousandths(json.getString(id))
                if(qty>0 && pieceId(id) in known)cart[id]=qty
            }
        }catch(_:Exception){}
        root=LinearLayout(this).apply{
            orientation=LinearLayout.VERTICAL;setBackgroundColor(cream)
            setPadding(dp(12),dp(3),dp(12),dp(4))
        }
        root.setOnApplyWindowInsetsListener { view, insets ->
            if(Build.VERSION.SDK_INT>=30){
                val bars=insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
                view.setPadding(dp(12)+bars.left,dp(3)+bars.top,dp(12)+bars.right,dp(4)+bars.bottom)
            }else{
                view.setPadding(dp(12)+insets.systemWindowInsetLeft,dp(3)+insets.systemWindowInsetTop,
                    dp(12)+insets.systemWindowInsetRight,dp(4)+insets.systemWindowInsetBottom)
            }
            insets
        }
        setContentView(root)
        render()
        root.requestApplyInsets()
    }
    private fun dp(i:Int)=(i*resources.displayMetrics.density).toInt()
    private fun money(cents:Long):String = "C$"+BigDecimal.valueOf(cents,2).setScale(2).toPlainString()
    private fun cents(raw:String):Long {
        val n=raw.trim().replace(",",".")
        return (n.ifEmpty{"0"}).toBigDecimal().multiply(BigDecimal(100)).setScale(0,RoundingMode.HALF_UP).longValueExact()
    }
    private fun toast(s:String)=Toast.makeText(this,s,Toast.LENGTH_LONG).show()
    private fun title(s:String,size:Float=20f):TextView=TextView(this).apply{
        text=s;textSize=size;setTextColor(ink);typeface=Typeface.DEFAULT_BOLD
        setPadding(0,dp(9),0,dp(6))
    }
    private fun info(s:String):TextView=TextView(this).apply{
        text=s;textSize=14f;setTextColor(muted);setPadding(0,dp(5),0,dp(6))
    }
    private fun column():LinearLayout=LinearLayout(this).apply{orientation=LinearLayout.VERTICAL}
    private fun row():LinearLayout=LinearLayout(this).apply{orientation=LinearLayout.HORIZONTAL;gravity=Gravity.CENTER_VERTICAL}
    private val motion get()=appearance.getBoolean("motion",false) && android.animation.ValueAnimator.areAnimatorsEnabled()
    private var basket:View?=null
    private fun savedMoment(){if(motion)root.celebrate(Moment.SAVE,brandTones[0])}
    private fun btn(text:String,action:()->Unit):Button=Button(this).apply{
        this.text=text;textSize=13f;setAllCaps(false);setTextColor(accentText());minHeight=dp(48);minimumHeight=dp(48);includeFontPadding=false
        val shade=when{
            listOf("Retiro","Cerrar","Quitar","Cancelar").any{text.contains(it,true)}->0xffa13534.toInt()
            listOf("Foto","Editar","Escanear","QR").any{text.contains(it,true)}->brandTones[1]
            listOf("PDF","Etiquetas","Compra").any{text.contains(it,true)}->brandTones[2]
            else->terracotta
        }
        background=GradientDrawable().apply{setColor(shade);cornerRadius=dp(14).toFloat()}
        setTextColor(Brand.text(shade))
        elevation=0f
        setPadding(dp(10),dp(7),dp(10),dp(7))
        setOnClickListener{if(motion)springPress();action()}
    }
    private fun addButton(where:LinearLayout,label:String,action:()->Unit){
        where.addView(btn(label,action),LinearLayout.LayoutParams(-1,dp(48)).apply{topMargin=dp(6)})
    }
    private fun themedAdapter(values:List<String>):ArrayAdapter<String>{
        return object:ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,values){
            override fun getView(position:Int,convertView:View?,parent:ViewGroup):View{
                return super.getView(position,convertView,parent).apply{
                    (this as? TextView)?.apply{setTextColor(ink);setBackgroundColor(surface);setPadding(dp(12),dp(12),dp(8),dp(12))}
                }
            }
            override fun getDropDownView(position:Int,convertView:View?,parent:ViewGroup):View{
                return super.getDropDownView(position,convertView,parent).apply{
                    (this as? TextView)?.apply{setTextColor(ink);setBackgroundColor(surface);setPadding(dp(12),dp(12),dp(8),dp(12))}
                }
            }
        }
    }
    private fun field(hint:String,value:String="",numeric:Boolean=false):EditText=EditText(this).apply{
        this.hint=hint;setText(value);textSize=16f;setSingleLine(true)
        setTextColor(ink);setHintTextColor(muted)
        if(numeric)inputType=InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL
        setPadding(dp(12),dp(5),dp(12),dp(5))
        background=GradientDrawable().apply{
            setColor(surface);cornerRadius=dp(12).toFloat();setStroke(dp(1),if(lightTheme())0xffdce3dd.toInt() else 0xff5b5a51.toInt())
        }
        layoutParams=LinearLayout.LayoutParams(-1,dp(53)).apply{bottomMargin=dp(9)}
    }

    private fun card():LinearLayout=column().apply{
        setPadding(dp(13),dp(9),dp(13),dp(9))
        background=GradientDrawable().apply{setColor(surface);cornerRadius=dp(17).toFloat()}
    }
    private fun productTile(product:Product,mode:String):LinearLayout{
        val tile=card().apply{
            setPadding(dp(9),dp(10),dp(9),dp(10))
            background=GradientDrawable().apply{
                setColor(surface);cornerRadius=dp(17).toFloat()
                setStroke(dp(1),if(lightTheme())0xffe8ece8.toInt() else 0xff343e38.toInt())
            }
        }
        val picture=android.widget.FrameLayout(this).apply{
            background=GradientDrawable().apply{setColor(if(lightTheme())0xfff3f5f2.toInt() else 0xff29332d.toInt());cornerRadius=dp(13).toFloat()}
            clipToOutline=true
        }
        if(product.photo.isNotBlank()){
            val photo=ImageView(this).apply{
                try{setImageURI(Uri.parse(product.photo))}catch(_:Exception){}
                scaleType=ImageView.ScaleType.FIT_CENTER
                setPadding(dp(6),dp(6),dp(6),dp(6))
            }
            picture.addView(photo,android.widget.FrameLayout.LayoutParams(-1,-1))
        }else{
            picture.addView(TextView(this).apply{
                text="▣";textSize=40f;gravity=Gravity.CENTER;setTextColor(muted)
            },android.widget.FrameLayout.LayoutParams(-1,-1))
        }
        val add=TextView(this).apply{
            text="+";textSize=26f;gravity=Gravity.CENTER;setTextColor(if(lightTheme())ink else Color.WHITE)
            background=GradientDrawable().apply{setColor(surface);cornerRadius=dp(28).toFloat()}
            elevation=dp(2).toFloat()
            contentDescription=if(mode=="inventory")"Añadir al carrito" else if(mode=="purchase")"Añadir a la compra" else "Añadir al carrito"
            setOnClickListener{
                when(mode){
                    "purchase"->{
                        val old=purchaseCart[product.id]
                        purchaseCart[product.id]=if(old!=null)old.copy(qty=old.qty+1000)
                            else PurchaseItem(product.id,product.name+" · "+product.mode.purchase,product.category,1000L,extended(product.cost,product.mode.factor),product.price)
                        render()
                    }
                    else->cartAdd(product,picture)
                }
            }
        }
        picture.addView(add,android.widget.FrameLayout.LayoutParams(dp(48),dp(48),Gravity.BOTTOM or Gravity.RIGHT).apply{
            rightMargin=dp(7);bottomMargin=dp(7)
        })
        tile.addView(picture,LinearLayout.LayoutParams(-1,dp(if(product.photo.isBlank())80 else 136)))
        if(product.variant.expired())tile.addView(info("Vencido · venta bloqueada").apply{setTextColor(terracotta)})
        else if(product.qty==0L)tile.addView(info("Agotado").apply{setTextColor(terracotta)})
        tile.addView(title(product.label(),15f).apply{
            maxLines=2;ellipsize=android.text.TextUtils.TruncateAt.END
        },LinearLayout.LayoutParams(-1,dp(53)))
        val price=if(mode=="purchase")product.cost else product.price
        tile.addView(title(money(price),19f).apply{setPadding(0,0,0,0)})
        tile.addView(info(if(mode=="inventory")"Costo "+money(product.cost)+" · "+measured(product.qty)+" "+product.mode.unit+" disponibles"
            else if(mode=="purchase")"Existencias: "+measured(product.qty) else "Disponibles: "+measured(product.qty)).apply{
            textSize=12f;maxLines=2
        })
        if(mode=="inventory"){
            tile.addView(TextView(this).apply{
                text="Editar producto";textSize=13f;gravity=Gravity.CENTER
                setTextColor(terracotta);setPadding(dp(5),dp(9),dp(5),dp(9))
                setOnClickListener{productDialog(product)}
            })
        }
        return tile
    }
    private fun productGrid(products:List<Product>,mode:String):LinearLayout{
        val grid=column()
        val columns=(resources.configuration.screenWidthDp/175).coerceIn(2,5)
        products.chunked(columns).forEach{pair->
            val line=row().apply{gravity=Gravity.TOP}
            pair.forEach{product->
                line.addView(productTile(product,mode),LinearLayout.LayoutParams(0,-2,1f).apply{
                    leftMargin=dp(3);rightMargin=dp(3);bottomMargin=dp(9)
                })
            }
            repeat(columns-pair.size){line.addView(View(this),LinearLayout.LayoutParams(0,dp(1),1f))}
            grid.addView(line)
        }
        return grid
    }
    private fun navigate(text:String,detail:String,dest:String){
        val item=card()
        item.addView(title(text,17f));item.addView(info(detail))
        item.setOnClickListener{tab=dest;render()}
        body.addView(item,LinearLayout.LayoutParams(-1,-2).apply{bottomMargin=dp(8)})
    }
    private fun stat(label:String,value:String):LinearLayout=card().apply{
        addView(info(label));addView(title(value,20f))
    }
    private fun launchGoogleLogin(){
        val options=GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN).requestEmail().build()
        startActivityForResult(GoogleSignIn.getClient(this,options).signInIntent,120)
    }
    private fun renderLoginGate(){
        val page=column().apply{gravity=Gravity.CENTER_HORIZONTAL;setPadding(dp(22),dp(24),dp(22),dp(16))}
        val brand=ImageView(this).apply{
            setImageResource(R.drawable.nexo_brand)
            scaleType=ImageView.ScaleType.FIT_CENTER
            contentDescription="Logo NEXO POS"
        }
        page.addView(brand,LinearLayout.LayoutParams(-1,dp(170)))
        page.addView(TextView(this).apply{text="NEXO POS";textSize=28f;typeface=Typeface.DEFAULT_BOLD;gravity=Gravity.CENTER;setTextColor(terracotta)},LinearLayout.LayoutParams(-1,dp(54)))
        page.addView(TextView(this).apply{text="Tu negocio, en buenas manos";textSize=18f;gravity=Gravity.CENTER;setTextColor(ink)})
        page.addView(TextView(this).apply{text="Inicia sesión para acceder a tus datos. Los registros de una cuenta no deben compartirse con otra.";textSize=15f;gravity=Gravity.CENTER;setTextColor(muted);setPadding(0,dp(28),0,dp(30))})
        if(packageName.endsWith(".prueba"))page.addView(info("Edición de prueba · Solo datos ficticios. Google requiere registrar el paquete y la firma que aparecen abajo."))
        addButton(page,"Continuar con Google"){launchGoogleLogin()}
        val content=ScrollView(this).apply{isFillViewport=true;addView(page)}
        root.addView(content,LinearLayout.LayoutParams(-1,0,1f))
        val footer=column().apply{gravity=Gravity.CENTER_HORIZONTAL}
        footer.addView(TextView(this).apply{
            text="Paquete: "+packageName+"  ·  SHA-1: "+installedSha1()
            textSize=10f;gravity=Gravity.CENTER;setTextColor(muted)
            setTextIsSelectable(true)
        },LinearLayout.LayoutParams(-1,-2))
        footer.addView(TextView(this).apply{
            text="¿Olvidaste tu contraseña de Google?"
            textSize=12f;gravity=Gravity.CENTER;setTextColor(terracotta)
            setPadding(0,dp(10),0,dp(8))
            setOnClickListener{
                startActivity(Intent(Intent.ACTION_VIEW,Uri.parse("https://accounts.google.com/signin/recovery")))
            }
        },LinearLayout.LayoutParams(-1,-2))
        root.addView(footer,LinearLayout.LayoutParams(-1,-2))
    }
    private fun offerCloudRestore(){
        dialogBuilder().setTitle("¿Recuperar datos de Google Drive?")
            .setMessage("Puedes recuperar la copia completa guardada en Drive. La restauración actual reemplaza todos los datos locales; todavía no permite seleccionar categorías.")
            .setNegativeButton("Ahora no",null)
            .setPositiveButton("Revisar respaldo"){_,_->tab="Google";render()}
            .show()
    }
    private val showcase get()=BuildConfig.DEBUG && BuildConfig.LOCAL_SHOWCASE &&
        packageName=="com.nexopos.free.muestra"
    private var editingBrand=false
    private val kinds=listOf("Abarrotes","Bebidas","Comida","Ropa","Calzado","Ferretería","Tecnología","Belleza","Servicios","Otros")
    private fun pickBrand(){
        startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).apply{
            addCategory(Intent.CATEGORY_OPENABLE);type="image/*"
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        },160)
    }
    private fun welcome(){
        val page=column().apply{setPadding(dp(12),dp(16),dp(12),dp(22))}
        root.setBackgroundColor(cream)
        root.addView(ScrollView(this).apply{addView(page)},LinearLayout.LayoutParams(-1,0,1f))
        page.addView(title(if(editingBrand)"Tu negocio" else "¡Te damos la bienvenida!",26f))
        page.addView(info(if(showcase)"NEXO POS · Demostración local. Usá solo datos ficticios." else "Personalizá NEXO POS. Podés cambiar todo después."))
        val name=field("Ej. Pulpería La Esquina",appearance.getString("draft_name",ops.setting("name",""))?:"")
        page.addView(info("¿Cómo se llama tu negocio?"))
        page.addView(name)
        name.addTextChangedListener(simpleWatcher{appearance.edit().putString("draft_name",it).apply()})
        val preview=card()
        val logo=logoBitmap
        if(logo!=null)preview.addView(ImageView(this).apply{setImageBitmap(logo);contentDescription="Logo elegido";scaleType=ImageView.ScaleType.FIT_CENTER},LinearLayout.LayoutParams(-1,dp(86)))
        addButton(preview,if(logo==null)"Elegir logo o ícono · opcional" else "Cambiar imagen"){pickBrand()}
        if(logo!=null)preview.addView(palettePreview())
        page.addView(preview)
        page.addView(title("¿Qué vendés?",19f))
        page.addView(info("Opcional · Elegí varias categorías para sugerirlas al registrar productos."))
        val selected=appearance.getStringSet("draft_kinds",appearance.getStringSet("kinds",emptySet()))!!.toMutableSet()
        kinds.chunked(2).forEach{pair->
            val line=row()
            for(kind in pair)line.addView(CheckBox(this).apply{
                text=kind;setTextColor(ink);minHeight=dp(48);isChecked=kind in selected
                setOnCheckedChangeListener{_,on->
                    if(on)selected.add(kind) else selected.remove(kind)
                    appearance.edit().putStringSet("draft_kinds",selected.toSet()).apply()
                }
            },LinearLayout.LayoutParams(0,-2,1f))
            page.addView(line)
        }
        val fx=CheckBox(this).apply{text="Efectos 3D y monedas C$";isChecked=appearance.getBoolean("motion_draft",appearance.getBoolean("motion",false));setTextColor(ink)
            setOnCheckedChangeListener{_,on->appearance.edit().putBoolean("motion_draft",on).apply()}
        }
        page.addView(fx)
        addButton(page,if(editingBrand)"Guardar perfil" else "Comenzar"){
            val value=name.text.toString().trim()
            if(value.length !in 2..80){name.error="Usá entre 2 y 80 caracteres";name.requestFocus()}
            else{
                ops.saveSettings(mapOf("name" to value))
                appearance.edit().putStringSet("kinds",selected.toSet()).putBoolean("motion",fx.isChecked)
                    .putBoolean("welcomed",true).remove("draft_name").remove("draft_kinds").remove("motion_draft").apply()
                editingBrand=false;tab="Inicio";render();savedMoment()
            }
        }
        addButton(page,if(editingBrand)"Volver" else "Configurar después"){
            appearance.edit().putBoolean("welcomed",true).remove("draft_name").remove("draft_kinds").remove("motion_draft").apply()
            editingBrand=false;render()
        }
    }
    private fun loadExamples(){
        if(!showcase || store.products().isNotEmpty())return
        val db=store.writableDatabase
        db.beginTransaction()
        try{
            store.saveProduct(Product("demo-coffee","Café de Nicaragua","Bebidas","",3500,5500,12000,""))
            store.saveProduct(Product("demo-rice","Arroz","Abarrotes","",1200,1800,300000,"",Measures("libra",true,3,purchase="quintal",factor=100000)))
            store.saveProduct(Product("demo-cacao","Chocolate de cacao","Comida","",1500,2500,8000,""))
            if(ops.openCash()==null)ops.startCash(100000,"Demostración")
            db.setTransactionSuccessful()
        }finally{db.endTransaction()}
        tab="Venta";render()
    }
    private fun render(){
        root.removeAllViews()
        val signedEmail=if(showcase)null else GoogleSignIn.getLastSignedInAccount(this)?.email
        val ownerEmail=getSharedPreferences("nexo_google",Context.MODE_PRIVATE).getString("owner_email",null)
        if(!showcase && (signedEmail==null || (ownerEmail!=null && !ownerEmail.equals(signedEmail,ignoreCase=true)))){renderLoginGate();return}
        if(!appearance.contains("welcomed") && (ops.setting("name").isNotBlank() || store.products().isNotEmpty() || store.sales().isNotEmpty()))
            appearance.edit().putBoolean("welcomed",true).apply()
        if(editingBrand || !appearance.getBoolean("welcomed",false)){welcome();return}
        val currentName=ops.setting("name","Mi negocio")
        root.setBackgroundColor(cream)
        window.statusBarColor=cream
        window.navigationBarColor=cream
        window.decorView.systemUiVisibility=if(lightTheme()) View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR else 0
        val header=row()
        logoBitmap?.let{logo->
            header.addView(ImageView(this).apply{
                setImageBitmap(logo);scaleType=ImageView.ScaleType.FIT_CENTER;contentDescription=currentName
            },LinearLayout.LayoutParams(dp(42),dp(42)).apply{rightMargin=dp(9)})
        }
        val identity=column()
        identity.addView(title("NEXO POS · "+currentName,18f))
        val email=signedEmail
        identity.addView(TextView(this).apply{
            text=if(showcase)"DEMO LOCAL · Datos ficticios" else email
            textSize=11f;setTextColor(if(email==null)muted else if(lightTheme())0xff08754d.toInt() else 0xffa3edb7.toInt())
            maxLines=1;ellipsize=android.text.TextUtils.TruncateAt.END
            setOnClickListener{tab=if(showcase)"Configuración" else "Google";render()}
        })
        header.addView(identity,LinearLayout.LayoutParams(0,-2,1f))
        header.addView(btn("⚙"){showQuickSettings()},LinearLayout.LayoutParams(dp(48),dp(42)))
        addFiscalMenu(header, null) // Closed until verified session binding.
        root.addView(header)
        syncStatus=TextView(this).apply{
            text=if(syncInProgress)"Sincronizando con Google Sheets…" else ""
            textSize=12f;setTextColor(if(lightTheme())0xff087f69.toInt() else 0xff9de9cf.toInt())
            visibility=if(syncInProgress)View.VISIBLE else View.GONE
            setPadding(dp(8),dp(2),dp(8),dp(4))
        }
        root.addView(syncStatus)
        val scroll=ScrollView(this)
        body=column().apply{setPadding(0,dp(4),0,dp(18))}
        scroll.addView(body)
        root.addView(scroll,LinearLayout.LayoutParams(-1,0,1f))
        when(tab){
            "Inicio"->renderDashboard()
            "Venta"->renderSale()
            "Apartados"->renderHolds()
            "Inventario"->renderInventory()
            "Finanzas"->renderFinance()
            "Más"->renderMore()
            "Cajeros"->renderCashiers()
            "Compra"->renderPurchase()
            "Caja"->renderCash()
            "Movimiento"->renderCashMovement()
            "Cierre"->renderCashClosing()
            "Cobrar"->renderDebtors("cliente")
            "Pagar"->renderDebtors("proveedor")
            "Clientes"->renderParties("cliente")
            "Proveedores"->renderParties("proveedor")
            "Historial"->renderHistory()
            "Google"->renderCloud()
            "Configuración"->renderSettings()
            "Turnos"->renderCashHistory()
        }

        val nav=row()
        val selected=when(tab){
            "Caja","Cierre","Movimiento","Turnos","Cobrar","Pagar"->"Finanzas"
            "Compra"->"Inicio"
            "Apartados","Clientes","Proveedores","Historial","Google","Configuración","Cajeros"->"Más"
            else->tab
        }
        tabs.forEach{item->
            val action=btn(item){checkoutAfterOpening=false;cashierFromOpening=false;historyCashier=null;tab=item;render()}
            action.textSize=13f
            action.text=mapOf("Inicio" to "⌂\nInicio","Inventario" to "▦\nInventario","Finanzas" to "▤\nFinanzas","Más" to "☷\nMás")[item]?:item
            if(item==selected)action.setTextColor(accentText())
            else { action.setTextColor(ink); action.background=GradientDrawable().apply{setColor(Color.TRANSPARENT)} }
            nav.addView(action,LinearLayout.LayoutParams(0,dp(66),1f).apply{rightMargin=dp(3)})
        }
        root.addView(nav,LinearLayout.LayoutParams(-1,dp(68)))
    }
    private fun renderDashboard(){
        val summary=ops.summary()
        body.addView(title("Panel de tu negocio",25f))
        if(showcase && store.products().isEmpty())addButton(body,"Probar venta con productos de ejemplo"){loadExamples()}
        val hero=card().apply{
            background=GradientDrawable().apply{setColor(Brand.blend(surface,brandTones[3],.12));cornerRadius=dp(17).toFloat()}
            addView(TextView(this@MainActivity).apply{text="Ventas de hoy";setTextColor(ink);textSize=14f});addView(TextView(this@MainActivity).apply{text=money(summary.today);setTextColor(ink);textSize=30f;typeface=Typeface.DEFAULT_BOLD})
            addView(TextView(this@MainActivity).apply{text="Ayer "+money(summary.yesterday)+" · Semana "+money(summary.week);setTextColor(muted);textSize=13f})
        }
        body.addView(hero)
        addButton(body,if(summary.openShift)"Caja abierta · gestionar turno" else "Caja cerrada · abrir turno"){tab="Caja";render()}
        body.addView(title("Accesos rápidos",19f))
        val actions=listOf(
            Triple("Nueva venta","Cobrar en el mostrador","Venta"),
            Triple("Compra de mercancía","Recibir productos y registrar factura","Compra"),
            Triple("Movimiento del turno","Entradas y retiros de efectivo","Movimiento"))
        actions.forEachIndexed{index,(label,detail,dest)->
            val item=card()
            val color=brandTones[index]
            item.background=GradientDrawable().apply{setColor(color);cornerRadius=dp(18).toFloat()}
            item.addView(TextView(this).apply{text=label;textSize=if(index==0)23f else 17f;typeface=Typeface.DEFAULT_BOLD;setTextColor(Brand.text(color))})
            item.addView(TextView(this).apply{text=detail;textSize=13f;setTextColor(Brand.text(color))})
            item.setOnClickListener{tab=dest;render()}
            if(index==0)body.addView(item,LinearLayout.LayoutParams(-1,dp(140)).apply{bottomMargin=dp(10)})
            else{
                if(index==1){
                    val line=row()
                    line.addView(item,LinearLayout.LayoutParams(0,dp(118),1f).apply{rightMargin=dp(6)})
                    val other=card()
                    other.background=GradientDrawable().apply{setColor(brandTones[2]);cornerRadius=dp(18).toFloat()}
                    other.addView(TextView(this).apply{text=actions[2].first;textSize=17f;typeface=Typeface.DEFAULT_BOLD;setTextColor(Brand.text(brandTones[2]))})
                    other.addView(TextView(this).apply{text=actions[2].second;textSize=13f;setTextColor(Brand.text(brandTones[2]))})
                    other.setOnClickListener{tab="Movimiento";render()}
                    line.addView(other,LinearLayout.LayoutParams(0,dp(118),1f))
                    body.addView(line,LinearLayout.LayoutParams(-1,-2).apply{bottomMargin=dp(8)})
                }
            }
        }
        body.addView(title("Resumen",19f))
        listOf(
            "Ventas del mes" to money(summary.month),
            "Ganancia bruta estimada" to money(summary.profit),
            "Por cobrar" to money(summary.receivable),
            "Por pagar" to money(summary.payable),
            "Compras del mes" to money(summary.purchases),
            "Inventario al costo" to money(summary.stockValue)
        ).chunked(2).forEach{pair->
            val line=row()
            pair.forEach{(label,value)->
                line.addView(stat(label,value),LinearLayout.LayoutParams(0,-2,1f).apply{rightMargin=dp(7)})
            }
            body.addView(line,LinearLayout.LayoutParams(-1,-2).apply{bottomMargin=dp(7)})
        }
        body.addView(info("Alertas: "+summary.lowStock+" productos con 3 unidades o menos."))
        body.addView(info(if(summary.openShift)"Caja abierta · esperado "+money(summary.cashExpected?:0L)
            else "Caja cerrada · abre un turno para registrar efectivo."))
        body.addView(info("Las cifras se calculan con los registros locales. Ganancia bruta no es utilidad neta."))
    }
    private fun renderFinance(){
        body.addView(title("Finanzas",25f))
        navigate("Caja y turno","Apertura, responsable y movimientos","Caja")
        navigate("Cierre y arqueo","Resumen de efectivo y cierre de turno","Cierre")
        navigate("Cuentas por cobrar","Clientes con saldos pendientes","Cobrar")
        navigate("Cuentas por pagar","Proveedores con deudas y abonos","Pagar")
        navigate("Historial de turnos","Aperturas, cierres y responsables","Turnos")
        navigate("Historial de movimientos","Ventas, compras y movimientos registrados","Historial")
    }
    private data class FiscalSession(
        val contracted:Boolean, val available:Boolean, val read:Boolean, val editable:Boolean,
        val status:String, val values:Map<String,String>, val save:(Map<String,String>)->Unit
    )

    private fun addFiscalMenu(header:LinearLayout, session:FiscalSession?) {
        if(session == null || !session.contracted || !session.available || !session.read) return
        header.addView(btn("⋮") {
            dialogBuilder().setItems(arrayOf("NEXO Fiscal")) { _,_ ->
                val form=LinearLayout(this).apply { orientation=LinearLayout.VERTICAL }
                val labels=linkedMapOf(
                    "regimen" to "Régimen (general o cuota_fija)",
                    "razon" to "Razón social",
                    "comercial" to "Nombre comercial",
                    "ruc" to "RUC",
                    "direccion" to "Dirección",
                    "telefono" to "Teléfono",
                    "sucursal" to "Sucursal",
                    "autorizacion" to "Número de autorización DGI",
                    "fecha" to "Fecha de autorización",
                    "inicio" to "Fecha de inicio",
                    "serie" to "Serie",
                    "desde" to "Desde",
                    "hasta" to "Hasta",
                    "inicial" to "Número inicial",
                    "version" to "Versión fiscal",
                    "formato" to "Formato de impresión",
                    "impuestos" to "Impuestos",
                    "tratamientos" to "Tratamientos por producto"
                )
                val inputs=labels.mapValues { (key,label) ->
                    EditText(this).apply {
                        hint=label
                        setText(session.values[key].orEmpty())
                        isEnabled=session.editable
                        form.addView(this)
                    }
                }
                val dialog=dialogBuilder().setTitle("MUESTRA SIN VALIDEZ FISCAL")
                    .setMessage("Expediente · "+session.status)
                    .setView(ScrollView(this).apply { addView(form) }).setNegativeButton("Cerrar",null)
                if(session.editable) dialog.setPositiveButton("Guardar borrador") { _,_ ->
                    session.save(inputs.mapValues { it.value.text.toString() })
                }
                dialog.show()
            }.show()
        },LinearLayout.LayoutParams(dp(48),dp(42)))
    }

    private fun renderMore(){
        body.addView(title("Más opciones",25f))
        navigate("Apartados","Recibir abonos, entregar o cancelar","Apartados")
        navigate("Clientes","Directorio y datos de clientes","Clientes")
        navigate("Proveedores","Directorio de proveedores","Proveedores")
        navigate("Cajeros","Registrar personal de caja y vendedores","Cajeros")
    }
    private fun renderHolds(){
        body.addView(title("Apartados",24f))
        val holds=store.holds()
        if(holds.isEmpty())body.addView(info("Desde Venta agregue los productos y seleccione Apartar."))
        for(h in holds){
            val card=card()
            card.addView(title(h.name+" · "+h.state,17f))
            card.addView(info(h.date+" · "+h.id.take(8)+"\n"+store.holdDetail(h.id)))
            card.addView(info("Total "+money(h.total)+" · "+(if(h.state=="Cancelado")"Reintegrado " else "Abonado ")+money(h.paid)))
            if(h.state=="Entregado")addButton(card,"Ver comprobante"){showReceipt(h.id)}
            if(h.state=="Pendiente"){
                val due=h.total-h.paid
                card.addView(title("Saldo "+money(due),18f))
                val amount=field("Abono en córdobas","",true)
                card.addView(amount)
                fun applyPayment(value:Long,cancel:Boolean){
                    val label=when{
                        cancel->"Cancelar, reponer existencias y devolver "+money(h.paid)
                        value==due->"Recibir "+money(value)+" y entregar los productos"
                        else->"Recibir "+money(value)+" en efectivo"
                    }
                    dialogBuilder().setTitle(h.name).setMessage(label).setNegativeButton("Volver",null)
                        .setPositiveButton("Confirmar"){_,_->
                            try{
                                store.settle(h,value,cancel);render()
                                if(!cancel && value==due)showReceipt(h.id,true)
                            }catch(e:Exception){toast(e.message?:"No se registró el movimiento")}
                        }.show()
                }
                addButton(card,"Registrar abono"){
                    try{
                        val n=cents(amount.text.toString())
                        require(n in 1L..due){"Ingrese un abono dentro del saldo"}
                        applyPayment(n,false)
                    }catch(e:Exception){toast(e.message?:"Revise el abono")}
                }
                addButton(card,"Cobrar saldo y entregar"){applyPayment(due,false)}
                addButton(card,"Cancelar apartado"){applyPayment(0L,true)}
            }
            body.addView(card)
        }
    }
    private fun renderCashiers(){
        body.addView(title("Cajeros y vendedores",24f))
        if(cashierFromOpening)body.addView(info("Registre el cajero y continúe con la apertura de caja."))
        body.addView(info("Registre a quienes pueden abrir un turno de caja."))
        val name=field("Nombre completo")
        val phone=field("Teléfono (opcional)")
        body.addView(info("Nombre del cajero"));body.addView(name)
        body.addView(info("Teléfono (opcional)"));body.addView(phone)
        val document=field("Cédula (opcional)")
        val address=field("Dirección (opcional)")
        val notes=field("Observaciones (opcional)")
        val privateDetails=column().apply{visibility=View.GONE}
        listOf(document,address,notes).forEach{privateDetails.addView(it)}
        privateDetails.addView(info("Datos adicionales guardados solo en este dispositivo; no se incluyen en el respaldo actual."))
        addButton(body,"Datos adicionales ▾"){privateDetails.visibility=if(privateDetails.visibility==View.GONE)View.VISIBLE else View.GONE}
        body.addView(privateDetails)
        addButton(body,"Registrar cajero"){
            try{
                val id=store.addCashier(name.text.toString(),phone.text.toString(),document.text.toString(),address.text.toString(),notes.text.toString())
                if(cashierFromOpening){cashierSelection=id;cashierFromOpening=false;tab="Caja"}
                render();toast("Cajero registrado")
            }
            catch(e:Exception){toast(e.message?:"No se pudo registrar")}
        }
        body.addView(title("Cajeros registrados",18f))
        store.cashierProfiles().forEach{profile->
            val panel=card()
            panel.addView(title(profile.name,17f))
            if(profile.phone.isNotBlank())panel.addView(info("Teléfono: "+profile.phone))
            addButton(panel,"Historial de caja"){historyCashier=profile.id;tab="Turnos";render()}
            body.addView(panel)
        }
    }
    private fun navigateCashierRow(label:String):TextView=info("• "+label)

    private fun renderDebtors(type:String){
        body.addView(title(if(type=="cliente")"Cuentas por cobrar" else "Cuentas por pagar",24f))
        val pending=store.parties(type).filter{it.balance>0}
        if(pending.isEmpty())body.addView(info("No hay saldos pendientes."))
        pending.forEach{p->
            val panel=card()
            panel.addView(title(p.name,17f))
            panel.addView(info("Saldo pendiente: "+money(p.balance)))
            addButton(panel,"Ver cuenta y registrar abono"){
                tab=if(type=="cliente")"Clientes" else "Proveedores"
                render()
            }
            body.addView(panel)
        }
    }
    private fun rememberCart(){
        val json=org.json.JSONObject()
        cart.forEach{(id,qty)->json.put(id,measured(qty))}
        getSharedPreferences("nexo_cart",Context.MODE_PRIVATE).edit()
            .putString("pending",json.toString()).apply()
    }
    private fun cartAdd(product:Product,source:android.widget.FrameLayout?=null){
        if(product.qty<=0){toast("Sin existencias: "+product.name);return}
        val start=source?.let{
            val xy=IntArray(2);it.getLocationOnScreen(xy)
            android.graphics.PointF(xy[0]+it.width*.5f,xy[1]+it.height*.5f)
        }
        val photo=((source?.getChildAt(0) as? ImageView)?.drawable as? BitmapDrawable)?.bitmap
        chooseMeasure(product,cart,asPack=product.scannedPack){
            rememberCart();tab="Venta";render()
            if(motion)root.celebrate(Moment.ADD,brandTones[0],start,basket,photo,product.name.take(2).uppercase())
        }
    }
    private fun renderSale(){
        body.addView(title("Nueva venta",25f))
        val shift=ops.openCash()
        addButton(body,if(shift==null)"Caja cerrada · abrir turno" else "Caja abierta · "+shift.operator){checkoutAfterOpening=true;tab="Caja";render()}
        val scan=btn("▣  Escanear QR o barras"){openScanner()}
        scan.background=GradientDrawable().apply{setColor(brandTones[1]);cornerRadius=dp(14).toFloat()}
        scan.setTextColor(Brand.text(brandTones[1]))
        body.addView(scan,LinearLayout.LayoutParams(-1,dp(52)).apply{bottomMargin=dp(8)})
        val search=field("Buscar producto, categoría, SKU o código",saleQuery)
        search.setOnEditorActionListener{_,_,event->
            if(event!=null && event.action!=android.view.KeyEvent.ACTION_DOWN) return@setOnEditorActionListener false
            val product=store.findCode(search.text.toString())
            if(product!=null){saleQuery="";search.setText("");cartAdd(product);true}else false
        }
        body.addView(search)
        val bundles=store.bundles()
        if(bundles.isNotEmpty())addButton(body,"Agregar combo"){
            dialogBuilder().setTitle("Combos · precios actuales").setItems(bundles.map{it.name}.toTypedArray()){_,i->
                val combo=bundles[i]
                try{
                    val expanded=combo.expand(store.products(),cart)
                    cart.clear();cart.putAll(expanded);rememberCart();render()
                }catch(e:Exception){toast(e.message?:"Revise el combo")}
            }.show()
        }
        body.addView(title("Carrito · "+cart.size+" líneas",20f))
        val list=store.products()
        val selected=card()
        var total=0L
        if(cart.isEmpty())selected.addView(info("Agregue productos desde el catálogo o utilice la cámara."))
        cart.toMap().forEach{(id,qty)->
            val product=list.firstOrNull{it.id==pieceId(id)}?:return@forEach
            val value=extended(product.linePrice(id),qty)
            total=Math.addExact(total,value)
            val row=row()
            row.addView(info(product.label()+" × "+measured(qty)+" "+product.lineUnit(id)+"\n"+money(value)),
                LinearLayout.LayoutParams(0,-2,1f))
            if(product.mode.manual)row.addView(btn("Editar"){
                chooseMeasure(product,cart,id){rememberCart();render()}
            })
            row.addView(btn("Quitar"){cart.remove(id);rememberCart();render()})
            row.setPadding(dp(2),dp(6),dp(2),dp(6))
            selected.addView(row)
        }
        body.addView(selected)
        body.addView(title("Total: "+money(total),25f))
        val collect=btn("🛒  Cobrar · "+money(total)){
            if(cart.isEmpty())toast("Agregue productos al carrito")
            else checkoutDialog(total)
        }
        collect.background=GradientDrawable().apply{setColor(brandTones[0]);cornerRadius=dp(14).toFloat()}
        collect.setTextColor(Brand.text(brandTones[0]))
        basket=collect
        root.addView(collect,LinearLayout.LayoutParams(-1,dp(54)).apply{bottomMargin=dp(8)})
        if(cart.size>=2)addButton(body,"Guardar carrito como combo"){
            val name=field("Nombre del combo")
            dialogBuilder().setTitle("Crear combo").setMessage("Conserva cantidades y usa los precios vigentes al agregarlo.")
                .setView(name).setNegativeButton("Volver",null).setPositiveButton("Guardar"){_,_->
                    try{store.saveBundle(name.text.toString(),cart);render()}
                    catch(e:Exception){toast(e.message?:"Revise el combo")}
                }.show()
        }
        if(cart.isNotEmpty())addButton(body,"Apartar con anticipo opcional"){
            val name=field("Nombre o referencia del cliente")
            val paid=field("Anticipo C$","0",true)
            val panel=column().apply{setPadding(dp(16),0,dp(16),0);addView(name);addView(paid)
                addView(info("Solo efectivo en córdobas. Se reserva la mercancía hasta entregar o cancelar."))}
            val id=java.util.UUID.randomUUID().toString()
            val dialog=dialogBuilder().setTitle("Apartar · "+money(total)).setView(panel)
                .setPositiveButton("Reservar",null).setNegativeButton("Volver",null).create()
            dialog.show()
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener{
                try{
                    store.reserve(id,name.text.toString(),cart.toMap(),total,cents(paid.text.toString()))
                    cart.clear();rememberCart();chosenCustomer=null
                    dialog.dismiss();tab="Apartados";render()
                }catch(e:Exception){toast(e.message?:"No se reservó el carrito")}
            }
        }
        body.addView(title("Catálogo de productos",18f))
        val catalog=column()
        body.addView(catalog)
        fun filter(term:String){
            catalog.removeAllViews()
            val match=list.filter{p->
                term.isEmpty()||p.label().contains(term,true)||p.category.contains(term,true)||p.barcode.contains(term,true)||p.mode.code.contains(term,true)
            }.sortedWith(compareByDescending<Product>{it.qty>0}.thenBy{it.name.lowercase()})
            catalog.addView(productGrid(match.take(if(term.isBlank())20 else 60),"sale"))
            if(match.isEmpty())catalog.addView(info("No se encontraron productos. Regístrelos en Inventario."))
        }
        filter(saleQuery)
        search.addTextChangedListener(simpleWatcher{value->saleQuery=value;filter(value)})
        body.addView(info("El carrito permanece guardado aunque cambie de pantalla o cierre accidentalmente la aplicación."))
    }
    private fun receiptText(receipt:ReceiptDetails):String{
        val sale=receipt.sale
        val name=ops.setting("name","Mi pulpería")
        val out=StringBuilder()
        out.append(name).append("\n")
        out.append("COMPROBANTE DE VENTA\n")
        out.append("Fecha: ").append(sale.date).append("\n")
        out.append("N.º ").append(sale.id.take(8)).append("\n")
        out.append("Cliente: ").append(sale.customer).append("\n")
        out.append("------------------------------\n")
        receipt.lines.forEach{line->
            out.append(line.name).append(" × ").append(measured(line.quantity)).append("\n")
            out.append("    ").append(money(line.unitPrice)).append(" c/u    ")
                .append(money(extended(line.unitPrice,line.quantity))).append("\n")
        }
        out.append("------------------------------\n")
        out.append("TOTAL: ").append(money(sale.total)).append("\n")
        out.append("Pago: ").append(sale.method).append("\n")
        if(sale.method=="Mixto")out.append(store.mixed(sale.id)?.description(sale.total)).append("\n")
        if(sale.method=="Efectivo"){
            out.append("Entregado: ")
                .append(if(receipt.currency=="USD")"US$"+BigDecimal.valueOf(receipt.received,2).toPlainString() else money(receipt.received))
                .append("\n")
            if(receipt.currency=="USD")out.append("Tipo de cambio: C$").append(receipt.rate).append("/US$\n")
            out.append("Equivalente recibido: ").append(money(receipt.receivedNio)).append("\n")
            out.append("Cambio: ").append(money(receipt.changeNio)).append("\n")
        }else if(sale.method=="Fiado")out.append("Saldo pendiente: ").append(money(sale.total)).append("\n")
        out.append("\nMuchas gracias por confiar en ").append(name).append(".")
        return out.toString()
    }
    private fun shareReceipt(receipt:ReceiptDetails){
        val input=field("Número de WhatsApp (ej. 50588888888)",receipt.phone)
        dialogBuilder().setTitle("Enviar comprobante por WhatsApp")
            .setMessage("Confirme el número del comprador, con código de país. No se enviará nada sin su confirmación en WhatsApp.")
            .setView(input).setNegativeButton("Cancelar",null)
            .setPositiveButton("Abrir WhatsApp"){_,_->
                val digits=input.text.toString().filter{it.isDigit()}
                val number=if(digits.length==8)"505"+digits else digits
                if(number.length !in 10..15){toast("Ingrese un número válido con código de país");return@setPositiveButton}
                val message=receiptText(receipt)
                val url="https://wa.me/"+number+"?text="+Uri.encode(message)
                try{startActivity(Intent(Intent.ACTION_VIEW,Uri.parse(url)))}
                catch(_:Exception){toast("No se pudo abrir WhatsApp")}
            }.show()
    }
    private fun showReceipt(saleId:String,justPaid:Boolean=false){
        val receipt=store.receipt(saleId)?:run{toast("No se encontró la venta");return}
        val page=column().apply{setPadding(dp(17),dp(10),dp(17),dp(10))}
        val lines=receiptText(receipt).lines()
        lines.forEachIndexed{index,line->
            page.addView(TextView(this).apply{
                text=line;textSize=if(index==0)19f else 14f
                setTextColor(ink)
                typeface=if(index==0||line.startsWith("TOTAL:"))Typeface.DEFAULT_BOLD else Typeface.MONOSPACE
                setPadding(0,dp(2),0,dp(2))
            })
        }
        val scroll=ScrollView(this).apply{addView(page)}
        val dialog=dialogBuilder().setTitle("Recibo de venta")
            .setView(scroll).setNegativeButton("Cerrar",null)
            .setPositiveButton("Compartir por WhatsApp"){_,_->shareReceipt(receipt)}.create()
        dialog.setOnShowListener{
            if(justPaid && motion)scroll.celebrate(Moment.PAID,brandTones[0])
            dialog.window?.setBackgroundDrawable(ColorDrawable(surface))
            dialog.window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
            dialog.window?.setLayout(-1,(resources.displayMetrics.heightPixels*0.82).toInt())
            dialog.getButton(AlertDialog.BUTTON_POSITIVE)?.apply{
                setTextColor(0xff128c61.toInt())
                setAllCaps(false)
            }
            dialog.getButton(AlertDialog.BUTTON_NEGATIVE)?.setTextColor(ink)
        }
        dialog.show()
    }
    private fun checkoutDialog(gross:Long){
        var total=gross
        var discount=0
        if(ops.openCash()==null){
            dialogBuilder().setTitle("Abra un turno de caja")
                .setMessage("Antes de cobrar debe abrir caja e identificar al cajero. El carrito permanecerá guardado.")
                .setNegativeButton("Seguir comprando",null)
                .setPositiveButton("Abrir caja"){_,_->checkoutAfterOpening=true;tab="Caja";render()}
                .show()
            return
        }
        val form=column().apply{setPadding(dp(13),dp(8),dp(13),dp(6))}
        val customers=store.parties("cliente")
        form.addView(info("Cliente"))
        val customersSpinner=Spinner(this).apply{
            adapter=themedAdapter(listOf("Consumidor final")+customers.map{it.name})
            setSelection((customers.indexOfFirst{it.id==chosenCustomer}+1).coerceAtLeast(0))
        }
        form.addView(customersSpinner)
        val summary=title("Total "+money(gross),19f)
        form.addView(summary)
        form.addView(info("Forma de pago"))
        val methods=listOf("Efectivo","Transferencia","Tarjeta","Fiado","Mixto")
        val methodsSpinner=Spinner(this).apply{
            adapter=themedAdapter(methods)
            setSelection(methods.indexOf(chosenMethod).coerceAtLeast(0))
        }
        form.addView(methodsSpinner)
        val simple=column()
        form.addView(simple)
        simple.addView(info("Moneda recibida"))
        val currencyOptions=listOf("Córdobas (C$)","Dólares (US$)")
        val currencySpinner=Spinner(this).apply{
            adapter=themedAdapter(currencyOptions)
        }
        simple.addView(currencySpinner)
        simple.addView(info("Cantidad entregada por el cliente"))
        val received=field("Cantidad recibida",BigDecimal.valueOf(total,2).toPlainString(),true)
        simple.addView(received)
        val splitPanel=column()
        form.addView(splitPanel)
        val inputs=listOf("Efectivo C$","Efectivo US$","Tarjeta C$","Transferencia C$","Vuelto en US$").map{label->
            splitPanel.addView(info(label))
            field(label,"",true).also{splitPanel.addView(it)}
        }
        splitPanel.addView(info("Verifique los pagos bancarios antes de registrar. El resto del vuelto se entrega en córdobas."))
        fun split():Mixed{
            val values=inputs.map{cents(it.text.toString())}
            return Mixed(values[0],values[1],values[2],values[3],values[4],ops.setting("usd_buy","36.50"),ops.setting("usd_sell","37.00"))
        }
        val changePreview=title("Cambio: C$0.00",18f)
        form.addView(changePreview)
        fun paidInCordobas():Long{
            val receivedCents=cents(received.text.toString())
            val rate=if(currencySpinner.selectedItemPosition==1)
                BigDecimal(ops.setting("usd_buy","36.50")) else BigDecimal.ONE
            require(rate>BigDecimal.ZERO){"La tasa de compra del dólar debe ser positiva"}
            return BigDecimal.valueOf(receivedCents).multiply(rate)
                .setScale(0,RoundingMode.HALF_UP).longValueExact()
        }
        fun updateChange(){
            val method=methods[methodsSpinner.selectedItemPosition.coerceAtLeast(0)]
            simple.visibility=if(method=="Efectivo")View.VISIBLE else View.GONE
            splitPanel.visibility=if(method=="Mixto")View.VISIBLE else View.GONE
            changePreview.visibility=if(method=="Mixto" || method=="Efectivo")View.VISIBLE else View.GONE
            if(method=="Mixto"){
                changePreview.setTextColor(ink)
                changePreview.text=try{split().description(total)}catch(e:Exception){e.message?:"Revise el pago"}
                return
            }
            try{
                val diff=paidInCordobas()-total
                changePreview.text=if(diff>=0)"Cambio: "+money(diff) else "Faltan: "+money(-diff)
                changePreview.setTextColor(if(diff>=0)0xff0b9676.toInt() else 0xffd13d4e.toInt())
            }catch(_:Exception){changePreview.text="Ingrese un monto válido"}
        }
        received.addTextChangedListener(simpleWatcher{updateChange()})
        currencySpinner.onItemSelectedListener=object:android.widget.AdapterView.OnItemSelectedListener{
            override fun onNothingSelected(parent:android.widget.AdapterView<*>?){}
            override fun onItemSelected(parent:android.widget.AdapterView<*>?,view:View?,position:Int,id:Long){updateChange()}
        }
        inputs.forEach{it.addTextChangedListener(simpleWatcher{updateChange()})}
        methodsSpinner.onItemSelectedListener=currencySpinner.onItemSelectedListener
        val catalog=store.products().associateBy{it.id}
        fun refreshPrice(){
            val id=customers.getOrNull(customersSpinner.selectedItemPosition-1)?.id
            try{
                discount=store.discountFor(id)
                total=cart.entries.fold(0L){sum,item->
                    val price=catalog.getValue(pieceId(item.key)).linePrice(item.key)
                    Math.addExact(sum,extended(discounted(price,discount),item.value))
                }
                summary.text="Total "+money(total)+(if(discount>0)" · "+discount+"% de descuento · Ahorro "+money(gross-total) else "")
                if(currencySpinner.selectedItemPosition==0)received.setText(BigDecimal.valueOf(total,2).toPlainString())
                updateChange()
            }catch(e:Exception){discount=-1;summary.text=e.message?:"Revise el descuento"}
        }
        customersSpinner.onItemSelectedListener=object:android.widget.AdapterView.OnItemSelectedListener{
            override fun onNothingSelected(parent:android.widget.AdapterView<*>?){}
            override fun onItemSelected(parent:android.widget.AdapterView<*>?,view:View?,position:Int,id:Long){refreshPrice()}
        }
        refreshPrice()
        val dialog=dialogBuilder().setCustomTitle(title("Confirmar cobro",21f).apply{setPadding(dp(18),dp(14),dp(14),dp(8))})
            .setView(ScrollView(this).apply{addView(form)}).setNegativeButton("Cancelar",null)
            .setPositiveButton("Registrar venta",null).create()
        dialog.setOnShowListener{
            dialog.window?.setBackgroundDrawable(ColorDrawable(surface))
            dialog.getButton(AlertDialog.BUTTON_POSITIVE)?.setTextColor(if(lightTheme())0xff087f69.toInt() else 0xffa3edb7.toInt())
            dialog.getButton(AlertDialog.BUTTON_NEGATIVE)?.setTextColor(ink)
            dialog.window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener{
                try{
                    val customerIndex=customersSpinner.selectedItemPosition
                    val customerId=if(customerIndex==0)null else customers[customerIndex-1].id
                    val payment=methods[methodsSpinner.selectedItemPosition]
                    if(payment=="Fiado")require(customerId!=null){"Seleccione un cliente registrado para fiar"}
                    val paid=if(payment=="Efectivo")paidInCordobas() else total
                    require(paid>=total){"El efectivo recibido es insuficiente"}
                    val selectedCurrency=if(currencySpinner.selectedItemPosition==1)"USD" else "NIO"
                    val appliedRate=if(selectedCurrency=="USD")ops.setting("usd_buy","36.50") else "1"
                    val originalReceived=if(payment=="Efectivo")cents(received.text.toString()) else 0L
                    val saved=store.charge(cart.toMap(),customerId,payment,
                        if(payment=="Efectivo")selectedCurrency else "NIO",
                        originalReceived,appliedRate,if(payment=="Efectivo")paid else 0L,
                        if(payment=="Efectivo")paid-total else 0L,if(payment=="Mixto")split() else null,discount,total)
                    val change=if(payment=="Efectivo")paid-total else 0L
                    cart.clear();rememberCart();chosenCustomer=null;chosenMethod=payment
                    dialog.dismiss()
                    render()
                    showReceipt(saved.id,payment!="Fiado")
                }catch(e:Exception){toast(e.message?:"No se pudo realizar el cobro")}
            }
        }
        dialog.show()
    }
    private fun renderInventory(){
        body.addView(title("Inventario"))
        val tools=row()
        tools.addView(btn("+ Producto"){productDialog(null)},LinearLayout.LayoutParams(0,dp(45),1f).apply{rightMargin=dp(5)})
        tools.addView(btn("Etiquetas"){createPdf()},LinearLayout.LayoutParams(0,dp(45),1f).apply{leftMargin=dp(5)})
        body.addView(tools,LinearLayout.LayoutParams(-1,-2).apply{bottomMargin=dp(10)})
        val list=store.products()
        val query=field("Nombre, código, categoría, talla o lote")
        body.addView(query)
        val alerts=CheckBox(this).apply{text="Solo agotados o vencidos";setTextColor(ink)}
        body.addView(alerts)
        val area=column()
        body.addView(area)
        val indexed=list.map{p->p to listOf(p.label(),p.category,p.barcode,p.mode.code,p.id,"nexo:p:"+p.id).joinToString(" ").lowercase()}
        fun showPage(page:Int){
            val needle=query.text.toString().trim().lowercase()
            val matches=indexed.filter{(p,text)->text.contains(needle) && (!alerts.isChecked || p.qty==0L || p.variant.expired())}.map{it.first}
            area.removeAllViews()
            if(matches.isEmpty()){
                area.addView(info(if(list.isEmpty())"Registre su primer producto." else "Sin resultados. Revise el código o los filtros."))
                return
            }
            val start=page*12
            val end=minOf(start+12,matches.size)
            area.addView(info("Productos "+(start+1)+" a "+end+" de "+matches.size))
            val controls=row()
            if(page>0)controls.addView(btn("Anterior"){showPage(page-1)})
            if(end<matches.size)controls.addView(btn("Siguiente"){showPage(page+1)})
            area.addView(controls)
            area.addView(productGrid(matches.subList(start,end),"inventory"))
        }
        val refresh=Runnable{showPage(0)}
        query.addTextChangedListener(simpleWatcher{query.removeCallbacks(refresh);query.postDelayed(refresh,150)})
        query.setOnEditorActionListener{_,_,_->
            val found=store.findCode(query.text.toString())
            if(found!=null){productDialog(found);true}else false
        }
        alerts.setOnCheckedChangeListener{_,_->showPage(0)}
        showPage(0)
    }
    // Product photography is optional and stays in the local app sandbox.
    private fun addPhotoControls(parent:LinearLayout,current:String,onPhoto:(String)->Unit){
        parent.addView(info("Fotografía (opcional)"))
        val preview=ImageView(this).apply{scaleType=ImageView.ScaleType.FIT_CENTER;contentDescription="Fotografía del producto"}
        fun showPhoto(uri:String){
            preview.setImageDrawable(null)
            preview.visibility=if(uri.isBlank())View.GONE else View.VISIBLE
            if(uri.isNotBlank())runCatching{preview.setImageURI(Uri.parse(uri))}
        }
        showPhoto(current)
        parent.addView(preview,LinearLayout.LayoutParams(-1,dp(112)))
        val buttons=row()
        fun selected(uri:String){onPhoto(uri);showPhoto(uri)}
        buttons.addView(btn("Tomar foto"){
            photoChanged={selected(it)}
            if(checkSelfPermission(android.Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)launchProductCamera()
            else requestPermissions(arrayOf(android.Manifest.permission.CAMERA),113)
        },LinearLayout.LayoutParams(0,dp(48),1f).apply{rightMargin=dp(6)})
        buttons.addView(btn("Galería"){
            photoChanged={selected(it)}
            try{startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).apply{
                addCategory(Intent.CATEGORY_OPENABLE);type="image/*"
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
            },110)}catch(e:Exception){photoChanged=null;toast("Galería no disponible")}
        },LinearLayout.LayoutParams(0,dp(48),1f))
        parent.addView(buttons)
    }
    private fun launchProductCamera(){
        try{startActivityForResult(Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE),111)}
        catch(e:Exception){photoChanged=null;toast("Cámara no disponible. Puede usar la galería.")}
    }
    override fun onRequestPermissionsResult(requestCode:Int,permissions:Array<out String>,grantResults:IntArray){
        super.onRequestPermissionsResult(requestCode,permissions,grantResults)
        if(requestCode==113){
            if(grantResults.firstOrNull()==PackageManager.PERMISSION_GRANTED && photoChanged!=null)launchProductCamera()
            else{photoChanged=null;toast("Permiso de cámara no concedido. Puede usar la galería.")}
        }
    }
    private fun productDialog(existing:Product?){
        val wrapper=column().apply{setPadding(dp(14),dp(8),dp(14),0)}
        val name=field("Nombre",existing?.name?:"")
        val cost=field("Precio del proveedor",existing?.let{BigDecimal.valueOf(it.cost,2).toPlainString()}?:"",true)
        val price=field("Precio de venta",existing?.let{BigDecimal.valueOf(it.price,2).toPlainString()}?:"",true)
        val qty=field("Cantidad en inventario",existing?.qty?.let{measured(it)}?:"0",true)
        listOf("Nombre del producto" to name,"Costo por unidad (C$)" to cost,"Precio de venta (C$)" to price,"Cantidad en inventario" to qty).forEach{(label,input)->wrapper.addView(info(label));wrapper.addView(input)}
        val m=existing?.mode?:Measures()
        val panel=column().apply{visibility=View.GONE}
        wrapper.addView(btn("Unidad y modalidad de venta ▾"){panel.visibility=if(panel.visibility==View.GONE)View.VISIBLE else View.GONE})
        wrapper.addView(panel)
        fun option(label:String,value:String,numeric:Boolean=false):EditText{
            val input=field(label,value,numeric)
            panel.addView(info(label));panel.addView(input);return input
        }
        val unit=option("Unidad base (libra, litro, metro u otra)",m.unit)
        val variable=CheckBox(this).apply{text="Preguntar cantidad al vender";isChecked=m.variable;setTextColor(ink)}
        val manual=CheckBox(this).apply{text="Permitir editar cantidad";isChecked=m.manual;setTextColor(ink)}
        panel.addView(variable);panel.addView(manual)
        val digits=option("Decimales de 0 a 3",m.digits.toString(),true)
        variable.setOnCheckedChangeListener{_,on->if(on){manual.isChecked=true;digits.setText("3")}}
        val initial=option("Cantidad por escaneo",measured(m.initial),true)
        val quick=option("Sugerencias separadas por espacios",m.quick)
        val purchase=option("Unidad de compra (vacío usa la base)",if(m.purchase==m.unit)"" else m.purchase)
        val factor=option("Equivalencia de compra",measured(m.factor),true)
        val pack=option("Presentación adicional opcional",m.pack)
        val size=option("Cantidad base por presentación",measured(m.size),true)
        val packPrice=option("Precio por presentación",BigDecimal.valueOf(m.price,2).toPlainString(),true)
        val packCode=option("Código de presentación",m.code)
        fun readMode():Measures {
            val u=unit.text.toString().trim()
            return Measures(u,variable.isChecked,digits.text.toString().toInt(),thousandths(initial.text.toString()),
                manual.isChecked,quick.text.toString(),purchase.text.toString().trim().ifBlank{u},
                thousandths(factor.text.toString()),pack.text.toString().trim(),thousandths(size.text.toString()),
                cents(packPrice.text.toString()),packCode.text.toString().trim()).checked()
        }
        val detail=column()
        val category=field("Categoría",existing?.category?:"")
        val barcode=field("Código de barras (opcional)",existing?.barcode?:"")
        detail.addView(info("Categoría"));detail.addView(category)
        val suggestions=row()
        appearance.getStringSet("kinds",emptySet())?.sorted()?.forEach{kind->suggestions.addView(btn(kind){category.setText(kind)})}
        if(suggestions.childCount>0)detail.addView(HorizontalScrollView(this).apply{addView(suggestions)})
        detail.addView(info("Código de barras (opcional)"));detail.addView(barcode)
        val v=existing?.variant?:Variant()
        val lot=field("Lote",v.lot)
        val expiration=field("Vencimiento AAAA-MM-DD",v.expires)
        val sizeName=field("Talla",v.size)
        val colorName=field("Color",v.color)
        detail.addView(info("Opcional · registre una ficha por lote y variante con código propio."))
        listOf(lot,expiration,sizeName,colorName).forEach{detail.addView(it)}
        fun variant()=Variant(lot.text.toString().trim(),expiration.text.toString().trim(),
            sizeName.text.toString().trim(),colorName.text.toString().trim()).checked()
        detail.visibility=View.GONE
        wrapper.addView(btn("Más detalles  ▾"){detail.visibility=if(detail.visibility==View.VISIBLE)View.GONE else View.VISIBLE})
        wrapper.addView(detail)
        var photo=existing?.photo?:""
        addPhotoControls(wrapper,photo){value->photo=value}
        val scroll=ScrollView(this).apply{addView(wrapper)}
        dialogBuilder().setTitle(if(existing==null)"Nuevo producto" else "Editar producto")
            .setView(scroll).setNegativeButton("Cancelar",null).setNeutralButton("Guardar y otro"){_,_->
                try{
                    store.saveProduct(Product(existing?.id?:UUID.randomUUID().toString(),name.text.toString(),category.text.toString(),
                        barcode.text.toString(),cents(cost.text.toString()),cents(price.text.toString()),thousandths(qty.text.toString()),photo,readMode(),variant=variant()))
                    productDialog(null)
                    render()
                }catch(e:Exception){toast(e.message?:"Datos inválidos")}
            }.setPositiveButton("Guardar"){_,_->
                try{
                    store.saveProduct(Product(existing?.id?:UUID.randomUUID().toString(),name.text.toString(),category.text.toString(),
                        barcode.text.toString(),cents(cost.text.toString()),cents(price.text.toString()),thousandths(qty.text.toString()),photo,readMode(),variant=variant()))
                    render();savedMoment();toast("Producto guardado")
                }catch(e:Exception){toast(e.message?:"Datos inválidos")}
            }.show()
    }
    private fun renderParties(type:String){
        body.addView(title(if(type=="cliente")"Clientes y fiados" else "Proveedores"))
        addButton(body,"+ Registrar "+type){partyDialog(type)}
        store.parties(type).forEach{p->
            body.addView(title(p.name,17f))
            body.addView(info("Teléfono: "+p.phone+" · saldo: "+money(p.balance)))
            if(type=="proveedor"&&p.balance>0L){
                addButton(body,"Abonar cuenta a "+p.name){
                    val amount=field("Monto del pago",numeric=true)
                    dialogBuilder().setTitle("Abono a proveedor · "+p.name)
                        .setView(amount).setNegativeButton("Cancelar",null)
                        .setPositiveButton("Guardar pago"){_,_->
                            try{
                                ops.supplierPayment(p.id,cents(amount.text.toString()))
                                render();toast("Abono de proveedor registrado")
                            }catch(e:Exception){toast(e.message?:"Abono inválido")}
                        }.show()
                }
            }
            if(type=="cliente" && p.balance>0L){
                addButton(body,"Recordar cobro en Google Calendar"){
                    val whenAt=System.currentTimeMillis()+24L*60L*60L*1000L
                    val event=Intent(Intent.ACTION_INSERT).setData(CalendarContract.Events.CONTENT_URI)
                        .putExtra(CalendarContract.Events.TITLE,"Cobrar a "+p.name)
                        .putExtra(CalendarContract.Events.DESCRIPTION,"Saldo pendiente en NEXO POS: "+money(p.balance))
                        .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME,whenAt)
                        .putExtra(CalendarContract.EXTRA_EVENT_END_TIME,whenAt+30L*60L*1000L)
                    try{startActivity(event)}catch(_:Exception){toast("No hay una aplicación Calendar disponible")}
                }
                addButton(body,"Registrar abono de "+p.name){
                val input=field("Importe abonado",numeric=true)
                dialogBuilder().setTitle("Abonar cuenta").setView(input)
                    .setNegativeButton("Cancelar",null).setPositiveButton("Guardar"){_,_->
                        try{store.payment(p.id,cents(input.text.toString()));render();toast("Abono registrado")}
                        catch(e:Exception){toast(e.message?:"Abono inválido")}
                    }.show()
            }
            }
        }
    }
    private fun partyDialog(type:String){
        val box=column().apply{setPadding(dp(12),0,dp(12),0)}
        val name=field("Nombre")
        val phone=field("Teléfono")
        box.addView(name);box.addView(phone)
        dialogBuilder().setTitle("Nuevo "+type).setView(box).setNegativeButton("Cancelar",null)
            .setPositiveButton("Guardar"){_,_->
                try{
                    val createdId=store.saveParty(type,name.text.toString(),phone.text.toString())
                    if(type=="proveedor"&&tab=="Compra")purchaseSupplierId=createdId
                    render()
                }catch(e:Exception){toast(e.message?:"Error de guardado")}
            }.show()
    }

    private fun renderPurchase(){
        body.addView(title("Nueva compra",24f))
        body.addView(info("Seleccione proveedor y agregue mercancía. El inventario se actualizará al recibirla."))
        val suppliers=store.parties("proveedor")
        body.addView(info("Proveedor"))
        val supplierSelect=Spinner(this).apply{
            background=GradientDrawable().apply{setColor(surface);cornerRadius=dp(12).toFloat();setStroke(dp(1),muted)}
        }
        val supplierNames=listOf("Seleccionar proveedor")+suppliers.map{it.name}
        val supplierAdapter=object:ArrayAdapter<String>(this,android.R.layout.simple_spinner_item,supplierNames){
            override fun getView(position:Int,convertView:View?,parent:ViewGroup):View{
                return (super.getView(position,convertView,parent) as TextView).apply{
                    setTextColor(ink);setPadding(dp(12),dp(9),dp(12),dp(9))
                }
            }
            override fun getDropDownView(position:Int,convertView:View?,parent:ViewGroup):View{
                return (super.getDropDownView(position,convertView,parent) as TextView).apply{
                    setTextColor(if(lightTheme())Color.BLACK else Color.WHITE)
                    setBackgroundColor(if(lightTheme())Color.WHITE else 0xff303330.toInt())
                    setPadding(dp(12),dp(13),dp(12),dp(13))
                }
            }
        }
        supplierSelect.adapter=supplierAdapter
        supplierSelect.setSelection((suppliers.indexOfFirst{it.id==purchaseSupplierId}+1).coerceAtLeast(0))
        supplierSelect.onItemSelectedListener=object:android.widget.AdapterView.OnItemSelectedListener{
            override fun onNothingSelected(parent:android.widget.AdapterView<*>?){}
            override fun onItemSelected(parent:android.widget.AdapterView<*>?,view:View?,position:Int,id:Long){
                purchaseSupplierId=if(position==0)null else suppliers[position-1].id
            }
        }
        val supplierLine=row()
        supplierLine.addView(supplierSelect,LinearLayout.LayoutParams(0,dp(52),1f))
        supplierLine.addView(btn("+ Nuevo"){partyDialog("proveedor")},LinearLayout.LayoutParams(dp(104),dp(52)).apply{leftMargin=dp(8)})
        body.addView(supplierLine)
        body.addView(info("Proveedor seleccionado: "+(suppliers.firstOrNull{it.id==purchaseSupplierId}?.name?:"Ninguno")))
        if(purchaseSupplierId!=null){
            val associated=ops.supplierProducts(purchaseSupplierId!!)
            body.addView(info("Productos comprados anteriormente a este proveedor: "+associated.size))
        }
        body.addView(title("Artículos de la compra",18f))
        purchaseCart.toMap().forEach{(key,item)->
            val box=card()
            box.addView(title(item.name,16f))
            box.addView(info(measured(item.qty)+" × "+money(item.cost)+" = "+money(extended(item.cost,item.qty))))
            val actions=row()
            actions.addView(btn("−"){
                if(item.qty<=1000)purchaseCart.remove(key)
                else purchaseCart[key]=item.copy(qty=item.qty-1000)
                render()
            })
            actions.addView(btn("+"){
                purchaseCart[key]=item.copy(qty=item.qty+1000);render()
            })
            actions.addView(btn("Cantidad/costo"){editPurchaseLine(key,item)})
            actions.addView(btn("Quitar"){purchaseCart.remove(key);render()})
            box.addView(actions)
            body.addView(box,LinearLayout.LayoutParams(-1,-2).apply{bottomMargin=dp(7)})
        }
        val sum=purchaseCart.values.sumOf{extended(it.cost,it.qty)}
        body.addView(info("Subtotal mercancía: "+money(sum)))
        addButton(body,"+ Nuevo producto en esta compra"){newPurchaseItem()}
        body.addView(title("Agregar del inventario",18f))
        val search=field("Buscar producto registrado")
        body.addView(search)
        val list=column()
        body.addView(list)
        fun filter(query:String){
            list.removeAllViews()
            val found=store.products().filter{it.name.contains(query,true)||it.barcode.contains(query,true)}
                .take(if(query.isEmpty())12 else 30)
            if(found.isEmpty())list.addView(info("No se encontraron productos."))
            else list.addView(productGrid(found,"purchase"))
        }
        filter("")
        search.addTextChangedListener(object:TextWatcher{
            override fun beforeTextChanged(s:CharSequence?,start:Int,count:Int,after:Int){}
            override fun onTextChanged(s:CharSequence?,start:Int,before:Int,count:Int){filter(s.toString())}
            override fun afterTextChanged(s:Editable?){}
        })
        body.addView(title("Datos de la compra",18f))
        val invoice=field("Número de factura o referencia",purchaseInvoice)
        invoice.addTextChangedListener(simpleWatcher{purchaseInvoice=it})
        body.addView(invoice)
        body.addView(info("Flete: costo de transporte de esta mercancía en C$. Escriba 0 si no hubo transporte."))
        val freight=field("Flete C$",purchaseFreight,true)
        freight.addTextChangedListener(simpleWatcher{purchaseFreight=it})
        body.addView(freight)
        body.addView(info("Forma de pago: Contado descuenta el pago; Crédito deja una deuda pendiente al proveedor."))
        val methods=listOf("Contado","Crédito")
        val methodSelect=Spinner(this)
        methodSelect.adapter=ArrayAdapter(this,android.R.layout.simple_spinner_dropdown_item,methods)
        methodSelect.setSelection(methods.indexOf(purchaseMethod))
        methodSelect.onItemSelectedListener=object:android.widget.AdapterView.OnItemSelectedListener{
            override fun onNothingSelected(parent:android.widget.AdapterView<*>?){}
            override fun onItemSelected(parent:android.widget.AdapterView<*>?,view:View?,position:Int,id:Long){
                purchaseMethod=methods[position]
            }
        }
        body.addView(methodSelect,LinearLayout.LayoutParams(-1,dp(45)))
        val freightValue=try{cents(purchaseFreight)}catch(_:Exception){0L}
        addButton(body,"Recibir mercancía · "+money(sum+freightValue)){
            try{
                val fee=cents(purchaseFreight)
                require(purchaseCart.isNotEmpty()){"Agregue productos"}
                require(purchaseMethod!="Crédito"||purchaseSupplierId!=null){"Seleccione proveedor para comprar a crédito"}
                dialogBuilder().setTitle("Confirmar recepción")
                    .setMessage("Se aumentará el inventario de "+purchaseCart.size+
                        " productos y se registrará la compra por "+money(sum+fee)+".")
                    .setNegativeButton("Cancelar",null)
                    .setPositiveButton("Recibir"){_,_->
                        try{
                            val result=ops.purchase(purchaseSupplierId,purchaseCart.values.toList(),fee,
                                purchaseInvoice,purchaseMethod)
                            purchaseCart.clear();purchaseInvoice="";purchaseFreight="0"
                            toast("Compra registrada: "+money(result.total));render();if(motion)root.celebrate(Moment.PAID,brandTones[0])
                        }catch(e:Exception){toast(e.message?:"No se pudo registrar la compra")}
                    }.show()
            }catch(e:Exception){toast(e.message?:"Datos incompletos")}
        }
        body.addView(title("Compras recientes",18f))
        ops.purchases().take(30).forEach{p->
            val purchase=card()
            purchase.addView(title(p.supplier+" · "+money(p.total),16f))
            purchase.addView(info(p.date+" · "+p.method))
            purchase.addView(btn("Ver factura y productos"){
                dialogBuilder().setTitle("Detalle de compra")
                    .setMessage(ops.purchaseDetail(p.id))
                    .setPositiveButton("Cerrar",null).show()
            })
            body.addView(purchase,LinearLayout.LayoutParams(-1,-2).apply{bottomMargin=dp(7)})
        }
    }

    private fun simpleWatcher(action:(String)->Unit):TextWatcher=object:TextWatcher{
        override fun beforeTextChanged(s:CharSequence?,start:Int,count:Int,after:Int){}
        override fun onTextChanged(s:CharSequence?,start:Int,before:Int,count:Int){action(s.toString())}
        override fun afterTextChanged(s:Editable?){}
    }

    private fun newPurchaseItem(){
        val box=column().apply{setPadding(dp(10),dp(7),dp(10),0)}
        val name=field("Nombre del producto")
        val category=field("Categoría")
        val cost=field("Costo por unidad",numeric=true)
        val price=field("Precio de venta",numeric=true)
        val qty=field("Cantidad recibida","1",true)
        val barcode=field("Código de barras (opcional)")
        var selectedPhoto=""

        listOf("Nombre del producto" to name,"Categoría" to category,"Costo por unidad (C$)" to cost,"Precio de venta (C$, opcional)" to price,"Cantidad recibida" to qty).forEach{(label,input)->box.addView(info(label));box.addView(input)}
        box.addView(info("Código de barras / SKU (opcional)"));box.addView(barcode)
        addPhotoControls(box,selectedPhoto){uri->selectedPhoto=uri}
        dialogBuilder().setTitle("Producto nuevo en la compra").setView(ScrollView(this).apply{addView(box)})
            .setNegativeButton("Cancelar",null).setPositiveButton("Añadir"){_,_->
                try{
                    val item=PurchaseItem(null,name.text.toString().trim(),category.text.toString().trim(),
                        thousandths(qty.text.toString()),cents(cost.text.toString()),cents(price.text.toString()),barcode.text.toString().trim(),selectedPhoto)
                    require(item.name.length>=2&&item.qty>0&&item.cost>=0&&item.salePrice>=0){"Revise los datos"}
                    purchaseCart[UUID.randomUUID().toString()]=item
                    render()
                }catch(e:Exception){toast(e.message?:"Producto inválido")}
            }.show()
    }

    private fun editPurchaseLine(key:String,item:PurchaseItem){
        val box=column().apply{setPadding(dp(12),dp(8),dp(12),0)}
        val qty=field("Cantidad",measured(item.qty),true)
        val cost=field("Costo unitario",BigDecimal.valueOf(item.cost,2).toPlainString(),true)
        val price=field("Precio venta",BigDecimal.valueOf(item.salePrice,2).toPlainString(),true)
        listOf("Cantidad de unidades" to qty,"Costo unitario (C$)" to cost,"Precio de venta (C$)" to price).forEach{(label,input)->box.addView(info(label));box.addView(input)}
        dialogBuilder().setTitle(item.name).setView(ScrollView(this).apply{addView(box)})
            .setNegativeButton("Cancelar",null).setPositiveButton("Aplicar"){_,_->
                try{
                    val q=thousandths(qty.text.toString())
                    val c=cents(cost.text.toString())
                    val p=cents(price.text.toString())
                    require(q in 1L..99999000L&&c>=0&&p>=0){"Cantidad o precios inválidos"}
                    purchaseCart[key]=item.copy(qty=q,cost=c,salePrice=p)
                    render()
                }catch(e:Exception){toast(e.message?:"Valores incorrectos")}
            }.show()
    }

    private fun renderCash(){
        body.addView(title("Caja y arqueo",24f))
        val open=ops.openCash()
        if(open==null){
            body.addView(info("No hay un turno abierto. El fondo inicial no se registra como venta."))
            val cashiers=store.cashierProfiles()
            if(cashiers.isEmpty()){
                body.addView(info("Primero registre un cajero en Más → Cajeros."))
                addButton(body,"Registrar cajero"){cashierFromOpening=true;tab="Cajeros";render()}
                return
            }
            body.addView(info("Seleccione el cajero responsable del turno"))
            addButton(body,"+ Nuevo cajero"){cashierFromOpening=true;tab="Cajeros";render()}
            val cashierSpinner=Spinner(this).apply{
                adapter=themedAdapter(cashiers.map{it.name+" · "+(if(it.phone.isBlank())"ID "+it.id.take(8) else it.phone+" · "+it.id.take(8))})
                setSelection(cashiers.indexOfFirst{it.id==cashierSelection}.coerceAtLeast(0))
                setBackgroundColor(surface)
            }
            body.addView(cashierSpinner)
            val initial=field("Efectivo inicial C$","",true)
            body.addView(info("Fondo inicial: cuente el dinero físico en córdobas. Escriba 0 si no hay efectivo."))
            body.addView(initial)
            addButton(body,"Abrir caja"){
                try{
                    require(initial.text.isNotBlank()){"Indique el fondo inicial, incluso si es cero"}
                    val cashier=cashiers[cashierSpinner.selectedItemPosition]
                    ops.startCash(cents(initial.text.toString()),cashier.name,cashier.id)
                    cashierSelection=null
                    if(checkoutAfterOpening){checkoutAfterOpening=false;tab="Venta"}
                    render();toast("Caja abierta")
                }
                catch(e:Exception){toast(e.message?:"Fondo inválido")}
            }
            return
        }
        checkoutAfterOpening=false
        body.addView(info("Responsable de apertura: "+open.operator))
        addButton(body,"Ir a venta"){tab="Venta";render()}
        addButton(body,"Historial de aperturas y cierres"){tab="Turnos";render()}
        body.addView(stat("Efectivo esperado en el cajón",money(open.expected)))
        body.addView(info("Turno abierto: "+open.opened+" · fondo "+money(open.opening)))
        addCashMovementControls()
        body.addView(title("Movimientos del turno",18f))
        val movements=ops.cashMoves()
        if(movements.isEmpty())body.addView(info("Sin movimientos registrados."))
        movements.forEach{move->
            body.addView(info(move.date+" · "+move.kind+" · "+money(move.amount)+" · "+move.note))
        }
        addButton(body,"Arqueo y cierre"){tab="Cierre";render()}
    }
    private fun addCashMovementControls(){
        val buttons=row()
        for((label,withdrawal) in listOf("Entrada de efectivo" to false,"Retiro de efectivo" to true)){
            buttons.addView(btn(label){
                val options=if(withdrawal)listOf("Depósito o caja fuerte","Gasto menor","Retiro del propietario","Otro")
                    else listOf("Cambio adicional","Aporte de efectivo","Reintegro de gasto","Otro")
                val panel=column().apply{setPadding(dp(16),dp(8),dp(16),dp(8))}
                val amount=field("Importe C$",numeric=true)
                val reason=Spinner(this).apply{adapter=themedAdapter(options)}
                val note=field("Detalle o referencia (obligatorio)")
                panel.addView(info("Efectivo físico en córdobas · "+label))
                panel.addView(amount);panel.addView(info("Motivo"));panel.addView(reason);panel.addView(note)
                panel.addView(info("Las ventas, devoluciones y pagos registrados por su módulo no deben repetirse aquí."))
                val dialog=dialogBuilder().setTitle(label).setView(panel).setNegativeButton("Cancelar",null)
                    .setPositiveButton("Registrar",null).create()
                dialog.setOnShowListener{
                    dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener{
                        try{
                            require(note.text.isNotBlank()){"Indique el detalle del movimiento"}
                            ops.cashMove(cents(amount.text.toString()),options[reason.selectedItemPosition]+": "+note.text.toString().trim(),withdrawal)
                            dialog.dismiss();render();toast("Movimiento registrado")
                        }catch(e:Exception){toast(e.message?:"Revise el movimiento")}
                    }
                }
                dialog.show()
            },LinearLayout.LayoutParams(0,dp(54),1f).apply{rightMargin=dp(6)})
        }
        body.addView(buttons)
    }
    private fun renderCashMovement(){
        body.addView(title("Movimiento del turno",24f))
        val open=ops.openCash()
        if(open==null){
            body.addView(info("No hay un turno abierto."))
            addButton(body,"Abrir turno"){tab="Caja";render()}
            return
        }
        body.addView(info("Responsable: "+open.operator+" · Apertura: "+open.opened))
        body.addView(stat("Efectivo esperado",money(open.expected)))
        addCashMovementControls()
        body.addView(title("Movimientos del turno",18f))
        ops.cashMoves().forEach{body.addView(info(it.date+" · "+it.kind+" · "+money(it.amount)+" · "+it.note))}
    }
    private fun renderCashClosing(){
        body.addView(title("Cierre y arqueo",24f))
        val open=ops.openCash()
        if(open==null){
            body.addView(info("No hay un turno abierto para cerrar."))
            addButton(body,"Abrir turno"){tab="Caja";render()}
            addButton(body,"Ver historial de turnos"){tab="Turnos";render()}
            return
        }
        body.addView(info("Responsable: "+open.operator+" · Apertura: "+open.opened))
        body.addView(stat("Fondo inicial",money(open.opening)))
        val moves=ops.cashMoves(open.id)
        val received=moves.filter{it.amount>0}.sumOf{it.amount}
        val withdrawn=moves.filter{it.amount<0}.sumOf{-it.amount}
        body.addView(stat("Entradas, incluidas ventas en efectivo",money(received)))
        body.addView(stat("Salidas y retiros",money(withdrawn)))
        body.addView(stat("Efectivo esperado",money(open.expected)))
        body.addView(title("Detalle de movimientos",18f))
        moves.forEach{body.addView(info(it.date+" · "+it.kind+" · "+money(it.amount)+" · "+it.note))}
        val expected=store.expectedDrawer(open)
        body.addView(title("Efectivo físico por moneda",18f))
        body.addView(info("Esperado "+expected))
        val count=field("Total contado C$",numeric=true)
        val dollars=field("Total contado US$","0",true)
        body.addView(count);body.addView(dollars)
        val byPiece=CheckBox(this).apply{text="Contar por denominación";setTextColor(ink)}
        val detail=column().apply{visibility=View.GONE}
        body.addView(byPiece);body.addView(detail)
        fun rows(label:String,values:List<Long>)=values.associateWith{value->
            val group=row()
            group.addView(info(label+BigDecimal.valueOf(value,2).toPlainString()),LinearLayout.LayoutParams(0,-2,1f))
            val input=field("Piezas","",true)
            input.inputType=InputType.TYPE_CLASS_NUMBER
            group.addView(input,LinearLayout.LayoutParams(0,-2,1f));detail.addView(group)
            input
        }
        val local=rows("C$",listOf(100000L,50000,20000,10000,5000,2000,1000,500,100,50,25,10,5,1))
        val foreign=rows("US$",listOf(10000L,5000,2000,1000,500,200,100,50,25,10,5,1))
        byPiece.setOnCheckedChangeListener{_,enabled->
            detail.visibility=if(enabled)View.VISIBLE else View.GONE
            count.isEnabled=!enabled;dollars.isEnabled=!enabled
        }
        val closeNote=field("Observación de diferencia (si corresponde)")
        body.addView(closeNote)
        addButton(body,"Revisar y cerrar turno"){
            try{
                fun read(inputs:Map<Long,EditText>)=inputs.mapValues{it.value.text.toString().ifBlank{"0"}.toLong()}.filterValues{it!=0L}
                val breakdown=StringBuilder()
                val actual=if(byPiece.isChecked){
                    val n=read(local);val u=read(foreign)
                    for((symbol,items) in listOf("C$" to n,"US$" to u))items.forEach{(v,k)->
                        breakdown.append("\n"+symbol+BigDecimal.valueOf(v,2).toPlainString()+" × "+k)
                    }
                    Drawer(countedCents(n),countedCents(u))
                }else{
                    require(count.text.isNotBlank()){"Indique el efectivo contado"}
                    Drawer(cents(count.text.toString()),cents(dollars.text.toString()))
                }
                require(actual.nio>=0 && actual.usd>=0)
                val diff=actual-expected
                if(diff.nio!=0L || diff.usd!=0L)require(closeNote.text.isNotBlank()){"Indique el motivo o escriba pendiente de investigar"}
                val rate=ops.setting("usd_buy","36.50")
                val counted=Math.addExact(open.expected,Math.addExact(diff.nio,convertUsd(diff.usd,rate)))
                val report="Esperado "+expected+"\nContado "+actual+"\nDiferencia "+diff+
                    "\nTasa para diferencia US$ "+rate+breakdown.toString()+"\nObservación: "+closeNote.text.toString().trim()
                dialogBuilder().setTitle("Confirmar cierre").setMessage(report)
                    .setNegativeButton("Cancelar",null).setPositiveButton("Cerrar turno"){_,_->
                        try{ops.closeCash(counted,open,report);tab="Finanzas";render();toast("Turno cerrado")}
                        catch(e:Exception){toast(e.message?:"No se pudo cerrar")}
                    }.show()
            }catch(e:Exception){toast(e.message?:"Revise el efectivo contado")}
        }
    }
    private fun renderCashHistory(){
        body.addView(title("Historial de turnos de caja",24f))
        if(historyCashier!=null)addButton(body,"Mostrar todos los cajeros"){historyCashier=null;render()}
        val sessions=ops.cashHistory().filter{historyCashier==null || it.cashierId==historyCashier}
        if(sessions.isEmpty())body.addView(info("Todavía no hay turnos registrados."))
        sessions.forEach{shift->
            val panel=card()
            panel.addView(title(shift.opened+" · "+if(shift.closed==null)"Abierta" else "Cerrada",16f))
            panel.addView(info("Responsable: "+shift.operator))
            panel.addView(info("Fondo inicial: "+money(shift.opening)+" · esperado: "+money(shift.expected)))
            panel.addView(info("Cierre: "+(shift.closed?:"Pendiente")))
            if(shift.counted!=null){
                val difference=shift.counted-shift.expected
                val status=when{difference==0L->"Cuadrada";difference>0L->"Sobrante · por revisar";else->"Faltante · por revisar"}
                panel.addView(info(status+" · contado "+money(shift.counted)+" · diferencia "+money(difference)))
            }
            if(shift.cashierId==null)panel.addView(info("Turno anterior sin identificador de cajero; no se atribuye automáticamente."))
            val report=ops.setting("count:"+shift.id)
            if(report.isNotBlank())addButton(panel,"Ver arqueo"){
                dialogBuilder().setTitle("Conteo por moneda").setMessage(report).setPositiveButton("Cerrar",null).show()
            }
            addButton(panel,"Ver movimientos"){
                val details=ops.cashMoves(shift.id).joinToString("\n"){move->move.date+" · "+move.kind+" · "+money(move.amount)+" · "+move.note}
                dialogBuilder().setTitle("Movimientos del turno").setMessage(details.ifEmpty{"Sin movimientos registrados"}).setPositiveButton("Cerrar",null).show()
            }
            body.addView(panel)
        }
    }
    private fun signOutSafely(){
        dialogBuilder().setTitle("Cerrar sesión")
            .setMessage("Antes de salir, guarde un respaldo en Google Drive. Los registros locales se conservarán bloqueados para proteger los datos del negocio.")
            .setNegativeButton("Cancelar",null)
            .setPositiveButton("Cerrar sesión"){_,_->
                val options=GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN).requestEmail().build()
                GoogleSignIn.getClient(this,options).signOut().addOnCompleteListener{render()}
            }.show()
    }
    private fun showQuickSettings(){
        dialogBuilder().setTitle("NEXO POS")
            .setItems(arrayOf("Configuración","Cuenta y datos")){_,choice->
                tab=if(choice==0)"Configuración" else "Google"
                render()
            }.show()
    }
    private fun palettePreview()=row().apply{
        swatches.forEachIndexed{i,c->
            addView(TextView(this@MainActivity).apply{
                text="Aa";textSize=18f;gravity=Gravity.CENTER
                contentDescription="Color "+(i+1);setTextColor(Brand.text(c))
                background=GradientDrawable().apply{setColor(c);cornerRadius=dp(10).toFloat()}
            },LinearLayout.LayoutParams(0,dp(48),1f).apply{rightMargin=dp(5)})
        }
    }
    private fun renderSettings(){
        body.addView(title("Configuración del negocio",24f))
        addButton(body,"Mi negocio y categorías"){editingBrand=true;render()}
        if(logoBitmap!=null)addButton(body,"Poner mi logo en la pantalla de inicio"){
            val ok=runCatching{pinBusiness(ops.setting("name","Mi negocio"),logoBitmap!!)}.getOrDefault(false)
            toast(if(ok)"Revisá el acceso directo en tu pantalla de inicio" else "Tu lanzador no permitió fijar el acceso")
        }
        val props=listOf(
            Triple("name","Nombre comercial","La pulpe"),
            Triple("address","Dirección",""),
            Triple("phone","Teléfono",""),
            Triple("tax_id","Identificación fiscal (opcional)",""),
            Triple("currency","Moneda","NIO"),
            Triple("credit_days","Días habituales de crédito","30"),
            Triple("promo","Promoción general en venta directa (%)","0"),
            Triple("loyal","Descuento por fidelidad (%) · se aplica el mayor","0"),
            Triple("loyal_min","Compras previas netas sin fiado (C$)","0"),
            Triple("usd_buy","Compra del dólar (C$ por US$1)","36.50"),
            Triple("usd_sell","Venta del dólar (C$ por US$1)","37.00"))
        val inputs=linkedMapOf<String,EditText>()
        props.forEach{(key,hint,default)->
            body.addView(info(hint))
            val box=field(hint,ops.setting(key,default),key=="credit_days"||key=="usd_buy"||key=="usd_sell")
            inputs[key]=box
            body.addView(box)
        }
        addButton(body,"Guardar configuración"){
            try{
                val data=inputs.mapValues{it.value.text.toString()}
                require(data.getValue("name").trim().isNotEmpty()){"Escriba el nombre comercial"}
                require(data.getValue("credit_days").toIntOrNull() in 0..365){"Días de crédito inválidos"}
                val buy=BigDecimal(data.getValue("usd_buy"))
                val sell=BigDecimal(data.getValue("usd_sell"))
                require(buy>BigDecimal.ZERO && sell>BigDecimal.ZERO && sell>=buy){"Revise las tasas de compra y venta del dólar"}
                require(data.getValue("promo").toInt() in 0..99 && data.getValue("loyal").toInt() in 0..99){"Use porcentajes enteros entre 0 y 99"}
                val threshold=BigDecimal(data.getValue("loyal_min")).movePointRight(2).longValueExact()
                require(threshold>=0 && (threshold>0 || data.getValue("loyal").toInt()==0)){"Indique el mínimo de fidelidad"}
                ops.saveSettings(data);render();savedMoment();toast("Configuración guardada localmente")
            }catch(e:Exception){toast(e.message?:"Datos inválidos")}
        }
        body.addView(title("Sincronización automática",20f))
        body.addView(info("Intervalo mínimo: 5 minutos. Funciona mientras NEXO POS está abierta, con conexión y permisos de Google."))
        val options=listOf("Desactivada","Cada 5 minutos","Cada 10 minutos","Cada 15 minutos","Cada 30 minutos","Cada 60 minutos")
        val intervals=listOf(0,5,10,15,30,60)
        val syncSpinner=Spinner(this).apply{
            adapter=themedAdapter(options)
            setSelection(intervals.indexOf(appearance.getInt("sync_minutes",0)).coerceAtLeast(0))
        }
        body.addView(syncSpinner)
        addButton(body,"Guardar intervalo de sincronización"){
            appearance.edit().putInt("sync_minutes",intervals[syncSpinner.selectedItemPosition]).apply()
            scheduleAutoSync()
            toast("Intervalo guardado")
        }
        body.addView(title("Apariencia y marca",20f))
        addButton(body,"Seleccionar logo del negocio"){
            val intent=Intent(Intent.ACTION_OPEN_DOCUMENT).apply{
                addCategory(Intent.CATEGORY_OPENABLE);type="image/*"
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
            }
            startActivityForResult(intent,160)
        }
        val themeChoices=listOf("Automático (sistema)","Claro","Oscuro")
        val themeValues=listOf("system","light","dark")
        body.addView(info("Tema de la aplicación"))
        val themeSpinner=Spinner(this).apply{
            adapter=ArrayAdapter(this@MainActivity,android.R.layout.simple_spinner_dropdown_item,themeChoices)
            setSelection(themeValues.indexOf(appearance.getString("theme","system")).coerceAtLeast(0))
            onItemSelectedListener=object:android.widget.AdapterView.OnItemSelectedListener{
                override fun onNothingSelected(parent:android.widget.AdapterView<*>?){}
                override fun onItemSelected(parent:android.widget.AdapterView<*>?,view:View?,position:Int,id:Long){
                    val value=themeValues[position]
                    if(value!=appearance.getString("theme","system")){
                        appearance.edit().putString("theme",value).apply();render()
                    }
                }
            }
        }
        body.addView(themeSpinner)
        val autoColor=CheckBox(this).apply{
            text="Usar la paleta del negocio";setTextColor(ink)
            isChecked=appearance.getBoolean("use_logo_colors",false)
            setOnCheckedChangeListener{_,checked->
                appearance.edit().putBoolean("use_logo_colors",checked).apply()
                render()
            }
        }
        body.addView(autoColor)
        body.addView(palettePreview())
        body.addView(CheckBox(this).apply{
            text="Efectos 3D y monedas C$";setTextColor(ink);minHeight=dp(48)
            isChecked=appearance.getBoolean("motion",false)
            setOnCheckedChangeListener{_,on->
                appearance.edit().putBoolean("motion",on).apply()
                if(on)savedMoment()
            }
        })
        addButton(body,"Probar efecto de cobro"){
            if(motion)root.celebrate(Moment.PAID,brandTones[0]) else toast("Activá los efectos y las animaciones del teléfono")
        }
        body.addView(info("Los datos del negocio se incluirán en el respaldo de Google Drive cuando esté conectado."))
        body.addView(info("Contabilidad en córdobas. Seleccione Mixto para recibir dólares y córdobas o combinar efectivo con pagos bancarios."))
    }
    private fun returnDialog(sale:Sale){
        val rows=store.returnLines(sale.id)
        if(rows.isEmpty()){toast("Venta anterior sin equivalencia histórica. Revise manualmente");return}
        val available=rows.filter{it.available>0}
        if(available.isEmpty()){toast("Venta ya devuelta");return}
        val panel=column().apply{setPadding(dp(16),0,dp(16),0)}
        panel.addView(info("Deje en blanco las piezas que conserva el cliente."))
        val fields=available.associateWith{line->
            panel.addView(info(line.label+" · disponible "+measured(line.available)))
            field("Cantidad recibida","",true).also{panel.addView(it)}
        }
        panel.addView(btn("Completar todo"){fields.forEach{(row,input)->input.setText(measured(row.available))}})
        val reason=field("Motivo de la devolución")
        panel.addView(reason)
        val form=dialogBuilder().setTitle("Devolución · "+sale.id.take(8))
            .setView(ScrollView(this).apply{addView(panel)}).setPositiveButton("Revisar",null).setNegativeButton("Cancelar",null).create()
        form.show()
        form.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener{
            try{
                val note=reason.text.toString().trim()
                require(note.length in 3..240){"Ingrese un motivo de 3 a 240 caracteres"}
                val chosen=fields.mapValues{thousandths(it.value.text.toString().ifBlank{"0"})}.filterValues{it>0}
                require(chosen.isNotEmpty()){"Indique la cantidad recibida"}
                val total=chosen.entries.fold(0L){n,item->Math.addExact(n,item.key.portion(item.value))}
                val action=when(sale.method){
                    "Efectivo","Mixto"->"Retirar de caja en córdobas. No se reversan operaciones bancarias"
                    "Fiado"->"Reducir saldo pendiente del cliente"
                    else->"Confirme solo si ya devolvió el dinero por "+sale.method+". NEXO no transfiere fondos"
                }
                val request=java.util.UUID.randomUUID().toString()
                val detail=chosen.entries.joinToString("\n"){it.key.label+" × "+measured(it.value)}
                dialogBuilder().setTitle("Confirmar "+measuredPrice(total))
                    .setMessage(detail+"\n"+action+"\n"+note).setNegativeButton("Volver",null)
                    .setPositiveButton("Registrar"){_,_->
                        try{
                            store.refund(sale.id,request,note,chosen.mapKeys{it.key.id},total)
                            form.dismiss();render();toast("Devolución registrada")
                        }catch(e:Exception){toast(e.message?:"No se registró la devolución")}
                    }.show()
            }catch(e:Exception){toast(e.message?:"Revise las cantidades")}
        }
    }
    private fun renderHistory(){
        body.addView(title("Historial de movimientos"))
        body.addView(title("Compras de mercancía",19f))
        ops.purchases().forEach{p->
            val entry=card()
            entry.addView(title(p.supplier+" · "+money(p.total),16f))
            entry.addView(info(p.date+" · "+p.method))
            entry.addView(btn("Ver productos y factura"){
                dialogBuilder().setTitle("Compra registrada").setMessage(ops.purchaseDetail(p.id)).setPositiveButton("Cerrar",null).show()
            })
            body.addView(entry)
        }
        body.addView(title("Ventas registradas",19f))
        val sales=store.sales()
        body.addView(info("Ventas locales: "+sales.size))
        val log=store.returnLog()
        sales.forEach{s->
            body.addView(title(money(s.total)+" · "+s.method,17f))
            body.addView(info(s.date+" · "+s.customer+" · "+s.id.take(8)))
            addButton(body,"Ver recibo y compartir por WhatsApp"){showReceipt(s.id)}
            log[s.id]?.forEach{body.addView(info("Devuelto · "+it))}
            addButton(body,"Devolver productos"){returnDialog(s)}
        }
    }
    private fun installedSha1():String{
        return try{
            val pm=packageManager
            @Suppress("DEPRECATION")
            val p=if(Build.VERSION.SDK_INT>=28)
                pm.getPackageInfo(packageName,PackageManager.GET_SIGNING_CERTIFICATES)
            else pm.getPackageInfo(packageName,PackageManager.GET_SIGNATURES)
            @Suppress("DEPRECATION")
            val signature=if(Build.VERSION.SDK_INT>=28)p.signingInfo?.apkContentsSigners?.firstOrNull()
                else p.signatures?.firstOrNull()
            val bytes=signature?.toByteArray()?:return "No se pudo leer la firma"
            MessageDigest.getInstance("SHA-1").digest(bytes).joinToString(":"){b->
                "%02X".format(b.toInt() and 0xff)
            }
        }catch(_:Exception){"Firma no disponible"}
    }

    private fun syncGoogleSheets(account:GoogleSignInAccount){
        val panel=column().apply{setPadding(dp(24),dp(18),dp(24),dp(14))}
        panel.addView(ProgressBar(this),LinearLayout.LayoutParams(-1,dp(48)))
        val status=info("Conectando con Google…")
        status.gravity=Gravity.CENTER
        panel.addView(status)
        val dialog=dialogBuilder().setTitle("Sincronización con Google").setView(panel)
            .setNegativeButton("Ocultar",null).create()
        dialog.show()
        val cloud=google
        if(cloud==null){
            dialog.dismiss()
            dialogBuilder().setTitle("Google no disponible")
                .setMessage("No se pudo iniciar la sincronización. Vuelva a abrir la aplicación.")
                .setPositiveButton("Aceptar",null).show()
            return
        }
        cloud.pushToSheets(account,{message->
            runOnUiThread{
                dialog.dismiss()
                dialogBuilder().setTitle(if(message.startsWith("Guardado"))"Respaldo completado" else "Resultado de la sincronización")
                    .setMessage(message).setPositiveButton("Aceptar",null).show()
            }
        },{step->runOnUiThread{status.text=step}})
    }
    private fun renderCloud(){
        if(showcase){body.addView(info("Google y Drive están desconectados en la demostración."));return}
        body.addView(title("Cuenta y datos",25f))
        val account=GoogleSignIn.getLastSignedInAccount(this)
        body.addView(TextView(this).apply{
            text=account?.email ?: "No conectada. Puede usar esta versión local para probar el punto de venta."
            textSize=16f;setTextColor(if(account==null)muted else if(lightTheme())0xff08754d.toInt() else 0xffa3edb7.toInt())
            setPadding(0,dp(6),0,dp(8))
        })
        val sha=installedSha1()

        addButton(body,"☁  Hacer copia de seguridad en Google Sheets"){
            val signed=GoogleSignIn.getLastSignedInAccount(this)
            if(signed==null){toast("Primero entre con Google");return@addButton}
            val scopes=arrayOf(Scope(GoogleCloud.DRIVE_SCOPE))
            if(!GoogleSignIn.hasPermissions(signed,*scopes)){
                GoogleSignIn.requestPermissions(this,121,signed,*scopes)
            }else{
                syncGoogleSheets(signed)
            }
        }
        addButton(body,"↺  Recuperar copia de seguridad"){
            val signed=GoogleSignIn.getLastSignedInAccount(this)
            if(signed==null){toast("Primero entre con Google");return@addButton}
            val scope=Scope(GoogleCloud.DRIVE_SCOPE)
            if(!GoogleSignIn.hasPermissions(signed,scope)){
                GoogleSignIn.requestPermissions(this,122,signed,scope)
                return@addButton
            }
            dialogBuilder().setTitle("Restaurar datos desde Google")
                .setMessage("Se sustituirán TODOS los productos, ventas, clientes, fiados y abonos del teléfono por la última copia completa de NEXO POS en Drive. Este cambio no se puede deshacer. ¿Desea continuar?")
                .setNegativeButton("Cancelar",null)
                .setPositiveButton("Restaurar"){_,_->
                    toast("Recuperando la copia de Google Drive...")
                    google?.restoreFromDrive(signed){ok,message->
                        runOnUiThread{
                            if(ok){cart.clear();chosenCustomer=null;render()}
                            toast(message)
                        }
                    }
                }.show()
        }
        val copySha=TextView(this).apply{
            text="Copiar dato SHA-1";textSize=12f;setTextColor(0xff1976d2.toInt())
            setPadding(dp(8),dp(20),dp(8),dp(16))
            setOnClickListener{
                (getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager)
                    .setPrimaryClip(ClipData.newPlainText("SHA-1 NEXO POS",sha))
                toast("SHA-1 copiado")
            }
        }
        body.addView(copySha)
        val logout=btn("Cerrar sesión"){signOutSafely()}
        logout.setTextColor(Color.WHITE)
        logout.background=GradientDrawable().apply{setColor(0xffc62828.toInt());cornerRadius=dp(14).toFloat()}
        body.addView(logout,LinearLayout.LayoutParams(-1,dp(48)))
        body.addView(info("Google Sheets: productos, ventas, detalle de ventas, clientes, proveedores y abonos."))
        body.addView(info("Google Calendar: desde Clientes puede preparar recordatorios de cobros, confirmándolos en su calendario."))
        body.addView(info("El teléfono conserva sus datos sin conexión. Sincronizar crea una copia JSON restaurable en Drive y actualiza la hoja de cálculo."))
        body.addView(info("IMPORTANTE: esta primera versión es experimental. No cargue ventas reales sin antes probar la recuperación desde la nube y la impresión."))
    }
    private fun openScanner(){
        val saved=org.json.JSONObject()
        cart.forEach{(id,qty)->saved.put(id,qty)}
        startActivityForResult(Intent(this,ContinuousScanActivity::class.java).putExtra("cart",saved.toString()),140)
    }
    private fun createPdf(){
        val products=store.products()
        if(products.isEmpty()){toast("Registre productos primero");return}
        val box=column().apply{setPadding(dp(14),dp(6),dp(14),0)}
        box.addView(info("Para CODE 128 use una o dos columnas y hasta seis filas."))
        val cols=field("Columnas (1 a 4)",pdfOptions.columns.toString(),true)
        val rows=field("Filas (1 a 10)",pdfOptions.rows.toString(),true)
        val copies=field("Copias por producto (1 a 50)",pdfOptions.copies.toString(),true)
        val margin=field("Margen en milímetros",pdfOptions.marginMm.toString(),true)
        val gap=field("Separación en milímetros",pdfOptions.gapMm.toString(),true)
        listOf(
            "Columnas" to cols,"Filas" to rows,"Copias por producto" to copies,
            "Margen (mm)" to margin,"Separación (mm)" to gap
        ).forEach{(label,input)->
            val container=column()
            val caption=TextView(this).apply{
                text=label;textSize=13f;typeface=Typeface.DEFAULT_BOLD
                setTextColor(if(lightTheme())0xff303b38.toInt() else Color.WHITE)
                setPadding(dp(3),dp(8),0,dp(4))
            }
            container.addView(caption)
            container.addView(input)
            box.addView(container)
        }

        val photos=CheckBox(this).apply{text="Incluir fotografía si existe";isChecked=pdfOptions.showPhoto;setTextColor(if(lightTheme())ink else Color.WHITE);buttonTintList=android.content.res.ColorStateList.valueOf(if(lightTheme())0xff087e69.toInt() else 0xff85e6c8.toInt())}
        val business=CheckBox(this).apply{text="Mostrar nombre del negocio";isChecked=pdfOptions.showBusiness;setTextColor(if(lightTheme())ink else Color.WHITE);buttonTintList=android.content.res.ColorStateList.valueOf(if(lightTheme())0xff087e69.toInt() else 0xff85e6c8.toInt())}
        val linear=CheckBox(this).apply{
            text="CODE 128 interno (sin foto)"
            isChecked=pdfOptions.linear
            setTextColor(if(lightTheme())ink else Color.WHITE)
            setOnCheckedChangeListener{_,checked->photos.isEnabled=!checked}
        }
        photos.isEnabled=!linear.isChecked
        box.addView(linear)
        box.addView(photos);box.addView(business)
        box.addView(title("Seleccionar productos",16f))
        val checkboxes=products.map{p->
            CheckBox(this).apply{text=p.name+" · "+money(p.price);isChecked=true;setTextColor(if(lightTheme())ink else Color.WHITE);buttonTintList=android.content.res.ColorStateList.valueOf(if(lightTheme())0xff087e69.toInt() else 0xff85e6c8.toInt())}
                .also{box.addView(it)}
        }
        val scroll=ScrollView(this).apply{addView(box)}
        val dialog=dialogBuilder().setTitle("Etiquetas · hoja carta")
            .setView(scroll).setNegativeButton("Cancelar",null)
            .setPositiveButton("Generar PDF",null).create()
        dialog.setOnShowListener{
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener{
                try{
                    pdfProducts=products.filterIndexed{index,_->checkboxes[index].isChecked}
                    require(pdfProducts.isNotEmpty()){"Seleccione al menos un producto"}
                    pdfOptions=LabelPdf.Layout(
                        cols.text.toString().toInt(),rows.text.toString().toInt(),
                        copies.text.toString().toInt(),
                        margin.text.toString().replace(",",".").toFloat(),
                        gap.text.toString().replace(",",".").toFloat(),
                        photos.isChecked,business.isChecked,linear.isChecked).validated()
                    pendingPdf=true
                    val intent=Intent(Intent.ACTION_CREATE_DOCUMENT).apply{
                        addCategory(Intent.CATEGORY_OPENABLE);type="application/pdf"
                        putExtra(Intent.EXTRA_TITLE,"nexo-etiquetas-carta.pdf")
                    }
                    dialog.dismiss()
                    startActivityForResult(intent,130)
                }catch(e:Exception){toast(e.message?:"Revise la configuración de etiquetas")}
            }
        }
        dialog.show()
    }
    @Deprecated("Legacy activity-result bridge for the experimental APK")
    override fun onActivityResult(requestCode:Int,resultCode:Int,data:Intent?){
        super.onActivityResult(requestCode,resultCode,data)
        if(requestCode==110 || requestCode==111){
            val callback=photoChanged
            photoChanged=null
            if(resultCode!=RESULT_OK || callback==null)return
            try{
                if(requestCode==110){
                    val uri=data?.data?:throw IllegalArgumentException("Imagen no disponible")
                    try{contentResolver.takePersistableUriPermission(uri,Intent.FLAG_GRANT_READ_URI_PERMISSION)}catch(_:Exception){}
                    callback(uri.toString())
                }else{
                    val bitmap=data?.extras?.get("data") as? android.graphics.Bitmap
                        ?:throw IllegalArgumentException("La cámara no devolvió una imagen")
                    val folder=java.io.File(filesDir,"product_photos").apply{mkdirs()}
                    val file=java.io.File(folder,UUID.randomUUID().toString()+".jpg")
                    file.outputStream().use{check(bitmap.compress(android.graphics.Bitmap.CompressFormat.JPEG,90,it))}
                    callback(Uri.fromFile(file).toString())
                }
                toast("Fotografía seleccionada")
            }catch(e:Exception){toast(e.message?:"No se pudo recuperar la fotografía")}
            return
        }
        if(requestCode==160){
            if(resultCode==RESULT_OK && data?.data!=null){
                val uri=data.data!!
                try{
                    loadLogo(uri)
                    val file=java.io.File(filesDir,"marca.png")
                    file.outputStream().use{check(logoBitmap!!.compress(android.graphics.Bitmap.CompressFormat.PNG,100,it))}
                    appearance.edit().putString("logo_uri",Uri.fromFile(file).toString()).putBoolean("use_logo_colors",true).apply()
                    toast("Logo y paleta guardados")
                    render()
                }catch(e:Exception){toast("No se pudo cargar el logo: "+e.message)}
            }
            return
        }
        if(requestCode==140){
            if(resultCode==RESULT_OK){
                try{
                    val json=org.json.JSONObject(data?.getStringExtra("cart")?:"{}")
                    cart.clear()
                    val iterator=json.keys()
                    while(iterator.hasNext()){
                        val id=iterator.next()
                        val qty=json.optLong(id,0L)
                        if(qty>0)cart[id]=qty
                    }
                }catch(e:Exception){toast("No se pudo recuperar el carrito del escáner")}
                rememberCart()
                tab="Venta";render()
            }
            return
        }
        if(requestCode==130){
            pendingPdf=false
            if(resultCode==RESULT_OK && data?.data!=null){
                try{
                    contentResolver.openOutputStream(data.data!!)?.use{stream->
                        LabelPdf.export(this,pdfProducts,stream,pdfOptions,ops.setting("name","La pulpe"))
                    }
                    toast("Etiquetas guardadas en PDF")
                }catch(e:Exception){toast("Error al exportar etiquetas: "+e.message)}
            }
            return
        }
        if(requestCode==120){
            try{
                val account=GoogleSignIn.getSignedInAccountFromIntent(data).getResult(ApiException::class.java)
                val email=account.email?:error("Google no devolvió el correo")
                val prefs=getSharedPreferences("nexo_google",Context.MODE_PRIVATE)
                val prior=prefs.getString("owner_email",null)
                if(prior!=null&&prior!=email){
                    val opts=GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                        .requestEmail().build()
                    GoogleSignIn.getClient(this,opts).signOut()
                    dialogBuilder().setTitle("Cuenta distinta")
                        .setMessage("Este negocio pertenece a "+prior+
                            ". La sesión no se vinculó a la nueva cuenta para evitar mezclar inventarios. Utilice la cuenta original.")
                        .setPositiveButton("Entendido",null).show()
                }else{
                    prefs.edit().putString("owner_email",email).apply()
                    toast("Google conectado: "+email)
                    offerCloudRestore()
                }
                render()
            }catch(e:ApiException){
                val code=e.statusCode
                val note=if(code==10)"Google rechazó esta aplicación (DEVELOPER_ERROR). Registre un cliente OAuth de tipo Android con el paquete "+packageName+" y SHA-1 "+installedSha1()+"."
                    else "Código "+code+". Verifique internet, Google Play Services y la autorización de la cuenta."
                dialogBuilder().setTitle("No se pudo iniciar sesión con Google")
                    .setMessage(note).setPositiveButton("Entendido",null).show()
            }catch(e:Exception){
                dialogBuilder().setTitle("Error de Google").setMessage(e.message?:"No se pudo iniciar sesión")
                    .setPositiveButton("Aceptar",null).show()
            }
            return
        }
        if(requestCode==121){
            if(resultCode==RESULT_OK){
                GoogleSignIn.getLastSignedInAccount(this)?.let{signed->
                    syncGoogleSheets(signed)
                }
            }else toast("No se autorizó el acceso a Drive")
            return
        }
        if(requestCode==122){
            if(resultCode==RESULT_OK)toast("Permiso concedido. Pulse Recuperar copia nuevamente para confirmar.")
            else toast("No se autorizó el acceso a Drive")
            return
        }
        val scan=IntentIntegrator.parseActivityResult(requestCode,resultCode,data)
        if(scan!=null && scan.contents!=null){
            val p=store.findCode(scan.contents)
            if(p==null)toast("No existe un producto con este QR") else cartAdd(p)
            tab="Venta";render()
        }
    }
    @Deprecated("Android back navigation")
    override fun onBackPressed(){
        if(editingBrand){editingBrand=false;render();return}
        if(tab=="Cajeros" && cashierFromOpening){cashierFromOpening=false;tab="Caja";render();return}
        if(tab=="Caja" && checkoutAfterOpening){checkoutAfterOpening=false;tab="Venta";render();return}
        if(tab=="Turnos" && historyCashier!=null){historyCashier=null;tab="Cajeros";render();return}
        val target=when(tab){
            "Compra","Movimiento"->"Inicio"
            "Cierre","Caja","Turnos","Cobrar","Pagar"->"Finanzas"
            "Apartados","Clientes","Proveedores","Historial","Google","Configuración"->"Más"
            "Venta","Inventario","Finanzas","Más"->"Inicio"
            else->null
        }
        if(target!=null){tab=target;render()}else super.onBackPressed()
    }

}
