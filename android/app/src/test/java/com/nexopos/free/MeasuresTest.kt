package com.nexopos.free

import org.junit.Assert.*
import org.junit.Test

class MeasuresTest {
    @Test fun decimalInputsAndLegacyIntegers() {
        for((raw,q) in mapOf("5.12" to 5120L,"2,54" to 2540L,"2.12" to 2120L,
            "0.750" to 750L,"3.125" to 3125L,"0.5" to 500L,"250" to 250000L)){
            assertEquals(q,thousandths(raw))
            assertEquals(q,thousandths(measured(q)))
        }
        for(s in listOf("-1","0.0005","NaN","1e2"))assertTrue(runCatching{thousandths(s)}.isFailure)
        assertEquals(1L,extended(1L,500L))
        assertEquals(10070L,extended(4750L,2120L))
    }
    @Test fun sharedInventory() {
        val m=Measures("libra",true,3,purchase="quintal",factor=100000L,
            pack="bolsa",size=5000L,price=4500L).checked()
        val p=Product("a","Arroz","","",600,1000,equivalent(3000,m.factor),"",m)
        assertEquals(300000L,p.qty)
        assertEquals(289880L,p.qty-p.base("a|V1",5120)-p.base("a|P2",1000))
        assertTrue(runCatching{p.base("a|P2",500)}.isFailure)
        assertTrue(runCatching{m.copy(purchase="litro").checked()}.isFailure)
        assertTrue(runCatching{p.copy(mode=Measures()).base("a",500)}.isFailure)
    }
}
