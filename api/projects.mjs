import { DynamoDBClient, QueryCommand, PutItemCommand, DeleteItemCommand } from '@aws-sdk/client-dynamodb';

const client = new DynamoDBClient({});
const tableName = process.env.TABLE_NAME;

function getUserId(event) {
  const jwtSub = event.requestContext?.authorizer?.jwt?.claims?.sub
    || event.requestContext?.authorizer?.claims?.sub;
  if (jwtSub) return jwtSub;

  const auth = event.headers?.authorization || event.headers?.Authorization || '';
  const token = auth.replace(/^Bearer\s+/i, '');
  if (!token || !token.includes('.')) return null;
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(Buffer.from(base64, 'base64').toString()).sub || null;
  } catch {
    return null;
  }
}

export const handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  };

  const userId = getUserId(event);
  if (!userId) {
    return { statusCode: 401, headers, body: JSON.stringify({ error: 'Unauthorized' }) };
  }

  const method = event.requestContext?.http?.method || event.httpMethod;

  if (method === 'GET') {
    const result = await client.send(new QueryCommand({
      TableName: tableName,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
      ExpressionAttributeValues: {
        ':pk': { S: `USER#${userId}` },
        ':sk': { S: 'PROJECT#' },
      },
    }));

    const projects = (result.Items || []).map(item => ({
      projectId: item.SK.S.replace('PROJECT#', ''),
      name: item.name.S,
      type: item.type?.S || 'landing',
    }));

    return { statusCode: 200, headers, body: JSON.stringify({ projects }) };
  }

  if (method === 'POST') {
    let payload;
    try {
      const raw = event.isBase64Encoded
        ? Buffer.from(event.body || '', 'base64').toString('utf8')
        : (event.body || '');
      payload = JSON.parse(raw);
    } catch {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid JSON' }) };
    }

    const { projectId, name, type } = payload || {};
    if (!projectId || !name || !type || !['landing', 'multipage', 'webapp'].includes(type)) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'projectId, name, and type (landing|multipage|webapp) required' }) };
    }

    await client.send(new PutItemCommand({
      TableName: tableName,
      Item: {
        PK: { S: `USER#${userId}` },
        SK: { S: `PROJECT#${projectId}` },
        name: { S: name },
        type: { S: type },
      },
    }));

    return { statusCode: 201, headers, body: JSON.stringify({ projectId, name, type }) };
  }

  if (method === 'DELETE') {
    const projectId = event.pathParameters?.projectId;
    if (!projectId) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Project ID required' }) };
    }

    await client.send(new DeleteItemCommand({
      TableName: tableName,
      Key: {
        PK: { S: `USER#${userId}` },
        SK: { S: `PROJECT#${projectId}` },
      },
    }));

    let lastKey;
    do {
      const result = await client.send(new QueryCommand({
        TableName: tableName,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': { S: `PROJECT#${projectId}` } },
        ExclusiveStartKey: lastKey,
      }));

      if (result.Items?.length) {
        await Promise.all(result.Items.map(item =>
          client.send(new DeleteItemCommand({
            TableName: tableName,
            Key: { PK: item.PK, SK: item.SK },
          }))
        ));
      }

      lastKey = result.LastEvaluatedKey;
    } while (lastKey);

    return { statusCode: 204, headers };
  }

  return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
};
