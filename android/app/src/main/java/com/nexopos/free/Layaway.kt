package com.nexopos.free

import android.database.sqlite.SQLiteDatabase
import java.text.SimpleDateFormat
import java.util.*

data class Hold(val id:String,val name:String,val total:Long,val paid:Long,val state:String,val date:String)
private fun nowStamp()=SimpleDateFormat("yyyy-MM-dd HH:mm:ss",Locale.US).format(Date())

internal fun createHolds(db:SQLiteDatabase){
    db.execSQL("CREATE TABLE holds(id TEXT PRIMARY KEY,name TEXT NOT NULL,total INTEGER NOT NULL CHECK(total>0),paid INTEGER NOT NULL CHECK(paid BETWEEN 0 AND total),state TEXT NOT NULL CHECK(state IN ('Pendiente','Entregado','Cancelado')),date TEXT NOT NULL)")
    db.execSQL("CREATE TABLE hold_items(id TEXT PRIMARY KEY,hold_id TEXT NOT NULL,product TEXT NOT NULL,label TEXT NOT NULL,unit TEXT NOT NULL,qty INTEGER NOT NULL CHECK(qty>0),factor INTEGER NOT NULL CHECK(factor>0),step INTEGER NOT NULL CHECK(step IN (1,10,100,1000)),price INTEGER NOT NULL CHECK(price>=0),cost INTEGER NOT NULL CHECK(cost>=0))")
    db.execSQL("CREATE INDEX by_hold ON hold_items(hold_id)")
}

fun Store.holds():List<Hold>{
    val out=mutableListOf<Hold>()
    readableDatabase.rawQuery("SELECT id,name,total,paid,state,date FROM holds ORDER BY state='Pendiente' DESC,rowid DESC",null).use{c->
        while(c.moveToNext())out.add(Hold(c.getString(0),c.getString(1),c.getLong(2),c.getLong(3),c.getString(4),c.getString(5)))
    }
    return out
}

fun Store.holdDetail(id:String):String{
    val out=mutableListOf<String>()
    readableDatabase.rawQuery("SELECT label,qty FROM hold_items WHERE hold_id=?",arrayOf(id)).use{c->
        while(c.moveToNext())out.add(c.getString(0)+" × "+measured(c.getLong(1)))
    }
    return out.joinToString("\n")
}

private fun Store.withShift(block:(SQLiteDatabase,CashShift)->Unit)=synchronized(this){
    val db=writableDatabase
    db.beginTransaction()
    try{
        val shift=BusinessOps(this).openCash()?:error("Abra un turno de caja")
        block(db,shift)
        db.setTransactionSuccessful()
    }finally{db.endTransaction()}
}

fun Store.reserve(id:String,customer:String,cart:Map<String,Long>,expected:Long,deposit:Long)=withShift{db,_->
    require(customer.trim().length in 2..120 && id.isNotBlank()){"Identifique al cliente"}
    require(deposit>=0 && deposit<expected){"El anticipo debe ser menor al total"}
    val at=nowStamp()
    db.execSQL("INSERT INTO holds VALUES(?,?,?,?,'Pendiente',?)",arrayOf(id,customer.trim(),expected,deposit,at))
    val catalog=products().associateBy{it.id}
    var total=0L
    for((key,q) in cart){
        val p=catalog[pieceId(key)]?:error("Producto desconocido")
        p.ensureFresh()
        val used=p.base(key,q)
        val st=db.compileStatement("UPDATE products SET qty=qty-?,updated=? WHERE id=? AND qty>=?")
        st.bindLong(1,used);st.bindString(2,at);st.bindString(3,p.id);st.bindLong(4,used)
        require(st.executeUpdateDelete()==1){"Existencia insuficiente de "+p.name}
        val factor=if(packed(key))p.mode.size else 1000L
        val step=if(packed(key))1000L else stepFor(p.mode.digits)
        total=Math.addExact(total,extended(p.linePrice(key),q))
        db.execSQL("INSERT INTO hold_items VALUES(?,?,?,?,?,?,?,?,?,?)",arrayOf(UUID.randomUUID().toString(),id,p.id,
            p.label()+" · "+p.lineUnit(key),p.mode.unit,q,factor,step,p.linePrice(key),extended(p.cost,factor)))
    }
    require(total==expected){"Cambió el carrito. Revise el total"}
    cashMovementInTransaction(db,"ANTICIPO",deposit,"Apartado de "+customer,id)
}

// Compare the entire previously displayed balance so a repeated tap cannot double an installment.
fun Store.settle(hold:Hold,amount:Long,cancel:Boolean=false)=withShift{db,shift->
    require(hold.state=="Pendiente" && holds().singleOrNull{it.id==hold.id}==hold){"El apartado cambió. Actualice el historial"}
    val at=nowStamp()
    if(cancel){
        require(amount==0L && shift.expected>=hold.paid){"No hay efectivo suficiente para reintegrar el anticipo"}
        val products=products().associateBy{it.id}
        db.rawQuery("SELECT product,unit,qty,factor FROM hold_items WHERE hold_id=?",arrayOf(hold.id)).use{c->
            while(c.moveToNext()){
                val p=products[c.getString(0)]?:error("Producto no disponible")
                val base=equivalent(c.getLong(2),c.getLong(3))
                require(p.mode.unit==c.getString(1) && base%stepFor(p.mode.digits)==0L){"Revise la unidad original"}
                val st=db.compileStatement("UPDATE products SET qty=qty+?,updated=? WHERE id=? AND qty<=?")
                st.bindLong(1,base);st.bindString(2,at);st.bindString(3,p.id);st.bindLong(4,Long.MAX_VALUE-base)
                require(st.executeUpdateDelete()==1)
            }
        }
        db.execSQL("UPDATE holds SET state='Cancelado' WHERE id=?",arrayOf(hold.id))
        cashMovementInTransaction(db,"CANCELACION",-hold.paid,"Reintegro de apartado",hold.id)
    }else{
        require(amount in 1L..(hold.total-hold.paid)){"Revise el saldo pendiente"}
        val complete=hold.paid+amount==hold.total
        db.execSQL("UPDATE holds SET paid=paid+?,state=? WHERE id=?",arrayOf(amount,if(complete)"Entregado" else "Pendiente",hold.id))
        cashMovementInTransaction(db,"ABONO_APARTADO",amount,"Apartado de "+hold.name,hold.id)
        if(complete){
            val items=products().associateBy{it.id}
            db.rawQuery("SELECT product FROM hold_items WHERE hold_id=?",arrayOf(hold.id)).use{c->
                while(c.moveToNext())items.getValue(c.getString(0)).ensureFresh()
            }
            db.execSQL("INSERT INTO sales VALUES(?,?,NULL,?,'Efectivo',?)",arrayOf(hold.id,at,hold.name,hold.total))
            db.execSQL("INSERT INTO lines SELECT id,hold_id,product,label,qty,price,cost FROM hold_items WHERE hold_id=?",arrayOf(hold.id))
            db.execSQL("INSERT INTO line_units SELECT id,unit,factor,step FROM hold_items WHERE hold_id=?",arrayOf(hold.id))
            db.execSQL("INSERT INTO sale_currency VALUES(?,?,'NIO',?,'1',?,0)",arrayOf(UUID.randomUUID().toString(),hold.id,hold.total,hold.total))
        }
    }
}
