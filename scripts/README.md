# Scripts

Este directorio contiene scripts útiles para el desarrollo del proyecto.

## get-ml-token.ts

Script para obtener un Access Token de MercadoLibre para usar con el MCP Server.

### Uso

```bash
# Usando las credenciales por defecto (hardcodeadas en el script)
pnpm get-ml-token

# O usando variables de entorno
ML_CLIENT_ID=tu_client_id ML_CLIENT_SECRET=tu_secret pnpm get-ml-token
```

### Notas

- El script intenta obtener el token usando el flujo `client_credentials`
- Si esto no funciona, mostrará instrucciones alternativas con la URL correcta de autorización
- Para el MCP Server, generalmente necesitas un token de larga duración que puedes obtener desde el panel de desarrolladores

## exchange-code-for-token.ts

Script para intercambiar un código de autorización por un Access Token usando el flujo OAuth2.

### Uso

```bash
# Intercambiar código por token
pnpm exchange-code TG-XXXXXXXXXXXXX-XXXXXXX

# O usando variables de entorno
ML_CLIENT_ID=tu_client_id ML_CLIENT_SECRET=tu_secret pnpm exchange-code CODIGO
```

### Proceso completo

1. **Obtener el código de autorización:**
   ```bash
   # El script get-ml-token mostrará la URL correcta, o puedes usar:
   # Abre en tu navegador:
   https://auth.mercadolibre.com.ar/authorization?response_type=code&client_id=4864896604937584&redirect_uri=https://aleprieto.com.ar
   ```

2. **Autoriza la aplicación** - Serás redirigido a `https://aleprieto.com.ar/?code=CODIGO`

3. **Copia el código** de la URL

4. **Intercambia el código por token:**
   ```bash
   pnpm exchange-code CODIGO_QUE_COPIASTE
   ```

### Notas

- El redirect_uri configurado es: `https://aleprieto.com.ar`
- El código de autorización solo se puede usar una vez
- El token obtenido puede incluir un `refresh_token` para renovarlo

### Seguridad

⚠️ **IMPORTANTE**: Las credenciales están hardcodeadas en los scripts solo para facilitar el desarrollo inicial. 
En producción, siempre usa variables de entorno y nunca subas credenciales al repositorio.

