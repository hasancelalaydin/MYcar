import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

// Yalnızca web: sayfanın HTML iskeleti.
// Tarayıcının sarı/mavi odak çerçevesi kapatılır; odaklanan kutuyu kendi kenar rengimiz gösterir.
const css = `
input:focus, textarea:focus, select:focus, [tabindex]:focus, [role="button"]:focus { outline: none !important; }
body { background-color: #F3F5F9; }
`;

export default function Root({ children }: PropsWithChildren) {
  // SDK 58: uygulama betikleri ve meta etiketleri headNodes/bodyNodes ile gelir; eklenmezse sayfa boş kalır.
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html lang="tr" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        {/* iPhone'da "Ana Ekrana Ekle" ile simgeli, tam ekran açılır */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="MYcar" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: css }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
