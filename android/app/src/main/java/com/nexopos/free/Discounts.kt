package com.nexopos.free

import java.math.BigDecimal
import java.math.RoundingMode

fun discounted(price:Long,percent:Int):Long{
    require(percent in 0..99 && price>=0)
    return BigDecimal.valueOf(price).multiply(BigDecimal.valueOf(100L-percent))
        .movePointLeft(2).setScale(0,RoundingMode.HALF_UP).longValueExact().also{
            require(price==0L || it>0){"El descuento dejaría un artículo sin precio"}
        }
}

fun Store.discountFor(customer:String?):Int{
    val ops=BusinessOps(this)
    val promo=ops.setting("promo","0").toInt()
    val loyal=ops.setting("loyal","0").toInt()
    require(promo in 0..99 && loyal in 0..99)
    if(customer==null || loyal<=promo)return promo
    val min=BigDecimal(ops.setting("loyal_min","0")).movePointRight(2).longValueExact()
    require(min>0){"Revise el mínimo de fidelización"}
    val spend=readableDatabase.rawQuery("""SELECT COALESCE(SUM(s.total-
        COALESCE((SELECT SUM(r.amount) FROM refunds r JOIN lines l ON l.id=r.line_id WHERE l.sale_id=s.id),0)),0)
        FROM sales s WHERE s.party_id=? AND s.method!='Fiado'""",arrayOf(customer)).use{
        it.moveToFirst();it.getLong(0)
    }
    return if(spend>=min)loyal else promo
}
