import axios from 'axios';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

// Cargar variables de entorno desde .env si existe
const envPath = path.join(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

// Tipos según la API de precios de MercadoLibre
interface MLSalePriceResponse {
  price_id: string;
  amount: number;
  regular_amount: number | null;
  currency_id: string;
  reference_date: string;
  metadata?: {
    promotion_id?: string;
    promotion_type?: string;
  };
}

interface MLItemResponse {
  id: string;
  title: string;
  permalink: string;
  site_id: string;
}

interface PriceData {
  price: number; // Precio de venta actual (amount)
  regularPrice: number | null; // Precio original si hay promoción (regular_amount)
  currency: string;
  title: string;
  permalink: string;
  priceId: string;
  hasPromotion: boolean;
  promotionId?: string;
}

const ML_API_URL = process.env.ML_API_URL || 'https://api.mercadolibre.com';
const ML_SITE_ID = 'MLA'; // Solo soportamos Argentina
const ML_ACCESS_TOKEN = process.env.ML_ACCESS_TOKEN; // Token opcional para obtener metadata de promociones

/**
 * Obtiene el precio actual del producto desde la API de precios de MercadoLibre
 * Según la documentación: https://developers.mercadolibre.com.ar/es_ar/api-de-precios
 */
async function getCurrentPrice(productId: string): Promise<PriceData> {
  try {
    console.log(`\n🔍 Consultando precio para producto: ${productId}`);
    console.log(`   API URL: ${ML_API_URL}`);
    console.log(`   Site ID esperado: ${ML_SITE_ID}`);
    
    // Verificar que el item ID comience con MLA (Argentina)
    if (!productId.startsWith('MLA')) {
      throw new Error(`El producto debe ser de Argentina (MLA). ID recibido: ${productId}`);
    }

    console.log('\n📦 Paso 1: Obteniendo información básica del item...');
    // Obtener información básica del item
    // Agregar headers para evitar bloqueos por PolicyAgent
    const itemHeaders: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json',
      'Accept-Language': 'es-AR,es;q=0.9'
    };
    
    // Si tenemos access token, lo agregamos también para el endpoint de items
    if (ML_ACCESS_TOKEN) {
      itemHeaders['Authorization'] = `Bearer ${ML_ACCESS_TOKEN}`;
    }
    
    console.log(`   URL: ${ML_API_URL}/items/${productId}`);
    const itemResponse = await axios.get<MLItemResponse>(
      `${ML_API_URL}/items/${productId}`,
      { headers: itemHeaders }
    );
    const itemInfo = itemResponse.data;

    console.log('✅ Información del item obtenida:');
    console.log(`   ID: ${itemInfo.id}`);
    console.log(`   Título: ${itemInfo.title}`);
    console.log(`   Site ID: ${itemInfo.site_id}`);
    console.log(`   Permalink: ${itemInfo.permalink}`);

    // Verificar que el site_id sea MLA
    if (itemInfo.site_id !== ML_SITE_ID) {
      throw new Error(`El producto debe ser de Argentina (MLA). Site ID: ${itemInfo.site_id}`);
    }

    console.log('\n💰 Paso 2: Obteniendo precio de venta actual...');
    // Obtener el precio de venta actual usando la API de precios
    // Usamos channel_marketplace como contexto según la documentación
    const salePriceUrl = `${ML_API_URL}/items/${productId}/sale_price?context=channel_marketplace`;
    // const salePriceUrl = `${ML_API_URL}/items/${productId}`;
    const headers: Record<string, string> = {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json',
      'Accept-Language': 'es-AR,es;q=0.9'
    };
    
    // Si tenemos access token, lo usamos para obtener metadata de promociones
    if (ML_ACCESS_TOKEN) {
      headers['Authorization'] = `Bearer ${ML_ACCESS_TOKEN}`;
      console.log('   Usando Access Token para obtener metadata de promociones');
    } else {
      console.log('   ⚠️  No se proporcionó ML_ACCESS_TOKEN - algunas promociones pueden no mostrarse');
      console.log('   ℹ️  Nota: El endpoint sale_price puede requerir autenticación');
    }

    console.log(`   URL: ${salePriceUrl}`);
    const priceResponse = await axios.get<MLSalePriceResponse>(salePriceUrl, { headers });
    const salePrice = priceResponse.data;

    console.log({priceResponse, salePrice});

    console.log('✅ Precio obtenido:');
    console.log(`   Price ID: ${salePrice.price_id}`);
    console.log(`   Amount (precio actual): ${salePrice.amount} ${salePrice.currency_id}`);
    console.log(`   Regular Amount (precio original): ${salePrice.regular_amount || 'N/A'} ${salePrice.currency_id}`);
    console.log(`   Reference Date: ${salePrice.reference_date}`);
    if (salePrice.metadata) {
      console.log(`   Metadata:`);
      console.log(`     Promotion ID: ${salePrice.metadata.promotion_id || 'N/A'}`);
      console.log(`     Promotion Type: ${salePrice.metadata.promotion_type || 'N/A'}`);
    }

    const hasPromotion = salePrice.regular_amount !== null && salePrice.regular_amount > salePrice.amount;

    const result: PriceData = {
      price: salePrice.amount, // Precio de venta actual
      regularPrice: salePrice.regular_amount, // Precio original si hay promoción
      currency: salePrice.currency_id,
      title: itemInfo.title,
      permalink: itemInfo.permalink,
      priceId: salePrice.price_id,
      hasPromotion,
      promotionId: salePrice.metadata?.promotion_id
    };

    console.log('\n📊 Resumen final:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`Producto: ${result.title}`);
    console.log(`Precio actual: ${result.price} ${result.currency}`);
    if (result.hasPromotion && result.regularPrice) {
      const discount = ((result.regularPrice - result.price) / result.regularPrice * 100).toFixed(2);
      console.log(`Precio original: ${result.regularPrice} ${result.currency} (${discount}% de descuento)`);
      console.log(`Tiene promoción: ✅ Sí (ID: ${result.promotionId || 'N/A'})`);
    } else {
      console.log(`Tiene promoción: ❌ No`);
    }
    console.log(`Link: ${result.permalink}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    return result;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const errorData = error.response?.data;
      const errorMessage = errorData?.message || error.message;
      
      console.error('\n❌ Error en la consulta a la API de MercadoLibre:');
      console.error(`   Status: ${status}`);
      console.error(`   Mensaje: ${errorMessage}`);
      
      if (error.response?.data) {
        console.error(`   Detalles:`, JSON.stringify(error.response.data, null, 2));
      }
      
      if (status === 404) {
        throw new Error(`Producto no encontrado: ${productId}`);
      } else if (status === 403) {
        const blockedBy = errorData?.blocked_by || 'unknown';
        const code = errorData?.code || 'unknown';
        console.error(`   Bloqueado por: ${blockedBy}`);
        console.error(`   Código de error: ${code}`);
        console.error('\n💡 Posibles soluciones:');
        console.error('   1. Verifica que el PRODUCT_ID sea válido (debe ser un ID real de MercadoLibre)');
        console.error('   2. Intenta con un Access Token: ML_ACCESS_TOKEN=tu_token pnpm debug-ml-price <PRODUCT_ID>');
        console.error('   3. El endpoint puede requerir autenticación para ciertos productos');
        console.error('   4. Puede ser un bloqueo temporal por rate limiting');
        throw new Error(`No tienes permisos para acceder a este recurso (${code}). Intenta con un Access Token válido.`);
      } else {
        throw new Error(`Error al obtener precio: ${errorMessage} (Status: ${status})`);
      }
    }
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('\n❌ Error inesperado:', errorMessage);
    throw error;
  }
}

/**
 * Función principal del script
 */
async function main(): Promise<void> {
  // Obtener PRODUCT_ID de argumentos de línea de comandos o variable de entorno (.env)
  const productIdArg = process.argv[2];
  const productIdEnv = process.env.PRODUCT_ID;
  const productId = productIdArg || productIdEnv;
  
  // Obtener ML_ACCESS_TOKEN de variable de entorno (.env)
  const accessToken = process.env.ML_ACCESS_TOKEN;

  // Mostrar información sobre las variables cargadas
  console.log('📋 Configuración:');
  if (productIdArg) {
    console.log(`   PRODUCT_ID: ${productIdArg} (desde argumento)`);
  } else if (productIdEnv) {
    console.log(`   PRODUCT_ID: ${productIdEnv} (desde .env)`);
  }
  
  if (accessToken) {
    const tokenPreview = accessToken.length > 20 
      ? `${accessToken.substring(0, 20)}...` 
      : accessToken;
    console.log(`   ML_ACCESS_TOKEN: ${tokenPreview} (desde .env)`);
  } else {
    console.log(`   ML_ACCESS_TOKEN: no configurado`);
  }
  console.log('');

  if (!productId) {
    console.error('❌ Error: Debes proporcionar un PRODUCT_ID');
    console.error('\nOpciones:');
    console.error('  1. Como argumento:');
    console.error('     pnpm debug-ml-price <PRODUCT_ID>');
    console.error('  2. En archivo .env:');
    console.error('     PRODUCT_ID=MLA123456789');
    console.error('  3. Como variable de entorno:');
    console.error('     PRODUCT_ID=MLA123456789 pnpm debug-ml-price');
    console.error('\nEjemplo:');
    console.error('  pnpm debug-ml-price MLA123456789');
    console.error('\n💡 Nota: El PRODUCT_ID debe ser un ID real de MercadoLibre Argentina (MLA)');
    console.error('   Puedes encontrar el ID en la URL del producto:');
    console.error('   https://articulo.mercadolibre.com.ar/MLA-XXXXXXXXX-_JM');
    console.error('\n💡 Para usar ML_ACCESS_TOKEN, agrégalo a tu archivo .env:');
    console.error('   ML_ACCESS_TOKEN=tu_token_aqui');
    process.exit(1);
  }
  
  // Validar formato básico del ID
  if (!productId.match(/^MLA\d+$/)) {
    console.error('❌ Error: El PRODUCT_ID debe tener el formato MLA seguido de números');
    console.error(`   Ejemplo válido: MLA123456789`);
    console.error(`   Recibido: ${productId}`);
    console.error('\n💡 Si el ID tiene guiones (MLA-123456789), quítalos');
    process.exit(1);
  }

  try {
    const priceData = await getCurrentPrice(productId);
    
    // Mostrar JSON completo para debug
    console.log('📄 Datos completos (JSON):');
    console.log(JSON.stringify(priceData, null, 2));
    console.log('');
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error(`\n❌ Error fatal: ${errorMessage}`);
    process.exit(1);
  }
}

// Ejecutar el script
main().catch((error) => {
  console.error('❌ Error inesperado:', error);
  process.exit(1);
});

