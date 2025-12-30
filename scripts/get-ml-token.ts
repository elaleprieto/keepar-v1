import axios from 'axios';
import * as readline from 'readline';

/**
 * Script para obtener un Access Token de MercadoLibre
 * 
 * Este script intenta obtener un Access Token usando diferentes métodos.
 * Para el MCP Server, necesitas un token válido que puedas usar.
 */

const CLIENT_ID = process.env.ML_CLIENT_ID || '';
const CLIENT_SECRET = process.env.ML_CLIENT_SECRET || '';
const REDIRECT_URI = process.env.ML_REDIRECT_URI || '';
const ML_AUTH_URL = 'https://api.mercadolibre.com/oauth/token';
const ML_AUTHORIZE_URL = 'https://auth.mercadolibre.com.ar/authorization';

interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
  refresh_token?: string;
}

interface ErrorResponse {
  error: string;
  error_description: string;
  message?: string;
}

/**
 * Intenta obtener token usando client_credentials
 */
async function tryClientCredentials(): Promise<TokenResponse | null> {
  try {
    const response = await axios.post<TokenResponse>(
      ML_AUTH_URL,
      new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json'
        }
      }
    );
    return response.data;
  } catch (error) {
    return null;
  }
}

/**
 * Muestra instrucciones para obtener token manualmente
 */
function showManualInstructions(): void {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📖 INSTRUCCIONES ALTERNATIVAS PARA OBTENER TOKEN');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  console.log('Método 1: Usando Authorization Code (Recomendado)');
  console.log('─────────────────────────────────────────────────────');
  console.log('1. Abre esta URL en tu navegador:');
  const authUrl = `${ML_AUTHORIZE_URL}?response_type=code&client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}`;
  console.log(`   ${authUrl}`);
  console.log('\n2. Autoriza la aplicación');
  console.log('3. Serás redirigido a tu sitio y la URL contendrá un parámetro "code"');
  console.log('   Ejemplo: https://aleprieto.com.ar/?code=TG-XXXXXXXXXXXXX-XXXXXXX');
  console.log('4. Copia el código de la URL');
  console.log('5. Ejecuta este comando (reemplaza CODE con el código que copiaste):');
  console.log(`   curl -X POST https://api.mercadolibre.com/oauth/token \\`);
  console.log(`     -d "grant_type=authorization_code" \\`);
  console.log(`     -d "client_id=${CLIENT_ID}" \\`);
  console.log(`     -d "client_secret=${CLIENT_SECRET}" \\`);
  console.log(`     -d "code=CODE" \\`);
  console.log(`     -d "redirect_uri=${encodeURIComponent(REDIRECT_URI)}"`);
  console.log('\n');
  
  console.log('Método 2: Token de Prueba (Para desarrollo)');
  console.log('─────────────────────────────────────────────────────');
  console.log('1. Ve a: https://developers.mercadolibre.com.ar/');
  console.log('2. Inicia sesión y ve a "Tus aplicaciones"');
  console.log('3. Selecciona tu aplicación');
  console.log('4. Ve a la sección "Credenciales de producción" o "Credenciales de test"');
  console.log('5. Copia el "Access Token" que aparece ahí');
  console.log('\n');
  
  console.log('Método 3: Usando la consola de desarrolladores');
  console.log('─────────────────────────────────────────────────────');
  console.log('1. Ve a: https://developers.mercadolibre.com.ar/');
  console.log('2. Inicia sesión');
  console.log('3. Ve a "Tus aplicaciones" > Tu aplicación');
  console.log('4. Busca la sección de "Tokens" o "Credenciales"');
  console.log('5. Genera o copia un token existente');
  console.log('\n');
}

async function getAccessToken(): Promise<void> {
  console.log('🔐 Obteniendo Access Token de MercadoLibre...\n');
  console.log(`Client ID: ${CLIENT_ID}`);
  console.log(`Auth URL: ${ML_AUTH_URL}\n`);

  // Intentar con client_credentials primero
  console.log('🔄 Intentando obtener token con client_credentials...\n');
  const token = await tryClientCredentials();

  if (token) {
    console.log('✅ Token obtenido exitosamente!\n');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📋 INFORMACIÓN DEL TOKEN:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`Access Token: ${token.access_token}`);
    console.log(`Token Type: ${token.token_type}`);
    console.log(`Expira en: ${token.expires_in} segundos (${Math.round(token.expires_in / 60)} minutos)`);
    console.log(`Scope: ${token.scope || 'N/A'}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('📝 Para usar este token en Cursor MCP Server:');
    console.log('   1. Abre Cursor Settings > Tools & Integrations > New MCP Server');
    console.log('   2. Agrega esta configuración JSON:');
    console.log('   {');
    console.log('     "mcpServers": {');
    console.log('       "mercadolibre-mcp-server": {');
    console.log('         "url": "https://mcp.mercadolibre.com/mcp",');
    console.log('         "headers": {');
    console.log(`           "Authorization": "Bearer ${token.access_token}"`);
    console.log('         }');
    console.log('       }');
    console.log('     }');
    console.log('   }\n');

    console.log('⚠️  IMPORTANTE:');
    console.log(`   - Este token expira en ${Math.round(token.expires_in / 60)} minutos`);
    console.log('   - Guarda este token de forma segura');
    console.log('   - No lo compartas públicamente');
    console.log('   - Si expira, necesitarás obtener uno nuevo\n');
  } else {
    console.log('❌ No se pudo obtener el token con client_credentials');
    console.log('   Esto es normal - MercadoLibre puede requerir un flujo diferente\n');
    
    showManualInstructions();
    
    console.log('💡 TIP: Para el MCP Server, generalmente necesitas un token de larga duración');
    console.log('   que puedas obtener desde el panel de desarrolladores de MercadoLibre.\n');
  }
}

// Ejecutar el script
getAccessToken().catch((error) => {
  console.error('❌ Error inesperado:', error);
  process.exit(1);
});

