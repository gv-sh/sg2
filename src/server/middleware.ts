/**
 * SpecGen Middleware - Validation schemas, error handlers, and middleware configuration
 */

import { z, ZodError } from 'zod';
import boom from '@hapi/boom';
import pino from 'pino';
import swaggerJsdoc from 'swagger-jsdoc';
import multer from 'multer';
import { Request, Response, NextFunction } from 'express';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import config from './config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ==================== LOGGER ====================

export const logger = pino({
  level: config.get('logging.level')
});

// ==================== FILE UPLOAD ====================

// Multer configuration for database import files
export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
    files: 1
  },
  fileFilter: (req, file, cb) => {
    // Only allow JSON files
    if (file.mimetype === 'application/json' || file.originalname.endsWith('.json')) {
      cb(null, true);
    } else {
      cb(boom.badRequest('Only JSON files are allowed') as any, false);
    }
  }
});

// ==================== VALIDATION SCHEMAS ====================

// Category schemas
export const categorySchema = z.object({
  name: z.string().min(1, 'Name is required').max(config.get('validation.maxNameLength')),
  description: z.string().max(config.get('validation.maxDescriptionLength')).default(''),
  summary: z.string().max(200).optional()
});

export const categoryUpdateSchema = categorySchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'At least one field is required for update'
);

// Parameter schemas
// An option of a radio/dropdown building block. meaning: one plain line on what it
// is; today: true for the option closest to the real world now.
const parameterValueSchema = z.object({
  label: z.string(),
  id: z.string().optional(),
  meaning: z.string().max(300).optional(),
  today: z.boolean().optional()
});

// Slider settings. labels: the words spread evenly along the slider (five is the
// house style), each with an optional meaning. today: where the real world sits,
// in the slider's own units.
const parameterConfigSchema = z.object({
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
  minLabel: z.string().optional(),
  maxLabel: z.string().optional(),
  labels: z.array(z.object({ label: z.string(), meaning: z.string().max(300).optional() })).optional(),
  today: z.number().optional()
});

const questionField = z.string().max(200).optional();
const todayField = z.string().max(300).optional();

export const parameterSchema = z.object({
  name: z.string().min(1, 'Name is required').max(config.get('validation.maxNameLength')),
  description: z.string().max(config.get('validation.maxDescriptionLength')).default(''),
  type: z.enum(['select', 'radio', 'text', 'range', 'boolean']),
  category_id: z.string().min(1, 'Category ID is required'),
  question: questionField,
  today: todayField,
  parameter_config: parameterConfigSchema.optional(),
  parameter_values: z.union([
    z.array(parameterValueSchema),
    z.object({ on: z.string(), off: z.string() })
  ]).optional()
}).superRefine((data, ctx) => {
  // Type-specific validation for parameter_values
  if (data.parameter_values !== undefined && data.parameter_values !== null) {
    switch (data.type) {
      case 'select':
      case 'radio':
        if (!Array.isArray(data.parameter_values)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['parameter_values'],
            message: `${data.type} parameters must have parameter_values as an array`
          });
        } else if (data.parameter_values.length === 0) {
          // Allow empty arrays - service layer will handle initialization
          // This prevents UI from breaking during type transitions
        }
        break;
        
      case 'boolean':
        if (Array.isArray(data.parameter_values) || 
            typeof data.parameter_values !== 'object' ||
            typeof (data.parameter_values as any).on !== 'string' ||
            typeof (data.parameter_values as any).off !== 'string') {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['parameter_values'],
            message: 'Boolean parameters must have parameter_values with on/off string properties'
          });
        }
        break;
        
      case 'text':
      case 'range':
        if (data.parameter_values !== null) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['parameter_values'],
            message: `${data.type} parameters should not have parameter_values`
          });
        }
        break;
    }
  }
});

// Enhanced update schema that allows category_id and handles type transitions better
export const parameterUpdateSchema = z.object({
  name: z.string().min(1, 'Name is required').max(config.get('validation.maxNameLength')).optional(),
  description: z.string().max(config.get('validation.maxDescriptionLength')).optional(),
  type: z.enum(['select', 'radio', 'text', 'range', 'boolean']).optional(),
  category_id: z.string().min(1, 'Category ID is required').optional(), // Allow category_id in updates
  question: questionField,
  today: todayField,
  parameter_config: parameterConfigSchema.nullable().optional(),
  parameter_values: z.any().optional() // Accept any parameter_values during updates - service layer validates compatibility
});
// No superRefine for updates - let service layer handle all parameter_values compatibility

// Content generation schemas - category-grouped parameters
export const generationRequestSchema = z.object({
  parameters: z.record(z.record(z.any())).default({}), // { "Category Name": { "param": value } }
  // New stories are always set in the future: from this year up to the configured maximum
  year: z.number().int()
    .refine((y) => y >= new Date().getFullYear() && y <= config.get('validation.yearRange.max'), {
      message: `Year must be between ${new Date().getFullYear()} and ${config.get('validation.yearRange.max')}`
    })
    .nullable().optional()
});

// Parameter validation function - validates against database parameters
export async function validateGenerationParameters(parameters: Record<string, any>): Promise<{ isValid: boolean; errors: string[] }> {
  const { dataService } = await import('./services.js');
  const errors: string[] = [];
  
  try {
    // Get all parameters from database
    const dbParameters = await dataService.getParameters();
    const parameterMap = new Map(dbParameters.map(p => [p.id, p]));
    
    // Validate each submitted parameter
    for (const [paramId, value] of Object.entries(parameters)) {
      const dbParam = parameterMap.get(paramId);
      
      if (!dbParam) {
        errors.push(`Parameter '${paramId}' is not valid`);
        continue;
      }
      
      // Type-specific validation
      switch (dbParam.type) {
        case 'select':
        case 'radio':
          if (dbParam.parameter_values && Array.isArray(dbParam.parameter_values)) {
            const validValues = dbParam.parameter_values.map((v: any) => v.label || v.id);
            if (!validValues.includes(value)) {
              errors.push(`Parameter '${paramId}' must be one of: ${validValues.join(', ')}`);
            }
          }
          break;
        case 'text':
          if (typeof value !== 'string') {
            errors.push(`Parameter '${paramId}' must be a string`);
          } else if (value.length === 0) {
            errors.push(`Parameter '${paramId}' cannot be empty`);
          } else if (value.length > 200) {
            errors.push(`Parameter '${paramId}' cannot exceed 200 characters`);
          }
          break;
        case 'boolean':
          if (typeof value !== 'boolean') {
            errors.push(`Parameter '${paramId}' must be a boolean (true/false)`);
          }
          break;
        case 'range':
          if (typeof value !== 'number' || isNaN(value)) {
            errors.push(`Parameter '${paramId}' must be a valid number`);
          }
          break;
      }
    }
    
    return { isValid: errors.length === 0, errors };
  } catch (error) {
    return { isValid: false, errors: ['Failed to validate parameters against database'] };
  }
}

export const contentUpdateSchema = z.object({
  title: z.string().min(1).max(config.get('validation.maxTitleLength')).optional(),
  metadata: z.record(z.any()).optional()
}).refine(
  (data) => Object.keys(data).length > 0,
  'At least one field is required for update'
);

// Query schemas
export const contentFiltersSchema = z.object({
  limit: z.string().transform(val => parseInt(val)).pipe(z.number().min(1).max(config.get('validation.maxPageSize'))).default('20'),
  page: z.string().transform(val => parseInt(val)).pipe(z.number().min(1)).default('1'),
  year: z.string().regex(/^\d{1,4}$/).transform(val => parseInt(val)).optional(),
  search: z.string().trim().max(200).optional(),
  sort: z.enum(['newest', 'oldest']).default('newest')
});

export const parameterFiltersSchema = z.object({
  categoryId: z.string().optional()
});


// Common param schemas
export const idParamSchema = z.object({
  id: z.string().min(1, 'ID is required')
});


// ==================== SWAGGER DOCUMENTATION ====================

const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: config.get('docs.swagger.title'),
      version: config.get('docs.swagger.version'),
      description: config.get('docs.swagger.description'),
      contact: { name: 'SpecGen Support' }
    },
    servers: [
      {
        url: config.getSwaggerServer(),
        description: config.isProduction() ? 'Production server' : 'Development server'
      }
    ],
    tags: [
      { name: 'Admin', description: 'Administrative operations' },
      { name: 'Content', description: 'Content generation and management' },
      { name: 'System', description: 'System operations and monitoring' }
    ]
  },
  apis: [
    './routes/admin.ts',
    './routes/content.ts', 
    './routes/system.ts',
    './routes/index.ts'
  ]
};

export const swaggerSpec = swaggerJsdoc(swaggerOptions);

// ==================== REQUEST LOGGING MIDDLEWARE ====================

export const requestLoggingMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const startTime = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    logger.info({
      method: req.method,
      url: req.url,
      status: res.statusCode,
      duration: `${duration}ms`,
      userAgent: req.get('User-Agent')
    });
  });
  
  next();
};

// ==================== ERROR HANDLING MIDDLEWARE ====================

// JSON parsing error handler
export const jsonParsingErrorHandler = (error: any, req: Request, res: Response, next: NextFunction) => {
  if (error instanceof SyntaxError && 'body' in error) {
    return next(boom.badRequest('Invalid JSON payload'));
  }
  return next(error);
};

// Validation error handler
export const validationErrorHandler = (error: any, req: Request, res: Response, next: NextFunction) => {
  if (error instanceof ZodError) {
    const boomError = boom.badRequest('Validation failed');
    boomError.output.payload.details = error.issues;
    return next(boomError);
  }
  return next(error);
};

// Boom error handler
export const boomErrorHandler = (error: any, req: Request, res: Response, next: NextFunction) => {
  if (boom.isBoom(error)) {
    logger.error({
      error: error.message,
      statusCode: error.output.statusCode,
      method: req.method,
      url: req.url
    });
    
    const response: any = {
      success: false,
      error: error.output.payload.message,
    };
    
    // Include details if available (for validation errors)
    if (error.output.payload.details) {
      response.details = error.output.payload.details;
    }
    
    if (config.isDevelopment()) {
      response.stack = error.stack;
    }
    
    return res.status(error.output.statusCode).json(response);
  }
  return next(error);
};

// Generic error handler
export const genericErrorHandler = (error: any, req: Request, res: Response, next: NextFunction) => {
  logger.error({
    error: error.message,
    stack: error.stack,
    method: req.method,
    url: req.url
  });

  const response: any = {
    success: false,
    error: 'Internal Server Error',
  };
  
  if (config.isDevelopment()) {
    response.stack = error.stack;
  }
  
  return res.status(500).json(response);
};

