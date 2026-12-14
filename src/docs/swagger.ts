import type { JsonObject } from 'swagger-ui-express';

const port = process.env.PORT || 5000;

export const swaggerSpec: JsonObject = {
  openapi: '3.0.3',
  info: {
    title: 'Opportunity Tracker & Reminder Service API',
    version: '1.0.0',
    description:
      'REST API for tracking career opportunities (internships, hackathons, jobs, scholarships) with JWT authentication, Redis caching, BullMQ 5-day deadline reminder scheduling, and Nodemailer email notifications.',
    license: {
      name: 'Apache 2.0',
      url: 'https://www.apache.org/licenses/LICENSE-2.0',
    },
  },
  servers: [
    {
      url: `http://localhost:${port}`,
      description: 'Local development server',
    },
  ],
  tags: [
    { name: 'Health', description: 'Service health check' },
    { name: 'Auth', description: 'User registration, login, token refresh, and logout' },
    { name: 'User', description: 'Authenticated user profile' },
    { name: 'Opportunities', description: 'Opportunity CRUD, status updates, and upcoming dashboard' },
    { name: 'Notifications & Email', description: 'SMTP verification, test emails, notification history, and retries' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter your JWT access token (returned by /api/v1/auth/login)',
      },
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'accessToken',
        description: 'HttpOnly accessToken cookie set by /api/v1/auth/login',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: { type: 'string', example: 'Internal Server Error' },
          message: { type: 'string', example: 'Invalid email or password' },
        },
      },
      ValidationErrorResponse: {
        type: 'object',
        properties: {
          status: { type: 'string', example: 'fail' },
          message: { type: 'string', example: 'Validation failed' },
          errors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string', example: 'deadline' },
                message: { type: 'string', example: 'Deadline must be in the future' },
              },
            },
          },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['name', 'email', 'password', 'phone'],
        properties: {
          name: { type: 'string', example: 'Vivek Kumar' },
          email: { type: 'string', format: 'email', example: 'vivek@example.com' },
          password: { type: 'string', minLength: 6, example: 'secret123' },
          phone: { type: 'string', example: '9876543210' },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'vivek@example.com' },
          password: { type: 'string', minLength: 6, example: 'secret123' },
        },
      },
      UserSummary: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'Vivek Kumar' },
          email: { type: 'string', format: 'email', example: 'vivek@example.com' },
          role: { type: 'string', enum: ['ADMIN', 'USER'], example: 'USER' },
        },
      },
      OpportunityType: {
        type: 'string',
        enum: ['INTERNSHIP', 'HACKATHON', 'JOB', 'SCHOLARSHIP'],
      },
      OpportunitySource: {
        type: 'string',
        enum: ['ADMIN', 'USER'],
      },
      OpportunityVerificationStatus: {
        type: 'string',
        enum: ['APPROVED', 'REJECTED'],
      },
      OpportunityStatus: {
        type: 'string',
        enum: ['APPLIED', 'NOT_APPLIED', 'SELECTED', 'REJECTED'],
      },
      OpportunityField: {
        type: 'string',
        enum: ['BACKEND', 'FRONTEND', 'APPLIED_AI', 'FULL_STACK', 'DATA_SCIENCE'],
      },
      CreateOpportunityRequest: {
        type: 'object',
        required: [
          'title',
          'type',
          'sourceLink',
          'eligiblity_Notes',
          'deadline',
          'source',
          'verificationStatus',
          'reviewedAt',
          'field',
        ],
        properties: {
          title: { type: 'string', minLength: 3, maxLength: 150, example: 'Google Summer of Code 2027' },
          type: { $ref: '#/components/schemas/OpportunityType' },
          sourceLink: { type: 'string', format: 'uri', example: 'https://summerofcode.withgoogle.com' },
          eligiblity_Notes: { type: 'string', maxLength: 500, example: 'Open to university students' },
          deadline: { type: 'string', format: 'date-time', example: '2027-03-15T18:00:00.000Z' },
          source: { $ref: '#/components/schemas/OpportunitySource' },
          verificationStatus: { $ref: '#/components/schemas/OpportunityVerificationStatus' },
          reviewedAt: { type: 'string', format: 'date-time', example: '2026-12-14T00:00:00.000Z' },
          field: { $ref: '#/components/schemas/OpportunityField' },
        },
      },
      UpdateOpportunityRequest: {
        type: 'object',
        properties: {
          title: { type: 'string', minLength: 3, maxLength: 150 },
          type: { $ref: '#/components/schemas/OpportunityType' },
          sourceLink: { type: 'string', format: 'uri' },
          eligiblity_Notes: { type: 'string', maxLength: 500 },
          deadline: { type: 'string', format: 'date-time' },
          source: { $ref: '#/components/schemas/OpportunitySource' },
          verificationStatus: { $ref: '#/components/schemas/OpportunityVerificationStatus' },
          reviewedAt: { type: 'string', format: 'date-time' },
          field: { $ref: '#/components/schemas/OpportunityField' },
        },
      },
      UpdateOpportunityStatusRequest: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { $ref: '#/components/schemas/OpportunityStatus' },
        },
      },
      Opportunity: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          userId: { type: 'string', format: 'uuid' },
          title: { type: 'string' },
          type: { $ref: '#/components/schemas/OpportunityType' },
          source: { $ref: '#/components/schemas/OpportunitySource' },
          isShared: { type: 'boolean' },
          verificationStatus: { $ref: '#/components/schemas/OpportunityVerificationStatus' },
          rejectionReason: { type: 'string', nullable: true },
          reviewedAdminID: { type: 'string', nullable: true },
          reviewedAt: { type: 'string', format: 'date-time' },
          field: { $ref: '#/components/schemas/OpportunityField' },
          sourceLink: { type: 'string', format: 'uri' },
          eligiblity_Notes: { type: 'string' },
          deadline: { type: 'string', format: 'date-time' },
          status: { $ref: '#/components/schemas/OpportunityStatus' },
          reminderJobId: { type: 'string', nullable: true, example: 'reminder:uuid' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Notification: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          userId: { type: 'string', format: 'uuid' },
          channel: { type: 'string', enum: ['EMAIL', 'PUSH_NOTIFICATION'] },
          recipient: { type: 'string', format: 'email' },
          eventType: { type: 'string', example: 'DEADLINE_REMINDER' },
          payload: { type: 'object', additionalProperties: true },
          priority: { type: 'integer', example: 1 },
          status: { type: 'string', enum: ['PENDING', 'QUEUED', 'SENT', 'FAILED'] },
          attempts: { type: 'integer', example: 1 },
          maxAttempts: { type: 'integer', example: 3 },
          lastError: { type: 'string', nullable: true },
          sentAt: { type: 'string', format: 'date-time' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      EmailSendResult: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          messageId: { type: 'string', example: '<message-id@ethereal.email>' },
          previewUrl: { type: 'string', nullable: true, example: 'https://ethereal.email/message/...' },
          response: { type: 'string', example: '250 Accepted' },
        },
      },
      SendTestEmailRequest: {
        type: 'object',
        properties: {
          to: {
            type: 'string',
            format: 'email',
            description: 'Optional recipient email. Defaults to the authenticated user email.',
            example: 'user@example.com',
          },
          message: {
            type: 'string',
            example: 'Manual test triggered from Swagger UI.',
          },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Server health check',
        responses: {
          '200': {
            description: 'Server is healthy',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'ok' },
                    timestamp: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user',
        description: 'Creates a new user account and dispatches an asynchronous welcome email.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/RegisterRequest' },
            },
          },
        },
        responses: {
          '201': {
            description: 'User registered successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'User is registered.' },
                    user: { $ref: '#/components/schemas/UserSummary' },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Validation error or email already registered',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ValidationErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate user and issue JWT tokens',
        description: 'Validates credentials, sets HttpOnly `accessToken` and `refreshToken` cookies, and returns `accessToken` in the JSON response.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/LoginRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'User logged in',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'User logged in' },
                    accessToken: { type: 'string' },
                    user: { $ref: '#/components/schemas/UserSummary' },
                  },
                },
              },
            },
          },
          '401': {
            description: 'Invalid email or password',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Refresh access token',
        description: 'Validates the `refreshToken` cookie against stored database tokens and issues a new `accessToken`.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          '200': {
            description: 'Token refreshed successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Token refreshed successfully.' },
                    accessToken: { type: 'string' },
                  },
                },
              },
            },
          },
          '401': { description: 'Missing refresh token or unauthenticated' },
          '403': { description: 'Invalid or revoked refresh token' },
        },
      },
    },
    '/api/v1/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Log out user',
        description: 'Revokes refresh token from PostgreSQL, blacklists access token in Redis, and clears auth cookies.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          '200': {
            description: 'Logged out successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Logged out successfully' },
                  },
                },
              },
            },
          },
          '401': { description: 'Unauthenticated' },
        },
      },
    },
    '/api/v1/user/getMyProfile': {
      post: {
        tags: ['User'],
        summary: 'Get current user profile',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          '200': {
            description: 'Authenticated user profile',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: {
                      type: 'object',
                      properties: {
                        id: { type: 'string', format: 'uuid' },
                        name: { type: 'string' },
                        email: { type: 'string', format: 'email' },
                        phone: { type: 'string', nullable: true },
                      },
                    },
                  },
                },
              },
            },
          },
          '401': { description: 'Unauthenticated' },
        },
      },
    },
    '/api/v1/opportunities': {
      post: {
        tags: ['Opportunities'],
        summary: 'Create a tracked opportunity and schedule a 5-day reminder',
        description:
          'Persists the opportunity in PostgreSQL, queues a BullMQ reminder job 5 days before the deadline (or immediately if within 5 days), sends an async confirmation email, and invalidates the user dashboard cache.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateOpportunityRequest' },
            },
          },
        },
        responses: {
          '201': {
            description: 'Opportunity created and reminder scheduled',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { $ref: '#/components/schemas/Opportunity' },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Validation failed',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ValidationErrorResponse' },
              },
            },
          },
          '401': { description: 'Unauthenticated' },
        },
      },
    },
    '/api/v1/opportunities/{id}': {
      patch: {
        tags: ['Opportunities'],
        summary: 'Update an opportunity and reschedule reminder if deadline changed',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdateOpportunityRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Opportunity updated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { $ref: '#/components/schemas/Opportunity' },
                  },
                },
              },
            },
          },
          '404': { description: 'Opportunity not found' },
        },
      },
    },
    '/api/v1/opportunities/{id}/status': {
      patch: {
        tags: ['Opportunities'],
        summary: 'Update opportunity application status',
        description: 'Updates status and automatically cancels any scheduled reminder if status changes away from `NOT_APPLIED`.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdateOpportunityStatusRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Opportunity status updated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { $ref: '#/components/schemas/Opportunity' },
                  },
                },
              },
            },
          },
          '404': { description: 'Opportunity not found' },
        },
      },
    },
    '/api/v1/opportunities/dashboard': {
      get: {
        tags: ['Opportunities'],
        summary: 'Get upcoming opportunities dashboard (Redis-cached)',
        description: 'Also accessible at `/api/v1/dashboard`. Returns upcoming opportunities sorted by deadline and status counts, cached for 60 seconds in Redis.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          '200': {
            description: 'Dashboard data',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        opportunities: {
                          type: 'array',
                          items: { $ref: '#/components/schemas/Opportunity' },
                        },
                        stats: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              status: { $ref: '#/components/schemas/OpportunityStatus' },
                              _count: { type: 'integer', example: 3 },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          '401': { description: 'Unauthenticated' },
        },
      },
    },
    '/api/v1/email/verify': {
      get: {
        tags: ['Notifications & Email'],
        summary: 'Verify SMTP server connectivity',
        responses: {
          '200': {
            description: 'SMTP server is ready',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'SMTP server is ready to deliver messages' },
                  },
                },
              },
            },
          },
          '500': {
            description: 'SMTP connection failed',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: false },
                    message: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/email/test': {
      post: {
        tags: ['Notifications & Email'],
        summary: 'Send an immediate test email',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/SendTestEmailRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Test email dispatched',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: { $ref: '#/components/schemas/EmailSendResult' },
                  },
                },
              },
            },
          },
          '400': { description: 'Missing recipient email address' },
          '401': { description: 'Unauthenticated' },
        },
      },
    },
    '/api/v1/notifications': {
      get: {
        tags: ['Notifications & Email'],
        summary: 'List paginated email notifications for the current user',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'page',
            in: 'query',
            schema: { type: 'integer', minimum: 1, default: 1 },
          },
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
          },
        ],
        responses: {
          '200': {
            description: 'Paginated notifications',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        notifications: {
                          type: 'array',
                          items: { $ref: '#/components/schemas/Notification' },
                        },
                        pagination: {
                          type: 'object',
                          properties: {
                            page: { type: 'integer', example: 1 },
                            limit: { type: 'integer', example: 10 },
                            total: { type: 'integer', example: 2 },
                            totalPages: { type: 'integer', example: 1 },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          '401': { description: 'Unauthenticated' },
        },
      },
    },
    '/api/v1/notifications/{id}/retry': {
      post: {
        tags: ['Notifications & Email'],
        summary: 'Retry sending a notification',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        responses: {
          '200': {
            description: 'Notification resent successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Notification resent successfully.' },
                    data: {
                      type: 'object',
                      properties: {
                        notification: { $ref: '#/components/schemas/Notification' },
                        emailResult: { $ref: '#/components/schemas/EmailSendResult' },
                      },
                    },
                  },
                },
              },
            },
          },
          '404': { description: 'Notification not found' },
          '500': { description: 'Resend failed' },
        },
      },
    },
  },
};
