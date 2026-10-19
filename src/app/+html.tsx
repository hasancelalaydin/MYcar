import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

// Yalnızca web: sayfanın HTML iskeleti.
// Tarayıcının sarı/mavi odak çerçevesi kapatılır; odaklanan kutuyu kendi kenar rengimiz gösterir.
const css = `
input:focus, textarea:focus, select:focus, [tabindex]:focus, [role="button"]:focus { outline: none !important; }
body { background-color: #F3F5F9; }
`;

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="tr">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
