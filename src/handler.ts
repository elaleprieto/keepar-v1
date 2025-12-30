import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import axios from 'axios';
import { EventBridgeEvent, Context } from 'aws-lambda';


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

interface PriceRecord {
  productId: string;
  timestamp: number;
  price: number; // Precio de venta actual
  regularPrice: number | null; // Precio original si había promoción
  currency: string;
  title: string;
  permalink: string;
  priceId: string;
  hasPromotion: boolean;
  promotionId?: string;
}

// Configuración para desarrollo local (DynamoDB Local)
const dynamoConfig: {
  region: string;
  endpoint?: string;
  credentials?: {
    accessKeyId: string;
    secretAccessKey: string;
  };
} = {
  region: process.env.AWS_REGION || 'us-east-1'
};

// Si estamos en modo offline, usar DynamoDB Local
if (process.env.IS_OFFLINE || process.env.AWS_SAM_LOCAL) {
  dynamoConfig.endpoint = 'http://localhost:8000';
  dynamoConfig.credentials = {
    accessKeyId: 'local',
    secretAccessKey: 'local'
  };
}

const dynamoClient = DynamoDBDocumentClient.from(new DynamoDBClient(dynamoConfig));

// Configuración de SES
const sesConfig: {
  region: string;
  endpoint?: string;
} = {
  region: process.env.AWS_REGION || 'us-east-1'
};

// En modo offline, usar un mock o deshabilitar SES
if (process.env.IS_OFFLINE || process.env.AWS_SAM_LOCAL) {
  sesConfig.endpoint = 'http://localhost:4566'; // LocalStack endpoint (opcional)
}

const sesClient = new SESClient(sesConfig);

const TABLE_NAME = process.env.DYNAMODB_TABLE;
const ML_API_URL = process.env.ML_API_URL || 'https://api.mercadolibre.com';
const ML_SITE_ID = 'MLA'; // Solo soportamos Argentina
const PRODUCT_ID = process.env.PRODUCT_ID;
const EMAIL_FROM = process.env.SES_EMAIL_FROM || 'noreply@keepar.com';
const EMAIL_TO = process.env.SES_EMAIL_TO || '';
const ML_ACCESS_TOKEN = process.env.ML_ACCESS_TOKEN; // Token opcional para obtener metadata de promociones

/**
 * Obtiene el precio actual del producto desde la API de precios de MercadoLibre
 * Según la documentación: https://developers.mercadolibre.com.ar/es_ar/api-de-precios
 */
async function getCurrentPrice(productId: string): Promise<PriceData> {
  try {
    // Verificar que el item ID comience con MLA (Argentina)
    if (!productId.startsWith('MLA')) {
      throw new Error(`El producto debe ser de Argentina (MLA). ID recibido: ${productId}`);
    }

    // Obtener información básica del item
    const itemResponse = await axios.get<MLItemResponse>(`${ML_API_URL}/items/${productId}`);
    const itemInfo = itemResponse.data;

    console.log({itemInfo});

    // Verificar que el site_id sea MLA
    if (itemInfo.site_id !== ML_SITE_ID) {
      throw new Error(`El producto debe ser de Argentina (MLA). Site ID: ${itemInfo.site_id}`);
    }

    // Obtener el precio de venta actual usando la API de precios
    // Usamos channel_marketplace como contexto según la documentación
    const salePriceUrl = `${ML_API_URL}/items/${productId}/sale_price?context=channel_marketplace`;
    const headers: Record<string, string> = {};
    
    // Si tenemos access token, lo usamos para obtener metadata de promociones
    if (ML_ACCESS_TOKEN) {
      headers['Authorization'] = `Bearer ${ML_ACCESS_TOKEN}`;
    }

    const priceResponse = await axios.get<MLSalePriceResponse>(salePriceUrl, { headers });
    const salePrice = priceResponse.data;

    const hasPromotion = salePrice.regular_amount !== null && salePrice.regular_amount > salePrice.amount;

    return {
      price: salePrice.amount, // Precio de venta actual
      regularPrice: salePrice.regular_amount, // Precio original si hay promoción
      currency: salePrice.currency_id,
      title: itemInfo.title,
      permalink: itemInfo.permalink,
      priceId: salePrice.price_id,
      hasPromotion,
      promotionId: salePrice.metadata?.promotion_id
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const errorData = error.response?.data;
      const errorMessage = errorData?.message || error.message;
      
      if (status === 404) {
        throw new Error(`Producto no encontrado: ${productId}`);
      } else if (status === 403) {
        throw new Error('No tienes permisos para acceder a este recurso. Verifica tu Access Token.');
      } else {
        throw new Error(`Error al obtener precio: ${errorMessage} (Status: ${status})`);
      }
    }
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching price from ML API:', errorMessage);
    throw error;
  }
}

/**
 * Obtiene el último precio guardado en DynamoDB
 */
async function getLastPrice(productId: string): Promise<PriceRecord | null> {
  try {
    if (!TABLE_NAME) {
      throw new Error('DYNAMODB_TABLE environment variable is not set');
    }

    const command = new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'productId = :productId',
      ExpressionAttributeValues: {
        ':productId': productId
      },
      ScanIndexForward: false, // Ordenar por timestamp descendente
      Limit: 1
    });

    const result = await dynamoClient.send(command);
    
    if (result.Items && result.Items.length > 0) {
      return result.Items[0] as PriceRecord;
    }
    return null;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching last price from DynamoDB:', errorMessage);
    throw error;
  }
}

/**
 * Guarda el precio en DynamoDB
 */
async function savePrice(productId: string, priceData: PriceData): Promise<void> {
  try {
    if (!TABLE_NAME) {
      throw new Error('DYNAMODB_TABLE environment variable is not set');
    }

    const timestamp = Date.now();
    const command = new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        productId,
        timestamp,
        price: priceData.price,
        regularPrice: priceData.regularPrice,
        currency: priceData.currency,
        title: priceData.title,
        permalink: priceData.permalink,
        priceId: priceData.priceId,
        hasPromotion: priceData.hasPromotion,
        promotionId: priceData.promotionId
      }
    });

    await dynamoClient.send(command);
    const promoInfo = priceData.hasPromotion 
      ? ` (con promoción, precio original: ${priceData.regularPrice} ${priceData.currency})`
      : '';
    console.log(`Price saved: ${priceData.price} ${priceData.currency}${promoInfo} at ${new Date(timestamp).toISOString()}`);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error saving price to DynamoDB:', errorMessage);
    throw error;
  }
}

/**
 * Calcula el porcentaje de reducción
 */
function calculateReductionPercentage(oldPrice: number, newPrice: number): number {
  if (oldPrice <= 0) return 0;
  const reduction = ((oldPrice - newPrice) / oldPrice) * 100;
  return Math.round(reduction * 100) / 100; // Redondear a 2 decimales
}

/**
 * Envía un correo electrónico cuando el precio baja
 */
async function sendPriceDropEmail(
  priceData: PriceData,
  oldPrice: number,
  reductionPercentage: number
): Promise<void> {
  const promoInfo = priceData.hasPromotion && priceData.regularPrice
    ? `<p><strong>Precio original:</strong> <s>${priceData.regularPrice} ${priceData.currency}</s> (con promoción activa)</p>`
    : '';
  
  const subject = `¡Bajó el precio! ${reductionPercentage}% de descuento`;
  const body = `
    <html>
      <body>
        <h2>¡Buenas noticias! El precio bajó</h2>
        <p><strong>Producto:</strong> ${priceData.title}</p>
        <p><strong>Precio anterior:</strong> ${oldPrice} ${priceData.currency}</p>
        <p><strong>Precio actual:</strong> ${priceData.price} ${priceData.currency}</p>
        ${promoInfo}
        <p><strong>Reducción:</strong> ${reductionPercentage}%</p>
        <p><strong>Ahorro:</strong> ${oldPrice - priceData.price} ${priceData.currency}</p>
        <p><a href="${priceData.permalink}">Ver producto en MercadoLibre</a></p>
      </body>
    </html>
  `;

  // En modo offline, solo loguear el email
  if (process.env.IS_OFFLINE || process.env.AWS_SAM_LOCAL) {
    console.log('=== EMAIL (OFFLINE MODE) ===');
    console.log(`To: ${EMAIL_TO}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body: ${body}`);
    console.log('===========================');
    return;
  }

  // En producción, enviar el email real
  try {
    const command = new SendEmailCommand({
      Source: EMAIL_FROM,
      Destination: {
        ToAddresses: [EMAIL_TO]
      },
      Message: {
        Subject: {
          Data: subject,
          Charset: 'UTF-8'
        },
        Body: {
          Html: {
            Data: body,
            Charset: 'UTF-8'
          }
        }
      }
    });

    await sesClient.send(command);
    console.log(`Price drop email sent to ${EMAIL_TO}`);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error sending email:', errorMessage);
    // No lanzamos el error para que no falle toda la función si el email falla
  }
}

/**
 * Función Lambda principal
 */
export const checkPrice = async (
  _event: EventBridgeEvent<'Scheduled Event', unknown>,
  _context: Context
): Promise<{ statusCode: number; body: string }> => {
  try {
    if (!PRODUCT_ID) {
      throw new Error('PRODUCT_ID environment variable is not set');
    }

    console.log(`Checking price for product: ${PRODUCT_ID}`);

    // Obtener precio actual de ML
    const currentPriceData = await getCurrentPrice(PRODUCT_ID);
    const promoLog = currentPriceData.hasPromotion && currentPriceData.regularPrice
      ? ` (con promoción, precio original: ${currentPriceData.regularPrice} ${currentPriceData.currency})`
      : '';
    console.log(`Current price: ${currentPriceData.price} ${currentPriceData.currency}${promoLog}`);

    // Obtener último precio guardado
    const lastPrice = await getLastPrice(PRODUCT_ID);

    if (!lastPrice) {
      // Primera vez que se guarda el precio
      console.log('First time saving price');
      await savePrice(PRODUCT_ID, currentPriceData);
      return {
        statusCode: 200,
        body: JSON.stringify({
          message: 'First price saved',
          price: currentPriceData.price,
          currency: currentPriceData.currency
        })
      };
    }

    // Comparar precios
    const lastPriceValue = lastPrice.price;
    const currentPriceValue = currentPriceData.price;

    if (currentPriceValue !== lastPriceValue) {
      console.log(`Price changed from ${lastPriceValue} to ${currentPriceValue}`);
      
      // Guardar nuevo precio
      await savePrice(PRODUCT_ID, currentPriceData);

      // Si el precio bajó, enviar correo
      if (currentPriceValue < lastPriceValue) {
        const reductionPercentage = calculateReductionPercentage(lastPriceValue, currentPriceValue);
        console.log(`Price dropped by ${reductionPercentage}%`);
        
        await sendPriceDropEmail(currentPriceData, lastPriceValue, reductionPercentage);

        return {
          statusCode: 200,
          body: JSON.stringify({
            message: 'Price dropped and email sent',
            oldPrice: lastPriceValue,
            newPrice: currentPriceValue,
            reductionPercentage,
            currency: currentPriceData.currency
          })
        };
      } else {
        // El precio subió
        return {
          statusCode: 200,
          body: JSON.stringify({
            message: 'Price increased',
            oldPrice: lastPriceValue,
            newPrice: currentPriceValue,
            currency: currentPriceData.currency
          })
        };
      }
    } else {
      // El precio no cambió
      console.log('Price unchanged');
      return {
        statusCode: 200,
        body: JSON.stringify({
          message: 'Price unchanged',
          price: currentPriceValue,
          currency: currentPriceData.currency
        })
      };
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error in checkPrice function:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: errorMessage
      })
    };
  }
};

