# Configuración del MCP Server de MercadoLibre

El MCP Server de MercadoLibre permite que Cursor (y otros IDEs compatibles) interactúe con la documentación de MercadoLibre usando lenguaje natural, facilitando la búsqueda de información y generación de código.

## Requisitos

1. **Access Token de MercadoLibre**: Necesitas obtener un Access Token de tu aplicación en MercadoLibre.
   - Crea una aplicación en: https://developers.mercadolibre.com.ar/
   - Obtén tu Access Token siguiendo la [guía de autenticación](https://developers.mercadolibre.com.ar/es_ar/autenticacion-y-autorizacion)

## Configuración en Cursor

### Opción 1: Configuración Manual

1. Abre Cursor Settings:
   - `Cmd/Ctrl + ,` (Configuración)
   - O ve a: `Cursor Settings > Tools & Integrations > New MCP Server`

2. Agrega la siguiente configuración JSON:

```json
{
  "mcpServers": {
    "mercadolibre-mcp-server": {
      "url": "https://mcp.mercadolibre.com/mcp",
      "headers": {
        "Authorization": "Bearer TU_ACCESS_TOKEN_AQUI"
      }
    }
  }
}
```

**Importante**: Reemplaza `TU_ACCESS_TOKEN_AQUI` con tu Access Token real de MercadoLibre.

### Opción 2: Usando mcp-remote (para otros IDEs)

Si usas otro IDE compatible con MCP, puedes usar:

```json
{
  "mcpServers": {
    "mercadolibre-mcp-server": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://mcp.mercadolibre.com/mcp",
        "--header",
        "Authorization:${AUTH_HEADER}"
      ],
      "env": {
        "AUTH_HEADER": "Bearer TU_ACCESS_TOKEN_AQUI"
      }
    }
  }
}
```

## Verificación

Una vez configurado:

1. Recarga Cursor o reinicia la aplicación
2. Verifica que el servidor MCP aparezca en la lista de servidores disponibles
3. Si aparece en estado "Loading Tools" indefinidamente, verifica tu Access Token

## Herramientas Disponibles

Una vez configurado, el MCP Server de MercadoLibre expone estas herramientas:

### `search_documentation`
Busca términos específicos en toda la documentación técnica de MercadoLibre.

**Parámetros:**
- `query`: Palabras clave a buscar (obligatorio)
- `language`: Idioma (ej: `es_ar`, `en_us`, `pt_br`) (obligatorio)
- `siteId`: ID del país (ej: `MLA`, `MLB`, `MLM`) (opcional)
- `limit`: Máximo de resultados (opcional)
- `offset`: Número de resultados a omitir (opcional)

### `get_documentation_page`
Obtiene el contenido completo de una página específica de la documentación.

**Parámetros:**
- `path`: Ruta de la página (obligatorio)
- `language`: Idioma (obligatorio)
- `siteId`: ID del país (opcional)

## Casos de Uso

### Buscar en documentación desde Cursor

Puedes pedirle a Cursor que busque información en la documentación de MercadoLibre:

```
Busca en la documentación de MercadoLibre cómo obtener el precio de un ítem
```

El IDE automáticamente usará `search_documentation` y luego `get_documentation_page` para obtener la información relevante.

### Generar código de integración

Puedes solicitar a Cursor que genere código basado en la documentación:

```
Revisa la documentación de MercadoLibre para obtener precios de ítems y actualiza el código
```

## Solución de Problemas

### Token inválido o ausente

Si el servidor queda en "Loading Tools" indefinidamente:

1. Verifica que el token esté presente en el header `Authorization: Bearer TOKEN`
2. Asegúrate de que el token no haya expirado
3. Copia el token completo sin espacios adicionales
4. Verifica que el token tenga los permisos necesarios

### Más información

- [Documentación oficial del MCP Server](https://developers.mercadolibre.com.ar/es_ar/mcp-server)
- [Autenticación y Autorización](https://developers.mercadolibre.com.ar/es_ar/autenticacion-y-autorizacion)

