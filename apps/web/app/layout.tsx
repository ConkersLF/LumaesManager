import './styles.css';
import type { ReactNode } from 'react';
export const metadata = { title: 'Lumaes Manager · Estado del sistema' };
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-MX">
      <body>{children}</body>
    </html>
  );
}
