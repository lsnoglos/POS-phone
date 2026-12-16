package com.nexopos.free
import org.junit.Assert.*
import org.junit.Test

class ReturnTest {
    private val line=ReturnLine("l","p","Arroz",1000,101,45,"libra",1000,1,0)
    @Test fun centsAreConserved(){
        val remaining=line.copy(returned=500)
        assertEquals(51L,line.portion(500))
        assertEquals(50L,remaining.portion(500))
        assertTrue(runCatching{remaining.portion(501)}.isFailure)
        assertTrue(runCatching{remaining.portion(0)}.isFailure)
    }
    @Test fun packRemainsWhole(){
        val bag=line.copy(step=1000,factor=5000)
        assertTrue(runCatching{bag.portion(500)}.isFailure)
        assertEquals(5000L,equivalent(bag.available,bag.factor))
    }
}
