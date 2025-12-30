# Solución de Problemas

## Error: spawn java ENOENT

Este error ocurre cuando DynamoDB Local no puede encontrar Java en el PATH.

### Soluciones:

1. **Verificar que Java esté instalado:**
   ```bash
   java -version
   ```

2. **Si Java no está instalado, instálalo:**
   ```bash
   # macOS con Homebrew
   brew install openjdk
   
   # O descarga desde: https://www.java.com/download/
   ```

3. **Verificar el PATH:**
   ```bash
   echo $PATH
   which java
   ```

4. **Usar Docker en lugar de DynamoDB Local (Recomendado):**
   ```bash
   # Iniciar DynamoDB Local con Docker
   docker run -d -p 8000:8000 --name dynamodb-local amazon/dynamodb-local
   
   # Luego ejecutar serverless offline sin el plugin de dynamodb-local
   # O comentar el plugin en serverless.yml temporalmente
   ```

5. **Deshabilitar DynamoDB Local temporalmente:**
   En `serverless.yml`, cambia:
   ```yaml
   custom:
     dynamodb:
       start:
         noStart: true  # Esto deshabilitará el inicio automático
   ```
   
   Nota: La función Lambda seguirá funcionando, pero las operaciones de DynamoDB fallarán en modo offline.

## Error: Cannot resolve variable PRODUCT_ID

Este error ocurre cuando la variable de entorno `PRODUCT_ID` no está definida.

### Solución:

1. **Crear archivo `.env` en la raíz del proyecto:**
   ```env
   PRODUCT_ID=MLA123456789
   ML_ACCESS_TOKEN=tu_token_opcional
   ```

2. **Verificar que el plugin `serverless-dotenv-plugin` esté instalado:**
   ```bash
   pnpm install
   ```

3. **Verificar que el plugin esté en `serverless.yml`:**
   ```yaml
   plugins:
     - serverless-dotenv-plugin
     - serverless-offline
     - serverless-dynamodb-local
   ```

## Error: Node.js version incompatible

Si ves errores sobre versiones de Node.js:

```bash
# Verificar versión actual
node --version

# Usar nvm para cambiar de versión (si está instalado)
nvm use 18
# o
nvm use 20
```

## DynamoDB Local no inicia

Si DynamoDB Local no inicia correctamente:

1. **Instalar DynamoDB Local manualmente:**
   ```bash
   pnpm serverless dynamodb install
   ```

2. **Verificar que el puerto 8000 esté libre:**
   ```bash
   lsof -i :8000
   # Si hay algo usando el puerto, detenerlo o cambiar el puerto en serverless.yml
   ```

3. **Limpiar archivos temporales:**
   ```bash
   rm -rf .dynamodb
   pnpm serverless dynamodb install
   ```

## Problemas con pnpm

Si tienes problemas con pnpm:

1. **Actualizar pnpm:**
   ```bash
   npm install -g pnpm@latest
   ```

2. **Limpiar cache:**
   ```bash
   pnpm store prune
   ```

3. **Reinstalar dependencias:**
   ```bash
   rm -rf node_modules pnpm-lock.yaml
   pnpm install
   ```


