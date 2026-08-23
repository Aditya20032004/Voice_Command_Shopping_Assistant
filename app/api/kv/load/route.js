import { kv } from '@vercel/kv'
import fs from 'fs/promises'
import path from 'path'

const FALLBACK_PATH = path.resolve(process.cwd(), 'voice_command_kv.json')

async function fsGet(clientId){
  try{
    const raw = await fs.readFile(FALLBACK_PATH,'utf8')
    const obj = JSON.parse(raw || '{}')
    return obj[clientId] || null
  }catch(e){ return null }
}

export async function POST(req){
  try{
    const { clientId } = await req.json()
    if(!clientId) return new Response(JSON.stringify({ error: 'missing clientId' }),{status:400})
    try{
      const raw = await kv.get(`shopping:${clientId}`)
      if(!raw) return new Response(JSON.stringify({ list: [] }),{status:200})
      try{ return new Response(JSON.stringify({ list: JSON.parse(raw) }),{status:200}) }catch(e){ return new Response(JSON.stringify({ list: [] }),{status:200}) }
    }catch(e){
      // fallback to local file store for dev when KV is not configured
      try{
        const raw = await fsGet(clientId)
        if(!raw) return new Response(JSON.stringify({ list: [] }),{status:200})
        return new Response(JSON.stringify({ list: raw }),{status:200})
      }catch(err){
        console.error('KV load failed', err)
        return new Response(JSON.stringify({ list: [] }),{status:200})
      }
    }
  }catch(e){
    console.error('KV load failed', e)
    return new Response(JSON.stringify({ list: [] }),{status:200})
  }
}
