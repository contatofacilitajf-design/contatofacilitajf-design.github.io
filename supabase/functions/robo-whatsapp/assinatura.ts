// Confere se a chamada do webhook veio mesmo da Meta (cabeçalho X-Hub-Signature-256, HMAC-SHA256 do corpo cru).
// "ok": veio da Meta · "sem_segredo": META_APP_SECRET não configurado · "ausente": veio sem assinatura · "errada": assinatura não confere
export type Assinatura = "ok" | "sem_segredo" | "ausente" | "errada";
export async function conferirAssinatura(corpo: string, cabecalho: string | null, segredo: string): Promise<Assinatura> {
  if (!segredo) return "sem_segredo";
  const m = /^sha256=([0-9a-f]{64})$/i.exec(cabecalho || "");
  if (!m) return cabecalho ? "errada" : "ausente";
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const sig = Uint8Array.from(m[1].match(/../g)!, (h) => parseInt(h, 16));
  return await crypto.subtle.verify("HMAC", chave, sig, new TextEncoder().encode(corpo)) ? "ok" : "errada"; // comparação em tempo constante
}
