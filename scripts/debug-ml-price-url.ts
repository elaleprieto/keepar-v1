import axios from 'axios';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

// Cargar variables de entorno desde .env si existe
const envPath = path.join(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

// Tipo para el JSON-LD de MercadoLibre
interface MLProductJsonLd {
  '@context': string;
  '@type': string;
  name: string;
  image: string;
  description?: string;
  brand?: string;
  sku?: string;
  offers: {
    '@type': string;
    price: number;
    priceCurrency: string;
    availability: string;
    url: string;
    priceValidUntil?: string;
  };
  productID?: string;
  itemCondition?: string;
  weight?: string;
  width?: string;
  height?: string;
  color?: string;
}

/**
 * Extrae el JSON-LD de la página HTML
 */
function extractJsonLd(html: string): MLProductJsonLd | null {
  try {
    // Buscar el script tag con type="application/ld+json"
    const jsonLdRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>(.*?)<\/script>/is;
    const match = html.match(jsonLdRegex);
    
    if (!match || !match[1]) {
      console.error('No se encontró el script tag con type="application/ld+json"');
      return null;
    }

    // Limpiar el contenido del script (puede tener comentarios HTML o espacios)
    const jsonContent = match[1].trim();
    
    // Parsear el JSON
    const jsonLd = JSON.parse(jsonContent) as MLProductJsonLd;
    
    return jsonLd;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error extrayendo JSON-LD:', errorMessage);
    return null;
  }
}

/**
 * Obtiene el precio actual del producto desde la página HTML de MercadoLibre
 */
async function getCurrentPriceFromUrl(url: string): Promise<{
  name: string;
  image: string;
  price: number;
}> {
  try {
    // Descargar la página HTML
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });

    const html = response.data;

    // Extraer el JSON-LD
    const jsonLd = extractJsonLd(html);

    if (!jsonLd) {
      throw new Error('No se pudo extraer el JSON-LD de la página');
    }

    // Validar que tenga los campos necesarios
    if (!jsonLd.name) {
      throw new Error('El JSON-LD no contiene el campo "name"');
    }

    if (!jsonLd.image) {
      throw new Error('El JSON-LD no contiene el campo "image"');
    }

    if (!jsonLd.offers || !jsonLd.offers.price) {
      throw new Error('El JSON-LD no contiene el campo "offers.price"');
    }

    return {
      name: jsonLd.name,
      image: jsonLd.image,
      price: jsonLd.offers.price
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const errorMessage = error.response?.data || error.message;
      
      if (status === 404) {
        throw new Error(`Página no encontrada: ${url}`);
      } else if (status === 403) {
        throw new Error('Acceso denegado a la página');
      } else {
        throw new Error(`Error al obtener la página: ${errorMessage} (Status: ${status})`);
      }
    }
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching price from URL:', errorMessage);
    throw error;
  }
}

/**
 * Función principal para probar el handler
 */
async function main(): Promise<void> {
  const productUrl = process.env.PRODUCT_URL;

  if (!productUrl) {
    console.error('❌ Error: PRODUCT_URL no está definido en el archivo .env');
    console.log('\nPor favor, agrega la siguiente línea a tu archivo .env:');
    console.log('PRODUCT_URL=https://www.mercadolibre.com.ar/tu-producto-url');
    process.exit(1);
  }

  console.log(`🔍 Obteniendo información del producto desde: ${productUrl}\n`);

  try {
    const productData = await getCurrentPriceFromUrl(productUrl);

    // Imprimir los 3 atributos en pantalla
    console.log('=== PRODUCTO ===');
    console.log(`Nombre: ${productData.name}`);
    console.log(`Imagen: ${productData.image}`);
    console.log(`Precio: ${productData.price}`);
    console.log('================\n');

    console.log('✅ Información extraída exitosamente');
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ Error:', errorMessage);
    process.exit(1);
  }
}

// Ejecutar si se llama directamente
if (require.main === module) {
  main().catch((error) => {
    console.error('Error fatal:', error);
    process.exit(1);
  });
}

