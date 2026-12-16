package com.nexopos.free

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

data class Product(val id:String,val name:String,val category:String,val barcode:String,val cost:Long,val price:Long,val qty:Long,val photo:String,val mode:Measures=Measures(),val scannedPack:Boolean=false,val variant:Variant=Variant())
data class CashierProfile(val id:String,val name:String,val phone:String,val document:String,val address:String,val notes:String)
data class Party(val id:String,val type:String,val name:String,val phone:String,val balance:Long)
data class Sale(val id:String,val date:String,val customer:String,val method:String,val total:Long)

data class ReceiptLine(val name:String,val quantity:Long,val unitPrice:Long)
data class ReceiptDetails(val sale:Sale,val lines:List<ReceiptLine>,val phone:String,val currency:String,val received:Long,val rate:String,val receivedNio:Long,val changeNio:Long)

class Store(context:Context):SQLiteOpenHelper(context,"nexo_local.db",null,10){
    override fun onCreate(db:SQLiteDatabase){
        db.execSQL("CREATE TABLE products(id TEXT PRIMARY KEY,name TEXT NOT NULL,category TEXT NOT NULL,barcode TEXT NOT NULL,cost INTEGER NOT NULL,price INTEGER NOT NULL,qty INTEGER NOT NULL CHECK(qty>=0),photo TEXT NOT NULL,updated TEXT NOT NULL)")
        db.execSQL("CREATE TABLE parties(id TEXT PRIMARY KEY,type TEXT NOT NULL,name TEXT NOT NULL,phone TEXT NOT NULL,balance INTEGER NOT NULL DEFAULT 0)")
        db.execSQL("CREATE TABLE sales(id TEXT PRIMARY KEY,date TEXT NOT NULL,party_id TEXT,customer TEXT NOT NULL,method TEXT NOT NULL,total INTEGER NOT NULL)")
        db.execSQL("CREATE TABLE lines(id TEXT PRIMARY KEY,sale_id TEXT NOT NULL,product_id TEXT NOT NULL,name TEXT NOT NULL,qty INTEGER NOT NULL,price INTEGER NOT NULL)")
        db.execSQL("CREATE TABLE payments(id TEXT PRIMARY KEY,date TEXT NOT NULL,party_id TEXT NOT NULL,amount INTEGER NOT NULL)")
        // Initial tables were kept compatible with version 1; add accounting extensions.
        db.execSQL("ALTER TABLE lines ADD COLUMN cost INTEGER NOT NULL DEFAULT 0")
        createExtraSchema(db)
        createCurrencySchema(db)
        createCashierSchema(db)
        createPrivateCashierSchema(db)
        createReturnSchema(db)
        createHolds(db)
        createMixed(db)
    }
    override fun onUpgrade(db:SQLiteDatabase,oldVersion:Int,newVersion:Int){
        if(oldVersion<10)createPrivateCashierSchema(db)
        if(oldVersion<9)createMixed(db)
        if(oldVersion<8)createHolds(db)
        if(oldVersion<7)createReturnSchema(db)
        if(oldVersion<2){
            db.execSQL("ALTER TABLE lines ADD COLUMN cost INTEGER NOT NULL DEFAULT 0")
            createExtraSchema(db)
        }
        if(oldVersion<3)db.execSQL("ALTER TABLE cash_sessions ADD COLUMN operator TEXT NOT NULL DEFAULT 'No registrado'")
        if(oldVersion<4)createCurrencySchema(db)
        if(oldVersion<5)createCashierSchema(db)
        if(oldVersion<6)for(table in listOf("products","lines","purchase_lines")){
            db.rawQuery("SELECT 1 FROM "+table+" WHERE typeof(qty) != 'integer' OR qty<0 OR qty>9223372036854775 LIMIT 1",null).use{
                require(!it.moveToFirst()){"Cantidad anterior inválida"}
            }
            db.execSQL("UPDATE "+table+" SET qty=qty*1000")
        }
    }
    private fun createReturnSchema(db:SQLiteDatabase){
        db.execSQL("CREATE TABLE line_units(line_id TEXT PRIMARY KEY,unit TEXT NOT NULL,factor INTEGER NOT NULL CHECK(factor>0),step INTEGER NOT NULL CHECK(step IN (1,10,100,1000)))")
        db.execSQL("CREATE TABLE refunds(request TEXT NOT NULL,line_id TEXT NOT NULL,date TEXT NOT NULL,qty INTEGER NOT NULL CHECK(qty>0),amount INTEGER NOT NULL CHECK(amount>=0),cost INTEGER NOT NULL CHECK(cost>=0),reason TEXT NOT NULL,operator TEXT NOT NULL,PRIMARY KEY(request,line_id))")
        db.execSQL("CREATE INDEX refund_line ON refunds(line_id)")
    }
    private fun createCashierSchema(db:SQLiteDatabase){
        db.execSQL("CREATE TABLE IF NOT EXISTS cashiers(id TEXT PRIMARY KEY,name TEXT NOT NULL,phone TEXT NOT NULL DEFAULT '',active INTEGER NOT NULL DEFAULT 1)")
    }
    @Synchronized fun cashiers():List<Pair<String,String>>{
        val result=mutableListOf<Pair<String,String>>()
        readableDatabase.rawQuery("SELECT id,name FROM cashiers WHERE active=1 ORDER BY name COLLATE NOCASE",null).use{c->
            while(c.moveToNext())result.add(c.getString(0) to c.getString(1))
        }
        return result
    }
    // Private fields are local only until encrypted backup and access control are ready.
    private fun createPrivateCashierSchema(db:SQLiteDatabase){
        db.execSQL("CREATE TABLE IF NOT EXISTS cashier_private(cashier_id TEXT PRIMARY KEY,document TEXT NOT NULL,address TEXT NOT NULL,notes TEXT NOT NULL)")
    }
    @Synchronized fun cashierProfiles():List<CashierProfile>{
        val result=mutableListOf<CashierProfile>()
        readableDatabase.rawQuery("SELECT c.id,c.name,c.phone,COALESCE(p.document,''),COALESCE(p.address,''),COALESCE(p.notes,'') FROM cashiers c LEFT JOIN cashier_private p ON p.cashier_id=c.id WHERE c.active=1 ORDER BY c.name COLLATE NOCASE,c.id",null).use{c->
            while(c.moveToNext())result.add(CashierProfile(c.getString(0),c.getString(1),c.getString(2),c.getString(3),c.getString(4),c.getString(5)))
        }
        return result
    }
    @Synchronized fun addCashier(name:String,phone:String,document:String="",address:String="",notes:String=""):String{
        require(name.trim().length in 2..120){"Ingrese el nombre del cajero"}
        require(phone.length<=40 && document.length<=40 && address.length<=300 && notes.length<=500){"Revise la longitud de los datos"}
        val id=UUID.randomUUID().toString()
        val db=writableDatabase
        db.beginTransaction()
        try{
            db.execSQL("INSERT INTO cashiers(id,name,phone) VALUES(?,?,?)",arrayOf(id,name.trim(),phone.trim()))
            db.execSQL("INSERT INTO cashier_private VALUES(?,?,?,?)",arrayOf(id,document.trim(),address.trim(),notes.trim()))
            db.setTransactionSuccessful()
        }finally{db.endTransaction()}
        return id
    }
    private fun createCurrencySchema(db:SQLiteDatabase){
        db.execSQL("CREATE TABLE IF NOT EXISTS sale_currency(id TEXT PRIMARY KEY,sale_id TEXT NOT NULL UNIQUE,currency TEXT NOT NULL,received INTEGER NOT NULL,rate TEXT NOT NULL,received_nio INTEGER NOT NULL,change_nio INTEGER NOT NULL)")
    }
    private fun createExtraSchema(db:SQLiteDatabase){
        db.execSQL("CREATE TABLE IF NOT EXISTS purchases(id TEXT PRIMARY KEY,date TEXT NOT NULL,supplier_id TEXT,supplier_name TEXT NOT NULL,invoice TEXT NOT NULL,freight INTEGER NOT NULL,method TEXT NOT NULL,total INTEGER NOT NULL)")
        db.execSQL("CREATE TABLE IF NOT EXISTS purchase_lines(id TEXT PRIMARY KEY,purchase_id TEXT NOT NULL,product_id TEXT NOT NULL,name TEXT NOT NULL,qty INTEGER NOT NULL,cost INTEGER NOT NULL)")
        db.execSQL("CREATE TABLE IF NOT EXISTS product_suppliers(product_id TEXT NOT NULL,supplier_id TEXT NOT NULL,last_cost INTEGER NOT NULL,updated TEXT NOT NULL,PRIMARY KEY(product_id,supplier_id))")
        db.execSQL("CREATE TABLE IF NOT EXISTS cash_sessions(id TEXT PRIMARY KEY,opened TEXT NOT NULL,opening INTEGER NOT NULL,closed TEXT,counted INTEGER,expected INTEGER,operator TEXT NOT NULL DEFAULT 'No registrado')")
        db.execSQL("CREATE TABLE IF NOT EXISTS cash_movements(id TEXT PRIMARY KEY,session_id TEXT NOT NULL,date TEXT NOT NULL,kind TEXT NOT NULL,amount INTEGER NOT NULL,note TEXT NOT NULL,reference TEXT NOT NULL)")
        db.execSQL("CREATE TABLE IF NOT EXISTS business_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL)")
        db.execSQL("CREATE TABLE IF NOT EXISTS supplier_payments(id TEXT PRIMARY KEY,date TEXT NOT NULL,party_id TEXT NOT NULL,amount INTEGER NOT NULL)")
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_purchases_date ON purchases(date)")
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_cash_movements ON cash_movements(session_id)")
    }
    private fun date()=SimpleDateFormat("yyyy-MM-dd HH:mm:ss",Locale.US).format(Date())
    @Synchronized fun products():List<Product>{
        val rows=mutableListOf<Product>()
        readableDatabase.rawQuery("SELECT id,name,category,barcode,cost,price,qty,photo,(SELECT value FROM business_settings WHERE key='measure:'||products.id),(SELECT value FROM business_settings WHERE key='variant:'||products.id) FROM products ORDER BY name COLLATE NOCASE",null).use { c ->
            while(c.moveToNext()) rows.add(Product(c.getString(0),c.getString(1),c.getString(2),c.getString(3),c.getLong(4),c.getLong(5),c.getLong(6),c.getString(7),Measures.read(c.getString(8)),variant=Variant.read(c.getString(9))))
        }
        return rows
    }
    @Synchronized fun findCode(raw:String):Product? {
        val code=raw.trim()
        if(code.isBlank())return null
        val all=products()
        val packs=all.filter{it.mode.code==code}
        if(packs.isNotEmpty())return packs.singleOrNull()?.takeIf{all.none{v->v.barcode==code||v.id==code} && !code.startsWith("nexo:p:") && InternalCode.decode(code)==null}?.copy(scannedPack=true)
        val internal=InternalCode.decode(code)
        if(internal!=null) {
            return all.filter{it.id.equals(internal,true) || it.barcode==code}
                .singleOrNull()?.takeIf{it.id.equals(internal,true)}
        }
        val id=code.removePrefix("nexo:p:")
        return all.singleOrNull { it.id==id || (it.barcode.isNotBlank() && it.barcode==code) }
    }
    @Synchronized fun saveProduct(p:Product){
        require(p.name.trim().length>=2){"Escriba el nombre"}
        require(p.cost>=0 && p.price>=0 && p.qty>=0){"Precio o cantidad inválidos"}
        val v=ContentValues().apply{
            put("id",p.id);put("name",p.name.trim());put("category",p.category.trim())
            put("barcode",p.barcode.trim());put("cost",p.cost);put("price",p.price)
            put("qty",p.qty);put("photo",p.photo);put("updated",date())
        }
        p.variant.checked()
        val prior=products().firstOrNull{it.id==p.id}
        if(prior!=null && (prior.variant!=p.variant || prior.mode.unit!=p.mode.unit)){
            readableDatabase.rawQuery("SELECT 1 FROM lines WHERE product_id=? UNION ALL SELECT 1 FROM hold_items WHERE product=? LIMIT 1",arrayOf(p.id,p.id)).use{
                require(!it.moveToFirst()){"Hay historial de esta variante. Cree otra ficha para cambiar lote, unidad o atributos"}
            }
        }
        p.mode.checked()
        val packCode=p.mode.code
        if(packCode.isNotEmpty()){
            require(packCode!=p.barcode.trim() && !packCode.startsWith("nexo:p:") && InternalCode.decode(packCode)==null && packCode!=p.id){"Código de presentación reservado o repetido"}
        }
        require(products().none{other->other.id!=p.id && (
            packCode.isNotEmpty() && packCode in listOf(other.mode.code,other.barcode,other.id) ||
            p.barcode.isNotBlank() && p.barcode.trim() in listOf(other.mode.code,other.barcode,other.id))
        }){"Código asignado a otro producto"}
        require(p.qty%stepFor(p.mode.digits)==0L){"Revise los decimales del inventario"}
        val db=writableDatabase
        db.beginTransaction()
        try{
            db.execSQL("INSERT OR REPLACE INTO business_settings VALUES(?,?)",arrayOf("variant:"+p.id,p.variant.json()))
            check(db.insertWithOnConflict("products",null,v,SQLiteDatabase.CONFLICT_REPLACE)!=-1L)
            db.execSQL("INSERT OR REPLACE INTO business_settings(key,value) VALUES(?,?)",arrayOf("measure:"+p.id,p.mode.json()))
            db.setTransactionSuccessful()
        }finally{db.endTransaction()}
    }
    @Synchronized fun parties(type:String):List<Party>{
        val rows=mutableListOf<Party>()
        readableDatabase.rawQuery("SELECT id,type,name,phone,balance FROM parties WHERE type=? ORDER BY name COLLATE NOCASE",arrayOf(type)).use { c ->
            while(c.moveToNext()) rows.add(Party(c.getString(0),c.getString(1),c.getString(2),c.getString(3),c.getLong(4)))
        }
        return rows
    }
    @Synchronized fun saveParty(type:String,name:String,phone:String):String{
        require(type=="cliente" || type=="proveedor")
        require(name.isNotBlank()){"Escriba el nombre"}
        val id=UUID.randomUUID().toString()
        writableDatabase.execSQL("INSERT INTO parties(id,type,name,phone,balance) VALUES(?,?,?,?,0)",arrayOf(id,type,name.trim(),phone.trim()))
        return id
    }
    @Synchronized fun sales():List<Sale>{
        val rows=mutableListOf<Sale>()
        readableDatabase.rawQuery("SELECT id,date,customer,method,total FROM sales ORDER BY date DESC",null).use { c ->
            while(c.moveToNext()) rows.add(Sale(c.getString(0),c.getString(1),c.getString(2),c.getString(3),c.getLong(4)))
        }
        return rows
    }
    fun receipt(saleId:String):ReceiptDetails?{
        val db=readableDatabase
        val sale=db.rawQuery("SELECT s.id,s.date,s.customer,s.method,s.total,COALESCE(p.phone,'') FROM sales s LEFT JOIN parties p ON p.id=s.party_id WHERE s.id=?",arrayOf(saleId)).use{c->
            if(c.moveToFirst())Pair(Sale(c.getString(0),c.getString(1),c.getString(2),c.getString(3),c.getLong(4)),c.getString(5)) else null
        }?:return null
        val lines=mutableListOf<ReceiptLine>()
        db.rawQuery("SELECT name,qty,price FROM lines WHERE sale_id=? ORDER BY rowid",arrayOf(saleId)).use{c->
            while(c.moveToNext())lines.add(ReceiptLine(c.getString(0),c.getLong(1),c.getLong(2)))
        }
        val payment=db.rawQuery("SELECT currency,received,rate,received_nio,change_nio FROM sale_currency WHERE sale_id=?",arrayOf(saleId)).use{c->
            if(c.moveToFirst())listOf(c.getString(0),c.getLong(1).toString(),c.getString(2),c.getLong(3).toString(),c.getLong(4).toString()) else null
        }
        return ReceiptDetails(sale.first,lines,sale.second,payment?.get(0)?:"NIO",
            payment?.get(1)?.toLongOrNull()?:0L,payment?.get(2)?:"1",
            payment?.get(3)?.toLongOrNull()?:0L,payment?.get(4)?.toLongOrNull()?:0L)
    }
    /** Stock and sale commit atomically; no duplicate lines for repeated scans. */
    @Synchronized fun charge(cart:Map<String,Long>,partyId:String?,method:String,currency:String="NIO",received:Long=0L,rate:String="1",receivedNio:Long=0L,changeNio:Long=0L,split:Mixed?=null,quotedDiscount:Int=0,quotedTotal:Long?=null):Sale{
        require(cart.isNotEmpty()){"El carrito está vacío"}
        require(method in listOf("Efectivo","Transferencia","Tarjeta","Fiado","Mixto") && (method=="Mixto")==(split!=null))
        require(readableDatabase.rawQuery("SELECT id FROM cash_sessions WHERE closed IS NULL LIMIT 1",null).use{it.moveToFirst()}){"Debe abrir un turno de caja antes de vender"}
        val db=writableDatabase
        db.beginTransaction()
        try{
            val percent=discountFor(partyId)
            require(percent==quotedDiscount){"Cambió la promoción. Vuelva a revisar el cobro"}
            val catalog=products().associateBy{it.id}
            val used=mutableMapOf<String,Long>()
            var total=0L
            for((key,q) in cart){
                val p=catalog[pieceId(key)]?:error("Producto no encontrado")
                p.ensureFresh()
                val sum=Math.addExact(used[p.id]?:0L,p.base(key,q))
                require(sum<=p.qty){"Existencias insuficientes: "+p.name}
                used[p.id]=sum
                total=Math.addExact(total,extended(discounted(p.linePrice(key),percent),q))
            }
            require(quotedTotal==null || quotedTotal==total){"Cambió el total. Revise el carrito"}
            val customer=partyId?.let{id->parties("cliente").firstOrNull{it.id==id}}
            if(method=="Fiado")require(customer!=null){"Seleccione un cliente para el fiado"}
            val id=UUID.randomUUID().toString()
            val at=date()
            db.execSQL("INSERT INTO sales(id,date,party_id,customer,method,total) VALUES(?,?,?,?,?,?)",
                arrayOf(id,at,customer?.id,customer?.name ?: "Consumidor final",method,total))
            for((key,qty) in cart){
                val p=catalog.getValue(pieceId(key))
                val consumed=p.base(key,qty)
                val st=db.compileStatement("UPDATE products SET qty=qty-?,updated=? WHERE id=? AND qty>=?")
                st.bindLong(1,consumed);st.bindString(2,at);st.bindString(3,p.id);st.bindLong(4,consumed)
                check(st.executeUpdateDelete()==1){"No hay suficientes existencias"}
                val lineId=UUID.randomUUID().toString()
                db.execSQL("INSERT INTO lines(id,sale_id,product_id,name,qty,price,cost) VALUES(?,?,?,?,?,?,?)",
                    arrayOf(lineId,id,p.id,p.label()+" · "+p.lineUnit(key)+(if(percent>0)" (-"+percent+"%)" else ""),qty,discounted(p.linePrice(key),percent),if(packed(key))extended(p.cost,p.mode.size) else p.cost))
                db.execSQL("INSERT INTO line_units VALUES(?,?,?,?)",arrayOf(lineId,p.mode.unit,
                    if(packed(key))p.mode.size else 1000L,if(packed(key))1000L else stepFor(p.mode.digits)))
            }
            if(split!=null){
                split.change(total)
                db.execSQL("INSERT INTO mixed VALUES(?,?,?,?,?,?,?,?)",arrayOf(id,split.nio,split.usd,split.card,split.transfer,split.changeUsd,split.buy,split.sell))
                cashMovementInTransaction(db,"VENTA",total-split.card-split.transfer,"Pago mixto",id)
            }
            if(method=="Efectivo"){
                require(currency in listOf("NIO","USD")){"Moneda inválida"}
                require(received>=0 && receivedNio>=total && changeNio==receivedNio-total){"Importe o cambio inválido"}
                db.execSQL("INSERT INTO sale_currency(id,sale_id,currency,received,rate,received_nio,change_nio) VALUES(?,?,?,?,?,?,?)",
                    arrayOf(UUID.randomUUID().toString(),id,currency,received,rate,receivedNio,changeNio))
            }
            if(method=="Fiado")db.execSQL("UPDATE parties SET balance=balance+? WHERE id=?",arrayOf(total,customer!!.id))
            if(method=="Efectivo")cashMovementInTransaction(db,"VENTA",total,"Venta al contado",id)
            db.setTransactionSuccessful()
            return Sale(id,at,customer?.name ?: "Consumidor final",method,total)
        }finally{db.endTransaction()}
    }
    @Synchronized fun payment(partyId:String,amount:Long){
        require(amount>0){"Abono inválido"}
        val db=writableDatabase
        db.beginTransaction()
        try{
            val p=parties("cliente").firstOrNull{it.id==partyId} ?: error("Cliente no encontrado")
            require(amount<=p.balance){"El abono supera el saldo"}
            db.execSQL("INSERT INTO payments(id,date,party_id,amount) VALUES(?,?,?,?)",arrayOf(UUID.randomUUID().toString(),date(),partyId,amount))
            db.execSQL("UPDATE parties SET balance=balance-? WHERE id=?",arrayOf(amount,partyId))
            cashMovementInTransaction(db,"ABONO",amount,"Abono cliente "+p.name,partyId)
            db.setTransactionSuccessful()
        }finally{db.endTransaction()}
    }
    /** Stable, complete cloud export, with schema metadata and IDs for recovery. */
    @Synchronized fun sheets():Map<String,List<List<String>>>{
        val specs=linkedMapOf(
            "Productos" to "SELECT id,name,category,barcode,cost,price,qty,photo,updated FROM products ORDER BY name",
            "PagosMixtos" to "SELECT sale,nio,usd,card,transfer,change_usd,buy,sell FROM mixed",
            "Apartados" to "SELECT id,name,total,paid,state,date FROM holds ORDER BY rowid",
            "DetalleApartados" to "SELECT id,hold_id,product,label,unit,qty,factor,step,price,cost FROM hold_items ORDER BY rowid",
            "UnidadesVenta" to "SELECT line_id,unit,factor,step FROM line_units",
            "Devoluciones" to "SELECT request,line_id,date,qty,amount,cost,reason,operator FROM refunds ORDER BY rowid",
            "Ventas" to "SELECT id,date,party_id,customer,method,total FROM sales ORDER BY date",
            "Cajeros" to "SELECT id,name,phone,active FROM cashiers ORDER BY name",
            "MonedasVentas" to "SELECT id,sale_id,currency,received,rate,received_nio,change_nio FROM sale_currency ORDER BY rowid",
            "DetalleVentas" to "SELECT id,sale_id,product_id,name,qty,price,cost FROM lines ORDER BY rowid",
            "Clientes" to "SELECT id,type,name,phone,balance FROM parties WHERE type='cliente' ORDER BY name",
            "Proveedores" to "SELECT id,type,name,phone,balance FROM parties WHERE type='proveedor' ORDER BY name",
            "Abonos" to "SELECT id,date,party_id,amount FROM payments ORDER BY date",
            "Compras" to "SELECT id,date,supplier_id,supplier_name,invoice,freight,method,total FROM purchases ORDER BY date",
            "DetalleCompras" to "SELECT id,purchase_id,product_id,name,qty,cost FROM purchase_lines ORDER BY rowid",
            "ProveedorProductos" to "SELECT product_id,supplier_id,last_cost,updated FROM product_suppliers ORDER BY updated",
            "CajaTurnos" to "SELECT id,opened,opening,closed,counted,expected,operator FROM cash_sessions ORDER BY opened",
            "CajaMovimientos" to "SELECT id,session_id,date,kind,amount,note,reference FROM cash_movements ORDER BY date",
            "Configuracion" to "SELECT key,value FROM business_settings ORDER BY key",
            "AbonosProveedores" to "SELECT id,date,party_id,amount FROM supplier_payments ORDER BY date")
        val result=linkedMapOf<String,List<List<String>>>()
        for((name,sql) in specs){
            val values=mutableListOf<List<String>>()
            readableDatabase.rawQuery(sql,null).use{c->
                values.add((0 until c.columnCount).map{c.getColumnName(it)})
                while(c.moveToNext())values.add((0 until c.columnCount).map{if(c.isNull(it))"" else if(c.getColumnName(it)=="qty")measured(c.getLong(it)) else c.getString(it)})
            }
            result[name]=values
        }
        return result
    }

    /**
     * Restore every related table together. A malformed backup never erases
     * locally stored sales. Call only after the user confirms replacement.
     */
    @Synchronized fun restore(tables:Map<String,List<List<String>>>){
        val shifts=listOf("id","opened","opening","closed","counted","expected")
        val shiftColumns=if(tables["CajaTurnos"]?.firstOrNull()==shifts)shifts else shifts+"operator"
        val headers=mapOf(
            "Productos" to listOf("id","name","category","barcode","cost","price","qty","photo","updated"),
            "Ventas" to listOf("id","date","party_id","customer","method","total"),
            "DetalleVentas" to listOf("id","sale_id","product_id","name","qty","price","cost"),
            "Clientes" to listOf("id","type","name","phone","balance"),
            "Proveedores" to listOf("id","type","name","phone","balance"),
            "Abonos" to listOf("id","date","party_id","amount"),
            "Compras" to listOf("id","date","supplier_id","supplier_name","invoice","freight","method","total"),
            "DetalleCompras" to listOf("id","purchase_id","product_id","name","qty","cost"),
            "ProveedorProductos" to listOf("product_id","supplier_id","last_cost","updated"),
            "CajaTurnos" to shiftColumns,
            "CajaMovimientos" to listOf("id","session_id","date","kind","amount","note","reference"),
            "Configuracion" to listOf("key","value"),
            "AbonosProveedores" to listOf("id","date","party_id","amount"))
        for((name,columns) in headers){
            require(tables[name]?.firstOrNull()==columns){"Archivo incompatible o dañado: "+name}
            for(row in tables[name]!!.drop(1))require(row.size==columns.size){"Datos incompletos en "+name}
        }
        val db=writableDatabase
        db.beginTransaction()
        try{
            listOf("mixed","hold_items","holds","refunds","line_units","cashiers","sale_currency","supplier_payments","cash_movements","cash_sessions","purchase_lines","product_suppliers",
                "purchases","business_settings","payments","lines","sales","parties","products").forEach{
                db.execSQL("DELETE FROM "+it)
            }
            for(row in tables.getValue("Productos").drop(1)){
                require(row[1].isNotBlank()&&row[4].toLong()>=0&&row[5].toLong()>=0&&thousandths(row[6])>=0)
                db.execSQL("INSERT INTO products(id,name,category,barcode,cost,price,qty,photo,updated) VALUES(?,?,?,?,?,?,?,?,?)",
                    arrayOf(row[0],row[1],row[2],row[3],row[4].toLong(),row[5].toLong(),thousandths(row[6]),row[7],row[8]))
            }
            for(tab in listOf("Clientes","Proveedores"))for(row in tables.getValue(tab).drop(1)){
                val type=if(tab=="Clientes")"cliente" else "proveedor"
                db.execSQL("INSERT INTO parties(id,type,name,phone,balance) VALUES(?,?,?,?,?)",
                    arrayOf(row[0],type,row[2],row[3],row[4].toLong()))
            }
            for(row in tables.getValue("Ventas").drop(1))
                db.execSQL("INSERT INTO sales(id,date,party_id,customer,method,total) VALUES(?,?,?,?,?,?)",
                    arrayOf(row[0],row[1],row[2].ifBlank{null},row[3],row[4],row[5].toLong()))
            for(row in tables.getValue("DetalleVentas").drop(1))
                db.execSQL("INSERT INTO lines(id,sale_id,product_id,name,qty,price,cost) VALUES(?,?,?,?,?,?,?)",
                    arrayOf(row[0],row[1],row[2],row[3],thousandths(row[4]),row[5].toLong(),row[6].toLong()))
            for(row in tables.getValue("Abonos").drop(1))
                db.execSQL("INSERT INTO payments(id,date,party_id,amount) VALUES(?,?,?,?)",
                    arrayOf(row[0],row[1],row[2],row[3].toLong()))
            // All of these tables are part of the same SQLite transaction.
            val extras=mapOf(
                "Compras" to Pair("purchases",listOf("id","date","supplier_id","supplier_name","invoice","freight","method","total")),
                "DetalleCompras" to Pair("purchase_lines",listOf("id","purchase_id","product_id","name","qty","cost")),
                "ProveedorProductos" to Pair("product_suppliers",listOf("product_id","supplier_id","last_cost","updated")),
                "CajaTurnos" to Pair("cash_sessions",shiftColumns),
                "CajaMovimientos" to Pair("cash_movements",listOf("id","session_id","date","kind","amount","note","reference")),
                "Configuracion" to Pair("business_settings",listOf("key","value")),
                "AbonosProveedores" to Pair("supplier_payments",listOf("id","date","party_id","amount"))
            )
            for((name,spec) in extras){
                for(values in tables.getValue(name).drop(1)){
                    val holders=spec.second.joinToString(",") { "?" }
                    val columns=spec.second.joinToString(",")
                    val stmt=db.compileStatement("INSERT INTO "+spec.first+"("+columns+") VALUES("+holders+")")
                    values.forEachIndexed{index,value->
                        if(value.isEmpty()&&spec.second[index] in listOf("supplier_id","closed","counted","expected"))stmt.bindNull(index+1)
                        else if(spec.second[index]=="qty")stmt.bindLong(index+1,thousandths(value))
                        else stmt.bindString(index+1,value)
                    }
                    stmt.executeInsert()
                }
            }
            for((tab,table) in listOf("Apartados" to "holds","DetalleApartados" to "hold_items")){
                val rows=tables[tab]?:continue
                val cols=db.rawQuery("SELECT * FROM "+table+" LIMIT 0",null).use{it.columnNames.toList()}
                require(rows.firstOrNull()==cols)
                for(row in rows.drop(1)){
                    require(row.size==cols.size)
                    val values=row.mapIndexed{i,v->when(cols[i]){
                        "qty"->thousandths(v)
                        "factor","step","price","cost","total","paid"->v.toLong()
                        else->v
                    }}
                    db.execSQL("INSERT INTO "+table+" VALUES("+cols.joinToString(","){"?"}+")",values.toTypedArray())
                }
            }
            tables["PagosMixtos"]?.let{rows->
                require(rows.firstOrNull()==listOf("sale","nio","usd","card","transfer","change_usd","buy","sell"))
                for(row in rows.drop(1)){
                    require(row.size==8)
                    db.execSQL("INSERT INTO mixed VALUES(?,?,?,?,?,?,?,?)",arrayOf(row[0],row[1].toLong(),row[2].toLong(),row[3].toLong(),row[4].toLong(),row[5].toLong(),row[6],row[7]))
                }
            }
            db.rawQuery("SELECT id,total FROM sales WHERE method='Mixto'",null).use{c->
                while(c.moveToNext())requireNotNull(mixed(c.getString(0))).change(c.getLong(1))
            }
            for(h in holds()){
                var total=0L
                db.rawQuery("SELECT qty,price,step,factor FROM hold_items WHERE hold_id=?",arrayOf(h.id)).use{c->
                    while(c.moveToNext()){
                        require(c.getLong(0)%c.getLong(2)==0L)
                        equivalent(c.getLong(0),c.getLong(3))
                        total=Math.addExact(total,extended(c.getLong(1),c.getLong(0)))
                    }
                }
                require(total==h.total && (h.state=="Entregado")==(h.total==h.paid)){"Apartado inconsistente"}
            }
            for((tab,table) in listOf("UnidadesVenta" to "line_units","Devoluciones" to "refunds")){
                val rows=tables[tab]?:continue
                val columns=db.rawQuery("SELECT * FROM "+table+" LIMIT 0",null).use{it.columnNames.toList()}
                require(rows.firstOrNull()==columns){"Columnas incompatibles en "+tab}
                for(row in rows.drop(1)){
                    require(row.size==columns.size)
                    if(table=="line_units")db.execSQL("INSERT INTO line_units VALUES(?,?,?,?)",
                        arrayOf(row[0],row[1],row[2].toLong(),row[3].toLong()))
                    else db.execSQL("INSERT INTO refunds VALUES(?,?,?,?,?,?,?,?)",
                        arrayOf(row[0],row[1],row[2],thousandths(row[3]),row[4].toLong(),row[5].toLong(),row[6],row[7]))
                }
            }
            db.rawQuery("SELECT r.line_id FROM refunds r LEFT JOIN line_units u ON u.line_id=r.line_id LEFT JOIN lines l ON l.id=r.line_id GROUP BY r.line_id HAVING u.line_id IS NULL OR l.id IS NULL OR SUM(r.qty)>l.qty OR MAX(r.qty%u.step)>0",null).use{
                require(!it.moveToFirst()){"Devoluciones incompatibles con las ventas"}
            }
            db.rawQuery("SELECT 1 FROM line_units u LEFT JOIN lines l ON l.id=u.line_id LEFT JOIN sales s ON s.id=l.sale_id WHERE s.id IS NULL OR l.qty<=0 OR l.qty%u.step<>0 OR trim(u.unit)='' LIMIT 1",null).use{
                require(!it.moveToFirst()){"Equivalencia sin venta válida"}
            }
            db.rawQuery("SELECT l.price,l.cost,SUM(r.qty),SUM(r.amount),SUM(r.cost) FROM refunds r JOIN lines l ON l.id=r.line_id GROUP BY l.id",null).use{c->
                while(c.moveToNext()){
                    require(extended(c.getLong(0),c.getLong(2))==c.getLong(3) &&
                        extended(c.getLong(1),c.getLong(2))==c.getLong(4)){"Importes de devolución alterados"}
                }
            }
            val cashierRows=tables["Cajeros"]
            if(cashierRows!=null){
                require(cashierRows.firstOrNull()==listOf("id","name","phone","active")){"Tabla de cajeros incompatible"}
                for(row in cashierRows.drop(1)){
                    require(row.size==4){"Datos de cajero incompletos"}
                    db.execSQL("INSERT INTO cashiers(id,name,phone,active) VALUES(?,?,?,?)",row.toTypedArray())
                }
            }
            val currencyRows=tables["MonedasVentas"]
            if(currencyRows!=null){
                val expected=listOf("id","sale_id","currency","received","rate","received_nio","change_nio")
                require(currencyRows.firstOrNull()==expected){"Historial de monedas incompatible"}
                for(row in currencyRows.drop(1)){
                    require(row.size==expected.size){"Registro de moneda incompleto"}
                    db.execSQL("INSERT INTO sale_currency(id,sale_id,currency,received,rate,received_nio,change_nio) VALUES(?,?,?,?,?,?,?)",
                        row.toTypedArray())
                }
            }
            db.execSQL("DELETE FROM cashier_private WHERE cashier_id NOT IN (SELECT id FROM cashiers)")
            bundles() // Reject malformed recipes before committing the restore.
            products().forEach{require(it.qty%stepFor(it.mode.digits)==0L){"Medida de respaldo incompatible"}}
            db.setTransactionSuccessful()
        }finally{db.endTransaction()}
    }
}
