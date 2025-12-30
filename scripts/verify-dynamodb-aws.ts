#!/usr/bin/env tsx
/**
 * Script para verificar que DynamoDB esté configurado correctamente en AWS
 * 
 * Uso: pnpm tsx scripts/verify-dynamodb-aws.ts
 * 
 * Requisitos:
 * - AWS CLI configurado con credenciales válidas
 * - Permisos para acceder a DynamoDB
 */

import { DynamoDBClient, ListTablesCommand, DescribeTableCommand } from '@aws-sdk/client-dynamodb';

// Obtener configuración de variables de entorno
const region = process.env.AWS_REGION || 'us-east-1';
const stage = process.env.STAGE || 'dev';
const serviceName = 'keepar-v1';
const expectedTableName = `${serviceName}-${stage}-prices`;

const dynamoConfig = {
  region,
};

const dynamoClient = new DynamoDBClient(dynamoConfig);

async function verifyDynamoDBAWS() {
  console.log('🔍 Verificando configuración de DynamoDB en AWS...\n');
  console.log(`Región: ${region}`);
  console.log(`Stage: ${stage}`);
  console.log(`Tabla esperada: ${expectedTableName}\n`);

  try {
    // 1. Verificar que el servicio esté disponible
    console.log('1. Verificando disponibilidad del servicio...');
    const listCommand = new ListTablesCommand({});
    const listResult = await dynamoClient.send(listCommand);
    console.log('✅ DynamoDB está disponible\n');

    // 2. Listar tablas
    console.log('2. Tablas disponibles en la región:');
    if (listResult.TableNames && listResult.TableNames.length > 0) {
      listResult.TableNames.forEach((tableName, index) => {
        const isExpected = tableName === expectedTableName;
        const marker = isExpected ? ' ✅' : '';
        console.log(`   ${index + 1}. ${tableName}${marker}`);
      });
    } else {
      console.log('   ⚠️  No se encontraron tablas');
    }
    console.log('');

    // 3. Verificar la tabla de precios si existe
    if (listResult.TableNames?.includes(expectedTableName)) {
      console.log(`3. Verificando tabla "${expectedTableName}"...`);
      const describeCommand = new DescribeTableCommand({ TableName: expectedTableName });
      const describeResult = await dynamoClient.send(describeCommand);
      
      if (describeResult.Table) {
        const table = describeResult.Table;
        console.log('✅ Tabla encontrada y accesible');
        console.log(`   - Estado: ${table.TableStatus}`);
        console.log(`   - ARN: ${table.TableArn}`);
        console.log(`   - Clave de partición: ${table.KeySchema?.[0]?.AttributeName} (${table.KeySchema?.[0]?.KeyType})`);
        console.log(`   - Clave de ordenación: ${table.KeySchema?.[1]?.AttributeName} (${table.KeySchema?.[1]?.KeyType})`);
        console.log(`   - Modo de facturación: ${table.BillingModeSummary?.BillingMode || 'PAY_PER_REQUEST'}`);
        console.log(`   - Tamaño de la tabla: ${(table.TableSizeBytes || 0).toLocaleString()} bytes`);
        console.log(`   - Número de items: ${table.ItemCount?.toLocaleString() || 0}`);
        
        // Verificar Point-in-Time Recovery
        const continuousBackups = (table as any).ContinuousBackupsDescription;
        if (continuousBackups?.PointInTimeRecoveryDescription) {
          const pitr = continuousBackups.PointInTimeRecoveryDescription;
          console.log(`   - Point-in-Time Recovery: ${pitr.PointInTimeRecoveryStatus || 'DISABLED'}`);
        }

        // Verificar Streams
        if (table.StreamSpecification) {
          console.log(`   - DynamoDB Streams: ${table.StreamSpecification.StreamEnabled ? 'HABILITADO' : 'DESHABILITADO'}`);
          if (table.LatestStreamArn) {
            console.log(`   - Stream ARN: ${table.LatestStreamArn}`);
          }
        }

        // Verificar Tags (pueden no estar disponibles en DescribeTable)
        const tags = (table as any).Tags;
        if (tags && Array.isArray(tags) && tags.length > 0) {
          console.log('   - Tags:');
          tags.forEach((tag: any) => {
            console.log(`     • ${tag.Key}: ${tag.Value}`);
          });
        }

        // Verificar índices globales secundarios
        if (table.GlobalSecondaryIndexes && table.GlobalSecondaryIndexes.length > 0) {
          console.log(`   - Índices globales secundarios: ${table.GlobalSecondaryIndexes.length}`);
          table.GlobalSecondaryIndexes.forEach((gsi, index) => {
            console.log(`     ${index + 1}. ${gsi.IndexName} (${gsi.IndexStatus})`);
          });
        }
      }
    } else {
      console.log(`3. Tabla "${expectedTableName}" no encontrada`);
      console.log('   ⚠️  La tabla aún no ha sido creada en AWS');
      console.log('\n💡 Para crear la tabla, ejecuta:');
      console.log('   pnpm deploy');
      console.log('   o');
      console.log(`   pnpm deploy:dev  # para el stage dev`);
    }

    console.log('\n✅ Verificación completada');
    console.log('\n💡 Comandos útiles:');
    console.log('   - Ver todas las tablas: aws dynamodb list-tables --region ' + region);
    console.log(`   - Ver detalles de la tabla: aws dynamodb describe-table --table-name ${expectedTableName} --region ${region}`);
    console.log(`   - Ver items en la tabla: aws dynamodb scan --table-name ${expectedTableName} --region ${region}`);

  } catch (error) {
    if (error instanceof Error) {
      if (error.name === 'UnrecognizedClientException' || error.message.includes('credentials')) {
        console.error('❌ Error: Credenciales de AWS no configuradas o inválidas');
        console.error('\n💡 Soluciones:');
        console.error('   1. Configura AWS CLI:');
        console.error('      aws configure');
        console.error('   2. O configura variables de entorno:');
        console.error('      export AWS_ACCESS_KEY_ID=tu_access_key');
        console.error('      export AWS_SECRET_ACCESS_KEY=tu_secret_key');
        console.error('      export AWS_REGION=us-east-1');
        console.error('   3. O usa un perfil de AWS:');
        console.error('      export AWS_PROFILE=tu_perfil');
        process.exit(1);
      } else if (error.message.includes('AccessDenied') || error.message.includes('UnauthorizedOperation')) {
        console.error('❌ Error: No tienes permisos para acceder a DynamoDB');
        console.error('\n💡 Verifica que tu usuario/rol tenga los siguientes permisos:');
        console.error('   - dynamodb:ListTables');
        console.error('   - dynamodb:DescribeTable');
        console.error('   - dynamodb:Query');
        console.error('   - dynamodb:PutItem');
        console.error('   - dynamodb:GetItem');
        process.exit(1);
      } else {
        console.error('❌ Error inesperado:', error.message);
        console.error('Detalles:', error);
        process.exit(1);
      }
    } else {
      console.error('❌ Error desconocido:', error);
      process.exit(1);
    }
  }
}

verifyDynamoDBAWS();

