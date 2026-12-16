package com.nexopos.free

import android.database.sqlite.SQLiteDatabase
import java.math.BigDecimal
import java.math.RoundingMode

data class Mixed(val nio:Long,val usd:Long,val card:Long,val transfer:Long,val changeUsd:Long,
    val buy:String,val sell:String){
    fun change(total:Long):Long {
        val b=BigDecimal(buy)
        val s=BigDecimal(sell)
        require(b>=BigDecimal.ONE && s>=b && s<=BigDecimal("100000") && b.scale() in 0..6 && s.scale() in 0..6){"Revise las tasas de cambio"}
        require(total>0 && listOf(nio,usd,card,transfer,changeUsd).all{it>=0}){"Revise los importes"}
        val bank=Math.addExact(card,transfer)
        require(bank<=total){"No se devuelve efectivo sobre pagos bancarios"}
        val cash=Math.addExact(nio,convertUsd(usd,buy))
        val due=Math.addExact(total-bank,convertUsd(changeUsd,sell))
        require(cash>=due){"Faltan "+measuredPrice(due-cash)}
        return cash-due
    }
    fun description(total:Long):String{
        fun dollars(value:Long)="US$"+BigDecimal.valueOf(value,2).toPlainString()
        return "Efectivo "+measuredPrice(nio)+" + "+dollars(usd)+"\nTarjeta "+measuredPrice(card)+
            " · Transferencia "+measuredPrice(transfer)+"\nCompra "+buy+" · Venta "+sell+
            "\nVuelto "+dollars(changeUsd)+" + "+measuredPrice(change(total))
    }
}

fun convertUsd(cents:Long,rate:String)=BigDecimal.valueOf(cents).multiply(BigDecimal(rate))
    .setScale(0,RoundingMode.HALF_UP).longValueExact()

internal fun createMixed(db:SQLiteDatabase){
    db.execSQL("CREATE TABLE mixed(sale TEXT PRIMARY KEY,nio INTEGER NOT NULL,usd INTEGER NOT NULL,card INTEGER NOT NULL,transfer INTEGER NOT NULL,change_usd INTEGER NOT NULL,buy TEXT NOT NULL,sell TEXT NOT NULL)")
}

fun Store.mixed(sale:String):Mixed?=readableDatabase.rawQuery("SELECT nio,usd,card,transfer,change_usd,buy,sell FROM mixed WHERE sale=?",arrayOf(sale)).use{
    if(it.moveToFirst())Mixed(it.getLong(0),it.getLong(1),it.getLong(2),it.getLong(3),it.getLong(4),it.getString(5),it.getString(6)) else null
}
