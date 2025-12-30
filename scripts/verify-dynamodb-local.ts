#!/usr/bin/env tsx
/**
 * Script para verificar que DynamoDB Local esté funcionando correctamente
 * 
 * Uso: pnpm tsx scripts/verify-dynamodb-local.ts
 */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ListTablesCommand, DescribeTableCommand } from '@aws-sdk/lib-dynamodb';

const dynamoConfig = {
  region: 'us-east-1',
  endpoint: 'http://localhost:8000',
  credentials: {
    accessKeyId: 'local',
    secretAccessKey: 'local'
  }
};

const dynamoClient = DynamoDBDocumentClient.from(new DynamoDBClient(dynamoConfig));

async function verifyDynamoDBLocal() {
  console.log('🔍 Verificando conexión con DynamoDB Local...\n');

  try {
    // 1. Verificar que el servicio esté disponible
    console.log('1. Verificando disponibilidad del servicio...');
    const listCommand = new ListTablesCommand({});
    const listResult = await dynamoClient.send(listCommand);
    console.log('✅ DynamoDB Local está disponible\n');

    // 2. Listar tablas
    console.log('2. Tablas disponibles:');
    if (listResult.TableNames && listResult.TableNames.length > 0) {
      listResult.TableNames.forEach((tableName, index) => {
        console.log(`   ${index + 1}. ${tableName}`);
      });
    } else {
      console.log('   ⚠️  No se encontraron tablas');
      console.log('   💡 Esto es normal si aún no has ejecutado "pnpm start"');
    }
    console.log('');

    // 3. Verificar la tabla de precios si existe
    const expectedTableName = 'keepar-v1-dev-prices';
    if (listResult.TableNames?.includes(expectedTableName)) {
      console.log(`3. Verificando tabla "${expectedTableName}"...`);
      const describeCommand = new DescribeTableCommand({ TableName: expectedTableName });
      const describeResult = await dynamoClient.send(describeCommand);
      
      if (describeResult.Table) {
        console.log('✅ Tabla encontrada');
        console.log(`   - Estado: ${describeResult.Table.TableStatus}`);
        console.log(`   - Clave de partición: ${describeResult.Table.KeySchema?.[0]?.AttributeName}`);
        console.log(`   - Clave de ordenación: ${describeResult.Table.KeySchema?.[1]?.AttributeName}`);
        console.log(`   - Modo de facturación: ${describeResult.Table.BillingModeSummary?.BillingMode || 'PAY_PER_REQUEST'}`);
      }
    } else {
      console.log(`3. Tabla "${expectedTableName}" no encontrada`);
      console.log('   💡 La tabla se creará automáticamente cuando ejecutes "pnpm start"');
    }

    console.log('\n✅ Verificación completada exitosamente');
    console.log('\n💡 Para iniciar DynamoDB Local, ejecuta:');
    console.log('   pnpm start');
    console.log('\n💡 O si prefieres iniciarlo manualmente:');
    console.log('   pnpm dynamodb:start');

  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('ECONNREFUSED') || error.message.includes('connect')) {
        console.error('❌ Error: No se puede conectar a DynamoDB Local');
        console.error('\n💡 Posibles soluciones:');
        console.error('   1. Asegúrate de que DynamoDB Local esté ejecutándose:');
        console.error('      pnpm dynamodb:start');
        console.error('   2. O inicia todo el entorno con:');
        console.error('      pnpm start');
        console.error('   3. Verifica que el puerto 8000 esté libre:');
        console.error('      lsof -i :8000');
        console.error('   4. Si no tienes DynamoDB Local instalado:');
        console.error('      pnpm dynamodb:install');
        process.exit(1);
      } else {
        console.error('❌ Error inesperado:', error.message);
        process.exit(1);
      }
    } else {
      console.error('❌ Error desconocido:', error);
      process.exit(1);
    }
  }
}

verifyDynamoDBLocal();

