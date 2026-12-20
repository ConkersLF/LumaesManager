# F10.2B.3B.3A · Estados y custodia

|Origen y condición|Resultado|
|---|---|
|OWNER y ticket válidos|pending, PKCE y expiración|
|Callback válido y cookies correctas|returned con código sellado|
|Confirmación de la sesión, permiso y generación|exchanging por actualización condicional única|
|Canje 200|Validación local, todavía sin identidad|
|Scope desconocido o insuficiente|rejected, inventario cifrado cuando procede, sin tokens|
|Formato inválido o refresh ausente|rejected sin credencial|
|Cumple requisitos|Identidad pendiente dentro de exchanging|
|Identificación válida y escritura condicional exitosa|held con credenciales cifradas, en cuarentena|
|Identidad ausente o incorrecta|rejected sin activación|
|Fallo de comunicación o custodia|uncertain si se logra persistir. Una interrupción puede dejar exchanging|
|Revocación o STOP|revoked según la acción. No hay revocación remota implícita|

No se crea estado de token diagnóstico. La identidad ya validada puede terminar de custodiarse tras un cierre en vuelo si siguen vigentes generación y ausencia de STOP. La escritura exige exchanging. CloseAuthWindow impide nuevos inicios, maneja pendientes y las ambigüedades antiguas. Si fallan la base o el proceso hay que contrastar flujo, ventana, consumo y registros saneados. Un reinicio pierde la vinculación efímera del bearer. Ningún resultado habilita repetición automática. Sin atomicidad distribuida.
