package com.nexopos.free

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import kotlin.math.*

fun Context.readLogo(uri:Uri):Bitmap{
    val options=BitmapFactory.Options().apply{inJustDecodeBounds=true}
    contentResolver.openInputStream(uri)?.use{BitmapFactory.decodeStream(it,null,options)}
    require(options.outWidth>0 && options.outHeight>0){"Imagen inválida"}
    options.inJustDecodeBounds=false
    options.inSampleSize=1
    while(max(options.outWidth,options.outHeight)/options.inSampleSize>512)options.inSampleSize*=2
    return requireNotNull(contentResolver.openInputStream(uri)?.use{BitmapFactory.decodeStream(it,null,options)})
}

fun Bitmap.brandColors():List<Int>{
    val size=64
    val small=Bitmap.createScaledBitmap(this,size,size,true)
    val pixels=IntArray(size*size)
    small.getPixels(pixels,0,size,0,0,size,size)
    return Brand.palette(pixels)
}

fun Context.pinBusiness(name:String,logo:Bitmap):Boolean{
    val manager=requireNotNull(getSystemService(android.content.pm.ShortcutManager::class.java))
    if(!manager.isRequestPinShortcutSupported)return false
    val side=192
    val square=Bitmap.createBitmap(side,side,Bitmap.Config.ARGB_8888)
    val canvas=android.graphics.Canvas(square)
    canvas.drawColor(android.graphics.Color.WHITE)
    val factor=156f/max(logo.width,logo.height)
    val x=logo.width*factor/2
    val y=logo.height*factor/2
    canvas.drawBitmap(logo,null,android.graphics.RectF(96-x,96-y,96+x,96+y),android.graphics.Paint(android.graphics.Paint.FILTER_BITMAP_FLAG))
    val shortcut=android.content.pm.ShortcutInfo.Builder(this,"nexo-business")
        .setShortLabel(name.take(24)).setLongLabel(name)
        .setIcon(android.graphics.drawable.Icon.createWithBitmap(square))
        .setIntent(android.content.Intent(this,MainActivity::class.java).setAction(android.content.Intent.ACTION_VIEW)).build()
    if(manager.pinnedShortcuts.any{it.id==shortcut.id})return manager.updateShortcuts(listOf(shortcut))
    return manager.requestPinShortcut(shortcut,null)
}
