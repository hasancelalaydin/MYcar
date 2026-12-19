// Node'un uzantısız TypeScript içe aktarmalarını (./date gibi) çözebilmesi için küçük bir yardımcı.
// Kullanım: node --import ./scripts/ts-hooks.mjs scripts/ai-degerlendirme.mts
import { register } from 'node:module';

register(
  'data:text/javascript,' +
    encodeURIComponent(`
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (e) {
    if (specifier.startsWith('.') && !/\\.[cm]?[jt]s$/.test(specifier)) return next(specifier + '.ts', context);
    throw e;
  }
}`),
);
