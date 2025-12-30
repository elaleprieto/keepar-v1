import axios from 'axios';

/**
 * Script para intercambiar un código de autorización por un Access Token
 * 
 * Uso:
 *   pnpm exchange-code CODE
 * 
 * Donde CODE es el código que obtuviste de la URL de redirect
 */

const CLIENT_ID = process.env.ML_CLIENT_ID || '';
const CLIENT_SECRET = process.env.ML_CLIENT_SECRET || '';
const REDIRECT_URI = process.env.ML_REDIRECT_URI || '';
const ML_AUTH_URL = 'https://api.mercadolibre.com/oauth/token';

interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
  refresh_token?: string;
  user_id?: number;
}

async function exchangeCodeForToken(authorizationCode: string): Promise<void> {
  if (!authorizationCode) {
    console.error('❌ Error: Debes proporcionar un código de autorización');
    console.log('\nUso:');
    console.log('  pnpm exchange-code CODE');
    console.log('\nEjemplo:');
    console.log('  pnpm exchange-code TG-XXXXXXXXXXXXX-XXXXXXX');
    console.log('\nPara obtener el código:');
    console.log('  1. Abre esta URL en tu navegador:');
    const authUrl = `https://auth.mercadolibre.com.ar/authorization?response_type=code&client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}`;
    console.log(`     ${authUrl}`);
    console.log('  2. Autoriza la aplicación');
    console.log('  3. Serás redirigido a https://aleprieto.com.ar/?code=CODIGO');
    console.log('  4. Copia el código de la URL');
    process.exit(1);
  }

  try {
    console.log('🔄 Intercambiando código por Access Token...\n');
    console.log(`Client ID: ${CLIENT_ID}`);
    console.log(`Redirect URI: ${REDIRECT_URI}`);
    console.log(`Code: ${authorizationCode.substring(0, 20)}...\n`);

    const response = await axios.post<TokenResponse>(
      ML_AUTH_URL,
      new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        code: authorizationCode,
        redirect_uri: REDIRECT_URI
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json'
        }
      }
    );

    const tokenData = response.data;

    console.log('✅ Token obtenido exitosamente!\n');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📋 INFORMACIÓN DEL TOKEN:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`Access Token: ${tokenData.access_token}`);
    console.log(`Token Type: ${tokenData.token_type}`);
    console.log(`Expira en: ${tokenData.expires_in} segundos (${Math.round(tokenData.expires_in / 60)} minutos)`);
    console.log(`Scope: ${tokenData.scope || 'N/A'}`);
    if (tokenData.user_id) {
      console.log(`User ID: ${tokenData.user_id}`);
    }
    if (tokenData.refresh_token) {
      console.log(`Refresh Token: ${tokenData.refresh_token}`);
    }
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('📝 Para usar este token en Cursor MCP Server:');
    console.log('   1. Abre Cursor Settings > Tools & Integrations > New MCP Server');
    console.log('   2. Agrega esta configuración JSON:');
    console.log('   {');
    console.log('     "mcpServers": {');
    console.log('       "mercadolibre-mcp-server": {');
    console.log('         "url": "https://mcp.mercadolibre.com/mcp",');
    console.log('         "headers": {');
    console.log(`           "Authorization": "Bearer ${tokenData.access_token}"`);
    console.log('         }');
    console.log('       }');
    console.log('     }');
    console.log('   }\n');

    console.log('⚠️  IMPORTANTE:');
    console.log(`   - Este token expira en ${Math.round(tokenData.expires_in / 60)} minutos`);
    if (tokenData.refresh_token) {
      console.log('   - Tienes un refresh_token que puedes usar para renovar el token');
    }
    console.log('   - Guarda este token de forma segura');
    console.log('   - No lo compartas públicamente\n');

  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error('❌ Error al intercambiar el código:');
      console.error(`   Status: ${error.response?.status}`);
      if (error.response?.data) {
        console.error(`   Error: ${error.response.data.error || 'Unknown error'}`);
        if (error.response.data.error_description) {
          console.error(`   Descripción: ${error.response.data.error_description}`);
        }
        if (error.response.data.message) {
          console.error(`   Mensaje: ${error.response.data.message}`);
        }
      } else {
        console.error(`   Mensaje: ${error.message}`);
      }
    } else {
      console.error('❌ Error inesperado:', error);
    }
    process.exit(1);
  }
}

// Obtener el código de los argumentos de la línea de comandos
const code = process.argv[2];
exchangeCodeForToken(code || '');

