# Validación de identidad de aplicación y vendedor (`Sección 21`)

- **Aplicación:** Lumaes Manager (`app = 1932960715884204`, verificado en vivo en `installation.app`).
- **Redirect URI esperada:** `https://api.lumaes.store/auth/mercadolibre/callback`.
- **Identidad esperada del vendedor (`installation.seller`):** observada en consulta SQL saneada con longitud `16` dígitos y terminación **`4204`** *(sin imprimir el identificador completo)*.
- **Pendiente de Etapa 2:** Confirmación privada explícita del propietario validando que dicha cuenta corresponde a su vendedor antes de instalar `Client Secret` / `AddEgress`. Se mantiene intacta la revocación externa previa confirmada por el propietario, sin consultas a Mercado Libre ni cambios en DevCenter.
