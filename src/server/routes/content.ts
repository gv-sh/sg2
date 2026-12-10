/**
 * Content Routes - Story generation, content management, and image handling
 */

import express, { Request, Response, NextFunction } from 'express';
import boom from '@hapi/boom';
import { z } from 'zod';
import sharp from 'sharp';
import fs from 'fs';
import { sizePath, CONTENT_TYPE, type ImageSize } from '../imageStore.js';

import { dataService, aiService, tidyTitle } from '../services.js';
import { startGenerationJob, getGenerationJob, regenerateImageForStory } from '../generationJobs.js';
import { getArchiveIndex, canonicalizePromptData } from '../archiveIndex.js';
import {
  generationRequestSchema,
  contentUpdateSchema,
  contentFiltersSchema,
  idParamSchema
} from '../middleware.js';
import type {
  TypedRequestParams,
  TypedRequestBody,
  TypedRequestQuery,
  TypedRequest,
  ApiResponse,
  ContentApiData
} from '../../types/api.js';

const router: express.Router = express.Router();

// Type definitions
type GenerationRequestSchema = z.infer<typeof generationRequestSchema>;
type ContentUpdateSchema = z.infer<typeof contentUpdateSchema>;
type ContentFiltersSchema = z.infer<typeof contentFiltersSchema>;
type IdParamSchema = z.infer<typeof idParamSchema>;

// Helper function to convert GeneratedContent to ContentApiData
function toContentApiData(content: any): ContentApiData {
  // Determine content type based on what exists
  let contentType: 'fiction' | 'image' | 'combined';
  const hasFiction = content.fiction_content && content.fiction_content.trim().length > 0;
  // List queries skip the blob and return has_image instead
  const hasImage = Boolean(content.has_image) || Boolean(content.image_blob && content.image_blob.length > 0);
  
  if (hasFiction && hasImage) {
    contentType = 'combined';
  } else if (hasImage) {
    contentType = 'image';
  } else {
    contentType = 'fiction';
  }

  return {
    id: content.id,
    title: tidyTitle(content.title),
    content: content.fiction_content,
    type: contentType,
    image_original_url: hasImage ? `/api/images/${content.id}/original` : undefined,
    image_thumbnail_url: hasImage ? `/api/images/${content.id}/thumbnail` : undefined,
    parameters: canonicalizePromptData(content.prompt_data),
    year: content.metadata?.year || null,
    metadata: content.metadata || undefined,
    created_at: content.created_at instanceof Date ? content.created_at.toISOString() : content.created_at
  };
}

// ==================== CONTENT GENERATION ====================

// ==================== SCENE-FIRST (STAGED) GENERATION ====================
// Used by the kiosk flow: returns a short scene in a few seconds, then the story
// and image are made in the background. The page polls the job until the story
// is saved, then follows the story by id until its image is ready.

router.post('/generate/start', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!aiService.isConfigured) {
      return next(boom.internal('OpenAI API key not configured'));
    }
    const validatedData = generationRequestSchema.parse(req.body);
    const job = await startGenerationJob(validatedData.parameters, validatedData.year ?? null);
    res.status(202).json({
      success: true,
      message: 'Generation started',
      data: { jobId: job.id, status: job.status, scene: job.scene, palette: job.palette, year: job.year }
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return next(boom.badRequest('Validation failed', error.errors));
    }
    next(boom.internal('Failed to start generation', error));
  }
});

router.get('/generate/status/:jobId', (req: Request, res: Response, next: NextFunction) => {
  const job = getGenerationJob(req.params.jobId);
  if (!job) {
    return next(boom.notFound('Generation job not found or expired'));
  }
  res.set('Cache-Control', 'no-store');
  res.json({
    success: true,
    message: 'Generation status',
    data: {
      jobId: job.id,
      status: job.status,
      scene: job.scene,
      palette: job.palette,
      year: job.year,
      image: job.image,
      error: job.error,
      story: job.story ? toContentApiData(job.story) : null
    }
  });
});

router.post('/:id/image', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!aiService.isConfigured) {
      return next(boom.internal('OpenAI API key not configured'));
    }
    const updated = await regenerateImageForStory(req.params.id);
    res.json({ success: true, message: 'Image generated', data: toContentApiData(updated) });
  } catch (error: any) {
    if (error.isBoom && error.output?.statusCode === 404) return next(error);
    next(boom.internal('Image generation failed', error));
  }
});

/**
 * @swagger
 * /api/generate:
 *   post:
 *     summary: Generate new content (story and image)
 *     tags: [Content]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               parameters:
 *                 type: object
 *                 description: Story generation parameters grouped by category. Only include categories and parameters that were modified by the user.
 *                 additionalProperties:
 *                   type: object
 *                   description: Parameters within a category
 *                   additionalProperties:
 *                     oneOf:
 *                       - type: string
 *                       - type: number
 *                       - type: boolean
 *               year:
 *                 type: integer
 *                 minimum: 1900
 *                 maximum: 3000
 *                 description: Year setting for the story (optional)
 *           examples:
 *             minimal-example:
 *               summary: Minimal Request (Only genre and character)
 *               value:
 *                 parameters:
 *                   "Story Settings":
 *                     genre: "sci-fi"
 *                   "Character & Setting":
 *                     character-name: "Captain Elena Vasquez"
 *                 year: 2150
 *             partial-example:
 *               summary: Partial Request (Multiple categories, some parameters)
 *               value:
 *                 parameters:
 *                   "Story Settings":
 *                     genre: "fantasy"
 *                   "Character & Setting":
 *                     character-name: "Arjun the Scholar"
 *                     setting: "ancient-temple"
 *                   "World Building":
 *                     technology-level: 0.1
 *                 year: 2025
 *             full-example:
 *               summary: Full Request (All categories and parameters)
 *               value:
 *                 parameters:
 *                   "Story Settings":
 *                     genre: "mystery"
 *                   "Character & Setting":
 *                     setting: "modern-city"
 *                     character-name: "Inspector Priya Sharma"
 *                     special-object: "encrypted memory device"
 *                   "World Building":
 *                     population: 2000000
 *                     time-duration: 72
 *                     technology-level: 0.6
 *                   "Theme & Mood":
 *                     has-magic: false
 *                     is-sequel: true
 *                     conflict-intensity: 0.8
 *                 year: 2025
 *     responses:
 *       201:
 *         description: Content generated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Content generated successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       example: "550e8400-e29b-41d4-a716-446655440000"
 *                     title:
 *                       type: string
 *                       example: "The Last Colony on Mars"
 *                     content:
 *                       type: string
 *                       example: "In the year 2150, Captain Sarah Chen stood on the observation deck of the orbital station..."
 *                     image_original_url:
 *                       type: string
 *                       example: "https://oaidalleapiprodscus.blob.core.windows.net/private/..."
 *                     image_thumbnail_url:
 *                       type: string
 *                       example: "https://oaidalleapiprodscus.blob.core.windows.net/private/..."
 *                     parameters:
 *                       type: object
 *                       example: {"genre": "sci-fi", "setting": "space-station", "protagonist": "explorer"}
 *                     year:
 *                       type: integer
 *                       example: 2150
 *                     created_at:
 *                       type: string
 *                       format: date-time
 *                       example: "2025-12-02T01:00:00.000Z"
 *                 meta:
 *                   type: object
 *                   properties:
 *                     generationTime:
 *                       type: integer
 *                       example: 1250
 *                       description: Number of tokens generated
 *                     timestamp:
 *                       type: string
 *                       format: date-time
 *       400:
 *         description: Invalid request parameters
 *       401:
 *         description: AI service authentication failed
 *       500:
 *         description: Internal server error
 */
router.post('/generate', async (req: TypedRequestBody<GenerationRequestSchema>, res: Response<ApiResponse<ContentApiData>>, next: NextFunction) => {
  try {
    const validatedData = generationRequestSchema.parse(req.body);
    
    // Generate content using AI service
    const result = await aiService.generate(validatedData.parameters, validatedData.year);
    
    // Save to database first to get an ID
    const contentToSave: any = {
      title: result.title,
      fiction_content: result.content,
      image_blob: result.imageBlob,
      image_format: result.imageFormat || 'png',
      image_size_bytes: result.imageSizeBytes || 0,
      prompt_data: validatedData.parameters,
      metadata: {
        ...result.metadata,
        imagePrompt: result.imagePrompt,
        year: validatedData.year
      }
    };

    const savedContent = await dataService.saveGeneratedContent(contentToSave);
    
    // Convert to API format
    const apiData: ContentApiData = {
      id: savedContent.id,
      title: savedContent.title,
      content: savedContent.fiction_content,
      type: savedContent.image_blob ? 'combined' : 'fiction',
      image_original_url: savedContent.image_blob ? `/api/images/${savedContent.id}/original` : undefined,
      image_thumbnail_url: savedContent.image_blob ? `/api/images/${savedContent.id}/thumbnail` : undefined,
      parameters: savedContent.prompt_data,
      year: validatedData.year || savedContent.metadata?.year,
      metadata: savedContent.metadata || undefined,
      created_at: savedContent.created_at instanceof Date ? savedContent.created_at.toISOString() : savedContent.created_at
    };
    
    res.status(201).json({
      success: true,
      message: 'Content generated successfully',
      data: apiData,
      meta: {
        generationTime: result.metadata?.fiction?.tokens || 0,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error: any) {
    // Enhanced error logging for debugging
    console.error('Content generation error details:', {
      name: error.name,
      message: error.message,
      stack: error.stack,
      cause: error.cause,
      response: error.response?.data,
      status: error.response?.status,
      headers: error.response?.headers
    });
    
    if (error.name === 'ZodError') {
      return next(boom.badRequest('Validation failed', error.errors));
    }
    
    // Handle AI service specific errors
    if (error.message?.includes('API key')) {
      return next(boom.unauthorized('AI service authentication failed'));
    }
    if (error.message?.includes('rate limit')) {
      return next(boom.tooManyRequests('AI service rate limit exceeded'));
    }
    if (error.message?.includes('quota')) {
      return next(boom.paymentRequired('AI service quota exceeded'));
    }
    
    next(boom.internal('Content generation failed', error));
  }
});

// ==================== CONTENT MANAGEMENT ====================

/**
 * @swagger
 * /api/content:
 *   get:
 *     summary: Get content list with optional filtering and pagination
 *     tags: [Content]
 *     parameters:
 *       - name: limit
 *         in: query
 *         description: Maximum number of items to return
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *         example: 10
 *     responses:
 *       200:
 *         description: Content list retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Content retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         example: "550e8400-e29b-41d4-a716-446655440000"
 *                       title:
 *                         type: string
 *                         example: "The Last Colony on Mars"
 *                       content:
 *                         type: string
 *                         example: "In the year 2150, Captain Sarah Chen stood on the observation deck..."
 *                       image_original_url:
 *                         type: string
 *                         example: "https://oaidalleapiprodscus.blob.core.windows.net/private/..."
 *                       parameters:
 *                         type: object
 *                         example: {"genre": "sci-fi", "setting": "space-station"}
 *                       year:
 *                         type: integer
 *                         example: 2150
 *                       created_at:
 *                         type: string
 *                         format: date-time
 *                         example: "2025-12-02T01:00:00.000Z"
 *                 meta:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                       example: 5
 *                     filters:
 *                       type: object
 *                       example: {"limit": 10}
 */
router.get('/', async (req: TypedRequestQuery<ContentFiltersSchema>, res: Response<ApiResponse<ContentApiData[]>>, next: NextFunction) => {
  try {
    const filters = contentFiltersSchema.parse(req.query);
    const limit = filters.limit || 20;
    const page = filters.page || 1;
    const { items, total } = await dataService.getContentPage({
      page,
      limit,
      year: filters.year,
      search: filters.search,
      sort: filters.sort
    });

    const apiContent = items.map(toContentApiData);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.json({
      success: true,
      message: 'Content retrieved successfully',
      data: apiContent,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1
      },
      meta: {
        total,
        filters: filters,
        timestamp: new Date().toISOString()
      }
    } as any);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return next(boom.badRequest('Validation failed', error.errors));
    }
    next(boom.internal('Failed to retrieve content', error));
  }
});

/**
 * GET /api/content/archive
 * Every story in a light form (title, year, themes, a short quote, thumbnail link)
 * for the Archive page's galaxy and grid. No images or full text.
 */
router.get('/archive', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const index = await getArchiveIndex();
    res.set('Cache-Control', 'public, max-age=30');
    res.json({ success: true, data: index });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/content/summary:
 *   get:
 *     summary: Get content summary statistics
 *     tags: [Content]
 *     parameters:
 *       - name: year
 *         in: query
 *         schema:
 *           type: number
 *       - name: search
 *         in: query
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Content summary statistics
 */
router.get('/summary', async (req: TypedRequestQuery<ContentFiltersSchema>, res: Response<ApiResponse>, next: NextFunction) => {
  try {
    const filters = contentFiltersSchema.parse(req.query);
    const content = await dataService.getRecentContent(100);
    const summary = {
      total: content.length,
      withImages: content.filter(c => c.image_original_url).length,
      recentCount: content.filter(c => new Date(c.created_at) > new Date(Date.now() - 7*24*60*60*1000)).length
    };
    
    res.json({
      success: true,
      message: 'Content summary retrieved successfully',
      data: summary,
      meta: {
        filters: filters,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error: any) {
    next(boom.internal('Failed to retrieve content summary', error));
  }
});

/**
 * @swagger
 * /api/content/years:
 *   get:
 *     summary: Get available years for content filtering
 *     tags: [Content]
 *     responses:
 *       200:
 *         description: List of available years
 */
router.get('/years', async (req: Request, res: Response<ApiResponse<number[]>>, next: NextFunction) => {
  try {
    const years = await dataService.getAvailableYears();
    
    res.json({
      success: true,
      message: 'Available years retrieved successfully',
      data: years,
      meta: {
        count: years.length,
        range: years.length > 0 ? { min: Math.min(...years), max: Math.max(...years) } : null,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error: any) {
    next(boom.internal('Failed to retrieve available years', error));
  }
});

// ==================== USER-FACING DATA ENDPOINTS ====================
// NOTE: These must come BEFORE the /:id route to avoid conflicts

/**
 * @swagger
 * /api/categories:
 *   get:
 *     summary: Get categories for user interface
 *     tags: [User Interface]
 *     responses:
 *       200:
 *         description: Categories retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       name:
 *                         type: string
 *                       description:
 *                         type: string
 *                       parameter_count:
 *                         type: integer
 */
router.get('/categories', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const categories = await dataService.getCategories();
    res.json({
      success: true,
      message: 'Categories retrieved successfully',
      data: categories,
      meta: {
        total: categories.length,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error: any) {
    next(boom.internal('Failed to retrieve categories', error));
  }
});

/**
 * @swagger
 * /api/parameters:
 *   get:
 *     summary: Get parameters for user interface
 *     tags: [User Interface]
 *     parameters:
 *       - name: categoryId
 *         in: query
 *         schema:
 *           type: string
 *         description: Filter parameters by category
 *     responses:
 *       200:
 *         description: Parameters retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       name:
 *                         type: string
 *                       description:
 *                         type: string
 *                       type:
 *                         type: string
 *                       category_id:
 *                         type: string
 *                       parameter_values:
 *                         type: array
 *                       parameter_config:
 *                         type: object
 */
router.get('/parameters', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { categoryId } = req.query;
    
    let parameters;
    if (categoryId) {
      parameters = await dataService.getParametersByCategory(categoryId as string);
    } else {
      parameters = await dataService.getParameters();
    }
    
    res.json({
      success: true,
      message: 'Parameters retrieved successfully',
      data: parameters,
      meta: {
        total: parameters.length,
        filters: categoryId ? { categoryId } : {},
        timestamp: new Date().toISOString()
      }
    });
  } catch (error: any) {
    next(boom.internal('Failed to retrieve parameters', error));
  }
});

/**
 * @swagger
 * /api/content/{id}:
 *   get:
 *     summary: Get specific content by ID
 *     tags: [Content]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Content details
 *       404:
 *         description: Content not found
 */
router.get('/:id', async (req: TypedRequestParams<IdParamSchema>, res: Response<ApiResponse<ContentApiData>>, next: NextFunction) => {
  try {
    const { id } = req.params;
    const content = await dataService.getGeneratedContentById(id);
    
    if (!content) {
      return next(boom.notFound(`Content with ID ${id} not found`));
    }
    
    const archiveNumber = await dataService.getArchiveNumber(id).catch(() => null);

    res.json({
      success: true,
      message: 'Content retrieved successfully',
      data: { ...toContentApiData(content), archive_number: archiveNumber } as any,
      meta: {
        timestamp: new Date().toISOString()
      }
    });
  } catch (error: any) {
    if (error.isBoom && error.output?.statusCode === 404) {
      return next(error);
    }
    next(boom.internal('Failed to retrieve content', error));
  }
});

/**
 * @swagger
 * /api/content/{id}/image:
 *   get:
 *     summary: Get content image information
 *     tags: [Content]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Image information
 *       404:
 *         description: Content or image not found
 */
router.get('/:id/image', async (req: TypedRequestParams<IdParamSchema>, res: Response<ApiResponse>, next: NextFunction) => {
  try {
    const { id } = req.params;
    const content = await dataService.getGeneratedContentById(id);
    
    if (!content) {
      return next(boom.notFound(`Content with ID ${id} not found`));
    }
    
    if (!content.image_original_url && !content.image_blob) {
      return next(boom.notFound('No image associated with this content'));
    }
    
    const imageInfo = {
      imageUrl: content.image_original_url || (content.image_blob ? `/api/images/${id}/original` : null),
      hasProcessedData: !!content.image_blob,
      prompt: content.metadata?.imagePrompt || 'Generated image',
      generatedAt: content.created_at
    };
    
    res.json({
      success: true,
      message: 'Image information retrieved successfully',
      data: imageInfo,
      meta: {
        timestamp: new Date().toISOString()
      }
    });
  } catch (error: any) {
    next(boom.internal('Failed to retrieve image information', error));
  }
});

/**
 * @swagger
 * /api/content/{id}:
 *   put:
 *     summary: Update content title
 *     tags: [Content]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         description: Content ID to update
 *         schema:
 *           type: string
 *         example: "550e8400-e29b-41d4-a716-446655440000"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *                 description: Updated title for the content
 *                 minLength: 1
 *                 maxLength: 200
 *           example:
 *             title: "The Last Colony on Mars - Updated"
 *     responses:
 *       200:
 *         description: Content updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Content updated successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       example: "550e8400-e29b-41d4-a716-446655440000"
 *                     title:
 *                       type: string
 *                       example: "The Last Colony on Mars - Updated"
 *                     content:
 *                       type: string
 *                       example: "In the year 2150, Captain Sarah Chen..."
 *       400:
 *         description: Invalid request data
 *       404:
 *         description: Content not found
 */
router.put('/:id', async (req: TypedRequest<IdParamSchema, ContentUpdateSchema>, res: Response<ApiResponse>, next: NextFunction) => {
  try {
    const { id } = req.params;
    const validatedData = contentUpdateSchema.parse(req.body);
    const updatedContent = await dataService.updateGeneratedContent(id, validatedData);
    
    res.json({
      success: true,
      message: 'Content updated successfully',
      data: toContentApiData(updatedContent),
      meta: {
        timestamp: new Date().toISOString()
      }
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return next(boom.badRequest('Validation failed', error.errors));
    }
    if (error.isBoom && error.output?.statusCode === 404) {
      return next(error);
    }
    next(boom.internal('Failed to update content', error));
  }
});

/**
 * @swagger
 * /api/content/{id}:
 *   delete:
 *     summary: Delete content
 *     tags: [Content]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Content deleted successfully
 *       404:
 *         description: Content not found
 */
router.delete('/:id', async (req: TypedRequestParams<IdParamSchema>, res: Response<ApiResponse>, next: NextFunction) => {
  try {
    const { id } = req.params;
    await dataService.deleteGeneratedContent(id);
    
    res.json({
      success: true,
      message: 'Content deleted successfully',
      meta: {
        timestamp: new Date().toISOString()
      }
    });
  } catch (error: any) {
    if (error.isBoom && error.output?.statusCode === 404) {
      return next(error);
    }
    next(boom.internal('Failed to delete content', error));
  }
});

// ==================== IMAGE SERVING ====================

/**
 * @swagger
 * /api/images/{id}/original:
 *   get:
 *     summary: Get original image for content
 *     tags: [Content]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Original image
 *         content:
 *           image/png:
 *             schema:
 *               type: string
 *               format: binary
 *       404:
 *         description: Image not found
 */
router.get('/images/:id/original', (req: TypedRequestParams<IdParamSchema>, res: Response, next: NextFunction) =>
  serveImage(req.params.id, 'full', res, next));

/** Phone-sized picture (768 wide) */
router.get('/images/:id/medium', (req: TypedRequestParams<IdParamSchema>, res: Response, next: NextFunction) =>
  serveImage(req.params.id, 'medium', res, next));

/** Small square tile (240) for the mosaic and grid */
router.get('/images/:id/tile', (req: TypedRequestParams<IdParamSchema>, res: Response, next: NextFunction) =>
  serveImage(req.params.id, 'tile', res, next));

/**
 * @swagger
 * /api/images/{id}/thumbnail:
 *   get:
 *     summary: Get thumbnail image for content
 *     tags: [Content]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Thumbnail image
 *         content:
 *           image/jpeg:
 *             schema:
 *               type: string
 *               format: binary
 *       404:
 *         description: Image not found
 */
router.get('/images/:id/thumbnail', (req: TypedRequestParams<IdParamSchema>, res: Response, next: NextFunction) =>
  serveImage(req.params.id, 'thumb', res, next));

/**
 * Send one size of a story's picture. Pictures saved as files are sent from disk with a
 * long cache. Stories not yet moved fall back to the picture in the database: the
 * original as stored, or a size made from it on the fly.
 */
const SIZE_SPEC: Record<ImageSize, (img: sharp.Sharp) => sharp.Sharp> = {
  full: (img) => img.resize({ width: 1536, withoutEnlargement: true }).webp({ quality: 82 }),
  medium: (img) => img.resize({ width: 768, withoutEnlargement: true }).webp({ quality: 78 }),
  tile: (img) => img.resize(240, 240, { fit: 'cover' }).webp({ quality: 70 }),
  thumb: (img) => img.resize({ width: 640, withoutEnlargement: true }).jpeg({ quality: 75, mozjpeg: true })
};

async function serveImage(id: string, size: ImageSize, res: Response, next: NextFunction) {
  try {
    const file = sizePath(id, size);
    if (fs.existsSync(file)) {
      res.set({ 'Content-Type': CONTENT_TYPE[size], 'Cache-Control': 'public, max-age=31536000, immutable' });
      return res.sendFile(file);
    }
    const data: any = await dataService.getThumbnailData(id);
    if (!data || (!data.original && !data.thumbnail)) return next(boom.notFound('Image not found'));
    // Not moved yet: the full picture is sent as stored
    if (size === 'full' && data.original) {
      res.set({ 'Content-Type': `image/${data.format || 'png'}`, 'Cache-Control': 'public, max-age=86400' });
      return res.end(data.original);
    }
    if (size === 'thumb' && data.thumbnail) {
      res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' });
      return res.end(data.thumbnail);
    }
    const source = data.original || data.thumbnail;
    const out = await SIZE_SPEC[size](sharp(source, { failOn: 'none' })).toBuffer();
    res.set({ 'Content-Type': CONTENT_TYPE[size], 'Cache-Control': 'public, max-age=86400' });
    return res.end(out);
  } catch (error: any) {
    return next(boom.internal('Failed to retrieve image', error));
  }
}

export default router;