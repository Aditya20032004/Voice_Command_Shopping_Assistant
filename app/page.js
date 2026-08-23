"use client"
import React, { useEffect, useState, useRef } from 'react'
import seasonalItems from '../data/seasonal-items.json'

const DEFAULT_PRODUCTS = [
  { name: 'Toothpaste', brand: 'Acme', price: 3.5, category: 'household', emoji: '🧼' },
  { name: 'Milk', brand: 'DairyFarm', price: 2.5, category: 'dairy', emoji: '🥛' },
  { name: 'Apples', brand: 'Orchard', price: 4.0, category: 'produce', emoji: '🍎' },
  { name: 'Chips', brand: 'Crunchy', price: 2.0, category: 'snacks', emoji: '🍿' },
  { name: 'Water Bottle', brand: 'Aqua', price: 1.0, category: 'beverages', emoji: '🥤' },
  { name: 'Soap', brand: 'CleanCo', price: 1.5, category: 'household', emoji: '🧴' },
  { name: 'Coffee', brand: 'RoastCo', price: 6.0, category: 'beverages', emoji: '☕' }
]

const CATEGORY_META = {
  dairy:      { label: 'Dairy',      emoji: '🥛', color: '#FFD23F' },
  produce:    { label: 'Produce',    emoji: '🍎', color: '#8BC34A' },
  snacks:     { label: 'Snacks',     emoji: '🍿', color: '#FF7A1A' },
  beverages:  { label: 'Beverages',  emoji: '🥤', color: '#4FB3BF' },
  household:  { label: 'Household',  emoji: '🧼', color: '#B085F5' },
  other:      { label: 'Other',      emoji: '🛒', color: '#C9C9C9' }
}

// Free-to-embed loop videos, tried in order. If all fail, an animated gradient
// takes over so the hero never breaks.
const HERO_VIDEO_SOURCES = [
  '/hero-loop.mp4'
]

function stripFences(text){
  return text.replace(/^```json\n?|```$/g,'').trim()
}

function getStockWarning(itemName, quantity = 1){
  const inventoryItem = seasonalItems.find(item => item.name.toLowerCase() === itemName.toLowerCase())
  if(!inventoryItem || typeof inventoryItem.stock !== 'number') return null
  if(inventoryItem.stock <= 0) return `⚠️ ${inventoryItem.name} is out of stock in this market right now.`
  if(quantity > inventoryItem.stock) return `⚠️ Only ${inventoryItem.stock} left for ${inventoryItem.name}. This market is running low.`
  if(inventoryItem.stock <= 2) return `⚠️ ${inventoryItem.name} is running low in this market right now.`
  return null
}

export default function Page(){
  const [list, setList] = useState([])
  const clientIdRef = useRef(null)
  const [transcript, setTranscript] = useState('')
  const transcriptRef = useRef('')
  const [listening, setListening] = useState(false)
  const [lang, setLang] = useState('en-US')
  const [message, setMessage] = useState(null)
  const recognitionRef = useRef(null)
  const [loading, setLoading] = useState(false)
  const [suggestions, setSuggestions] = useState([])
  const [seasonalPicks, setSeasonalPicks] = useState([])
  const [catalog] = useState(DEFAULT_PRODUCTS)
  const [textInput, setTextInput] = useState('')
  const saveTimer = useRef(null)
  const [videoSrcIndex, setVideoSrcIndex] = useState(0)
  const [videoFailed, setVideoFailed] = useState(false)

  useEffect(()=>{
    // load from localStorage first
    const saved = localStorage.getItem('shopping_list')
    if(saved){
      try{ setList(JSON.parse(saved)) }catch(e){}
    }

    // ensure a stable client id for KV storage
    let clientId = localStorage.getItem('vc_client_id')
    if(!clientId){ clientId = 'vc_' + Math.random().toString(36).slice(2,10); localStorage.setItem('vc_client_id', clientId) }
    clientIdRef.current = clientId;


    // try to load from KV (if available)
    (async ()=>{
      try{
        const res = await fetch('/api/kv/load',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ clientId: clientId })})
        if(!res.ok) return
        const j = await res.json()
        if(j && Array.isArray(j.list) && j.list.length>0){
          setList(j.list)
        }
      }catch(e){ /* ignore */ }
    })()
  },[])

  useEffect(()=>{
    // persist locally
    localStorage.setItem('shopping_list', JSON.stringify(list))
    // also persist to KV (debounced)
    if(!clientIdRef.current) return
    if(saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(async ()=>{
      try{
        await fetch('/api/kv/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ clientId: clientIdRef.current, list })})
      }catch(e){ /* ignore save errors */ }
    }, 800)
  },[list])

  useEffect(()=>{
    const currentMonth = new Date().getMonth() + 1
    const monthItems = seasonalItems.filter(item => Array.isArray(item.months) && item.months.includes(currentMonth))
    if(monthItems.length === 0){
      setSeasonalPicks(seasonalItems.slice(0, 2))
      return
    }
    let startIndex = 0
    const nextPicks = () => {
      const picks = [
        monthItems[startIndex % monthItems.length],
        monthItems[(startIndex + 1) % monthItems.length],
      ].filter(Boolean)
      setSeasonalPicks(picks)
      startIndex = (startIndex + 2) % monthItems.length
    }
    nextPicks()
    const timer = setInterval(nextPicks, 5000)
    return ()=>clearInterval(timer)
  },[])

  useEffect(()=>{
    if(suggestions.length > 0) return
    const currentMonth = new Date().getMonth() + 1
    const listNames = new Set(list.map(item => item.name.toLowerCase()))
    const recommended = seasonalItems
      .filter(item => Array.isArray(item.months) && item.months.includes(currentMonth))
      .filter(item => !listNames.has(item.name.toLowerCase()))
      .slice(0, 4)
      .map(item => `${item.name} · ${item.note}`)
    if(recommended.length > 0) {
      setSuggestions(recommended)
    }
  },[list, suggestions.length])

  useEffect(()=>{
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if(!SpeechRecognition) return
    const r = new SpeechRecognition()
    // Configure recognition: single-shot with interim results for live feedback
    r.continuous = false
    r.interimResults = true
    r.lang = lang

    // `onresult` provides interim and final transcripts; we merge them for UI
    r.onresult = (e)=>{
      let interim = ''
      let final = ''
      for(let i=0;i<e.results.length;i++){
        const res = e.results[i]
        if(res.isFinal) final += res[0].transcript
        else interim += res[0].transcript
      }
      const nextTranscript = final || interim
      transcriptRef.current = nextTranscript
      setTranscript(nextTranscript)
    }

    // Surface microphone errors clearly to the user and provide friendlier text
    r.onerror = (ev)=>{
      const code = ev && ev.error ? ev.error : 'unknown'
      let friendly = 'Microphone error: ' + code
      if(code === 'network') friendly = 'Speech recognition is unavailable in this browser session. Microphone access may still be granted, but voice commands cannot run here.'
      if(code === 'not-allowed' || code === 'permission_denied' || code === 'permission') friendly = 'Microphone permission denied — enable microphone in your browser settings and reload the page.'
      setMessage(friendly)
      setListening(false)
    }

    // When recognition ends, we stop listening and submit the final transcript
    r.onend = ()=>{
      setListening(false)
      if(transcriptRef.current) handleSubmit(transcriptRef.current)
    }

    recognitionRef.current = r
  },[lang])

  async function handleSubmit(text){
    if(!text || text.trim().length===0){ setMessage("Didn't catch that, try again"); return }
    setLoading(true)
    setMessage(null)
    try{
      const res = await fetch('/api/parse-command',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text, existingList:list})})
      const data = await res.json()
      if(!res.ok) throw new Error(data?.error || 'API error')
      // Apply the parsed LLM action to the local shopping list
      applyAction(data)
    }catch(err){
      setMessage('Error: '+err.message)
    }finally{ setLoading(false); setTranscript('') }
  }

  function applyAction(action){
    if(!action || !action.action) { setMessage('Unrecognized action'); return }
    const act = action.action
    if(act==='add'){
      const item = { name: action.item, quantity: action.quantity||1, category: action.category||'other', note: action.note||null }
      setList(prev=>[...prev,item])
      setMessage(`✅ Added ${item.quantity} ${item.name} to ${item.category}`)
      if(action.substitute_suggestion) setSuggestions(s=>[action.substitute_suggestion,...s].slice(0,5))
      const seasonalMatch = seasonalItems.find(seasonal => seasonal.name.toLowerCase() === item.name.toLowerCase())
      if(seasonalMatch) {
        setSuggestions(s=>[`Seasonal pick: ${seasonalMatch.name} · ${seasonalMatch.note}`, ...s].slice(0,5))
      }
      const stockWarning = getStockWarning(item.name, item.quantity || 1)
      if(stockWarning) setMessage(stockWarning)
    }else if(act==='remove'){
      setList(prev=>prev.filter(i=>i.name.toLowerCase()!==action.item.toLowerCase()))
      setMessage(`✅ Removed ${action.item}`)
    }else if(act==='update_quantity'){
      setList(prev=>prev.map(i=> i.name.toLowerCase()===action.item.toLowerCase()?{...i,quantity:action.quantity||i.quantity}:i))
      setMessage(`✅ Updated quantity for ${action.item}`)
    }else if(act==='search'){
      const q = action.item.toLowerCase()
      const maxPrice = action.maxPrice||Infinity
      const matches = catalog.filter(p=>p.name.toLowerCase().includes(q) && p.price<=maxPrice)
      setMessage(matches.length?`Found ${matches.length} matches`:'No matches')
      setSuggestions(matches.map(m=>m.name))
    }
  }

  async function startListening(){
    const r = recognitionRef.current
    if(!r){ setMessage('Voice input is not supported in this browser. You can still use the typed command box below.'); return }
    setMessage('Requesting microphone access...')
    // Ask for microphone access using getUserMedia first to surface permission prompts/errors immediately
    const ensureMic = async ()=>{
      if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return true
      try{
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        // stop immediately; we only wanted the permission
        stream.getTracks().forEach(t=>t.stop())
        return true
      }catch(err){
        // Map common errors to friendly messages
        if(err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')){
          setMessage('Microphone permission denied — allow microphone access in your browser and reload the page.')
        }else if(err && err.name === 'NotFoundError'){
          setMessage('No microphone found. Check your OS settings or connect a microphone.')
        }else{
          setMessage('Microphone unavailable: '+(err && err.message ? err.message : String(err)))
        }
        return false
      }
    }
    try{
      const ok = await ensureMic()
      if(!ok) return
      transcriptRef.current = ''
      setTranscript('')
      r.lang = lang
      r.start()
      setListening(true)
      setMessage(null)
    }catch(e){ setMessage('Microphone unavailable: '+(e && e.message ? e.message : String(e))) }
  }

  function addFromCatalog(p){
    let nextQuantity = 1
    setList(prev=>{
      const existing = prev.find(i=>i.name.toLowerCase()===p.name.toLowerCase())
      if(existing){
        nextQuantity = (existing.quantity||1) + 1
        return prev.map(i=> i.name.toLowerCase()===p.name.toLowerCase() ? {...i, quantity:(i.quantity||1)+1} : i)
      }
      return [...prev, { name:p.name, quantity:1, category:p.category, note:null }]
    })
    const stockWarning = getStockWarning(p.name, nextQuantity)
    if(stockWarning) setMessage(stockWarning)
    else setMessage(`✅ Added ${p.name}`)
  }

  function handleVideoError(){
    if(videoSrcIndex < HERO_VIDEO_SOURCES.length-1){
      setVideoSrcIndex(i=>i+1)
    }else{
      setVideoFailed(true)
    }
  }

  const totalItems = list.reduce((sum,i)=> sum + (i.quantity||1), 0)
  const categoryOrder = ['dairy','produce','snacks','beverages','household','other']

  return (
    <div className="vc-app">
      <style dangerouslySetInnerHTML={{__html: `
        @import url('https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;700;800&family=Inter:wght@400;500;600;700&display=swap');

        .vc-app{
          --green:#12805C;
          --green-dark:#0B5E43;
          --mango:#FF7A1A;
          --yellow:#FFD23F;
          --bg:#FAF9F5;
          --ink:#1B1F1D;
          --muted:#6B7570;
          --card:#FFFFFF;
          font-family:'Inter',sans-serif;
          background:var(--bg);
          color:var(--ink);
          min-height:100vh;
          padding-bottom:76px;
        }
        .vc-app *{ box-sizing:border-box; }
        .vc-headline, .vc-logo, .vc-cat-label, .vc-section-title{ font-family:'Baloo 2', sans-serif; }

        /* Header */
        .vc-header{
          position:sticky; top:0; z-index:40;
          display:flex; align-items:center; justify-content:space-between;
          gap:12px; padding:12px 20px;
          background:var(--green); color:#fff;
          box-shadow:0 2px 10px rgba(0,0,0,0.12);
        }
        .vc-logo{ font-size:22px; font-weight:800; display:flex; align-items:center; gap:6px; }
        .vc-logo span.tag{ background:var(--yellow); color:var(--ink); font-size:11px; font-weight:700; padding:2px 8px; border-radius:20px; font-family:'Inter',sans-serif; }
        .vc-lang-select{
          background:rgba(255,255,255,0.15); color:#fff; border:1px solid rgba(255,255,255,0.4);
          border-radius:20px; padding:6px 12px; font-size:13px; font-weight:600;
        }
        .vc-lang-select option{ color:#000; }
        .vc-cart-pill{
          display:flex; align-items:center; gap:6px; background:var(--mango);
          padding:8px 14px; border-radius:24px; font-weight:700; font-size:14px; white-space:nowrap;
        }

        /* Hero */
        .vc-hero{
          position:relative; overflow:hidden; min-height:300px;
          display:flex; flex-direction:column; align-items:center; justify-content:center;
          text-align:center; padding:32px 16px;
        }
        .vc-hero video{
          position:absolute; inset:0; width:100%; height:100%; object-fit:cover; z-index:0;
        }
        .vc-hero.vc-fallback-bg{
          background:linear-gradient(120deg,var(--green),var(--green-dark),#0a4a35,var(--green));
          background-size:300% 300%;
          animation:vc-gradient-move 10s ease infinite;
        }
        @keyframes vc-gradient-move{
          0%{background-position:0% 50%;} 50%{background-position:100% 50%;} 100%{background-position:0% 50%;}
        }
        .vc-hero-overlay{
          position:absolute; inset:0; z-index:1;
          background:linear-gradient(180deg, rgba(11,42,30,0.55) 0%, rgba(11,42,30,0.78) 100%);
        }
        .vc-hero-content{ position:relative; z-index:2; max-width:520px; }
        .vc-headline{ color:#fff; font-size:30px; font-weight:800; margin:0 0 6px; line-height:1.15; }
        .vc-subline{ color:rgba(255,255,255,0.85); font-size:14px; margin:0 0 22px; }

        .vc-mic-wrap{ position:relative; display:inline-flex; align-items:center; justify-content:center; margin-bottom:14px; }
        .vc-mic-btn{
          position:relative; z-index:2; width:76px; height:76px; border-radius:50%;
          background:var(--mango); border:4px solid #fff; color:#fff; font-size:28px;
          cursor:pointer; box-shadow:0 6px 18px rgba(0,0,0,0.3);
          transition:transform .15s ease;
        }
        .vc-mic-btn:active{ transform:scale(0.94); }
        .vc-mic-ring{
          position:absolute; width:76px; height:76px; border-radius:50%;
          border:3px solid var(--yellow); opacity:0;
        }
        .vc-mic-wrap.listening .vc-mic-ring{
          animation:vc-pulse 1.4s ease-out infinite;
        }
        @keyframes vc-pulse{
          0%{ opacity:0.9; transform:scale(1); }
          100%{ opacity:0; transform:scale(2.1); }
        }
        .vc-transcript-chip{
          background:rgba(255,255,255,0.95); color:var(--ink); border-radius:14px;
          padding:10px 16px; font-size:14px; min-height:20px; max-width:460px; margin:0 auto;
          box-shadow:0 4px 14px rgba(0,0,0,0.15);
        }

        .vc-type-row{
          display:flex; gap:8px; margin-top:16px; max-width:460px; width:100%;
        }
        .vc-type-input{
          flex:1; padding:10px 14px; border-radius:24px; border:none; font-size:14px;
        }
        .vc-type-send{
          background:var(--yellow); color:var(--ink); border:none; border-radius:24px;
          padding:10px 18px; font-weight:700; cursor:pointer; font-size:14px;
        }

        /* Status message */
        .vc-status-bar{ max-width:900px; margin:14px auto 0; padding:0 16px; }
        .vc-message{
          background:#E9F7EF; color:var(--green-dark); border:1px solid #BFE8CE;
          padding:10px 14px; border-radius:10px; font-size:13px; font-weight:600;
        }
        .vc-loading{ color:var(--mango); font-size:13px; font-weight:600; padding:0 16px; max-width:900px; margin:10px auto 0; }

        /* Category chips */
        .vc-cat-scroller{
          display:flex; gap:10px; overflow-x:auto; padding:18px 16px 4px; max-width:900px; margin:0 auto;
          scrollbar-width:none;
        }
        .vc-cat-scroller::-webkit-scrollbar{ display:none; }
        .vc-cat-chip{
          flex:0 0 auto; display:flex; align-items:center; gap:6px;
          background:#fff; border-radius:22px; padding:8px 14px; font-size:13px;
          font-weight:700; box-shadow:0 2px 8px rgba(0,0,0,0.06); border:2px solid transparent;
        }

        .vc-section{ max-width:900px; margin:0 auto; padding:22px 16px 4px; }
        .vc-section-title{ font-size:20px; font-weight:700; margin:0 0 12px; display:flex; align-items:center; gap:8px; }
        .vc-section-title .count{ background:var(--green); color:#fff; font-size:12px; font-family:'Inter',sans-serif; padding:2px 9px; border-radius:12px; }

        /* Shopping list grouped */
        .vc-list-empty{
          background:#fff; border:2px dashed #E0DDD3; border-radius:14px; padding:28px; text-align:center; color:var(--muted); font-size:14px;
        }
        .vc-cat-group{ background:#fff; border-radius:14px; margin-bottom:12px; padding:14px 16px; box-shadow:0 2px 8px rgba(0,0,0,0.05); }
        .vc-cat-group-header{ display:flex; align-items:center; gap:8px; font-weight:700; font-size:14px; margin-bottom:8px; }
        .vc-cat-badge{ width:26px; height:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:14px; }
        .vc-item-row{
          display:flex; align-items:center; justify-content:space-between;
          padding:8px 0; border-top:1px solid #F1EFE8; font-size:14px;
        }
        .vc-item-row:first-of-type{ border-top:none; }
        .vc-item-qty{ background:var(--yellow); color:var(--ink); font-weight:700; border-radius:8px; padding:2px 8px; font-size:12px; margin-right:8px; }
        .vc-item-note{ color:var(--muted); font-size:12px; }

        /* Suggestions carousel */
        .vc-suggest-row{ display:flex; gap:10px; overflow-x:auto; padding-bottom:6px; }
        .vc-suggest-chip{
          flex:0 0 auto; background:#fff; border:1px solid #EFE7D6; border-radius:20px;
          padding:8px 14px; font-size:13px; font-weight:600; cursor:pointer; display:flex; align-items:center; gap:8px;
          box-shadow:0 2px 6px rgba(0,0,0,0.05);
        }

        /* Product grid */
        .vc-product-grid{
          display:grid; grid-template-columns:repeat(auto-fill, minmax(140px,1fr)); gap:12px;
        }
        .vc-product-card{
          background:#fff; border-radius:14px; padding:12px; box-shadow:0 2px 8px rgba(0,0,0,0.06);
          display:flex; flex-direction:column; gap:6px; position:relative;
        }
        .vc-product-emoji{
          width:100%; aspect-ratio:1/1; border-radius:10px; display:flex; align-items:center; justify-content:center;
          font-size:34px;
        }
        .vc-product-name{ font-weight:700; font-size:13px; }
        .vc-product-brand{ font-size:11px; color:var(--muted); }
        .vc-product-price{ font-weight:800; font-size:14px; color:var(--green-dark); }
        .vc-add-btn{
          margin-top:4px; border:1.5px dashed var(--green); background:#fff; color:var(--green);
          font-weight:700; font-size:12px; border-radius:8px; padding:6px; cursor:pointer;
        }
        .vc-add-btn:hover{ background:var(--green); color:#fff; }

        /* Sticky cart bar (mobile-first commerce pattern) */
        .vc-cart-bar{
          position:fixed; left:0; right:0; bottom:0; z-index:50;
          background:var(--green); color:#fff; display:flex; align-items:center; justify-content:space-between;
          padding:12px 20px; box-shadow:0 -4px 14px rgba(0,0,0,0.15);
          font-weight:700; font-size:14px;
        }
        .vc-cart-bar .vc-cart-bar-btn{
          background:var(--yellow); color:var(--ink); border:none; border-radius:20px; padding:8px 16px; font-weight:800; font-size:13px;
        }

        @media (min-width:640px){
          .vc-headline{ font-size:36px; }
          .vc-product-grid{ grid-template-columns:repeat(auto-fill, minmax(160px,1fr)); }
        }
      `}} />

      <header className="vc-header">
        <div className="vc-logo">🛒 VoiceCart <span className="tag">BETA</span></div>
        <select className="vc-lang-select" value={lang} onChange={e=>setLang(e.target.value)} aria-label="Voice language">
          <option value="en-US">English</option>
          <option value="hi-IN">Hindi</option>
        </select>
        <div className="vc-cart-pill">🧺 {totalItems}</div>
      </header>

      <section className={`vc-hero ${videoFailed ? 'vc-fallback-bg' : ''}`}>
        {!videoFailed && (
          <video
            src={HERO_VIDEO_SOURCES[videoSrcIndex]}
            autoPlay muted loop playsInline
            onError={handleVideoError}
          />
        )}
        <div className="vc-hero-overlay" />
        <div className="vc-hero-content">
          <h1 className="vc-headline">Just say it. We'll shop it.</h1>
          <p className="vc-subline">Speak naturally — "add milk", "I need 2 apples", "find toothpaste under $5"</p>

          <div className={`vc-mic-wrap ${listening ? 'listening' : ''}`}>
            <span className="vc-mic-ring" />
            <button className="vc-mic-btn" onClick={startListening} aria-label="Tap to speak">🎤</button>
          </div>

          <div className="vc-transcript-chip">
            {listening ? 'Listening…' : (transcript || 'Tap the mic and say a command')}
          </div>

          <div className="vc-type-row">
            <input
              className="vc-type-input"
              value={textInput}
              onChange={e=>setTextInput(e.target.value)}
              placeholder="Or type a command, e.g. add bananas"
            />
            <button className="vc-type-send" onClick={()=>{ handleSubmit(textInput); setTextInput('') }}>Send</button>
          </div>
        </div>
      </section>

      <div className="vc-status-bar">
        {loading && <div className="vc-loading">⏳ Understanding your command…</div>}
        {message && <div className="vc-message">{message}</div>}
      </div>

      <div className="vc-cat-scroller">
        {categoryOrder.map(cat=>{
          const meta = CATEGORY_META[cat]
          return (
            <div key={cat} className="vc-cat-chip" style={{borderColor:meta.color}}>
              <span>{meta.emoji}</span><span className="vc-cat-label">{meta.label}</span>
            </div>
          )
        })}
      </div>

      <section className="vc-section">
        <h2 className="vc-section-title">Your Shopping List <span className="count">{totalItems} items</span></h2>
        {list.length===0 && <div className="vc-list-empty">Your cart is empty — try saying "add milk" 🥛</div>}
        {categoryOrder.map(cat=>{
          const items = list.filter(i=>i.category===cat)
          if(items.length===0) return null
          const meta = CATEGORY_META[cat]
          return (
            <div key={cat} className="vc-cat-group">
              <div className="vc-cat-group-header">
                <span className="vc-cat-badge" style={{background:meta.color+'40'}}>{meta.emoji}</span>
                {meta.label}
              </div>
              {items.map((it,idx)=>(
                <div key={idx} className="vc-item-row">
                  <span><span className="vc-item-qty">×{it.quantity}</span>{it.name}</span>
                  {it.note && <span className="vc-item-note">{it.note}</span>}
                </div>
              ))}
            </div>
          )
        })}
      </section>

      {suggestions.length>0 && (
        <section className="vc-section">
          <h2 className="vc-section-title">✨ Suggested for you</h2>
          <div className="vc-suggest-row">
            {suggestions.map((s,i)=>(
              <div key={i} className="vc-suggest-chip" onClick={()=>setSuggestions(prev=>prev.filter((_,k)=>k!==i))}>
                {s} <span style={{color:'var(--muted)'}}>✕</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {seasonalPicks.length>0 && (
        <section className="vc-section">
          <h2 className="vc-section-title">🌿 Seasonal Picks</h2>
          <div className="vc-suggest-row">
            {seasonalPicks.map((item, index) => (
              <div key={`${item.name}-${index}`} className="vc-suggest-chip">
                {item.name}
                <span style={{color:'var(--muted)'}}>{item.note}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="vc-section">
        <h2 className="vc-section-title">Browse Catalog</h2>
        <div className="vc-product-grid">
          {catalog.map((p,i)=>{
            const meta = CATEGORY_META[p.category] || CATEGORY_META.other
            return (
              <div key={i} className="vc-product-card">
                <div className="vc-product-emoji" style={{background:meta.color+'33'}}>{p.emoji || meta.emoji}</div>
                <div className="vc-product-name">{p.name}</div>
                <div className="vc-product-brand">{p.brand}</div>
                <div className="vc-product-price">${p.price.toFixed(2)}</div>
                <button className="vc-add-btn" onClick={()=>addFromCatalog(p)}>+ ADD</button>
              </div>
            )
          })}
        </div>
      </section>

      <div className="vc-cart-bar">
        <span>🧺 {totalItems} item{totalItems!==1?'s':''} in list</span>
        <button className="vc-cart-bar-btn" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}>View list ↑</button>
      </div>
    </div>
  )
}