package com.nexopos.free

import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

data class BundlePart(val product:String,val quantity:Long,val unit:String,val factor:Long,val pack:String)
data class ProductBundle(val id:String,val name:String,val parts:List<BundlePart>)

// Recipes expand to ordinary editable sale lines. Pricing always comes from the current catalog.
fun ProductBundle.expand(catalog:List<Product>,current:Map<String,Long>):Map<String,Long>{
    val products=catalog.associateBy{it.id}
    val result=current.toMutableMap()
    val used=mutableMapOf<String,Long>()
    require(parts.size in 2..100){"Seleccione entre 2 y 100 piezas"}
    fun consume(key:String,qty:Long){
        val p=products[pieceId(key)]?:error("Falta un producto del combo")
        p.ensureFresh()
        val sum=Math.addExact(used[p.id]?:0L,p.base(key,qty))
        require(sum<=p.qty){"Existencia insuficiente de "+p.name}
        used[p.id]=sum
    }
    current.forEach{(key,q)->consume(key,q)}
    for(part in parts){
        val p=products[part.product]?:error("El combo contiene un producto retirado")
        val pack=part.pack.isNotEmpty()
        require(p.mode.unit==part.unit && (if(pack)p.mode.pack==part.pack && p.mode.size==part.factor else part.factor==1000L)){
            "Cambió la presentación de "+p.name+". Vuelva a crear el combo"
        }
        val key=p.id+(if(pack)"|P" else "|V")+UUID.randomUUID()
        consume(key,part.quantity)
        result[key]=part.quantity
    }
    return result
}

fun Store.bundles():List<ProductBundle>{
    val out=mutableListOf<ProductBundle>()
    readableDatabase.rawQuery("SELECT key,value FROM business_settings WHERE key GLOB 'combo:*' ORDER BY rowid DESC",null).use{c->
        while(c.moveToNext()){
            val obj=JSONObject(c.getString(1))
            val items=obj.getJSONArray("parts")
            require(items.length() in 2..100)
            out.add(ProductBundle(c.getString(0),obj.getString("name"),List(items.length()){i->
                val row=items.getJSONObject(i)
                BundlePart(row.getString("id"),row.getLong("q"),row.getString("unit"),row.getLong("factor"),row.getString("pack"))
            }))
        }
    }
    return out
}

fun Store.saveBundle(name:String,cart:Map<String,Long>){
    require(name.trim().length in 2..60 && bundles().none{it.name.equals(name.trim(),true)}){"Elija un nombre nuevo para el combo"}
    val catalog=products().associateBy{it.id}
    val parts=JSONArray()
    require(cart.size in 2..100){"Se necesitan de 2 a 100 líneas"}
    for((key,q) in cart){
        val p=catalog.getValue(pieceId(key))
        p.base(key,q)
        parts.put(JSONObject().put("id",p.id).put("q",q).put("unit",p.mode.unit)
            .put("factor",if(packed(key))p.mode.size else 1000L).put("pack",if(packed(key))p.mode.pack else ""))
    }
    writableDatabase.execSQL("INSERT INTO business_settings VALUES(?,?)",arrayOf("combo:"+UUID.randomUUID(),
        JSONObject().put("name",name.trim()).put("parts",parts).toString()))
}
