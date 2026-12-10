// src/services/api.js
import axios from 'axios';
import config from '../config.js';
import { apiCache } from '../utils/performanceUtils.js';

// Use environment variable for API URL with fallback to config
const API_BASE_URL = `${config.API_URL}/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Fetches all categories from the API
 * @returns {Promise<Object>} Promise resolving to response data
 */
export const fetchCategories = async () => {
  try {
    // Check if we have a cached version first
    const cacheKey = 'categories';
    const cachedData = apiCache.get(cacheKey);

    if (cachedData) {
      return cachedData;
    }

    // If not in cache, make the API call
    const response = await api.get('/categories');

    // Cache the response (valid for 5 minutes)
    apiCache.set(cacheKey, response.data, 5 * 60 * 1000);

    return response.data;
  } catch (error) {
    console.error('Error fetching categories:', error);
    throw error;
  }
};

/**
 * Fetches parameters for a specific category
 * @param {string} categoryId - ID of the category to fetch parameters for
 * @returns {Promise<Object>} Promise resolving to response data
 */
export const fetchParameters = async (categoryId) => {
  try {
    // Check if we have a cached version first
    const cacheKey = `parameters_${categoryId}`;
    const cachedData = apiCache.get(cacheKey);

    if (cachedData) {
      return cachedData;
    }

    // If not in cache, make the API call
    const response = await api.get(`/parameters?categoryId=${categoryId}`);

    // Cache the response (valid for 5 minutes)
    apiCache.set(cacheKey, response.data, 5 * 60 * 1000);

    return response.data;
  } catch (error) {
    console.error(`Error fetching parameters for category ${categoryId}:`, error);
    throw error;
  }
};

/** Every building block (parameter) in every layer, for Create Story and Surprise me */
export const fetchAllParameters = async () => {
  const cacheKey = 'parameters_all';
  const cachedData = apiCache.get(cacheKey);
  if (cachedData) return cachedData;
  const response = await api.get('/parameters');
  apiCache.set(cacheKey, response.data, 5 * 60 * 1000);
  return response.data;
};

/**
 * Generate content based on selected parameters
 * @param {Object} parameterValues - Object with category IDs and their parameter values
 * @param {Array} categoryIds - Array of selected category IDs
 * @param {string} contentType - Type of content to generate (default: 'combined')
 * @param {number} year - Optional year setting for the story
 * @param {string} title - Optional title for the story
 * @returns {Promise<Object>} Generated content response
 */
// Turn a story from the API into the shape the pages use
const toFrontendStory = (backendStory, parameterValues = {}) => ({
  id: backendStory.id,
  title: backendStory.title,
  content: backendStory.content,
  image_original_url: backendStory.image_original_url,
  image_thumbnail_url: backendStory.image_thumbnail_url,
  createdAt: backendStory.created_at,
  year: backendStory.year,
  parameterValues: backendStory.parameters || parameterValues,
  metadata: backendStory.metadata || null
});

const toGenerationResult = (story) => ({
  success: true,
  content: story.content,
  title: story.title,
  image_original_url: story.image_original_url,
  year: story.year,
  metadata: story.metadata,
  generatedStory: story
});

const describeError = (error, fallback) => {
  if (error.response) {
    return error.response.data?.error || error.response.data?.message || `Server error: ${error.response.status}`;
  }
  if (error.request) return 'No response from server. Please check your connection.';
  return error.message || fallback;
};

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Generate a story using the scene-first flow:
 *   1. POST /generate/start returns a short scene within a few seconds
 *   2. the story and image are made on the server in parallel
 *   3. we poll until the story text is saved, then return it (the image may still be on its way;
 *      the story page follows it via metadata.imageStatus)
 * onProgress({ stage: 'writing' | 'story_ready', scene, year }) lets the screen show each step.
 * Falls back to the older single-request /generate if the server doesn't have the new endpoint.
 */
export const generateContent = async (parameterValues, categoryIds, contentType = 'combined', year = null, title = null, onProgress = null) => {
  if (!parameterValues || Object.keys(parameterValues).length === 0) {
    return { success: false, error: 'No parameters provided for generation' };
  }

  const payload = {
    parameters: parameterValues,
    year: year ? parseInt(year, 10) : null
  };

  let jobId;
  try {
    const start = await api.post('/generate/start', payload);
    const data = start.data?.data;
    if (!start.data?.success || !data?.jobId) {
      return { success: false, error: start.data?.message || 'Generation failed' };
    }
    jobId = data.jobId;
    if (onProgress) onProgress({ stage: 'writing', scene: data.scene, palette: data.palette, year: data.year });
  } catch (error) {
    // Older server without the staged endpoint: use the single-request flow
    if (error.response?.status === 404) {
      return generateContentLegacy(payload, parameterValues);
    }
    console.error('Content generation error:', error);
    return { success: false, error: describeError(error, 'Failed to generate content. Please try again.') };
  }

  // Poll until the story text is saved (normally 10-20 s). Give up after 3 minutes.
  const deadline = Date.now() + 3 * 60 * 1000;
  let consecutiveErrors = 0;
  while (Date.now() < deadline) {
    await wait(1500);
    try {
      const status = await api.get(`/generate/status/${jobId}`);
      const job = status.data?.data;
      consecutiveErrors = 0;
      if (job?.status === 'failed') {
        return { success: false, error: job.error || 'Story generation failed. Please try again.' };
      }
      if (job?.story) {
        const story = toFrontendStory(job.story, parameterValues);
        if (onProgress) onProgress({ stage: 'story_ready', scene: job.scene, year: job.year });
        return toGenerationResult(story);
      }
    } catch (error) {
      if (error.response?.status === 404) {
        return { success: false, error: 'The generation was interrupted. Please try again.' };
      }
      consecutiveErrors += 1;
      if (consecutiveErrors >= 5) {
        return { success: false, error: describeError(error, 'Lost connection while generating.') };
      }
    }
  }
  return { success: false, error: 'This is taking longer than expected. Please try again.' };
};

// The original single-request generation (story and image in one long call)
const generateContentLegacy = async (payload, parameterValues) => {
  try {
    const response = await api.post('/generate', payload);
    if (response?.data?.success) {
      return toGenerationResult(toFrontendStory(response.data.data, parameterValues));
    }
    return { success: false, error: response.data?.message || 'Generation failed' };
  } catch (error) {
    console.error('Content generation error:', error);
    return { success: false, error: describeError(error, 'Failed to generate content. Please try again.') };
  }
};

/**
 * Make the image again for a saved story whose image failed. Resolves when it's done.
 * @param {string} storyId
 * @returns {Promise<Object>} the updated story
 */
export const regenerateStoryImage = async (storyId) => {
  const response = await api.post(`/content/${storyId}/image`);
  if (response?.data?.success) return toFrontendStory(response.data.data);
  throw new Error(response?.data?.message || 'Image generation failed');
};

/**
 * Fetch content summary without images for fast loading
 * @param {Object} params - Query parameters (page, limit, type, year, etc.)
 * @returns {Promise<Object>} Promise resolving to content summaries with pagination
 */
export const fetchContentSummary = async (params = {}) => {
  try {
    const cacheKey = `content-summary-${JSON.stringify(params)}`;
    const cachedData = apiCache.get(cacheKey);

    if (cachedData) {
      return cachedData;
    }

    const response = await api.get('/content/summary', { params });

    // Cache the response (valid for 10 minutes for summaries)
    apiCache.set(cacheKey, response.data, 10 * 60 * 1000);

    return response.data;
  } catch (error) {
    console.error('Error fetching content summary:', error);
    throw error;
  }
};

/**
 * Fetch a specific story by ID
 * @param {string} storyId - Story ID
 * @returns {Promise<Object>} Promise resolving to story data
 */
export const fetchStoryById = async (storyId) => {
  try {
    const response = await api.get(`/content/${storyId}`);
    
    if (response && response.data && response.data.success) {
      const story = response.data.data;
      
      // Transform API response format to frontend expected format - preserve API structure
      return {
        id: story.id,
        title: story.title,
        content: story.content,
        image_original_url: story.image_original_url, // Keep API structure
        image_thumbnail_url: story.image_thumbnail_url,
        createdAt: story.created_at,
        year: story.year,
        parameterValues: story.parameters || {},
        metadata: story.metadata || {},
        archiveNumber: story.archive_number || null
      };
    }
    
    throw new Error('Story not found');
  } catch (error) {
    console.error(`Error fetching story ${storyId}:`, error);
    throw error;
  }
};

/**
 * Fetch image for a specific story
 * @param {string} storyId - Story ID
 * @returns {Promise<{url: string, cleanup: function}>} - Object with image URL and cleanup function
 */
export const fetchStoryImage = async (storyId) => {
  try {
    const response = await api.get(`/content/${storyId}/image`, {
      responseType: 'blob'
    });
    
    // Convert blob to object URL for efficient memory usage
    const url = URL.createObjectURL(response.data);
    
    // Return URL with cleanup function to prevent memory leaks
    return {
      url,
      cleanup: () => URL.revokeObjectURL(url)
    };
  } catch (error) {
    console.error(`Error fetching image for story ${storyId}:`, error);
    throw error;
  }
};

/**
 * Fetch previous generations from history (legacy function - now uses summary endpoint)
 * @param {Object} filters - Optional filters for stories
 * @returns {Promise<Object>} Promise resolving to previous generations
 */
export const fetchPreviousGenerations = async (filters = {}) => {
  try {
    // Paging, year, search and sort all happen on the server
    const params = {
      page: filters.page || 1,
      limit: filters.limit || 20,
      sort: filters.sort === 'oldest' ? 'oldest' : 'newest'
    };

    if (filters.year) {
      params.year = parseInt(filters.year, 10);
    }

    if (filters.search && filters.search.trim()) {
      params.search = filters.search.trim();
    }

    const response = await api.get('/content', { params });

    if (response && response.data && response.data.success) {
      const rawStories = Array.isArray(response.data.data) ? response.data.data : [];

      // Transform API response format to frontend expected format - preserve API structure
      const stories = rawStories.map(story => ({
        id: story.id,
        title: story.title,
        content: story.content, // API returns this as 'content' already
        image_original_url: story.image_original_url, // Keep API structure
        image_thumbnail_url: story.image_thumbnail_url,
        createdAt: story.created_at, // API returns created_at, frontend expects createdAt
        year: story.year,
        parameterValues: story.parameters || {}, // API returns 'parameters', frontend expects 'parameterValues'
        metadata: story.metadata || {}
      }));

      const pagination = response.data.pagination || {
        page: params.page,
        limit: params.limit,
        total: stories.length,
        totalPages: 1,
        hasNext: false,
        hasPrev: params.page > 1
      };

      return {
        success: true,
        data: stories,
        pagination
      };
    }

    // Fallback to local storage if API fails or returns no data
    return fallbackToLocalStorage(filters);
  } catch (error) {
    console.error('Error fetching stories from API:', error);
    // Fallback to localStorage if API fails
    return fallbackToLocalStorage(filters);
  }
};

/**
 * Fetch the list of story years for the library filter
 * @returns {Promise<number[]>} Years, newest first
 */
export const fetchAvailableYears = async () => {
  try {
    const response = await api.get('/content/years');
    return response?.data?.success && Array.isArray(response.data.data) ? response.data.data : [];
  } catch (error) {
    console.error('Error fetching story years:', error);
    return [];
  }
};

// Fallback function for backward compatibility
const fallbackToLocalStorage = (filters = {}) => {
  try {
    const historyJSON = localStorage.getItem('specgen-history');
    const history = historyJSON ? JSON.parse(historyJSON) : [];
    
    // Ensure history is an array
    const historyArray = Array.isArray(history) ? history : [];

    // Process the data to ensure all fields are present
    const processedHistory = historyArray.map(item => ({
      id: item.id || `gen-${Date.now() + Math.random()}`,
      title: item.title || generateTitle(item.content),
      content: item.content || '',
      imageData: normalizeImageData(item.imageData),
      createdAt: item.timestamp || item.createdAt || new Date().toISOString(),
      year: item.year || null,
      parameterValues: item.parameterValues || {},
      metadata: item.metadata || {}
    }));

    // Apply filters - ensure we have an array
    let filteredHistory = Array.isArray(processedHistory) ? [...processedHistory] : [];

    // Apply the same filters as in the main function
    if (filters.year) {
      filteredHistory = filteredHistory.filter(item =>
        item.year === parseInt(filters.year, 10)
      );
    }

    if (filters.search) {
      const searchTerm = filters.search.toLowerCase();
      filteredHistory = filteredHistory.filter(item =>
        (item.title && item.title.toLowerCase().includes(searchTerm)) ||
        (item.content && item.content.toLowerCase().includes(searchTerm))
      );
    }

    if (filters.sort === 'oldest') {
      filteredHistory.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    } else {
      filteredHistory.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    return {
      success: true,
      data: filteredHistory
    };
  } catch (error) {
    console.error('Error in localStorage fallback:', error);
    return {
      success: false,
      error: 'Failed to fetch stories',
      data: []
    };
  }
};

/**
 * Normalize image data to ensure consistent format
 * @param {string} imageData - Raw or formatted image data
 * @returns {string} Properly formatted image data
 */
const normalizeImageData = (imageData) => {
  if (!imageData) return null;

  if (typeof imageData === 'string') {
    // If it's already a data URL, return as-is
    if (imageData.startsWith('data:image')) {
      return imageData;
    }
    // If it's an API URL, return as-is (don't add base64 prefix)
    if (imageData.startsWith('/api/') || imageData.startsWith('http')) {
      return imageData;
    }
    // Only add base64 prefix if it's raw base64 data
    return `data:image/png;base64,${imageData}`;
  }

  return null;
};

/**
 * Generate a title from content
 * @param {string} content - Generated content
 * @returns {string} Generated title
 */
const generateTitle = (content) => {
  if (!content) return 'Untitled Story';

  // Look for **Title:** in the content
  if (content.includes('**Title:')) {
    const titleMatch = content.match(/\*\*Title:(.*?)\*\*/);
    if (titleMatch && titleMatch[1]) {
      return titleMatch[1].trim();
    }
  }
  
  // Look for Title: without markdown formatting
  const titleMatch = content.match(/^Title:\s*(.+)$/m);
  if (titleMatch && titleMatch[1]) {
    return titleMatch[1].trim();
  }

  // Take first sentence or first 40 characters
  const firstSentence = content.split(/[.!?]|\n/)[0].trim();
  if (firstSentence.length <= 40) {
    return firstSentence;
  }

  return firstSentence.substring(0, 37) + '...';
};

/**
 * Fetch application settings
 * @returns {Promise<Object>} Promise resolving to settings data
 */
export const fetchSettings = async () => {
  try {
    const cacheKey = 'app-settings';
    const cachedData = apiCache.get(cacheKey);

    if (cachedData) {
      return cachedData;
    }

    const response = await api.get('/admin/settings');

    // Cache the response (valid for 5 minutes)
    apiCache.set(cacheKey, response.data, 5 * 60 * 1000);

    return response.data;
  } catch (error) {
    console.error('Error fetching settings:', error);
    // Return default settings if API fails
    return {
      success: true,
      data: {
        'instagram.enabled': true // Default to enabled if can't fetch settings
      }
    };
  }
};

// Alias for backward compatibility
export const generateFiction = generateContent;

export default api;
/**
 * Every story in a light form for the Archive page (galaxy and grid):
 * { total, themes: [{id, label, count}], stories: [{id, title, year, themes, quote, palette, image_thumbnail_url, ...}] }
 */
export const fetchArchiveIndex = async () => {
  const response = await api.get('/content/archive');
  const data = response.data?.data;
  if (!data || !Array.isArray(data.stories)) {
    throw new Error('The archive could not be loaded.');
  }
  return data;
};
