
const swaggerJsdoc = require("swagger-jsdoc");

const secured = {
  security: [{ bearerAuth: [] }],
  responses: {
    401: { description: "Authentication required or invalid token" },
    403: { description: "Not authorized" },
    500: { description: "Internal server error" }
  }
};

const jsonBody = (schema, required = true) => ({
  required,
  content: {
    "application/json": { schema }
  }
});

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });

const swaggerDefinition = {
  openapi: "3.0.0",

  info: {
    title: "OncoCare API",
    version: "1.0.0",
    description: "REST API documentation for the OncoCare application"
  },

  servers: [
    {
      url: "http://localhost:4000",
      description: "Local development server"
    }
  ],

  tags: [
    { name: "Health" },
    { name: "Authentication" },
    { name: "Patient Profile" },
    { name: "Relations" },
    { name: "Care" },
    { name: "Notifications" },
    { name: "Messages" }
  ],

  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT"
      }
    },

    schemas: {
      UserRegister: {
        type: "object",
        required: ["firstName", "lastName", "email", "password", "role"],
        properties: {
          firstName: { type: "string", example: "Ahmed" },
          lastName: { type: "string", example: "Mohamed" },
          email: { type: "string", format: "email", example: "ahmed@example.com" },
          phone: { type: "string", example: "+201000000000" },
          password: { type: "string", format: "password", example: "Password123" },
          role: { type: "string", enum: ["patient"], example: "patient" }
        }
      },

      Login: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email" },
          password: { type: "string", format: "password" }
        }
      },

      Refresh: {
        type: "object",
        required: ["refreshToken"],
        properties: {
          refreshToken: { type: "string" }
        }
      },

      Profile: {
        type: "object",
        properties: {
          preferredName: { type: "string" },
          legalName: { type: "string" },
          language: { type: "string" },
          city: { type: "string" },
          bloodType: { type: "string" },
          allergies: { type: "array", items: { type: "string" } },
          chronicConditions: { type: "array", items: { type: "string" } },
          emergencyContact: { type: "object", additionalProperties: true },
          treatmentInfo: { type: "object", additionalProperties: true },
          preferences: { type: "object", additionalProperties: true },
          sharingNoticeAcceptedAt: { type: "string", format: "date-time" }
        }
      },

      Onboarding: {
        type: "object",
        properties: {
          profile: { $ref: "#/components/schemas/Profile" },
          complete: { type: "boolean" }
        }
      },

      DoctorRequest: {
        type: "object",
        required: ["doctorId"],
        properties: {
          doctorId: { type: "string", example: "507f1f77bcf86cd799439011" }
        }
      },

      CaregiverInvitation: {
        type: "object",
        properties: {
          name: { type: "string" },
          email: { type: "string", format: "email" },
          phone: { type: "string" }
        }
      },

      RelationResponse: {
        type: "object",
        required: ["status"],
        properties: {
          status: { type: "string", enum: ["approved", "rejected"] },
          inviteCode: { type: "string" }
        }
      },

      Permissions: {
        type: "object",
        required: ["permissions"],
        properties: {
          permissions: {
            type: "object",
            properties: {
              viewProfile: { type: "boolean" },
              viewTreatment: { type: "boolean" },
              viewMedications: { type: "boolean" },
              viewAppointments: { type: "boolean" },
              viewRecords: { type: "boolean" },
              viewNotes: { type: "boolean" }
            },
            additionalProperties: false
          }
        }
      },

      Message: {
        type: "object",
        required: ["recipient", "body"],
        properties: {
          recipient: { type: "string", example: "507f1f77bcf86cd799439011" },
          body: { type: "string", maxLength: 5000 }
        }
      },

      GenericResource: {
        type: "object",
        description: "Resource fields depend on the selected resource type.",
        additionalProperties: true
      },

      Success: {
        type: "object",
        properties: {
          status: { type: "string", example: "success" },
          data: { type: "object", additionalProperties: true }
        }
      },

      Error: {
        type: "object",
        properties: {
          status: { type: "string", example: "error" },
          message: { type: "string", example: "Invalid request" }
        }
      }
    }
  },

  paths: {
    "/api/health": {
      get: {
        tags: ["Health"],
        summary: "Check API health",
        responses: {
          200: {
            description: "API is running",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "string", example: "success" },
                    message: { type: "string", example: "OncoCare API is running" }
                  }
                }
              }
            }
          }
        }
      }
    },

    "/api/auth/register": {
      post: {
        tags: ["Authentication"],
        summary: "Register a new patient",
        requestBody: jsonBody(ref("UserRegister")),
        responses: {
          201: { description: "Patient registered successfully" },
          403: { description: "Public registration is only available for patients" },
          409: { description: "Email already registered" }
        }
      }
    },

    "/api/auth/login": {
      post: {
        tags: ["Authentication"],
        summary: "Login",
        requestBody: jsonBody(ref("Login")),
        responses: {
          200: { description: "Login successful" },
          401: { description: "Incorrect email or password" },
          403: { description: "Account is disabled" }
        }
      }
    },

    "/api/auth/refresh": {
      post: {
        tags: ["Authentication"],
        summary: "Refresh access and refresh tokens",
        requestBody: jsonBody(ref("Refresh")),
        responses: {
          200: { description: "Tokens refreshed successfully" },
          400: { description: "Refresh token is required" },
          401: { description: "Invalid or revoked refresh token" }
        }
      }
    },

    "/api/auth/logout": {
      post: {
        ...secured,
        tags: ["Authentication"],
        summary: "Logout",
        responses: {
          200: { description: "Logged out successfully" },
          ...secured.responses
        }
      }
    },

    "/api/auth/me": {
      get: {
        ...secured,
        tags: ["Authentication"],
        summary: "Get current authenticated user",
        responses: {
          200: { description: "Current user returned successfully" },
          ...secured.responses
        }
      }
    },

    "/api/patient/profile": {
      get: {
        ...secured,
        tags: ["Patient Profile"],
        summary: "Get patient profile",
        description: "Patients can access their own profile. Doctors and caregivers need an approved relationship with viewProfile permission.",
        responses: {
          200: { description: "Profile returned successfully" },
          ...secured.responses
        }
      },

      put: {
        ...secured,
        tags: ["Patient Profile"],
        summary: "Create or update patient profile",
        requestBody: jsonBody(ref("Profile")),
        responses: {
          200: { description: "Profile saved successfully" },
          ...secured.responses
        }
      }
    },

    "/api/patient/profile/onboarding/{step}": {
      patch: {
        ...secured,
        tags: ["Patient Profile"],
        summary: "Save an onboarding step",
        parameters: [
          {
            name: "step",
            in: "path",
            required: true,
            schema: { type: "integer", minimum: 1, maximum: 7 }
          }
        ],
        requestBody: jsonBody(ref("Onboarding")),
        responses: {
          200: { description: "Onboarding step saved" },
          400: { description: "Step must be between 1 and 7" },
          ...secured.responses
        }
      }
    },

    "/api/relations/doctor-requests": {
      post: {
        ...secured,
        tags: ["Relations"],
        summary: "Request a doctor relationship",
        requestBody: jsonBody(ref("DoctorRequest")),
        responses: {
          201: { description: "Doctor request created" },
          403: { description: "Only patients can request a doctor" },
          404: { description: "Doctor not found" },
          ...secured.responses
        }
      }
    },

    "/api/relations/caregiver-invitations": {
      post: {
        ...secured,
        tags: ["Relations"],
        summary: "Invite a caregiver",
        requestBody: jsonBody(ref("CaregiverInvitation")),
        responses: {
          201: { description: "Caregiver invitation created. Response includes inviteCode." },
          400: { description: "Email or phone is required" },
          ...secured.responses
        }
      }
    },

    "/api/relations/mine": {
      get: {
        ...secured,
        tags: ["Relations"],
        summary: "Get current user's relationships",
        responses: {
          200: { description: "Relationships returned successfully" },
          ...secured.responses
        }
      }
    },

    "/api/relations/{id}/respond": {
      patch: {
        ...secured,
        tags: ["Relations"],
        summary: "Approve or reject a relationship request",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" }
          }
        ],
        requestBody: jsonBody(ref("RelationResponse")),
        responses: {
          200: { description: "Relationship response saved" },
          400: { description: "Invalid status, invitation code, or expired invitation" },
          403: { description: "Not authorized to respond" },
          404: { description: "Relationship request not found" },
          ...secured.responses
        }
      }
    },

    "/api/relations/{id}/permissions": {
      patch: {
        ...secured,
        tags: ["Relations"],
        summary: "Update relationship permissions",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" }
          }
        ],
        requestBody: jsonBody(ref("Permissions")),
        responses: {
          200: { description: "Permissions updated" },
          403: { description: "Only patients can update permissions" },
          404: { description: "Approved relationship not found" },
          ...secured.responses
        }
      }
    },

    "/api/care/dashboard": {
      get: {
        ...secured,
        tags: ["Care"],
        summary: "Get patient dashboard",
        responses: {
          200: { description: "Dashboard data returned" },
          403: { description: "Patient dashboard only" },
          ...secured.responses
        }
      }
    },

    "/api/care/notifications": {
      get: {
        ...secured,
        tags: ["Notifications"],
        summary: "List notifications",
        responses: {
          200: { description: "Notifications returned" },
          ...secured.responses
        }
      }
    },

    "/api/care/notifications/{id}/read": {
      patch: {
        ...secured,
        tags: ["Notifications"],
        summary: "Mark notification as read",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" }
          }
        ],
        responses: {
          200: { description: "Notification marked as read" },
          404: { description: "Notification not found" },
          ...secured.responses
        }
      }
    },

    "/api/care/messages": {
      get: {
        ...secured,
        tags: ["Messages"],
        summary: "List messages",
        responses: {
          200: { description: "Messages returned" },
          ...secured.responses
        }
      },

      post: {
        ...secured,
        tags: ["Messages"],
        summary: "Send a message",
        requestBody: jsonBody(ref("Message")),
        responses: {
          201: { description: "Message sent" },
          400: { description: "Invalid recipient or message body" },
          403: { description: "No approved relationship with this user" },
          404: { description: "Recipient not found" },
          ...secured.responses
        }
      }
    },

    "/api/care/{resource}": {
      get: {
        ...secured,
        tags: ["Care"],
        summary: "List care resources",
        description: "Allowed resources: treatments, medications, medicationLogs, appointments, symptoms, records, notes. Access depends on user role and relationship permissions.",
        parameters: [
          {
            name: "resource",
            in: "path",
            required: true,
            schema: {
              type: "string",
              enum: ["treatments", "medications", "medicationLogs", "appointments", "symptoms", "records", "notes"]
            }
          },
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: 100, default: 50 }
          }
        ],
        responses: {
          200: { description: "Resource items returned" },
          403: { description: "Role or permission not allowed" },
          404: { description: "Unknown resource" },
          ...secured.responses
        }
      },

      post: {
        ...secured,
        tags: ["Care"],
        summary: "Create a care resource",
        description: "Only patients can create resources.",
        parameters: [
          {
            name: "resource",
            in: "path",
            required: true,
            schema: {
              type: "string",
              enum: ["treatments", "medications", "medicationLogs", "appointments", "symptoms", "records", "notes"]
            }
          }
        ],
        requestBody: jsonBody(ref("GenericResource")),
        responses: {
          201: { description: "Resource created" },
          403: { description: "Only patients can create these resources" },
          404: { description: "Unknown resource" },
          ...secured.responses
        }
      }
    },

    "/api/care/{resource}/{id}": {
      patch: {
        ...secured,
        tags: ["Care"],
        summary: "Update a care resource",
        description: "Only patients can update their own resources.",
        parameters: [
          {
            name: "resource",
            in: "path",
            required: true,
            schema: {
              type: "string",
              enum: ["treatments", "medications", "medicationLogs", "appointments", "symptoms", "records", "notes"]
            }
          },
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" }
          }
        ],
        requestBody: jsonBody(ref("GenericResource")),
        responses: {
          200: { description: "Resource updated" },
          403: { description: "Only patients can update these resources" },
          404: { description: "Resource not found" },
          ...secured.responses
        }
      },

      delete: {
        ...secured,
        tags: ["Care"],
        summary: "Delete a care resource",
        description: "Only patients can delete their own resources.",
        parameters: [
          {
            name: "resource",
            in: "path",
            required: true,
            schema: {
              type: "string",
              enum: ["treatments", "medications", "medicationLogs", "appointments", "symptoms", "records", "notes"]
            }
          },
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" }
          }
        ],
        responses: {
          200: { description: "Resource deleted" },
          403: { description: "Only patients can delete these resources" },
          404: { description: "Resource not found" },
          ...secured.responses
        }
      }
    }
  }
};

servers: [
  {
    url: "https://onecare-backend.vercel.app",
    description: "Production server"
  },
  {
    url: "http://localhost:4000",
    description: "Local development server"
  }
],
module.exports = swaggerJsdoc({
  definition: swaggerDefinition,
  apis: []
});
