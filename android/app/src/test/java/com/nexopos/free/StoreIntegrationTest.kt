package com.nexopos.free

import org.junit.*
import org.junit.Assert.*
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.SQLiteMode

@RunWith(RobolectricTestRunner::class)
@SQLiteMode(SQLiteMode.Mode.NATIVE)
@Config(sdk=[33],manifest=Config.NONE)
class StoreIntegrationTest {
    private lateinit var store:Store
    @Before fun prepare(){
        val context=RuntimeEnvironment.getApplication()
        context.deleteDatabase("nexo_local.db")
        store=Store(context)
    }
    @After fun close(){store.close()}

    @Test fun partialRefundAndRestore(){
        val mode=Measures("libra",true,3,purchase="libra",pack="Bolsa",size=5000,price=4500)
        store.saveProduct(Product("a","Arroz","","",600,1000,300000,"",mode))
        val ops=BusinessOps(store)
        ops.startCash(5000,"Prueba")
        val sale=store.charge(mapOf("a|V1" to 5120L,"a|P2" to 1000L),null,"Efectivo",received=9620,receivedNio=9620)
        val lines=store.returnLines(sale.id)
        val piece=lines.single{it.factor==1000L}
        val bag=lines.single{it.factor==5000L}
        val partial=mapOf(piece.id to 125L)
        assertEquals(125L,store.refund(sale.id,"one","Cambio",partial,125))
        assertTrue(runCatching{store.refund(sale.id,"one","Cambio",partial,125)}.isFailure)
        val backup=store.sheets()
        assertEquals(290005L,store.products().single().qty)
        assertEquals(14495L,ops.openCash()!!.expected)
        assertTrue(runCatching{store.refund(sale.id,"bad","Cambio",linkedMapOf(piece.id to 125L,bag.id to 500L),125)}.isFailure)
        assertEquals(backup,store.sheets())
        store.refund(sale.id,"two","Cambio",mapOf(piece.id to 4995L,bag.id to 1000L),9495)
        assertEquals(300000L,store.products().single().qty)
        assertEquals(5000L,ops.openCash()!!.expected)
        store.restore(backup)
        assertEquals("Prueba",ops.openCash()!!.operator)
        assertEquals(backup,store.sheets())
        assertEquals(4995L,store.returnLines(sale.id).single{it.id==piece.id}.available)
        val broken=backup.toMutableMap()
        val rows=backup.getValue("Devoluciones")
        broken["Devoluciones"]=listOf(rows.first(),rows.last().toMutableList().apply{set(3,"9999")})
        assertTrue(runCatching{store.restore(broken)}.isFailure)
        assertEquals(backup,store.sheets())
    }

    @Test fun integerStockMigratesOnlyOnce(){
        val db=store.writableDatabase
        db.execSQL("DROP TABLE mixed")
        db.execSQL("DROP TABLE hold_items")
        db.execSQL("DROP TABLE holds")
        db.execSQL("DROP TABLE refunds")
        db.execSQL("DROP TABLE line_units")
        db.execSQL("INSERT INTO products VALUES('a','Arroz','','',600,1000,3,'','')")
        db.version=5
        store.close()
        repeat(2){
            store=Store(RuntimeEnvironment.getApplication())
            assertEquals(3000L,store.products().single().qty)
            assertEquals("3",store.sheets().getValue("Productos").last()[6])
            store.close()
        }
    }
    @Test fun depositDoesNotDoubleCount(){
        store.saveProduct(Product("a","Jabón","","",500,1000,3000,""))
        val ops=BusinessOps(store)
        ops.startCash(0,"Prueba")
        store.reserve("h","Cliente",mapOf("a" to 2000L),2000,500)
        val h=store.holds().single()
        store.settle(h,500)
        assertTrue(runCatching{store.settle(h,500)}.isFailure)
        store.restore(store.sheets())
        store.settle(store.holds().single(),1000)
        assertEquals(1000L,store.products().single().qty)
        assertEquals(2000L,store.sales().single().total)
        assertEquals(2000L,ops.openCash()!!.expected)
        store.reserve("b","Cliente",mapOf("a" to 1000L),1000,500)
        store.settle(store.holds().first(),0,true)
        assertEquals(1000L,store.products().single().qty)
        assertEquals(2000L,ops.openCash()!!.expected)
    }
    @Test fun bundleSharesStock(){
        val mode=Measures("libra",true,3,purchase="libra",pack="Bolsa",size=5000,price=4500)
        store.saveProduct(Product("a","Arroz","","",600,1000,6000,"",mode))
        store.saveBundle("Familiar",mapOf("a|V1" to 500L,"a|P2" to 1000L))
        store.restore(store.sheets())
        val recipe=store.bundles().single()
        val expanded=recipe.expand(store.products(),emptyMap())
        assertTrue(runCatching{recipe.expand(store.products(),expanded)}.isFailure)
        assertEquals(6000L,store.products().single().qty)
        BusinessOps(store).startCash(0,"Prueba")
        store.charge(expanded,null,"Tarjeta")
        assertEquals(500L,store.products().single().qty)
    }
    @Test fun mixedDoesNotCountBankAsCash(){
        store.saveProduct(Product("a","Pan","","",100,10000,1000,""))
        val ops=BusinessOps(store)
        ops.startCash(10000,"Prueba")
        val payment=Mixed(1000,300,2000,1000,100,"36.50","37")
        assertEquals(1250L,payment.change(10000))
        val sale=store.charge(mapOf("a" to 1000L),null,"Mixto",split=payment)
        store.restore(store.sheets())
        assertEquals(payment,store.mixed(sale.id))
        assertEquals(17000L,ops.openCash()!!.expected)
        assertEquals(Drawer(9750L,200L),store.expectedDrawer(ops.openCash()!!))
        assertEquals(9750L,countedCents(mapOf(5000L to 1L,250L to 19L)))
        assertTrue(runCatching{payment.copy(card=10001).change(10000)}.isFailure)
    }
    @Test fun discountsRespectReturns(){
        store.saveProduct(Product("a","Pan","","",100,1000,5000,""))
        val ops=BusinessOps(store)
        ops.startCash(0,"Prueba")
        val id=store.saveParty("cliente","Ana","")
        ops.saveSettings(mapOf("promo" to "5","loyal" to "10","loyal_min" to "9.50"))
        val sale=store.charge(mapOf("a" to 1000L),id,"Tarjeta",quotedDiscount=5)
        assertEquals(950L,sale.total)
        assertEquals(10,store.discountFor(id))
        store.refund(sale.id,"r","Prueba",mapOf(store.returnLines(sale.id).single().id to 1000L),950)
        assertEquals(5,store.discountFor(id))
    }
    @Test fun cashierIdentityAndTurnHistory(){
        val a=store.addCashier("Alex","123","FICTICIO","Prueba","")
        val b=store.addCashier("Alex","456")
        val ops=BusinessOps(store)
        ops.startCash(10000,"Alex",a)
        assertEquals(a,ops.openCash()!!.cashierId)
        assertTrue(runCatching{ops.cashMove(100,"",true)}.isFailure)
        ops.cashMove(1000,"Retiro a caja fuerte",true)
        assertEquals(-500L,ops.closeCash(8500))
        ops.startCash(2000,"Alex",b)
        assertEquals(200L,ops.closeCash(2200))
        val backup=store.sheets()
        assertFalse(backup.toString().contains("FICTICIO"))
        store.restore(backup)
        val history=ops.cashHistory()
        assertEquals(a,history.single{it.cashierId==a}.cashierId)
        assertEquals(b,history.single{it.cashierId==b}.cashierId)
        assertEquals("FICTICIO",store.cashierProfiles().single{it.id==a}.document)
        assertEquals("Retiro a caja fuerte",ops.cashMoves(history.single{it.cashierId==a}.id).single().note)
    }
    @Test fun expiredLotCannotBeSold(){
        val v=Variant("L1","2001-01-01","M","Azul")
        assertTrue(runCatching{v.copy(expires="2027-02-29").checked()}.isFailure)
        val product=Product("a","Tela","","",100,1000,5000,"",variant=v)
        store.saveProduct(product)
        BusinessOps(store).startCash(0,"Prueba")
        store.restore(store.sheets())
        assertTrue(runCatching{store.charge(mapOf("a" to 1000L),null,"Tarjeta")}.isFailure)
        assertEquals(5000L,store.products().single().qty)
        assertTrue(store.sales().isEmpty())
    }
}
