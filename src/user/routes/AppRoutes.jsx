// src/routes/AppRoutes.jsx
import { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import GuidedTour from '../../shared/components/user/GuidedTour';

// Loading Spinner Component
const LoadingSpinner = () => (
  <div className="flex items-center justify-center h-full">
    <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary/50 border-t-primary"></div>
  </div>
);

// Lazy load pages for better performance
const Landing = lazy(() => import('../pages/Landing'));
const CreateStory = lazy(() => import('../pages/CreateStory'));
const Generation = lazy(() => import('../pages/Generation'));
const About = lazy(() => import('../pages/About'));

const AppRoutes = ({ 
  showTour,
  setShowTour,
  selectedCategory,
  setSelectedCategory,
  selectedParameters,
  setSelectedParameters,
  generatedContent,
  setGeneratedContent,
  generationInProgress,
  setGenerationInProgress
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  // Auto-start tour when visiting /parameters page - DISABLED
  // useEffect(() => {
  //   if (location.pathname === '/parameters') {
  //     setShowTour(true);
  //   }
  // }, [location.pathname, setShowTour]);

  // Clear parameters when navigating to landing page
  const handleClearSession = () => {
    setSelectedParameters([]);
    setSelectedCategory([]);
    sessionStorage.removeItem('specgen-parameters');
    sessionStorage.removeItem('specgen-auto-generate');
    sessionStorage.removeItem('specgen-story-year');
  };

  // Navigation handlers
  const handleNavigateToGenerate = (storyYear) => {
    // Store generation request details in session storage to handle page refreshes
    if (selectedParameters.length > 0) {
      // Save the current parameters for potential recovery
      sessionStorage.setItem('specgen-parameters', JSON.stringify(selectedParameters));
      sessionStorage.setItem('specgen-auto-generate', 'true');
      // Store the story year for use during generation
      if (storyYear) {
        sessionStorage.setItem('specgen-story-year', storyYear.toString());
      }
      setGenerationInProgress(true);
    }
    navigate('/generating');
  };

  return (
    <>
      {/* Tour overlay */}
      {showTour && <GuidedTour onClose={() => setShowTour(false)} />}

      <Routes>
        {/* Landing Page */}
        <Route path="/" element={
          <Suspense fallback={<LoadingSpinner />}>
            <Landing onClearSession={handleClearSession} />
          </Suspense>
        } />

        {/* Create Story */}
        <Route path="/parameters" element={
          <Suspense fallback={<LoadingSpinner />}>
            <CreateStory
              selectedParameters={selectedParameters}
              setSelectedParameters={setSelectedParameters}
              onNavigateToGenerate={handleNavigateToGenerate}
              onShowTour={() => setShowTour(true)}
            />
          </Suspense>
        } />

        <Route path="/generating" element={
          <Suspense fallback={<LoadingSpinner />}>
            <Generation
              setGeneratedContent={setGeneratedContent}
              generatedContent={generatedContent}
              selectedParameters={selectedParameters}
              setSelectedParameters={setSelectedParameters}
              generationInProgress={true}
              setGenerationInProgress={setGenerationInProgress}
              viewMode="generating"
            />
          </Suspense>
        } />

        {/* Individual Story Page */}
        <Route path="/story" element={
          <Suspense fallback={<LoadingSpinner />}>
            <Generation
              setGeneratedContent={setGeneratedContent}
              generatedContent={generatedContent}
              selectedParameters={selectedParameters}
              setSelectedParameters={setSelectedParameters}
              generationInProgress={false}
              setGenerationInProgress={setGenerationInProgress}
              viewMode="story"
            />
          </Suspense>
        } />

        {/* Library Page */}
        <Route path="/library" element={
          <Suspense fallback={<LoadingSpinner />}>
            <Generation
              setGeneratedContent={setGeneratedContent}
              generatedContent={generatedContent}
              selectedParameters={selectedParameters}
              setSelectedParameters={setSelectedParameters}
              generationInProgress={false}
              setGenerationInProgress={setGenerationInProgress}
              viewMode="library"
            />
          </Suspense>
        } />
        
        {/* Redirect /generate to /library for backward compatibility */}
        <Route path="/generate" element={<Navigate to="/library" replace />} />

        {/* About Page */}
        <Route path="/about" element={
          <div className="bg-background h-full">
            <Suspense fallback={<LoadingSpinner />}>
              <About />
            </Suspense>
          </div>
        } />
      </Routes>
    </>
  );
};

export default AppRoutes;