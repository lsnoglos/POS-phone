package com.nexopos.free

import kotlin.math.*

object Brand{
    val standard=listOf(0xff126757.toInt(),0xff38518b.toInt(),0xff984127.toInt(),0xffb67615.toInt())
    private val shifts=listOf(16,8,0)
    private fun channel(c:Int,s:Int)=c ushr s and 255
    private fun linear(v:Int):Double{
        val x=v/255.0
        return if(x<=0.04045)x/12.92 else ((x+0.055)/1.055).pow(2.4)
    }
    private fun light(c:Int)=0.2126*linear(channel(c,16))+0.7152*linear(channel(c,8))+0.0722*linear(channel(c,0))
    fun contrast(a:Int,b:Int):Double{
        val x=light(a);val y=light(b)
        return (max(x,y)+0.05)/(min(x,y)+0.05)
    }
    fun text(bg:Int)=if(contrast(bg,-1)>=contrast(bg,0xff000000.toInt()))-1 else 0xff000000.toInt()
    fun blend(a:Int,b:Int,weight:Double)=shifts.fold(0xff000000.toInt()){out,s->
        out or ((channel(a,s)*(1-weight)+channel(b,s)*weight).roundToInt() shl s)
    }
    fun readable(c:Int,vararg backgrounds:Int):Int{
        val end=text(backgrounds.first())
        return (0..20).map{blend(c,end,it/20.0)}.firstOrNull{v->backgrounds.all{contrast(v,it)>=4.5}}?:end
    }
    fun palette(pixels:IntArray):List<Int>{
        val groups=pixels.filter{it ushr 24>=160}.groupBy{it and 0xe0e0e0}
        val candidates=groups.values.map{bucket->
            val color=shifts.fold(0xff000000.toInt()){out,s->out or ((bucket.sumOf{channel(it,s)}/bucket.size) shl s)}
            val values=shifts.map{channel(color,it)}
            val spread=values.max()-values.min()
            color to sqrt(bucket.size.toDouble())*(spread+10)
        }.filter{light(it.first) in 0.007..0.94}.sortedByDescending{it.second}
        val selected=mutableListOf<Int>()
        for((color,_) in candidates){
            if(selected.all{other->shifts.sumOf{s->val delta=channel(other,s)-channel(color,s);delta*delta}>3600})selected.add(color)
            if(selected.size==4)break
        }
        if(selected.isEmpty())return standard
        val main=selected.first()
        return (selected+listOf(blend(main,0xff000000.toInt(),.30),blend(main,-1,.35),blend(main,-1,.72))).take(4)
    }
}
