package com.nexopos.free

import android.app.Activity
import android.app.AlertDialog
import android.text.InputType
import android.text.TextWatcher
import android.text.Editable
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.WindowManager
import android.widget.*
import java.math.BigDecimal
import java.math.RoundingMode
import java.util.UUID
import org.json.JSONObject

fun measured(q:Long)=BigDecimal.valueOf(q,3).stripTrailingZeros().toPlainString()
fun thousandths(raw:String):Long {
    val s=raw.trim().replace(',','.')
    require(s.matches(Regex("[0-9]{1,12}([.][0-9]{1,3})?"))){"Use hasta tres decimales"}
    return BigDecimal(s).movePointRight(3).longValueExact()
}
fun extended(price:Long,q:Long)=BigDecimal.valueOf(price).multiply(BigDecimal.valueOf(q,3))
    .setScale(0,RoundingMode.HALF_UP).longValueExact()
fun equivalent(q:Long,factor:Long)=BigDecimal.valueOf(q).multiply(BigDecimal.valueOf(factor,3)).longValueExact()
fun measuredPrice(n:Long)="C$"+BigDecimal.valueOf(n,2).toPlainString()
fun pieceId(key:String)=key.substringBefore('|')
fun packed(key:String)=key.substringAfter('|',"").startsWith("P")
fun stepFor(digits:Int)=longArrayOf(1000,100,10,1)[digits]

data class Measures(val unit:String="unidad",val variable:Boolean=false,val digits:Int=0,
    val initial:Long=1000,val manual:Boolean=true,val quick:String="",
    val purchase:String="unidad",val factor:Long=1000,val pack:String="",val size:Long=1000,
    val price:Long=0,val code:String="") {
    fun checked():Measures {
        require(unit.isNotBlank() && purchase.isNotBlank() && factor>0 && size>0 && price>=0 && digits in 0..3)
        require(initial>0 && initial%stepFor(digits)==0L && (!variable || manual)){"Revise cantidad y precisión"}
        require(pack.isNotBlank() || code.isBlank()){"Indique la presentación"}
        require(pack.isBlank() || size%stepFor(digits)==0L){"Ajuste los decimales de la presentación"}
        val groups=listOf(listOf("libra","kilogramo","gramo","onza","quintal"),listOf("litro","mililitro","galón"),
            listOf("metro","centímetro","yarda","pie"))
        val group=groups.indexOfFirst{unit.lowercase() in it}
        for((u,f) in listOf(purchase to factor,pack to size)){
            val other=groups.indexOfFirst{u.lowercase() in it}
            require(group<0 || other<0 || group==other){"Unidades incompatibles"}
            require(!unit.equals(u,true)||f==1000L){"La misma unidad equivale a uno"}
        }
        if(quick.isNotBlank()) require(choices().all{it>0 && it%stepFor(digits)==0L}){"Revise las sugerencias"}
        return this
    }
    fun choices():List<Long>{
        val values=quick.ifBlank{when(unit.lowercase()){
            "litro"->"0.25 0.5 1 1.5 2 5"
            "mililitro"->"250 500 1000 1500 2000 5000"
            "metro","centímetro","pie","yarda"->"0.5 1 2 3 5 10"
            else->"0.25 0.5 1 2 5 10"
        }}
        return values.trim().split(Regex("\\s+")).take(12).map{thousandths(it)}
    }
    fun json()=JSONObject().put("unit",unit).put("variable",variable).put("digits",digits)
        .put("initial",initial).put("manual",manual).put("quick",quick).put("purchase",purchase)
        .put("factor",factor).put("pack",pack).put("size",size).put("price",price).put("code",code).toString()
    companion object {
        fun read(raw:String?):Measures {
            if(raw==null)return Measures()
            val v=JSONObject(raw)
            return Measures(v.getString("unit"),v.getBoolean("variable"),v.getInt("digits"),v.getLong("initial"),
                v.getBoolean("manual"),v.getString("quick"),v.getString("purchase"),v.getLong("factor"),
                v.getString("pack"),v.getLong("size"),v.getLong("price"),v.getString("code")).checked()
        }
    }
}

fun Product.linePrice(key:String)=if(packed(key))mode.price else price
fun Product.lineUnit(key:String)=if(packed(key))mode.pack else mode.unit
fun Product.base(key:String,q:Long):Long {
    require(q>0 && q%stepFor(if(packed(key))0 else mode.digits)==0L){"Cantidad fuera de precisión"}
    if(!mode.manual && !packed(key))require(q%mode.initial==0L)
    if(packed(key))require(mode.pack.isNotBlank()){"Revise la presentación"}
    return if(packed(key))equivalent(q,mode.size) else q
}

fun Activity.chooseMeasure(p:Product,cart:MutableMap<String,Long>,edit:String?=null,asPack:Boolean=false,done:()->Unit){
    if(p.variant.expired()){Toast.makeText(this,"Producto vencido",Toast.LENGTH_LONG).show();return}
    val m=p.mode
    val remaining=cart.entries.filter{pieceId(it.key)==p.id && it.key!=edit}
        .fold(p.qty){left,row->left-p.base(row.key,row.value)}
    fun save(q:Long,isPack:Boolean){
        val key=if(isPack || m.variable)p.id+"|"+(if(isPack)"P" else "V")+UUID.randomUUID() else p.id
        require(p.base(key,q)<=remaining){"Existencia insuficiente"}
        if(edit!=null)cart.remove(edit)
        cart[key]=Math.addExact(cart[key]?:0L,q)
        done()
    }
    if(edit==null && (!m.variable || asPack)){
        try{save(if(asPack)1000L else m.initial,asPack)}
        catch(e:Exception){Toast.makeText(this,e.message,Toast.LENGTH_SHORT).show()}
        return
    }
    val light=when(getSharedPreferences("nexo_appearance",android.content.Context.MODE_PRIVATE).getString("theme","system")){
        "light"->true
        "dark"->false
        else->(resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK)!=android.content.res.Configuration.UI_MODE_NIGHT_YES
    }
    val theme=if(light)android.R.style.Theme_Material_Light_Dialog_Alert else android.R.style.Theme_Material_Dialog_Alert
    val themed=android.view.ContextThemeWrapper(this,theme)
    val form=LinearLayout(themed).apply{orientation=LinearLayout.VERTICAL;setPadding(32,12,32,12)}
    fun number(label:String)=EditText(themed).apply{
        hint=label;contentDescription=label;inputType=InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL
        isSingleLine=true;imeOptions=EditorInfo.IME_ACTION_DONE
    }
    val info=TextView(themed)
    val pack=CheckBox(themed).apply{
        text=m.pack+" × "+measured(m.size)+" "+m.unit
        isChecked=edit!=null && packed(edit)
        visibility=if(m.pack.isBlank())View.GONE else View.VISIBLE
    }
    val requested=number("Importe solicitado en C$ (opcional)")
    val quantity=number("Cantidad real")
    quantity.setText(measured(edit?.let{cart[it]}?:m.initial))
    val result=TextView(themed).apply{textSize=18f}
    fun price()=if(pack.isChecked)m.price else p.price
    fun cents()=BigDecimal(requested.text.toString().replace(',','.')).movePointRight(2).longValueExact().also{require(it>0)}
    fun refresh(){
        info.text=measuredPrice(price())+" / "+(if(pack.isChecked)m.pack else m.unit)+" · Hay "+measured(remaining)+" "+m.unit
        result.text=try{
            val q=thousandths(quantity.text.toString())
            val total=extended(price(),q)
            measuredPrice(total)+(if(requested.text.isNotEmpty())" · Diferencia "+measuredPrice(total-cents()) else "")
        }catch(_:Exception){"Revise la cantidad y el importe"}
    }
    fun listen(input:EditText,change:()->Unit){
        input.addTextChangedListener(object:TextWatcher{
            override fun beforeTextChanged(s:CharSequence?,start:Int,count:Int,after:Int){}
            override fun onTextChanged(s:CharSequence?,start:Int,before:Int,count:Int){}
            override fun afterTextChanged(s:Editable?){change()}
        })
    }
    listen(quantity){refresh()}
    listen(requested){
        if(requested.text.isNotEmpty())quantity.setText(try{
            BigDecimal.valueOf(cents()).divide(BigDecimal.valueOf(price()),if(pack.isChecked)0 else m.digits,RoundingMode.HALF_UP).toPlainString()
        }catch(_:Exception){""})
        refresh()
    }
    pack.setOnCheckedChangeListener{_,_->requested.setText("");quantity.setText("1");refresh()}
    form.addView(info);form.addView(pack);form.addView(requested);form.addView(quantity)
    val choices=LinearLayout(themed)
    for(q in m.choices().filter{it%stepFor(m.digits)==0L})choices.addView(Button(themed).apply{
        text=measured(q);setOnClickListener{quantity.setText(measured(q))}
    })
    form.addView(HorizontalScrollView(themed).apply{addView(choices)})
    form.addView(result);refresh()
    val dialog=AlertDialog.Builder(themed,theme).setTitle(p.label()).setView(ScrollView(themed).apply{addView(form)})
        .setNegativeButton("Cancelar",null).setPositiveButton("Aceptar",null).create()
    dialog.setOnShowListener{
        val ok=dialog.getButton(AlertDialog.BUTTON_POSITIVE)
        ok.setOnClickListener{
            try{
                if(requested.text.isNotEmpty())cents()
                save(thousandths(quantity.text.toString()),pack.isChecked)
                dialog.dismiss()
            }catch(e:Exception){quantity.error=e.message?:"Revise la cantidad"}
        }
        quantity.setOnEditorActionListener{_,action,event->
            if(action==EditorInfo.IME_ACTION_DONE || event?.keyCode==android.view.KeyEvent.KEYCODE_ENTER && event.action==0){
                ok.performClick();true
            }else false
        }
        quantity.requestFocus();quantity.selectAll()
    }
    dialog.window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE)
    dialog.show()
}
