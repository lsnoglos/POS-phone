package com.nexopos.free

import java.time.LocalDate
import java.time.ZoneId
import org.json.JSONObject

data class Variant(val lot:String="",val expires:String="",val size:String="",val color:String=""){
    fun checked():Variant{
        require(listOf(lot,size,color).all{it.length<=50}){"Use hasta 50 caracteres por atributo"}
        require(expires.isBlank() || (expires.matches(Regex("[0-9]{4}-[0-9]{2}-[0-9]{2}")) &&
            runCatching{LocalDate.parse(expires)}.isSuccess)){"Fecha inválida. Use AAAA-MM-DD"}
        return this
    }
    fun expired(today:LocalDate=LocalDate.now(ZoneId.of("America/Managua")))=
        expires.isNotBlank() && LocalDate.parse(expires).isBefore(today)
    fun json()=JSONObject().put("lot",lot).put("expires",expires).put("size",size).put("color",color).toString()
    companion object{
        fun read(raw:String?):Variant{
            if(raw==null)return Variant()
            val o=JSONObject(raw)
            return Variant(o.getString("lot"),o.getString("expires"),o.getString("size"),o.getString("color")).checked()
        }
    }
}
fun Product.label()=listOf(name,variant.size,variant.color,variant.lot.takeIf{it.isNotEmpty()}?.let{"Lote "+it},
    variant.expires.takeIf{it.isNotEmpty()}?.let{"Vence "+it}).filterNotNull().filter{it.isNotBlank()}.joinToString(" · ")
fun Product.ensureFresh(){require(!variant.expired()){"Producto vencido: "+label()}}
