package com.nexopos.free

import android.animation.ValueAnimator
import android.graphics.*
import android.view.View
import android.view.ViewGroup
import android.view.animation.LinearInterpolator
import android.view.animation.OvershootInterpolator
import kotlin.math.*

enum class Moment { ADD, SAVE, PAID }

fun View.springPress(){
    if(!ValueAnimator.areAnimatorsEnabled())return
    animate().cancel()
    scaleX=.93f
    scaleY=.93f
    rotationX=12f
    animate().scaleX(1f).scaleY(1f).rotationX(0f).setDuration(260).setInterpolator(OvershootInterpolator(1.6f)).start()
}

// A transient canvas overlay never takes focus or participates in hit testing.
fun View.celebrate(event:Moment,brand:Int,start:PointF?=null,target:View?=null,
                   photo:Bitmap?=null,initials:String=""){
    val host=this
    post{
        if(!host.isAttachedToWindow || host.width==0 || host.height==0 || !ValueAnimator.areAnimatorsEnabled())return@post
        // Only ViewGroupOverlay accepts a View; ViewOverlay accepts Drawables.
        val overlay=(host as? ViewGroup)?.overlay ?: return@post
        val origin=IntArray(2)
        host.getLocationOnScreen(origin)
        val end=IntArray(2)
        target?.getLocationOnScreen(end)
        val density=resources.displayMetrics.density
        val x0=start?.x?.minus(origin[0])?:host.width*.35f
        val y0=start?.y?.minus(origin[1])?:host.height*.42f
        val x1=if(target!=null)end[0]-origin[0]+target.width*.5f else host.width*.5f
        val y1=if(target!=null)end[1]-origin[1]+target.height*.5f else host.height*.48f
        val brush=Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply{
            typeface=Typeface.DEFAULT_BOLD;textAlign=Paint.Align.CENTER
        }
        val gold=0xffffcb52.toInt()
        val copper=0xff984610.toInt()
        val bounds=RectF(-21f,-21f,21f,21f)
        val layer=object:View(context){
            var t=0f
            override fun onDraw(canvas:Canvas){
                val u=1f-(1f-t)*(1f-t)
                val flight=event==Moment.ADD
                val x=if(flight)x0+(x1-x0)*u else x1
                val y=if(flight)y0+(y1-y0)*u-85f*density*sin(PI.toFloat()*u) else y1
                canvas.save()
                canvas.translate(x,y)
                canvas.scale(density,density)
                if(event==Moment.PAID){
                    brush.color=brand
                    canvas.drawRoundRect(-48f,8f,48f,42f,9f,9f,brush)
                    brush.color=Brand.text(brand)
                    canvas.drawRoundRect(-33f,15f,33f,20f,2f,2f,brush)
                    canvas.save()
                    canvas.clipRect(-48f,-120f,48f,18f)
                    canvas.translate(0f,-82f+130f*u)
                }
                canvas.save()
                if(flight){
                    val scale=1f-.65f*u
                    canvas.scale(scale,scale)
                    canvas.rotate(28f*sin(PI.toFloat()*t))
                    brush.color=brand;canvas.drawCircle(0f,0f,27f,brush)
                    brush.color=Color.WHITE;canvas.drawCircle(0f,0f,24f,brush)
                    if(photo!=null)canvas.drawBitmap(photo,null,bounds,brush)
                    else{
                        brush.color=0xff162a25.toInt();brush.textSize=18f
                        canvas.drawText(initials,0f,6f,brush)
                    }
                }else{
                    canvas.scale(.12f+.88f*abs(cos(t*2f*PI.toFloat())),1f)
                    brush.color=copper;canvas.drawCircle(0f,3f,26f,brush)
                    brush.color=gold;canvas.drawCircle(0f,0f,26f,brush)
                    brush.color=copper;brush.style=Paint.Style.STROKE;brush.strokeWidth=1.5f
                    canvas.drawCircle(0f,0f,21f,brush);brush.style=Paint.Style.FILL
                    brush.textSize=20f;canvas.drawText("C$",0f,7f,brush)
                }
                canvas.restore()
                if(event==Moment.PAID)canvas.restore()
                val burst=((t-.48f)*2f).coerceIn(0f,1f)
                if(burst>0f){
                    brush.color=gold;brush.strokeWidth=2.3f
                    repeat(8){
                        canvas.rotate(45f)
                        val r=28f+burst*30f
                        canvas.drawLine(0f,r,0f,r+12f*(1f-burst),brush)
                    }
                }
                canvas.restore()
            }
        }
        layer.layout(0,0,host.width,host.height)
        overlay.add(layer)
        ValueAnimator.ofFloat(0f,1f).apply{
            duration=if(event==Moment.ADD)425L else 650L
            interpolator=LinearInterpolator()
            addUpdateListener{
                layer.t=it.animatedFraction
                layer.alpha=((1f-layer.t)*5f).coerceIn(0f,1f)
                layer.invalidate()
            }
            addListener(object:android.animation.AnimatorListenerAdapter(){
                override fun onAnimationEnd(animation:android.animation.Animator){overlay.remove(layer)}
            })
            start()
        }
    }
}
