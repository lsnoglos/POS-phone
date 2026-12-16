package com.nexopos.free

import android.database.sqlite.SQLiteDatabase
import java.text.SimpleDateFormat
import java.util.*

data class ReturnLine(val id:String,val product:String,val label:String,val sold:Long,val price:Long,
    val cost:Long,val unit:String,val factor:Long,val step:Long,val returned:Long) {
    val available get()=sold-returned
    fun portion(q:Long,value:Long=price):Long {
        require(q>0 && q<=available && q%step==0L){"Revise la cantidad de "+label}
        return extended(value,returned+q)-extended(value,returned)
    }
}

private fun SQLiteDatabase.returnLines(sale:String):List<ReturnLine>{
    val rows=mutableListOf<ReturnLine>()
    rawQuery("""SELECT l.id,l.product_id,l.name,l.qty,l.price,l.cost,u.unit,u.factor,u.step,
        COALESCE((SELECT SUM(qty) FROM refunds WHERE line_id=l.id),0)
        FROM lines l JOIN line_units u ON u.line_id=l.id WHERE l.sale_id=? ORDER BY l.rowid""",arrayOf(sale)).use{c->
        while(c.moveToNext())rows.add(ReturnLine(c.getString(0),c.getString(1),c.getString(2),c.getLong(3),
            c.getLong(4),c.getLong(5),c.getString(6),c.getLong(7),c.getLong(8),c.getLong(9)))
    }
    return rows
}
fun Store.returnLines(sale:String)=readableDatabase.returnLines(sale)

fun Store.returnLog():Map<String,List<String>>{
    val result=mutableMapOf<String,MutableList<String>>()
    readableDatabase.rawQuery("""SELECT l.sale_id,r.date,l.name,r.qty,r.amount,r.operator,r.reason
        FROM refunds r JOIN lines l ON l.id=r.line_id ORDER BY r.rowid DESC""",null).use{c->
        while(c.moveToNext())result.getOrPut(c.getString(0)){mutableListOf()}.add(
            c.getString(1)+" · "+c.getString(5)+" · "+c.getString(2)+" × "+measured(c.getLong(3))+
            " · "+measuredPrice(c.getLong(4))+" · "+c.getString(6))
    }
    return result
}

fun Store.refund(sale:String,request:String,reason:String,quantities:Map<String,Long>,expected:Long):Long=synchronized(this){
    require(reason.trim().length in 3..240 && request.isNotBlank()){"Escriba el motivo de la devolución"}
    val db=writableDatabase
    db.beginTransaction()
    try{
        val shift=BusinessOps(this).openCash()?:error("Abra un turno de caja")
        val (method,party)=db.rawQuery("SELECT method,party_id FROM sales WHERE id=?",arrayOf(sale)).use{
            require(it.moveToFirst()){"Venta desconocida"}
            it.getString(0) to it.getString(1)
        }
        db.rawQuery("SELECT 1 FROM refunds WHERE request=?",arrayOf(request)).use{
            require(!it.moveToFirst()){"Devolución ya registrada"}
        }
        val lines=db.returnLines(sale).associateBy{it.id}
        val at=SimpleDateFormat("yyyy-MM-dd HH:mm:ss",Locale.US).format(Date())
        var total=0L
        for((id,q) in quantities){
            val row=lines[id]?:error("La pieza no pertenece a esta venta")
            val amount=row.portion(q)
            total=Math.addExact(total,amount)
            val product=db.rawQuery("SELECT p.qty,b.value FROM products p LEFT JOIN business_settings b ON b.key='measure:'||p.id WHERE p.id=?",arrayOf(row.product)).use{
                require(it.moveToFirst()){"Producto no disponible"}
                it.getLong(0) to Measures.read(it.getString(1))
            }
            val restored=equivalent(q,row.factor)
            require(product.second.unit==row.unit && restored%stepFor(product.second.digits)==0L){"Cambió la unidad base o su precisión"}
            db.execSQL("UPDATE products SET qty=?,updated=? WHERE id=?",arrayOf(Math.addExact(product.first,restored),at,row.product))
            db.execSQL("INSERT INTO refunds VALUES(?,?,?,?,?,?,?,?)",
                arrayOf(request,id,at,q,amount,row.portion(q,row.cost),reason.trim(),shift.operator))
        }
        require(quantities.isNotEmpty() && total==expected){"Revise el importe de devolución"}
        when(method){
            "Efectivo","Mixto"->{
                require(total<=shift.expected){"Efectivo insuficiente en caja"}
                cashMovementInTransaction(db,"DEVOLUCION",-total,reason.trim(),request)
            }
            "Fiado"->{
                val st=db.compileStatement("UPDATE parties SET balance=balance-? WHERE id=? AND type='cliente' AND balance>=?")
                st.bindLong(1,total);st.bindString(2,requireNotNull(party));st.bindLong(3,total)
                require(st.executeUpdateDelete()==1){"El importe supera la deuda pendiente. Revise los abonos"}
            }
            "Transferencia","Tarjeta"->Unit // The operator must confirm external settlement.
            else->error("Forma de pago no admitida")
        }
        db.setTransactionSuccessful()
        total
    }finally{db.endTransaction()}
}
