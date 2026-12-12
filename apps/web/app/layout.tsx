import './styles.css';
import type { ReactNode } from 'react';

export const metadata = {
  title: 'Lumaes Manager · Operación del taller',
  description:
    'Seguimiento de ventas, instrucciones de grabado láser y laboratorio de simulación.',
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-MX" data-theme="auto">
      <body>{children}</body>
    </html>
  );
}
