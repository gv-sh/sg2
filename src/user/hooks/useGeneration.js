// src/hooks/useGeneration.js
import { useState, useCallback, useEffect, useRef } from 'react';
import { generateContent, fetchPreviousGenerations } from '../services/api.js';
import { generateRandomYear } from '../utils/parameterUtils.js';

export const useGeneration = (
  selectedParameters,
  setSelectedParameters,
  setGenerationInProgress
) => {
  // State management
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [generatedContent, setGeneratedContent] = useState(null);
  const [stories, setStories] = useState([]);
  const [activeStory, setActiveStory] = useState(null);
  const [storyTitle, setStoryTitle] = useState("Untitled Story");
  const [storyYear, setStoryYear] = useState(generateRandomYear());
  const [highlightedStoryId] = useState(null);
  const [showRecoveryBanner, setShowRecoveryBanner] = useState(false);
  const [lastGeneratedStoryId, setLastGeneratedStoryId] = useState(null);

  // Ref to prevent double loading
  const storiesLoaded = useRef(false);

  // Library paging state (kept separate from `loading`, which tracks story generation)
  const PAGE_SIZE = 20;
  const [pagination, setPagination] = useState(null);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalStories, setTotalStories] = useState(null);
  // Staged generation screen: { stage: 'scene' | 'writing' | 'story_ready', scene, year, choices }
  const [generationProgress, setGenerationProgress] = useState(null);
  const libraryFiltersRef = useRef({});
  const libraryRequestRef = useRef(0);
  const loadingMoreRef = useRef(false);

  // Load the first page of stories. Pass filters ({ search, year, sort }) to change them;
  // call with no arguments to reload with the current filters.
  const loadStories = useCallback(async (filters) => {
    if (filters !== undefined) {
      libraryFiltersRef.current = filters || {};
    }
    const requestId = ++libraryRequestRef.current;
    const activeFilters = libraryFiltersRef.current;

    setLibraryLoading(true);
    setError(null);

    try {
      const response = await fetchPreviousGenerations({ ...activeFilters, page: 1, limit: PAGE_SIZE });

      // A newer request (e.g. the user kept typing) has started; ignore this one
      if (requestId !== libraryRequestRef.current) return;

      if (response.success && response.data) {
        setStories(response.data);
        setPagination(response.pagination || null);
        setError(null);

        // Cache a few unfiltered stories for offline fallback (no content or images)
        const hasFilters = activeFilters.search || activeFilters.year;
        if (!hasFilters && response.pagination?.total !== undefined) {
          setTotalStories(response.pagination.total);
        }
        if (!hasFilters) {
          try {
            const minimalStories = response.data.slice(0, 5).map(story => ({
              id: story.id,
              title: story.title,
              createdAt: story.createdAt,
              year: story.year,
              parameterValues: story.parameterValues,
              isMinimal: true
            }));
            localStorage.setItem('specgen-cached-stories', JSON.stringify(minimalStories));
            localStorage.setItem('specgen-cached-timestamp', Date.now().toString());
          } catch (storageError) {
            console.warn('Storage error:', storageError.message);
            localStorage.removeItem('specgen-history');
          }
        }
      } else {
        throw new Error(response.error || 'Failed to load stories');
      }
    } catch (err) {
      if (requestId !== libraryRequestRef.current) return;
      console.error('Error fetching stories:', err);

      // Try localStorage fallback
      try {
        const cachedStoriesJSON = localStorage.getItem('specgen-cached-stories');
        if (cachedStoriesJSON) {
          const cachedStories = JSON.parse(cachedStoriesJSON);
          if (cachedStories && cachedStories.length > 0) {
            const displayStories = cachedStories.map(story => (story.isMinimal ? {
              ...story,
              content: "Content unavailable in offline mode. Please reconnect to view full content.",
              imageData: null
            } : story));
            setStories(displayStories);
            setPagination(null);
            setError(null);
            return;
          }
        }
      } catch (cacheErr) {
        console.error('Cache error:', cacheErr);
      }

      setError('Failed to load story library. Please check your connection and retry.');
    } finally {
      if (requestId === libraryRequestRef.current) {
        setLibraryLoading(false);
      }
    }
  }, []);

  // Load the next page and append it (used by infinite scroll and the Load More button)
  const loadMoreStories = useCallback(async () => {
    if (loadingMoreRef.current || !pagination?.hasNext) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    const requestId = libraryRequestRef.current;

    try {
      const response = await fetchPreviousGenerations({
        ...libraryFiltersRef.current,
        page: (pagination.page || 1) + 1,
        limit: PAGE_SIZE
      });

      // Filters changed while this page was loading; drop it
      if (requestId !== libraryRequestRef.current) return;

      if (response.success && response.data) {
        setStories(prev => {
          const seen = new Set(prev.map(s => s.id));
          return [...prev, ...response.data.filter(s => !seen.has(s.id))];
        });
        setPagination(response.pagination || null);
      }
    } catch (err) {
      console.error('Error loading more stories:', err);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [pagination]);

  // Load stories only once when component mounts
  useEffect(() => {
    if (!storiesLoaded.current) {
      loadStories();
      storiesLoaded.current = true;
    }
  }, [loadStories]);

  // Handle generation with proper parameter handling
  const handleGeneration = useCallback(async (providedParameters = null, yearOverride = null) => {
    if (loading) return null;

    let newStoryId = null;
    setError(null);
    setGeneratedContent(null);
    setLastGeneratedStoryId(null);
    
    // Use the provided year if available, otherwise use state
    const yearToUse = yearOverride !== null ? yearOverride : storyYear;

    // Handle both array and object formats for parameters
    const paramsToUse = providedParameters || selectedParameters;
    let parameterValues = {};

    // Check parameter type and format appropriately
    if (Array.isArray(paramsToUse)) {
      // Format is array of parameter objects - check for missing values
      const missingValueParams = paramsToUse.filter(p => p.value === undefined || p.value === null);
      if (missingValueParams.length > 0) {
        setError(`Please set values for all selected parameters.`);
        return null;
      }
      
      // Format for API
      paramsToUse.forEach(param => {
        // Parameters from the API carry category_id; older code used categoryId.
        const categoryKey = param.categoryId || param.category_id || 'uncategorized';
        if (!parameterValues[categoryKey]) {
          parameterValues[categoryKey] = {};
        }
        parameterValues[categoryKey][param.label || param.id] = param.value;
      });
    } else if (typeof paramsToUse === 'object' && paramsToUse !== null) {
      // Format is already the nested object structure
      parameterValues = paramsToUse;
    } else {
      setError('Invalid parameter format');
      return null;
    }

    // Short labels of what the visitor chose, shown while the story is made
    const humanize = (id) => String(id).split('-').slice(-2).join(' ').replace(/\b\w/g, c => c.toUpperCase());
    const choices = Array.isArray(paramsToUse)
      ? paramsToUse.map(p => p.name || p.label || humanize(p.id)).filter(Boolean)
      : Object.values(parameterValues).flatMap(group => Object.keys(group || {}).map(humanize));

    try {
      setLoading(true);
      setGenerationProgress({ stage: 'scene', scene: null, palette: [], year: yearToUse, choices, parameterValues });

      // Make API call (scene first; resolves when the story text is saved)
      const response = await generateContent(
        parameterValues,
        Object.keys(parameterValues),
        'combined',
        yearToUse,
        null,
        (progress) => setGenerationProgress(prev => ({ ...(prev || {}), ...progress }))
      );

      if (response.success) {
        console.log('Generation response:', response); // DEBUG
        
        if (response.content) {
          setGeneratedContent(response.content);

          // Extract title
          let extractedTitle = "Untitled Story";
          const contentLines = response.content.split('\n');
          for (const line of contentLines) {
            if (line.trim().startsWith('**Title:')) {
              extractedTitle = line.trim().replace(/\*\*/g, '').replace('Title:', '').trim();
              break;
            } else if (line.trim().startsWith('Title:')) {
              extractedTitle = line.trim().replace('Title:', '').trim();
              break;
            }
          }
          setStoryTitle(response.title || extractedTitle);
        }

        // Use the story object returned by the backend (with proper UUID)
        const newStory = response.generatedStory;
        
        console.log('New story from response:', newStory); // DEBUG
        
        if (!newStory) {
          console.error('Backend did not return story data in generatedStory field'); // DEBUG
          console.error('Full response:', response); // DEBUG
          throw new Error('Backend did not return story data - check console for details');
        }
        
        if (!newStory.id || newStory.id.startsWith('request-') || newStory.id.startsWith('gen-')) {
          console.error('Invalid story ID detected:', newStory.id); // DEBUG
          console.error('Full story object:', newStory); // DEBUG
          throw new Error('Backend returned invalid story ID format');
        }

        console.log('Setting story with ID:', newStory.id); // DEBUG
        newStoryId = newStory.id;
        setGenerationProgress(prev => ({ ...(prev || {}), stage: 'story_ready', storyId: newStory.id }));
        setLastGeneratedStoryId(newStoryId);
        setActiveStory(newStory);

        // Update stories array with minimal cache
        try {
          const updatedStories = [newStory, ...stories];
          setStories(updatedStories);
          
          // Create minimal version for storage
          const minimalStories = updatedStories.slice(0, 5).map(s => ({
            id: s.id,
            title: s.title,
            createdAt: s.createdAt,
            year: s.year,
            parameterValues: s.parameterValues,
            isMinimal: true
          }));
          
          localStorage.setItem('specgen-cached-stories', JSON.stringify(minimalStories));
          localStorage.setItem('specgen-cached-timestamp', Date.now().toString());
        } catch (storageError) {
          console.warn('Storage error during cache update:', storageError.message);
        }
      } else {
        setError(response.error || 'Generation failed');
      }
    } catch (err) {
      console.error('Generation error:', err);
      setError(err.message || 'Failed to generate content');
    } finally {
      setLoading(false);
      setGenerationInProgress(false);
      sessionStorage.removeItem('specgen-auto-generate');
      sessionStorage.removeItem('specgen-generating');
      sessionStorage.removeItem('specgen-story-year');
      return newStoryId;
    }
  }, [storyYear, storyTitle, selectedParameters, setGenerationInProgress, loading, stories]);

  // Handle regeneration of a story
  const regenerateStory = useCallback(async (storyToRegenerate) => {
    if (!storyToRegenerate || loading) return null;
    
    try {
      setLoading(true);
      setGenerationInProgress(true); // Set generation in progress to show loading UI
      
      // Use the parameterValues directly - they're already in the right format
      const parameterValues = storyToRegenerate.parameterValues;
      
      // Set year to match original story
      const yearToUse = storyToRegenerate.year || storyYear;
      setStoryYear(yearToUse);
      
      // Store the story ID we're regenerating for navigation after completion
      sessionStorage.setItem('specgen-regenerating-story-id', storyToRegenerate.id);
      
      // Generate with existing parameters
      const response = await generateContent(
        parameterValues,
        Object.keys(parameterValues),
        'combined',
        yearToUse,
        storyToRegenerate.title
      );
      
      if (response.success) {
        // Update story with new content and update title if provided in response
        const updatedStory = {
          ...storyToRegenerate,
          content: response.content,
          // Update title if a new one is provided in the response
          title: response.title || storyToRegenerate.title,
          imageData: response.imageData?.startsWith('data:image')
            ? response.imageData
            : response.imageData ? `data:image/png;base64,${response.imageData}` : null,
          updatedAt: new Date().toISOString()
        };
        
        setActiveStory(updatedStory);
        
        // Update in stories array
        const updatedStories = stories.map(story => 
          story.id === storyToRegenerate.id ? updatedStory : story
        );
        setStories(updatedStories);
        
        // Update cache
        try {
          const minimalStories = updatedStories.slice(0, 5).map(s => ({
            id: s.id,
            title: s.title,
            createdAt: s.createdAt,
            year: s.year,
            parameterValues: s.parameterValues,
            isMinimal: true
          }));
          
          localStorage.setItem('specgen-cached-stories', JSON.stringify(minimalStories));
          localStorage.setItem('specgen-cached-timestamp', Date.now().toString());
        } catch (storageError) {
          console.warn('Storage error during regeneration:', storageError.message);
        }
        
        return updatedStory.id;
      } else {
        setError(response.error || 'Regeneration failed');
        return null;
      }
    } catch (err) {
      console.error('Regeneration error:', err);
      setError(err.message || 'Failed to regenerate content');
      return null;
    } finally {
      setLoading(false);
      setGenerationInProgress(false);
    }
  }, [loading, stories, storyYear, setGenerationInProgress]);

  // Handle auto-generation logic
  useEffect(() => {
    if (window.location.pathname !== '/generating') return;

    const autoGenerate = sessionStorage.getItem('specgen-auto-generate');
    const isGenerating = sessionStorage.getItem('specgen-generating');

    if (autoGenerate === 'true' && !isGenerating && !loading) {
      sessionStorage.setItem('specgen-generating', 'true');

      try {
        const paramsString = sessionStorage.getItem('specgen-parameters');
        if (paramsString) {
          const parsedParams = JSON.parse(paramsString);
          const yearString = sessionStorage.getItem('specgen-story-year');
          const yearToUse = yearString ? parseInt(yearString, 10) : storyYear;
          
          if (yearString) {
            setStoryYear(parseInt(yearString, 10));
          }

          if (parsedParams.length > 0 || (typeof parsedParams === 'object' && Object.keys(parsedParams).length > 0)) {
            setShowRecoveryBanner(true);
            setGenerationInProgress(true);
            
            // We need to delay the generation slightly to allow storyYear state to update
            setTimeout(() => {
              // Pass the year directly to handleGeneration
              handleGeneration(parsedParams, yearToUse);
            }, 50);
          }
        }
      } catch (error) {
        console.error('Auto-generation error:', error);
        sessionStorage.removeItem('specgen-parameters');
        sessionStorage.removeItem('specgen-auto-generate');
        sessionStorage.removeItem('specgen-generating');
        setGenerationInProgress(false);
      }
    }
  }, [handleGeneration, loading, setGenerationInProgress, storyYear]);

  return {
    loading,
    error,
    generatedContent,
    stories,
    setStories,
    activeStory,
    setActiveStory,
    storyTitle,
    storyYear,
    setStoryYear,
    highlightedStoryId,
    showRecoveryBanner,
    lastGeneratedStoryId,
    handleGeneration,
    regenerateStory,
    loadStories,
    loadMoreStories,
    pagination,
    libraryLoading,
    loadingMore,
    totalStories,
    generationProgress
  };
};
