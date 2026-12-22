import { AIProvider, EditorSettings } from '../types';

export async function fetchProviderModels(provider: AIProvider, apiKey: string): Promise<string[]> {
  if (!apiKey.trim()) {
    throw new Error('يرجى إدخال مفتاح الـ API أولاً.');
  }
  let models: string[] = [];

  if (provider === 'gemini') {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    if (!res.ok) throw new Error('تعذر التحقق من مفتاح Gemini');
    const data = await res.json();
    models = (data.models || [])
      .filter((m: { supportedGenerationMethods?: string[] }) =>
        (m.supportedGenerationMethods || []).includes('generateContent')
      )
      .map((m: { name: string }) => m.name.replace('models/', ''));
  } else if (provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) throw new Error('تعذر التحقق من مفتاح OpenAI');
    const data = await res.json();
    models = (data.data || []).map((m: { id: string }) => m.id).sort();
  } else if (provider === 'claude') {
    const res = await fetch('https://api.anthropic.com/v1/models', {
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
    });
    if (!res.ok) throw new Error('تعذر التحقق من مفتاح Claude أو قيود المتصفح');
    const data = await res.json();
    models = (data.data || []).map((m: { id: string }) => m.id);
  }

  if (models.length === 0) {
    throw new Error('لم يتم العثور على نماذج متاحة.');
  }

  return models;
}

export async function callLLM(
  settings: EditorSettings,
  systemPrompt: string,
  userMessage: string
): Promise<string> {
  const { provider, apiKey, model } = settings;
  if (!apiKey || !model) {
    throw new Error('يرجى إدخال مفتاح الـ API والضغط على "تأكيد" لاختيار نموذج في نافذة الإعدادات.');
  }

  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userMessage }] }],
      }),
    });
    if (!res.ok) throw new Error(`فشل الاتصال بـ Gemini (${res.status})`);
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || 'لم يرجع النموذج نصاً.';
  }

  if (provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
      }),
    });
    if (!res.ok) throw new Error(`فشل الاتصال بـ OpenAI (${res.status})`);
    const data = await res.json();
    return data?.choices?.[0]?.message?.content || 'لم يرجع النموذج نصاً.';
  }

  if (provider === 'claude') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model,
        max_tokens: 1500,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }],
      }),
    });
    if (!res.ok) throw new Error(`فشل الاتصال بـ Claude (${res.status})`);
    const data = await res.json();
    return data?.content?.[0]?.text || 'لم يرجع النموذج نصاً.';
  }

  throw new Error('مزوّد غير معروف');
}
