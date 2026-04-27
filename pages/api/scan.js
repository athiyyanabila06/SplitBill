export const config = { api: { bodyParser: { sizeLimit: '10mb' } } }

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()

  const { imageBase64, mimeType } = req.body
  if (!imageBase64) return res.status(400).json({ error: 'No image provided' })

  const GEMINI_KEY = process.env.GEMINI_API_KEY
  if (!GEMINI_KEY) return res.status(500).json({ error: 'Gemini API key not configured' })

  const prompt = `You are a receipt/bill scanner. Analyze this image and extract ALL line items.
  
Return ONLY a JSON object (no markdown, no explanation) with this exact structure:
{
  "restaurant_name": "string or null",
  "date": "YYYY-MM-DD or null",
  "items": [
    { "name": "item name", "quantity": 1, "unit_price": 12000, "total_price": 12000 }
  ],
  "subtotal": 120000,
  "tax": 12000,
  "tax_percent": 10,
  "service": 6000,
  "service_percent": 5,
  "total": 138000,
  "currency": "IDR"
}

Rules:
- All amounts must be numbers (no currency symbols)
- If tax/service is shown as percentage, include both the percent and the calculated amount
- If no tax or service, set to 0
- Extract every single menu item, even drinks
- If quantity is not shown, assume 1
- Parse Indonesian receipts (PPN = tax, service charge = service)`

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { inline_data: { mime_type: mimeType || 'image/jpeg', data: imageBase64 } },
              { text: prompt }
            ]
          }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 2048 }
        })
      }
    )

    const data = await response.json()
    
    if (!response.ok) {
      console.error('Gemini error:', data)
      return res.status(500).json({ error: data.error?.message || 'Gemini API error' })
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || ''
    
    // Strip markdown code fences if present
    const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    
    try {
      const parsed = JSON.parse(cleaned)
      return res.status(200).json({ ok: true, data: parsed })
    } catch (e) {
      console.error('Parse error:', text)
      return res.status(500).json({ error: 'Could not parse bill data from image', raw: text })
    }
  } catch (err) {
    console.error('Scan error:', err)
    return res.status(500).json({ error: err.message })
  }
}
