package com.nexopos.free
import org.junit.Assert.*
import org.junit.Test

class BrandTest{
    @Test fun contrast(){
        for(rgb in 0..0xffffff step 7919){
            val c=rgb or 0xff000000.toInt()
            assertTrue(Brand.contrast(c,Brand.text(c))>=4.5)
            for(bg in listOf(-1,0xff101310.toInt()))assertTrue(Brand.contrast(Brand.readable(c,bg),bg)>=4.5)
        }
    }
    @Test fun distinctLogo(){
        val pixels=intArrayOf(-1,0,0xffff0000.toInt(),0xff00ff00.toInt(),0xff0000ff.toInt(),0xffff00ff.toInt())
        assertEquals(pixels.drop(2).toSet(),Brand.palette(pixels).toSet())
        assertEquals(Brand.standard,Brand.palette(intArrayOf(-1,0)))
    }
}
