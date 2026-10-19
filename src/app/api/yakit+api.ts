import { DEFAULT_PROVINCE, fetchOpet } from '@/lib/opet';

// Web önizlemesi için: tarayıcı Opet'e doğrudan istek atamadığından (CORS) fiyatlar sunucu üzerinden alınır.
export async function GET(request: Request) {
  const il = Number(new URL(request.url).searchParams.get('il')) || DEFAULT_PROVINCE;
  try {
    const prices = await fetchOpet(il);
    if (!prices) return Response.json({ error: 'Fiyat bulunamadı' }, { status: 502 });
    return Response.json(prices);
  } catch {
    return Response.json({ error: 'Opet servisine ulaşılamadı' }, { status: 502 });
  }
}
