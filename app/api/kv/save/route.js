import { kv } from '@vercel/kv'
import fs from 'fs/promises'
import path from 'path'

const FALLBACK_PATH = path.resolve(process.cwd(), 'voice_command_kv.json')

async function fsSet(clientId, list){
  try{
    let obj = {}
    try{ const raw = await fs.readFile(FALLBACK_PATH,'utf8'); obj = JSON.parse(raw||'{}') }catch(e){}
    obj[clientId] = list || []
    await fs.writeFile(FALLBACK_PATH, JSON.stringify(obj, null, 2),'utf8')
    return true
  }catch(e){ return false }
}

export async function POST(req){
  try{
    const { clientId, list } = await req.json()
    if(!clientId) return new Response(JSON.stringify({ error: 'missing clientId' }),{status:400})
    // store as JSON string
    try{
      await kv.set(`shopping:${clientId}`, JSON.stringify(list || []))
      return new Response(JSON.stringify({ ok:true }),{status:200})
    }catch(e){
      // fallback to file store when KV isn't available
      const ok = await fsSet(clientId, list || [])
      if(ok) return new Response(JSON.stringify({ ok:true, fallback:true }),{status:200})
      console.error('KV save failed', e)
      return new Response(JSON.stringify({ error: 'KV save failed' }),{status:500})
    }
  }catch(e){
    console.error('KV save failed', e)
    return new Response(JSON.stringify({ error: 'KV save failed' }),{status:500})
  }
}
