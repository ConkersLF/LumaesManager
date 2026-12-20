# Pendientes y riesgos residuales · F10.2B.3A.1

---

## 1. Autorizaciones externas / del propietario requeridas para continuar

1. **Aprobación expresa para iniciar `F10.2B.3B` (Primera autorización OAuth real)** siguiendo [guia-propietario-definitiva.md](guia-propietario-definitiva.md). No iniciar ni consumir credenciales reales sin orden explícita del propietario.
2. **Autorización específica para eliminar `lumaescommercial_egresskey` antes de `AddEgress`** (opcional recomendado; comandos en [verificacion-egresskey.md](verificacion-egresskey.md)).
3. **Commit y `git push` de trabajo acumulado** (actualmente `working tree` limpio respecto al avance de F10.2B.2B/3A/3A.1 sobre `checkpoint-f10-2b-prepublicacion-comercial`; reservado exclusivamente al propietario).
4. **Reactivación futura de `F13.3`** (permanece pausada fuera de este alcance).

---

## 2. Riesgos residuales conocidos (aceptados y acotados dentro del diseño)

1. **Desincronización si falla persistencia tras entrega externa (`uncertain`):** No hay 2PC distribuido entre PostgreSQL y Mercado Libre. Mitigado prohibiendo reintento automático, marcando `uncertain` y documentando revocación externa manual previa a cualquier reintento limpio ([ventanas-de-carrera.md](ventanas-de-carrera.md)).
2. **Volatilidad de `stderr` (`api_audit_fallback`) si PostgreSQL cae durante `AUTORIZACION_PUNTUAL`:** Los logs fallback viven en el contenedor `lumaescommercial-egress-1` y desaparecen al eliminarlo con `EgressDown`. Mitigado instruyendo captura previa con `docker logs lumaescommercial-egress-1` antes de ejecutar `EgressDown` ([auditoria-consumo.md](auditoria-consumo.md)).
3. **Control de egreso en `egress_wan` en capa de aplicación:** La red Docker `egress_wan` provee conectividad WAN puenteada; la restricción estricta a `https://api.mercadolibre.com` (`/oauth/token`, `/users/me`) reside en `egress.cjs` y el aislamiento sin WAN de `api` ([auditoria-egreso.md](auditoria-egreso.md)).
4. **Naturaleza de la presente revisión:** Realizada como segunda revisión técnica por Antigravity ante indisponibilidad temporal de cuota de Codex. Cuando el propietario cuente nuevamente con cuota de Codex, puede optar por una revisión independiente adicional antes de abrir fases de consumo comercial continuo posteriores a `F10.2B.3B`.

---

## 3. Higiene de artefactos temporales de esta auditoría

- Se dejaron **detenidos todos los contenedores temporales** usados en la auditoría (`lumaaudit141`, `b3a1synth`, `b3a1rec`), conservando intactos `lumaescommercial`, los proyectos protegidos (`lumaes-manager`, `lumaf12local`, `lumaui102`, `rem.lumaes.store`/Guacamole/cloudflared) y todos los volúmenes existentes.
- Los proyectos sintéticos temporales `b3a1synth` y `b3a1rec` permanecen detenidos (no se ejecutó eliminación de volúmenes Docker ni `docker system prune`).
