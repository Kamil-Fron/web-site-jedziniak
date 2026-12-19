// Read only the header of a public image. Never decode pixels in the Worker.
export function imageDimensions(bytes){
 if(!bytes)return null
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes)
 if(b.length<24)return null
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength)
 const at=(i,str)=>[...str].every((c,j)=>b[i+j]===c.charCodeAt(0))
 const result=(w,h)=>w>0&&h>0&&w<=65535&&h<=65535?[w,h]:null
 if(b[0]===137&&at(1,'PNG\r\n\x1a\n')&&at(12,'IHDR'))return result(v.getUint32(16),v.getUint32(20))
 if(at(0,'RIFF')&&at(8,'WEBP')){
  if(at(12,'VP8X')&&b.length>=30)return result(1+b[24]+(b[25]<<8)+(b[26]<<16),1+b[27]+(b[28]<<8)+(b[29]<<16))
  if(at(12,'VP8L')&&b.length>=25&&b[20]===47){
   const bits=v.getUint32(21,true)
   return result(1+(bits&16383),1+((bits>>>14)&16383))
  }
  if(at(12,'VP8 ')&&b.length>=30&&b[23]===157&&b[24]===1&&b[25]===42)return result(v.getUint16(26,true)&16383,v.getUint16(28,true)&16383)
  return null
 }
 if(b[0]!==255||b[1]!==216)return null
 for(let i=2;i+4<b.length;){
  if(b[i++]!==255)return null
  while(b[i]===255)i++
  const marker=b[i++]
  if(marker===218||marker===217||i+2>b.length)return null
  if(marker===1||(marker>=208&&marker<=215))continue
  const size=v.getUint16(i)
  if(size<2||i+size>b.length)return null
  if(marker>=192&&marker<=207&&![196,200,204].includes(marker)&&size>=8)return result(v.getUint16(i+5),v.getUint16(i+3))
  i+=size
 }
 return null
}
