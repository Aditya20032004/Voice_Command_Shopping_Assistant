import OpenAI from 'openai'

// Create an OpenAI client only when the key looks like an OpenAI key (starts with `sk-`).
// Treat `gsk_`-prefixed keys as Groq keys and prefer calling the Groq endpoint.
const openaiClient = process.env.GROQ_API_KEY && String(process.env.GROQ_API_KEY).startsWith('sk-') ? new OpenAI({ apiKey: process.env.GROQ_API_KEY }) : null

// Remove markdown fences if the model wraps JSON in ```json blocks
function stripFences(text){
  return text.replace(/^```json\n?|```$/g,'').trim()
}

export async function POST(req){
  try{
    const { text, existingList } = await req.json()
    if(!text) return new Response(JSON.stringify({ error: 'No text provided' }),{status:400})

    // If no GROQ/OpenAI API key is provided, use a lightweight local parser for demo/testing.
    if(!process.env.GROQ_API_KEY){
      const t = (text||'').toLowerCase()
      if(t.includes('add')){
        const m = t.match(/add\s+(\d+)?\s*(?:x\s*)?(.+?)(?:\s+to\s+(\w+))?$/i)
        const qty = m && m[1]? Number(m[1]) : 1
        const item = m && m[2]? m[2].trim() : t.replace(/add/,'').trim()
        const category = m && m[3]? m[3].toLowerCase() : 'other'
        return new Response(JSON.stringify({ action: 'add', item: item || 'item', quantity: qty, category: category, substitute_suggestion: null, note: null }),{status:200})
      }
      if(t.includes('remove') || t.includes('delete')){
        const m = t.match(/(?:remove|delete)\s+(.+)/i)
        const item = m && m[1]? m[1].trim() : t.replace(/remove|delete|please/gi,'').trim()
        return new Response(JSON.stringify({ action: 'remove', item: item || 'item' }),{status:200})
      }
      if(t.includes('search') || t.includes('find')){
        const item = t.replace(/search|find|for|please/gi,'').trim()
        return new Response(JSON.stringify({ action: 'search', item: item || '' }),{status:200})
      }
      // default fallback
      return new Response(JSON.stringify({ action: 'add', item: t, quantity:1, category:'other', substitute_suggestion:null, note:null }),{status:200})
    }

    // System prompt enforces JSON-only replies using the expected schema
    const system = `You are a JSON-only parser for shopping list voice commands. Respond with only valid JSON matching this schema:\n{\n  "action": "add | remove | update_quantity | search",\n  "item": "string",\n  "quantity": number,\n  "category": "dairy | produce | snacks | beverages | household | other",\n  "substitute_suggestion": "string or null",\n  "note": "string or null",\n  "maxPrice": number\n}`

    const prompt = `Parse the user command into the schema. If unsure, pick plausible defaults. User command: "${text.replace(/"/g,'\\"')}"` 

    // Call the model with a short max_tokens to avoid long responses
    let raw = ''
    // If a GROQ API URL is provided, prefer calling it as an OpenAI-compatible endpoint.
    // Also, treat keys prefixed with `gsk_` as Groq keys and call the Groq endpoint
    const hasGroqKey = process.env.GROQ_API_KEY && String(process.env.GROQ_API_KEY).startsWith('gsk_')
    if(process.env.GROQ_API_KEY && (process.env.GROQ_API_URL || hasGroqKey)){
      try{
        const base = process.env.GROQ_API_URL ? process.env.GROQ_API_URL.replace(/\/+$/,'') : 'https://api.groq.com/v1'
        const url = base + '/chat/completions'
        const r = await fetch(url,{
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${process.env.GROQ_API_KEY}`
          },
          // Use a Groq-hosted model available on the account. "groq/compound-mini" supports json_mode.
          body: JSON.stringify({ model: 'groq/compound-mini', messages:[{role:'system',content:system},{role:'user',content:prompt}], max_tokens: 200 })
        })
        const j = await r.json()
        raw = j.choices?.[0]?.message?.content || j.output?.[0]?.content?.[0]?.text || ''
      }catch(e){
        // if GROQ call fails, continue to error handling below
          throw e
      }
    }else if(openaiClient){
      // Use the OpenAI client when an OpenAI-style (gsk_) key is present
      const resp = await openaiClient.chat.completions.create({ model: 'gpt-4o-mini', messages: [{role:'system',content:system},{role:'user',content:prompt}], max_tokens: 200 })
      raw = resp.choices?.[0]?.message?.content || ''
    }else{
      // No external LLM available; this path will be bypassed by the offline fallback earlier.
      raw = ''
    }
    const jsonText = stripFences(raw)
    try{
      const parsed = JSON.parse(jsonText)
      return new Response(JSON.stringify(parsed),{status:200})
    }catch(err){
      console.debug('LLM parse error')
        return new Response(JSON.stringify({ error: 'Failed to parse LLM response' }),{status:500})
    }
  }catch(e){
    console.debug('LLM request failed')
    return new Response(JSON.stringify({ error: 'LLM API request failed' }),{status:500})
  }
}
