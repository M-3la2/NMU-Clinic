// Serverless AI proxy (Vercel / Node) — keeps GEMINI_API_KEY and GROQ_API_KEY off the client bundle
export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { provider = 'gemini', body } = req.body || {};
    if (!body) {
        return res.status(400).json({ error: 'Missing request payload' });
    }

    try {
        if (provider === 'llama') {
            const key = process.env.GROQ_API_KEY;
            if (!key) return res.status(500).json({ error: 'GROQ_API_KEY not configured on server' });
            const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${key}`,
                },
                body: JSON.stringify(body),
            });
            const data = await upstream.json();
            return res.status(upstream.status).json(data);
        }

        const key = process.env.GEMINI_API_KEY;
        if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY not configured on server' });
        const model = process.env.GEMINI_MODEL || 'gemini-flash-latest';
        const upstream = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            }
        );
        const data = await upstream.json();
        return res.status(upstream.status).json(data);
    } catch (err) {
        console.error('AI Proxy Error:', err);
        return res.status(500).json({ error: 'Upstream AI request failed' });
    }
}
