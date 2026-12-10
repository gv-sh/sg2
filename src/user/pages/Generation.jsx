// src/pages/Generation.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import StoryLibrary from '../../shared/components/user/stories/StoryLibrary';
import StoryViewer from '../../shared/components/user/stories/StoryViewer';
import GenerationReveal from '../../shared/components/user/stories/GenerationReveal';
import GenerationControls from '../../shared/components/user/generation/GenerationControls';
import PageHeader from '../../shared/components/user/layout/PageHeader.jsx';
import { useGeneration } from '../hooks/useGeneration';
import { fetchStoryById } from '../services/api';
import { Alert, AlertDescription } from '../../shared/components/ui/alert.tsx';
import { RefreshCw, AlertTriangle } from 'lucide-react';

// Separate view components
// Staged waiting screen (scene first). Instagram posting is no longer part of this flow.
const GeneratingView = ({ error, progress }) => (
  <GenerationReveal progress={progress} error={error} />
);

// The story page's slim title row: the archive it belongs to, the year it imagines
const StoryPageHeader = ({ story, onBack, line }) => (
  <PageHeader
    as="p"
    inset
    title="An Archive of Futures"
    line={line || (story?.year ? `A future imagined for ${story.year}` : null)}
    actions={
      <button
        type="button"
        onClick={onBack}
        className="flex h-9 items-center rounded-full border border-border px-4 text-[14px] text-foreground/80 hover:border-foreground/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        ← Back to the archive
      </button>
    }
  />
);

const StoryView = ({ 
  activeStory, 
  generatedContent, 
  storyTitle, 
  handleBackToLibrary, 
  regenerateStory,
  handleCreateNew, 
  loading,
  instagramData,
  slimHeader = false
}) => (
  <>
    {/* A saved story has no band above it: "the Archive" in its title area links back */}
    {!slimHeader && (
      <GenerationControls
        activeStory={activeStory}
        generatedContent={generatedContent}
        onBackToLibrary={handleBackToLibrary}
        storyTitle={activeStory?.title || storyTitle}
      />
    )}
    <StoryViewer
      story={activeStory}
      onBackToLibrary={handleBackToLibrary}
      onRegenerateStory={() => regenerateStory(activeStory)}
      onCreateNew={handleCreateNew}
      loading={loading}
      instagramData={instagramData}
    />
  </>
);

// The archive loads its own light index of every story (galaxy and grid),
// so the paged list props below are no longer used by it.
const LibraryView = ({ stories, setActiveStory, handleCreateNew, highlightedStoryId, loading, loadingMore, error, storyTitle, pagination, onLoadMore, onRefresh, onFiltersChange, totalStories }) => (
  <>
    <StoryLibrary
      stories={stories}
      onStorySelect={setActiveStory}
      onCreateNew={handleCreateNew}
      highlightedStoryId={highlightedStoryId}
      loading={loading}
      loadingMore={loadingMore}
      error={error}
      pagination={pagination}
      onLoadMore={onLoadMore}
      onRefresh={onRefresh}
      onFiltersChange={onFiltersChange}
      totalStories={totalStories}
    />
  </>
);

const Generation = ({
  setGeneratedContent,
  generatedContent,
  selectedParameters,
  setSelectedParameters,
  generationInProgress,
  setGenerationInProgress,
  viewMode = null
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const storyId = searchParams.get('id');
  
  // State to track Instagram sharing data and completion
  const [instagramData, setInstagramData] = useState(null);
  const [instagramCompleted, setInstagramCompleted] = useState(false);

  const {
    loading,
    error,
    stories,
    activeStory,
    setActiveStory,
    storyTitle,
    highlightedStoryId,
    regenerateStory,
    loadStories,
    loadMoreStories,
    pagination,
    libraryLoading,
    loadingMore,
    totalStories,
    generationProgress
  } = useGeneration(
    selectedParameters,
    setSelectedParameters,
    setGenerationInProgress
  );

  const handleCreateNew = () => {
    setSelectedParameters([]);
    setInstagramData(null);
    setInstagramCompleted(false); // Reset for new generation
    navigate('/parameters');
  };
  
  const handleBackToLibrary = () => {
    setActiveStory(null);
    setGeneratedContent(null);
    setInstagramData(null);
    setInstagramCompleted(false); // Reset Instagram completion state
    // Clear URL parameters to prevent re-loading the story
    navigate('/library', { replace: true });
  };
  
  // The same Generation instance is reused when moving between /story and /library,
  // so refresh the list whenever the library is opened again
  const previousViewMode = useRef(viewMode);
  useEffect(() => {
    if (viewMode === 'library' && previousViewMode.current !== 'library') {
      loadStories();
    }
    previousViewMode.current = viewMode;
  }, [viewMode, loadStories]);

  // Use URL parameters to set the active story if on story page
  useEffect(() => {
    const determineMode = async () => {
      if (viewMode === 'story' || location.pathname === '/story') {
        if (storyId && !activeStory) {
          // Find the story in the stories array
          const story = stories.find(s => s.id === storyId);
          if (story) {
            setActiveStory(story);
            // Check for Instagram data in story metadata
            if (story.metadata?.instagram) {
              setInstagramData(story.metadata.instagram);
            }
          } else {
            // If story not found in array, try to fetch it directly by ID
            console.log('Story not found in array, attempting direct fetch for ID:', storyId);
            try {
              const fetchedStory = await fetchStoryById(storyId);
              setActiveStory(fetchedStory);
              console.log('Successfully fetched story by ID:', fetchedStory);
              // Check for Instagram data in fetched story metadata
              if (fetchedStory.metadata?.instagram) {
                setInstagramData(fetchedStory.metadata.instagram);
              }
            } catch (error) {
              console.error('Failed to fetch story by ID:', error);
            }
          }
        }
      } else if (location.pathname === '/library') {
        // Ensure we're in library mode when on library path
        if (activeStory) {
          setActiveStory(null);
          setInstagramData(null); // Clear Instagram data when going back to library
          setInstagramCompleted(false); // Reset Instagram completion state
        }
      }
    };
    
    if (stories.length > 0) {
      determineMode();
    }
  }, [viewMode, location.pathname, storyId, stories, activeStory, setActiveStory]);

  // When the story text is ready, open it. The image keeps painting on the story page.
  useEffect(() => {
    const storyReady = generationProgress?.stage === 'story_ready' && generationProgress?.storyId === activeStory?.id;
    if (!loading && activeStory && storyReady && (location.pathname === '/generating' || viewMode === 'generating')) {
      
      // Check if we're regenerating a story
      const regeneratingStoryId = sessionStorage.getItem('specgen-regenerating-story-id');
      
      if (regeneratingStoryId && regeneratingStoryId === activeStory.id) {
        // Clear the regenerating flag
        sessionStorage.removeItem('specgen-regenerating-story-id');
      }
      
      // Navigate to story page with all data ready
      navigate(`/story?id=${activeStory.id}`);
    }
  }, [loading, activeStory, generationProgress, location.pathname, navigate, viewMode]);

  // Determine which view to show
  const determineViewMode = () => {
    if (viewMode === 'generating' || generationInProgress || location.pathname === '/generating') {
      return 'generating';
    }
    
    if (viewMode === 'story' || location.pathname === '/story') {
      return 'story';
    }
    
    if (activeStory) {
      return 'story';
    }
    
    return 'library';
  };
  
  const currentViewMode = determineViewMode();

  // While generating, the story page itself is shown with a draft that fills in as the scene,
  // the story and the image arrive. It's the same component as the finished story page, so
  // nothing reloads or jumps when the real story takes over.
  const draftStory = useMemo(() => ({
    id: undefined,
    isDraft: true,
    title: null,
    year: generationProgress?.year ?? null,
    content: '',
    parameterValues: generationProgress?.parameterValues || {},
    metadata: {
      scene: generationProgress?.scene || null,
      palette: generationProgress?.palette || [],
      imageStatus: 'pending'
    }
  }), [generationProgress?.year, generationProgress?.parameterValues, generationProgress?.scene, generationProgress?.palette]);
  const generatedStoryReady = Boolean(activeStory && generationProgress?.storyId === activeStory.id);

  if (currentViewMode === 'generating') {
    if (error) {
      return (
        <div className="bg-card rounded-md h-full overflow-auto">
          <GeneratingView error={error} progress={generationProgress} />
        </div>
      );
    }
    return (
      <div className="bg-card rounded-md h-full overflow-auto">
        <StoryView
          activeStory={generatedStoryReady ? activeStory : draftStory}
          generatedContent={null}
          storyTitle="Imagining…"
          handleBackToLibrary={handleBackToLibrary}
          regenerateStory={regenerateStory}
          handleCreateNew={handleCreateNew}
          loading={loading}
          instagramData={null}
        />
      </div>
    );
  }

  if (currentViewMode === 'story') {
    // If we're in story mode but don't have an active story and are still loading
    if (!activeStory && loading) {
    return (
    <div className="bg-card rounded-md h-full overflow-auto">
    <StoryPageHeader onBack={handleBackToLibrary} line="Loading story…" />
    <div className="flex items-center justify-center h-[calc(100%-4rem)]">
    <div className="text-center">
    <RefreshCw className="h-10 w-10 text-primary animate-spin mx-auto mb-4" />
    <h3 className="text-lg font-medium mb-2">Loading story</h3>
    <p className="text-muted-foreground">Please wait...</p>
    </div>
    </div>
    </div>
    );
    }
    
    // If we're in story mode but don't have an active story and aren't loading
    if (!activeStory && !loading) {
      return (
        <div className="bg-card rounded-md h-full overflow-auto">
          <StoryPageHeader onBack={handleBackToLibrary} line="Story not found" />
          <div className="flex items-center justify-center h-[calc(100%-4rem)]">
            <div className="text-center max-w-md">
              <AlertTriangle className="h-10 w-10 text-destructive mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">Story not found</h3>
              <Alert variant="destructive" className="mt-4">
                <AlertDescription>
                  {error || `Could not find story with ID: ${storyId || 'unknown'}`}
                </AlertDescription>
              </Alert>
              <div className="mt-6">
                <button 
                  onClick={handleBackToLibrary}
                  className="text-primary hover:underline"
                >
                  Return to Library
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }
    
    return (
      <div className="bg-card rounded-md h-full overflow-auto">
        <StoryView
          activeStory={activeStory}
          generatedContent={generatedContent}
          storyTitle={storyTitle}
          handleBackToLibrary={handleBackToLibrary}
          regenerateStory={regenerateStory}
          handleCreateNew={handleCreateNew}
          loading={loading}
          instagramData={instagramData || activeStory?.metadata?.instagram}
          slimHeader
        />
      </div>
    );
  }

  return (
    <div className="bg-card rounded-md h-full overflow-auto">
      <LibraryView
        stories={stories}
        setActiveStory={(story) => {
          setActiveStory(story);
          navigate(`/story?id=${story.id}`);
        }}
        handleCreateNew={handleCreateNew}
        highlightedStoryId={highlightedStoryId}
        loading={libraryLoading}
        loadingMore={loadingMore}
        error={error}
        storyTitle="Archive"
        pagination={pagination}
        onLoadMore={loadMoreStories}
        onRefresh={() => loadStories()}
        onFiltersChange={loadStories}
        totalStories={totalStories}
      />
    </div>
  );
};

export default Generation;