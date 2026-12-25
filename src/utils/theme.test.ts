import {readFileSync} from 'node:fs'
import {describe,expect,it} from 'vitest'
import {colors,parseAccent} from '../components/common/palette'

const css=readFileSync('src/style.css','utf8')
const light=(hex:string)=>{
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  return .2126*r!+.7152*g!+.0722*b!
}
const contrast=(a:string,b:string)=>{
  const [x,y]=[light(a),light(b)].sort((m,n)=>n-m)
  return (x!+.05)/(y!+.05)
}
const slate=(n:number)=>new RegExp('--color-slate-'+n+': *(#[0-9a-f]{6})').exec(css)![1]!

describe('accent colours',()=>{
  it('starts blue, keeps an earlier choice and ignores unknown values',()=>{
    expect(parseAccent(null)).toBe('blue')
    expect(parseAccent('green')).toBe('green')
    expect(parseAccent('toString')).toBe('blue')
  })
  it.each(Object.keys(colors) as (keyof typeof colors)[])('%s stays readable on buttons, tints and dark cards',name=>{
    const block=css.slice(css.indexOf('[data-accent='+name+']'))
    const tone=(n:number)=>new RegExp('--a'+n+': *(#[0-9a-f]{6})').exec(block)![1]!
    expect(tone(600)).toBe(colors[name].color)
    for(const [text,back] of [['#ffffff',tone(600)],['#ffffff',tone(700)],[tone(700),tone(50)],[tone(800),tone(100)],[tone(300),slate(800)]])
      expect(contrast(text!,back!)).toBeGreaterThanOrEqual(4.5)
  })
  it('keeps secondary text readable on the page and on cards',()=>{
    for(const [text,back] of [[slate(500),slate(100)],[slate(500),'#ffffff'],[slate(300),slate(800)],[slate(400),slate(800)]])
      expect(contrast(text!,back!)).toBeGreaterThanOrEqual(4.5)
  })
})
