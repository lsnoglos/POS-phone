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
