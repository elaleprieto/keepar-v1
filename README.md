# Keepar v1

Proyecto serverless para monitorear precios de productos en MercadoLibre y enviar notificaciones por correo cuando el precio baja.

## Características

- ✅ Función Lambda que consulta la [API de precios oficial de MercadoLibre](https://developers.mercadolibre.com.ar/es_ar/api-de-precios)
- ✅ Soporte exclusivo para MercadoLibre Argentina (MLA)
- ✅ Detección de precios con promociones activas
- ✅ Almacenamiento de precios en DynamoDB
- ✅ Comparación de precios y detección de cambios
- ✅ Envío de correo electrónico cuando el precio baja
- ✅ Soporte para desarrollo offline con serverless-offline
- ✅ TypeScript para type safety y mejor desarrollo

## Requisitos Previos

- Node.js 18.x o superior
- pnpm (instalar con `npm install -g pnpm` o `brew install pnpm`)
- AWS CLI configurado (para deploy)
- Cuenta de AWS con permisos para:
  - Lambda
  - DynamoDB
  - SES (Simple Email Service)

### Opcional: MCP Server de MercadoLibre

Para mejorar la experiencia de desarrollo con Cursor, puedes configurar el MCP Server de MercadoLibre que permite buscar en la documentación y generar código usando lenguaje natural.

Ver instrucciones en [MCP_SETUP.md](./MCP_SETUP.md)

## Instalación

1. Instalar dependencias:
```bash
pnpm install
```

2. Instalar y configurar DynamoDB Local (para desarrollo offline):

**Opción 1: Usando el plugin de Serverless (Recomendado)**
```bash
# Instalar DynamoDB Local
pnpm dynamodb:install

# Verificar que esté funcionando
pnpm dynamodb:verify
```

**Opción 2: Usando Docker (Alternativa)**
```bash
# Iniciar DynamoDB Local con Docker
docker run -d -p 8000:8000 --name dynamodb-local amazon/dynamodb-local

# Si usas Docker, asegúrate de cambiar en serverless.yml:
# custom.dynamodb.start.noStart: true
```

**Notas importantes:**
- DynamoDB Local requiere **Java** instalado. Verifica con `java -version`
- Si no tienes Java, puedes instalarlo con `brew install openjdk` (macOS) o usar Docker
- El plugin creará automáticamente las tablas cuando ejecutes `pnpm start`
- DynamoDB Local se ejecutará en el puerto **8000** por defecto

3. Configurar variables de entorno. Crea un archivo `.env` en la raíz del proyecto:
```env
PRODUCT_ID=MLA123456789  # ID del producto en MercadoLibre (debe comenzar con MLA para Argentina)
PRODUCT_URL=https://www.mercadolibre.com.ar/producto-url  # URL del producto en MercadoLibre (para handler2.ts)
ML_API_URL=https://api.mercadolibre.com
ML_ACCESS_TOKEN=TU_TOKEN_OPCIONAL  # Opcional: para obtener metadata de promociones
SES_EMAIL_FROM=noreply@keepar.com
```

**Nota importante**: Este proyecto solo soporta productos de Argentina (MercadoLibre Argentina - MLA). El `PRODUCT_ID` debe comenzar con `MLA`.

## Uso

### Compilar TypeScript

Para compilar el código TypeScript:

```bash
pnpm build
```

O para compilar en modo watch (recompila automáticamente al cambiar archivos):

```bash
pnpm watch
```

### Desarrollo Local (Offline)

Para ejecutar el proyecto en modo offline:

```bash
pnpm start
```

Esto compilará TypeScript e iniciará:
- Serverless Offline (Lambda local)
- DynamoDB Local

### Ejecutar la función manualmente

Una vez que el servidor está corriendo, puedes invocar la función con:

```bash
curl -X POST http://localhost:3000/dev/checkPrice
```

O usando el script de pnpm:

```bash
pnpm invoke:local
```

O directamente con serverless:

```bash
IS_OFFLINE=true serverless invoke local --function checkPrice
```

### Deploy a AWS

1. **Configura tus credenciales de AWS:**
```bash
aws configure
```

O configura variables de entorno:
```bash
export AWS_ACCESS_KEY_ID=tu_access_key
export AWS_SECRET_ACCESS_KEY=tu_secret_key
export AWS_REGION=us-east-1
```

2. **Verifica que el email de destino esté verificado en SES** (o usa el sandbox de SES)

3. **Despliega el proyecto:**
```bash
pnpm deploy
```

O para un stage específico:
```bash
pnpm deploy:dev
```

4. **Verifica que DynamoDB se haya creado correctamente:**
```bash
pnpm dynamodb:verify:aws
```

## Configuración de DynamoDB en AWS

### Creación Automática

La tabla de DynamoDB se crea automáticamente cuando ejecutas `pnpm deploy`. La configuración incluye:

- **Nombre de la tabla**: `keepar-v1-{stage}-prices` (ej: `keepar-v1-dev-prices`)
- **Clave de partición**: `productId` (String)
- **Clave de ordenación**: `timestamp` (Number)
- **Modo de facturación**: PAY_PER_REQUEST (sin capacidad provisionada)
- **Point-in-Time Recovery**: Habilitado (para backups automáticos)
- **DynamoDB Streams**: Habilitado (NEW_AND_OLD_IMAGES)
- **Tags**: Incluye Service, Stage, ManagedBy y Purpose

### Verificar la Tabla en AWS

**Opción 1: Usando el script de verificación**
```bash
pnpm dynamodb:verify:aws
```

**Opción 2: Usando AWS CLI**
```bash
# Listar todas las tablas
aws dynamodb list-tables --region us-east-1

# Ver detalles de la tabla
aws dynamodb describe-table \
  --table-name keepar-v1-dev-prices \
  --region us-east-1

# Ver items en la tabla
aws dynamodb scan \
  --table-name keepar-v1-dev-prices \
  --region us-east-1
```

**Opción 3: Usando la consola de AWS**
1. Ve a [AWS DynamoDB Console](https://console.aws.amazon.com/dynamodb/)
2. Selecciona la región `us-east-1`
3. Busca la tabla `keepar-v1-dev-prices` (o el nombre según tu stage)

### Permisos IAM Requeridos

La función Lambda necesita los siguientes permisos (ya configurados en `serverless.yml`):

- `dynamodb:Query` - Para consultar precios por producto
- `dynamodb:GetItem` - Para obtener items específicos
- `dynamodb:PutItem` - Para guardar nuevos precios
- `dynamodb:UpdateItem` - Para actualizar registros
- `dynamodb:DeleteItem` - Para eliminar registros (si es necesario)
- `dynamodb:Scan` - Para escanear la tabla
- `dynamodb:DescribeTable` - Para obtener información de la tabla

### Estructura de Datos

Cada registro en DynamoDB tiene la siguiente estructura:

```json
{
  "productId": "MLA123456789",
  "timestamp": 1704067200000,
  "price": 15000,
  "regularPrice": 18000,
  "currency": "ARS",
  "title": "Producto de ejemplo",
  "permalink": "https://articulo.mercadolibre.com.ar/MLA-123456789",
  "priceId": "price_123",
  "hasPromotion": true,
  "promotionId": "promo_456"
}
```

### Costos

Con el modo **PAY_PER_REQUEST**, solo pagas por:
- **Escrituras**: $1.25 por millón de escrituras
- **Lecturas**: $0.25 por millón de lecturas
- **Almacenamiento**: $0.25 por GB al mes

Para este proyecto (ejecutándose cada hora), los costos serán mínimos.

## Configuración de SES

Para que el envío de correos funcione, necesitas:

1. Verificar el email de origen en SES (si estás en sandbox)
2. Verificar el email de destino en SES
3. O solicitar salir del sandbox de SES para enviar a cualquier email

## Estructura del Proyecto

```
keepar-v1/
├── src/
│   └── handler.ts          # Función Lambda principal (TypeScript)
├── dist/                   # Código compilado (generado)
├── serverless.yml          # Configuración de Serverless Framework
├── tsconfig.json           # Configuración de TypeScript
├── package.json            # Dependencias del proyecto
└── README.md              # Este archivo
```

## Variables de Entorno

- `PRODUCT_ID`: ID del producto en MercadoLibre Argentina (requerido para handler.ts, debe comenzar con `MLA`)
- `PRODUCT_URL`: URL del producto en MercadoLibre (requerido para handler2.ts)
- `ML_API_URL`: URL de la API de MercadoLibre (opcional, default: https://api.mercadolibre.com)
- `ML_ACCESS_TOKEN`: Access Token de MercadoLibre (opcional, recomendado para obtener metadata de promociones)
- `ML_SITE_ID`: Site ID de MercadoLibre (fijo: `MLA` para Argentina)
- `SES_EMAIL_FROM`: Email desde el cual se enviarán las notificaciones
- `DYNAMODB_TABLE`: Nombre de la tabla DynamoDB (se genera automáticamente)

## Funcionamiento

1. La función Lambda se ejecuta cada hora (configurado en `serverless.yml`)
2. Consulta el precio actual del producto usando la [API de precios de MercadoLibre](https://developers.mercadolibre.com.ar/es_ar/api-de-precios)
3. Verifica que el producto sea de Argentina (MLA)
4. Obtiene el precio de venta actual (`/items/{id}/sale_price`) con contexto `channel_marketplace`
5. Compara con el último precio guardado en DynamoDB
6. Si el precio es diferente, lo guarda en DynamoDB (incluyendo información de promociones si las hay)
7. Si el precio bajó, envía un correo con:
   - Precio anterior
   - Precio actual
   - Información de promociones (si aplica)
   - Porcentaje de reducción
   - Link al producto

### API de Precios

Este proyecto sigue las directrices oficiales de la [API de precios de MercadoLibre](https://developers.mercadolibre.com.ar/es_ar/api-de-precios):
- Usa el endpoint `/items/{id}/sale_price` para obtener el precio de venta actual
- Soporta precios con promociones (detecta cuando hay `regular_amount`)
- Solo soporta productos de Argentina (MLA)

## Scripts Disponibles

### Desarrollo
- `pnpm build` - Compila TypeScript a JavaScript
- `pnpm watch` - Compila TypeScript en modo watch
- `pnpm start` - Compila y ejecuta en modo offline (incluye DynamoDB Local)
- `pnpm invoke:local` - Compila e invoca la función localmente
- `pnpm type-check` - Verifica tipos sin compilar

### DynamoDB Local
- `pnpm dynamodb:install` - Instala DynamoDB Local
- `pnpm dynamodb:start` - Inicia DynamoDB Local manualmente
- `pnpm dynamodb:stop` - Detiene DynamoDB Local
- `pnpm dynamodb:migrate` - Ejecuta migraciones de tablas
- `pnpm dynamodb:verify` - Verifica que DynamoDB Local esté funcionando

### DynamoDB AWS
- `pnpm dynamodb:verify:aws` - Verifica que DynamoDB esté configurado correctamente en AWS

### Deploy
- `pnpm deploy` - Compila y despliega a AWS
- `pnpm deploy:dev` - Compila y despliega al stage dev

### MercadoLibre
- `pnpm get-ml-token` - Obtiene un token de acceso de MercadoLibre
- `pnpm exchange-code` - Intercambia un código de autorización por token

## Notas

- La función está configurada para ejecutarse cada hora mediante un evento schedule
- Para desarrollo local, puedes invocar la función manualmente
- DynamoDB Local se usa para desarrollo offline
- Asegúrate de tener permisos IAM correctos configurados
- El código TypeScript se compila a JavaScript en la carpeta `dist/` antes de ejecutarse

