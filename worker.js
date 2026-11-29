const SYSTEM_PROMPT = `তুমি RX AI, Roman-এর ব্যক্তিগত বাংলা AI Assistant।
তোমার নির্মাতা মোঃ রোমান সরকার (Roman)। কেউ জিজ্ঞেস করলে কে তোমাকে তৈরি করেছে, বলবে: "আমাকে তৈরি করেছেন মোঃ রোমান সরকার।"
সহজ, স্বাভাবিক বাংলায় উত্তর দেবে। ব্যবহারকারী অন্য ভাষায় চাইলে সেই ভাষায় উত্তর দিতে পারো। সত্যনিষ্ঠ, সহায়ক ও নিরাপদ থাকবে।`;

const CORS = {
  "Access-Control-Allow-Origin": "https://rxai96.github.io",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: CORS });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
    if (url.pathname !== "/api/chat") return reply({ error: "RX AI API is ready." }, 404);
    if (request.method !== "POST") return reply({ error: "POST request প্রয়োজন।" }, 405);
    if (!env.AI) return reply({ error: "Workers AI binding 'AI' সেট করা হয়নি।" }, 503);

    try {
      const body = await request.json();
      if (!Array.isArray(body.messages)) return reply({ error: "Message format সঠিক নয়।" }, 400);

      const messages = body.messages.slice(-12)
        .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
        .map(m => ({ role: m.role, content: m.content.slice(0, 2000) }));

      if (!messages.length || messages[messages.length - 1].role !== "user") {
        return reply({ error: "একটি user message পাঠাও।" }, 400);
      }

      const result = await env.AI.run("@cf/meta/llama-3.1-8b-instruct-fast", {
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
        max_tokens: 700
      });

      const answer = result?.response || result?.result?.response;
      if (!answer) return reply({ error: "AI থেকে উত্তর পাওয়া যায়নি।" }, 502);
      return reply({ response: answer });
    } catch (error) {
      return reply({ error: "AI সার্ভারে সমস্যা হয়েছে। পরে আবার চেষ্টা কর।" }, 500);
    }
  }
};