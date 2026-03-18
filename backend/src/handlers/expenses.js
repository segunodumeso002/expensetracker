'use strict'

const { DynamoDBClient } = require('@aws-sdk/client-dynamodb')
const {
  DynamoDBDocumentClient,
  PutCommand,
  DeleteCommand,
  QueryCommand,
} = require('@aws-sdk/lib-dynamodb')

const client = new DynamoDBClient({})
const docClient = DynamoDBDocumentClient.from(client)

const TABLE_NAME = process.env.TABLE_NAME
const DEMO_USER_ID = 'demo-user'

// ── Validation ──────────────────────────────────────────────────────────────

const VALID_CATEGORIES = [
  'Food & Drinks',
  'Housing',
  'Transport',
  'Utilities',
  'Health',
  'Shopping',
  'Education',
]
const VALID_STATUSES = ['Cleared', 'Pending']

const validateBody = (data) => {
  if (!data || typeof data !== 'object') return 'Invalid request body.'
  if (!data.date || !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) return 'Invalid date. Expected YYYY-MM-DD.'
  if (!VALID_CATEGORIES.includes(data.category)) return `Invalid category. Must be one of: ${VALID_CATEGORIES.join(', ')}.`
  if (!data.note || typeof data.note !== 'string' || !data.note.trim()) return 'Note is required.'
  if (data.note.length > 200) return 'Note must be 200 characters or fewer.'
  if (typeof data.amount !== 'number' || !Number.isFinite(data.amount) || data.amount <= 0) {
    return 'Amount must be a positive number.'
  }
  if (!VALID_STATUSES.includes(data.status)) return `Invalid status. Must be Cleared or Pending.`
  return null
}

// ── Response helper ─────────────────────────────────────────────────────────

const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*'

const corsHeaders = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
}

const respond = (statusCode, body) => ({
  statusCode,
  headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

// ── Handlers ────────────────────────────────────────────────────────────────

const getExpenses = async () => {
  const result = await docClient.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'userId = :uid',
      ExpressionAttributeValues: { ':uid': DEMO_USER_ID },
      ScanIndexForward: false,
    }),
  )
  return respond(200, result.Items ?? [])
}

const createExpense = async (data) => {
  const error = validateBody(data)
  if (error) return respond(400, { message: error })

  const item = {
    userId: DEMO_USER_ID,
    id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    date: data.date,
    category: data.category,
    note: data.note.trim(),
    amount: Number(data.amount),
    status: data.status,
  }

  await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: item }))
  return respond(201, item)
}

const updateExpense = async (id, data) => {
  if (!id || typeof id !== 'string' || id.length > 100) {
    return respond(400, { message: 'Invalid expense ID.' })
  }

  const error = validateBody(data)
  if (error) return respond(400, { message: error })

  const item = {
    userId: DEMO_USER_ID,
    id,
    date: data.date,
    category: data.category,
    note: data.note.trim(),
    amount: Number(data.amount),
    status: data.status,
  }

  // ConditionExpression ensures we only update records that exist.
  try {
    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: item,
        ConditionExpression: 'attribute_exists(id)',
      }),
    )
  } catch (err) {
    if (err.name === 'ConditionalCheckFailedException') {
      return respond(404, { message: 'Expense not found.' })
    }
    throw err
  }

  return respond(200, item)
}

const deleteExpense = async (id) => {
  if (!id || typeof id !== 'string' || id.length > 100) {
    return respond(400, { message: 'Invalid expense ID.' })
  }

  await docClient.send(
    new DeleteCommand({
      TableName: TABLE_NAME,
      Key: { userId: DEMO_USER_ID, id },
    }),
  )

  return respond(200, { id })
}

// ── Main handler ────────────────────────────────────────────────────────────

exports.handler = async (event) => {
  const { httpMethod, pathParameters, body } = event

  try {
    // Handle CORS preflight
    if (httpMethod === 'OPTIONS') return respond(200, {})

    let parsedBody
    if (body) {
      try {
        parsedBody = JSON.parse(body)
      } catch {
        return respond(400, { message: 'Request body is not valid JSON.' })
      }
    }

    const id = pathParameters?.id

    switch (httpMethod) {
      case 'GET':    return await getExpenses()
      case 'POST':   return await createExpense(parsedBody)
      case 'PUT':    return await updateExpense(id, parsedBody)
      case 'DELETE': return await deleteExpense(id)
      default:       return respond(405, { message: 'Method not allowed.' })
    }
  } catch (err) {
    console.error('Unhandled Lambda error:', err)
    return respond(500, { message: 'Internal server error.' })
  }
}
