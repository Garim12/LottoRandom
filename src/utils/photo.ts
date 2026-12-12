// Find the light sheet against the outer background. Use a small sampling grid
// for geometry and the original pixels for the actual OCR image.
export function paper(gray: Uint8Array, w:number, h:number) {
  const edge:number[] = []
  for (let y=0;y<h;y++) for (let x=0;x<w;x++)
    if (!x || !y || x===w-1 || y===h-1) edge.push(gray[y*w+x]!)
  const background = edge.sort((a,b)=>a-b)[Math.floor(edge.length/2)]!
  let brightest = 0
  for (const v of gray) brightest = Math.max(brightest,v)
  if (brightest-background < 38) return null
  const threshold = background+(brightest-background)*0.55
  const points:number[][]=[]
  for (let y=0;y<h;y++) {
    let left=w,right=-1,count=0
    for (let x=0;x<w;x++) if (gray[y*w+x]!>threshold) {
      left=Math.min(left,x); right=x; count++
    }
    if (count>w*0.18 && count>(right-left)*0.55) points.push([y,left,right])
  }
  if (points.length<h*0.24) return null
  const middle=points.slice(Math.floor(points.length*0.18),Math.ceil(points.length*0.82))
  const mean=(i:number)=>middle.reduce((a,p)=>a+p[i]!,0)/middle.length
  const y=mean(0), x=(mean(1)+mean(2))/2
  const slope=middle.reduce((a,p)=>a+(p[0]!-y)*((p[1]!+p[2]!)/2-x),0)/
    Math.max(1,middle.reduce((a,p)=>a+(p[0]!-y)**2,0))
  if (Math.abs(slope)>0.36) return null
  const width=(mean(2)-mean(1)+1)/Math.hypot(1,slope)
  const height=(points.at(-1)![0]!-points[0]![0]!+1)*Math.hypot(1,slope)
  if (width*height<w*h*0.14) return null
  return { x,y,width:width*1.05,height:height*1.06,angle:Math.atan(slope) }
}

type Point={x:number,y:number}
type Quad=[Point,Point,Point,Point]
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)

// Four extrema of a high-contrast document. Reject cropped or irregular silhouettes.
export function corners(gray:Uint8Array,w:number,h:number):Quad|null {
  const edge:number[]=[]
  for(let x=0;x<w;x++)edge.push(gray[x]!,gray[(h-1)*w+x]!)
  for(let y=0;y<h;y++)edge.push(gray[y*w]!,gray[y*w+w-1]!)
  const bg=edge.sort((a,b)=>a-b)[Math.floor(edge.length/2)]!
  let peak=0
  for(const n of gray)peak=Math.max(n,peak)
  if(peak-bg<38)return null
  const threshold=bg+(peak-bg)*.55
  const points:Point[]=[]
  const scores=[-Infinity,-Infinity,-Infinity,-Infinity]
  let count=0
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x
    if(gray[i]!<threshold||gray[i-1]!+gray[i+1]!+gray[i+w]!+gray[i-w]!<threshold*3)continue
    count++
    const values=[-x-y,x-y,x+y,y-x]
    for(let k=0;k<4;k++)if(values[k]!>scores[k]!){
      scores[k]=values[k]!
      points[k]={x,y}
    }
  }
  if(points.length!==4||points.some(p=>p.x<=1||p.y<=1||p.x>=w-2||p.y>=h-2))return null
  let area=0
  for(let i=0;i<4;i++){
    const a=points[i]!,b=points[(i+1)%4]!,c=points[(i+2)%4]!
    const ab=distance(a,b),bc=distance(b,c)
    const cross=(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x)
    if(ab<Math.min(w,h)*.18||cross<.72*ab*bc)return null
    area+=(a.x*b.y-a.y*b.x)/2
  }
  if(area<w*h*.14||count<area*.53||count>area*1.12)return null
  return points as Quad
}

// Project a unit square onto the detected quadrilateral.
export function projection([a,b,c,d]:Quad){
  const dx=b.x-c.x,dy=b.y-c.y,ex=d.x-c.x,ey=d.y-c.y
  const sx=a.x-b.x+c.x-d.x,sy=a.y-b.y+c.y-d.y
  const det=dx*ey-ex*dy
  if(Math.abs(det)<1e-6)throw Error('용지 모서리를 확인하세요.')
  const g=(sx*ey-ex*sy)/det,k=(dx*sy-sx*dy)/det
  return (u:number,v:number)=>{
    const z=1+g*u+k*v
    return {x:(a.x+(b.x*(1+g)-a.x)*u+(d.x*(1+k)-a.x)*v)/z,
      y:(a.y+(b.y*(1+g)-a.y)*u+(d.y*(1+k)-a.y)*v)/z}
  }
}
function rectify(img:ImageBitmap,quad:Quad,ratio:number,ctx:CanvasRenderingContext2D){
  const scale=Math.min(1,2400/Math.max(img.width,img.height))
  const w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale))
  ctx.canvas.width=w;ctx.canvas.height=h
  ctx.drawImage(img,0,0,w,h)
  const pixels=ctx.getImageData(0,0,w,h).data
  const [a,b,c,d]=quad
  const width=Math.max(distance(a,b),distance(c,d)),height=Math.max(distance(a,d),distance(b,c))
  const zoom=Math.min(3/ratio,2200/Math.max(width,height))
  const W=Math.round(width*zoom),H=Math.round(height*zoom)
  ctx.canvas.width=W;ctx.canvas.height=H
  const output=ctx.createImageData(W,H)
  const map=projection(quad)
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const p=map((x/W-.5)*1.025+.5,(y/H-.5)*1.025+.5)
    const col=Math.min(w-1,Math.max(0,Math.round(p.x*scale/ratio)))
    const row=Math.min(h-1,Math.max(0,Math.round(p.y*scale/ratio)))
    const src=4*(row*w+col),dest=4*(y*W+x)
    output.data[dest]=pixels[src]!
    output.data[dest+1]=pixels[src+1]!
    output.data[dest+2]=pixels[src+2]!
    output.data[dest+3]=255
  }
  ctx.putImageData(output,0,0)
}

function luminance(data:Uint8ClampedArray) {
  const gray = new Uint8Array(data.length/4)
  for (let i=0;i<gray.length;i++) {
    const j=4*i
    gray[i]=(data[j]!*77+data[j+1]!*150+data[j+2]!*29)>>8
  }
  return gray
}

export function prepare(img:ImageBitmap,auto:boolean) {
  const canvas=document.createElement('canvas')
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!
  const ratio=320/Math.max(img.width,img.height)
  canvas.width=Math.max(1,Math.round(img.width*ratio))
  canvas.height=Math.max(1,Math.round(img.height*ratio))
  ctx.drawImage(img,0,0,canvas.width,canvas.height)
  const small=auto?luminance(ctx.getImageData(0,0,canvas.width,canvas.height).data):null
  const quad=small&&corners(small,canvas.width,canvas.height)
  const sheet=!quad && small && paper(small,canvas.width,canvas.height)
  if(quad)rectify(img,quad,ratio,ctx)
  else {
  const width=sheet?sheet.width/ratio:img.width, height=sheet?sheet.height/ratio:img.height
  const scale=Math.min(3,2200/Math.max(width,height))
  canvas.width=Math.max(1,Math.round(width*scale))
  canvas.height=Math.max(1,Math.round(height*scale))
  ctx.fillStyle='white'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.translate(canvas.width/2,canvas.height/2)
  if (sheet) ctx.rotate(sheet.angle)
  ctx.scale(scale,scale)
  ctx.drawImage(img,sheet?-sheet.x/ratio:-width/2,sheet?-sheet.y/ratio:-height/2)
  }
  if (auto) {
    const {width:w,height:h}=canvas
    const pixels=ctx.getImageData(0,0,w,h)
    const gray=luminance(pixels.data)
    // Integral image gives a local brightness estimate even under uneven shadows.
    const stride=w+1
    const sum=new Uint32Array(stride*(h+1))
    for (let y=0;y<h;y++) {
      let row=0
      for (let x=0;x<w;x++) {
        row+=gray[y*w+x]!
        sum[(y+1)*stride+x+1]=sum[y*stride+x+1]!+row
      }
    }
    const radius=Math.max(20,Math.round(w/24))
    for (let y=0;y<h;y++) {
      const top=Math.max(0,y-radius),bottom=Math.min(h,y+radius+1)
      for (let x=0;x<w;x++) {
        const left=Math.max(0,x-radius),right=Math.min(w,x+radius+1)
        const avg=(sum[bottom*stride+right]!-sum[top*stride+right]!-sum[bottom*stride+left]!+sum[top*stride+left]!)/((right-left)*(bottom-top))
        const i=y*w+x
        const value=255+(gray[i]!-avg+6)*2
        pixels.data[i*4]=pixels.data[i*4+1]=pixels.data[i*4+2]=value
      }
    }
    ctx.putImageData(pixels,0,0)
  }
  return {canvas,cropped:!!sheet||!!quad,perspective:!!quad}
}
