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
  const sheet=auto && paper(luminance(ctx.getImageData(0,0,canvas.width,canvas.height).data),canvas.width,canvas.height)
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
  return {canvas,cropped:!!sheet}
}
