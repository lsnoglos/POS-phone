package com.nexopos.free

import java.util.Base64
import java.util.UUID
import java.nio.ByteBuffer

object InternalCode {
    fun encode(id:String):String {
        val uuid=UUID.fromString(id)
        require(uuid.toString().equals(id,true)){"ID de producto no compatible con CODE 128"}
        val data=ByteBuffer.allocate(16).putLong(uuid.mostSignificantBits).putLong(uuid.leastSignificantBits).array()
        return "NX:"+Base64.getUrlEncoder().withoutPadding().encodeToString(data)
    }
    fun decode(code:String):String? {
        if(!code.matches(Regex("NX:[a-zA-Z0-9_-]{22}"))) return null
        val data=ByteBuffer.wrap(Base64.getUrlDecoder().decode(code.substring(3)))
        val id=UUID(data.long,data.long).toString()
        return id.takeIf{encode(it)==code}
    }
}
