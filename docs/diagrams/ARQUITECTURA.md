# Diagramas de fase 1

**Leyenda.** Todos los componentes, procesos, transiciones y relaciones de Lumaes en estos planos son previstos. En el plano local, los nodos verdes rotulados «existente(s)» representan infraestructura verificada. Diagramas conceptuales, sin servicios implementados.

## 1. Contexto

```mermaid
flowchart LR
 P[Propietario] --> L[Lumaes Manager previsto]
 L -. integración futura .-> M[Mercado Libre México]
 C[Comprador] --> M
```

## 2. Contenedores de aplicación

```mermaid
flowchart TD
 W[Web Next.js] --> A[API NestJS]
 A --> D[(PostgreSQL)]
 T[Worker] --> D
 T <--> R[(Redis BullMQ)]
 T --> I[Adaptador del canal]
```

## 3. Componentes principales

```mermaid
flowchart LR
 H[Controladores] --> U[Casos de uso]
 U --> V[Ventas y publicaciones]
 U --> C[Conversaciones y personalización]
 U --> P[Producción e inventario]
 T[Worker] --> B[Reglas y seguimiento]
 B --> U
 B --> I[Puerto de integración]
 U --> O[Repositorios y outbox]
```

## 4. Comunicación interna

```mermaid
sequenceDiagram
 participant W as Web
 participant A as API
 participant D as PostgreSQL
 participant T as Worker
 participant R as Redis
 W->>A: Consultar pendientes paginados
 A->>D: Leer proyección autorizada
 D-->>A: Página y cursor
 A-->>W: DTO comercial
 T->>D: Reclamar outbox pendiente
 T->>R: Encolar ID durable
 R-->>T: Entregar trabajo
 T->>D: Confirmar avance de negocio
```

## 5. Integración con el canal

```mermaid
flowchart LR
 U[Casos de uso] --> P[Puerto de canal]
 P --> S[Adaptador simulado]
 S --> W[WireMock privado]
 P -. solo tras autorización .-> A[Adaptador real]
 A -. OAuth y API .-> M[Mercado Libre]
 M -. notificación futura .-> H[Receptor API]
```

## 6. Recepción de una venta

```mermaid
sequenceDiagram
 participant C as Canal simulado o autorizado
 participant A as Receptor
 participant D as PostgreSQL
 participant T as Worker
 participant Q as Cola privada
 C->>A: Aviso de cambio
 A->>D: Evento y outbox en una transacción
 D-->>A: Commit confirmado
 A-->>C: HTTP 200
 T->>D: Reclamar trabajo
 T->>Q: Publicar referencia
 Q-->>T: Procesar referencia
 T->>C: Consultar venta vigente
 T->>D: Actualizar pedido e identificar líneas
```

## 7. Automatización de mensajes

```mermaid
sequenceDiagram
 participant T as Worker
 participant D as PostgreSQL
 participant C as Canal
 T->>C: Consultar elegibilidad vigente
 alt Permitida y regla activa
 T->>D: Crear o reclamar intención única
 T->>D: Verificar pausa y marcar en curso
 T->>C: Enviar con formato permitido
 alt Confirmación inequívoca
 T->>D: Guardar evidencia y seguimiento
 else Resultado incierto
 T->>D: Suspender reenvío
 T->>C: Conciliar historial autorizado
 T->>D: Resolver con evidencia o revisión manual
 end
 else Denegada o desconocida
 T->>D: Registrar abstención
 end
```

## 8. Estados internos de personalización

```mermaid
stateDiagram-v2
 [*] --> Pendiente
 Pendiente --> EsperandoInstrucciones
 EsperandoInstrucciones --> EnRevision
 Pendiente --> EnRevision
 EnRevision --> EsperandoAprobacion
 EsperandoAprobacion --> EnRevision: Corrección
 EsperandoAprobacion --> Lista: Confirmación
 EnRevision --> Lista: Política permite liberar
 Lista --> EnRevision: Cambio de revisión
 Pendiente --> Cancelada
 EsperandoInstrucciones --> Cancelada
 EnRevision --> Cancelada
 EsperandoAprobacion --> Cancelada
 Lista --> Cancelada
```

## 9. Estados internos de producción

```mermaid
stateDiagram-v2
 [*] --> EnCola
 EnCola --> Preparando
 Preparando --> Grabando
 Grabando --> Calidad
 Calidad --> Preparando: Rehacer
 Calidad --> Empaque: Aprobado
 Empaque --> ListaDespacho
 EnCola --> Suspendida: Cancelación o cambio
 Preparando --> Suspendida
 Grabando --> Suspendida
 Calidad --> Suspendida
 Empaque --> Suspendida
 ListaDespacho --> [*]
```

## 10. Relaciones principales

```mermaid
erDiagram
 CUENTA ||--o{ PEDIDO : recibe
 PEDIDO ||--|{ PARTIDA : contiene
 PRODUCTO ||--|{ SKU : identifica
 PUBLICACION ||--|{ VARIANTE : ofrece
 SKU o|--o{ VARIANTE : clasifica
 PARTIDA ||--o{ SOLICITUD : requiere
 SOLICITUD ||--o{ REVISION : versiona
 REVISION ||--o{ ORDEN_PRODUCCION : libera
 PEDIDO ||--o{ CONVERSACION_PEDIDO : vincula
 CONVERSACION ||--o{ CONVERSACION_PEDIDO : agrupa
 CONVERSACION ||--o{ MENSAJE : contiene
 EJECUCION ||--o{ INTENCION_ENVIO : registra
 SKU ||--o{ MOVIMIENTO : contabiliza
```

## 11. Infraestructura local

```mermaid
flowchart TD
 H[Windows y WSL 2 existentes] --> E[Docker Engine existente]
 E --> X[Servicios ajenos existentes]
 E -. previsto .-> L[Compose lumaes-manager]
 L --> W[Web 3000 y API 3001 loopback]
 L --> D[PostgreSQL 5434 y Redis 6380 loopback opcional]
 L --> T[Worker privado]
 L --> M[WireMock 8085 loopback]
 classDef actual fill:#d5f5e3,stroke:#276749,color:#111
 class H,E,X actual
```

## 12. Infraestructura futura de producción

```mermaid
flowchart TD
 B[Navegador] --> C[Caddy HTTPS]
 M[Mercado Libre] --> C
 C --> W[Web privada]
 C --> A[API privada]
 A --> D[(PostgreSQL y archivos privados)]
 T[Worker privado] --> D
 T <--> R[(Redis privado)]
 T --> M
 D -. copia cifrada autorizada .-> K[Respaldo independiente]
```

## Fase 3 implementada · recorrido local
```mermaid
sequenceDiagram
 participant L as CLI del laboratorio
 participant W as WireMock privado
 participant A as Receptor NestJS
 participant D as PostgreSQL
 participant Q as Redis y worker
 L->>W: Configurar fixtures y estados
 L->>A: POST evento sintético con llave local
 A->>D: Deduplicar y recuperar recibo
 A->>Q: Encolar diagnóstico por recibo
 A-->>L: HTTP 201 e identificador
 L->>W: Consultar venta y elegibilidad mediante adaptador
 L->>W: Enviar mensaje de prueba
 W-->>L: Confirmación o fallo de transporte
 L->>W: Consultar historial y comparar resultado
```
