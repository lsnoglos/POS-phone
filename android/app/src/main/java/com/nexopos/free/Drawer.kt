package com.nexopos.free

import java.math.BigDecimal

data class Drawer(val nio:Long,val usd:Long){
    override fun toString()=measuredPrice(nio)+" · US$"+BigDecimal.valueOf(usd,2).toPlainString()
    operator fun minus(other:Drawer)=Drawer(Math.subtractExact(nio,other.nio),Math.subtractExact(usd,other.usd))
}

fun Store.expectedDrawer(shift:CashShift):Drawer{
    var nio=shift.expected
    var usd=0L
    readableDatabase.rawQuery("""SELECT m.usd,m.change_usd,m.buy,m.sell,c.currency,c.received,c.received_nio
        FROM cash_movements x LEFT JOIN mixed m ON m.sale=x.reference
        LEFT JOIN sale_currency c ON c.sale_id=x.reference
        WHERE x.session_id=? AND x.kind='VENTA'""",arrayOf(shift.id)).use{c->
        while(c.moveToNext()){
            if(!c.isNull(0)){
                usd=Math.addExact(usd,c.getLong(0)-c.getLong(1))
                val foreign=convertUsd(c.getLong(0),c.getString(2))-convertUsd(c.getLong(1),c.getString(3))
                nio=Math.subtractExact(nio,foreign)
            }else if(c.getString(4)=="USD"){
                usd=Math.addExact(usd,c.getLong(5))
                nio=Math.subtractExact(nio,c.getLong(6))
            }
        }
    }
    return Drawer(nio,usd)
}

fun countedCents(rows:Map<Long,Long>):Long=rows.entries.fold(0L){sum,(value,n)->
    require(value>0 && n>=0){"Revise las denominaciones"}
    Math.addExact(sum,Math.multiplyExact(value,n))
}
