// src/components/stories/StoryViewer.jsx
import React, { useState, useEffect, useRef } from 'react';
import { Button } from '../../ui/button.tsx';
import {
  Calendar,
  Download,
  Share,
  RefreshCw,
  PlusCircle,
  Printer,
  Instagram,
  ExternalLink,
  Maximize2,
  X as CloseIcon,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import ReactDOM from 'react-dom/client';
import QRCode from 'qrcode';
import { fetchStoryById, regenerateStoryImage, fetchAllParameters } from '#user/services/api.js';
import { PixelField, DevelopImage, prefersReducedMotion, NEUTRAL_PALETTE } from './HeroEffects.jsx';
import { shapeStory, renderStoryText } from './storyText.jsx';
import StoryChoices from './StoryChoices.jsx';

// Format date helper function (moved outside component for reuse in PDF generation)
const formatDate = (dateString) => {
  const date = new Date(dateString);
  const options = {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  };
  return date.toLocaleDateString('en-US', options);
};

// Generate QR code as data URL
const generateQRCode = async (url) => {
  if (!url) {
    console.log('generateQRCode - No URL provided');
    return null;
  }

  console.log('generateQRCode - Generating QR code for URL:', url);

  try {
    const qrDataUrl = await QRCode.toDataURL(url, {
      width: 200,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#ffffff'
      }
    });
    console.log('generateQRCode - QR code generated successfully, length:', qrDataUrl?.length);
    return qrDataUrl;
  } catch (error) {
    console.error('generateQRCode - Failed to generate QR code:', error);
    return null;
  }
};

const imageBase64Cache = new Map();

// Generate Instagram post URL if we have post ID
const getInstagramPostUrl = (postId) => {
  if (!postId) return null;
  // Instagram post URL format: https://www.instagram.com/p/{media-id}/
  return `https://www.instagram.com/p/${postId}/`;
};

const StoryViewer = ({
  story,
  onBackToLibrary,
  onRegenerateStory,
  onCreateNew,
  loading,
  instagramData
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isPdfGenerating, setIsPdfGenerating] = useState(false);

  // Get story ID from URL parameters or story object
  const storyId = searchParams.get('id') || story?.id;

  // Browser and device capability detection
  // const deviceCapabilities = {
  //   isTouchDevice: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
  //   isWindowsDevice: navigator.userAgent.includes('Windows'),
  //   supportsPointerEvents: 'onpointerdown' in window,
  //   supportsPopups: (() => {
  //     try {
  //       const testPopup = window.open('', '', 'width=1,height=1');
  //       if (testPopup) {
  //         testPopup.close();
  //         return true;
  //       }
  //       return false;
  //     } catch (e) {
  //       return false;
  //     }
  //   })()
  // };

  // Handle regenerate button click
  const handleRegenerateClick = () => {
    // Navigate to the generating page first
    navigate('/generating');

    // Then call the regeneration function
    onRegenerateStory();
  };
  // Parse content into paragraphs
  const contentParagraphs = story.content ?
    story.content.split('\n\n').filter(p => p.trim()) : [];

  // Copy to clipboard function
  const copyToClipboard = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      console.error('Failed to copy text: ', err);
      // Fallback method
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();

      try {
        const successful = document.execCommand('copy');
        document.body.removeChild(textArea);
        return successful;
      } catch (err) {
        console.error('Fallback copy failed: ', err);
        document.body.removeChild(textArea);
        return false;
      }
    }
  };

  // Share content function
  const shareContent = async (shareData) => {
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return true;
      } catch (err) {
        console.error('Error sharing:', err);
        return false;
      }
    } else {
      console.warn('Web Share API not supported');
      return false;
    }
  };

  // Enhanced image handling function - matches admin pattern
  const getStoryImage = (story) => {
    if (!story) return null;

    // Use API image URL directly (like admin side does)
    if (story.image_original_url) {
      return story.image_original_url;
    }

    // Legacy support for base64 image data
    if (story.imageData) {
      if (typeof story.imageData === 'string') {
        // If it already starts with data:image, it's already properly formatted
        if (story.imageData.startsWith('data:image')) {
          return story.imageData;
        }
        // Otherwise, assume it's raw base64 and add proper prefix
        return `data:image/png;base64,${story.imageData}`;
      }
    }

    // Handle legacy imageUrl field
    if (story.imageUrl) {
      return story.imageUrl;
    }

    return null;
  };

  // The image may still be painting when the story opens (scene-first flow).
  // Keep a live copy of the story and check back until the image is attached.
  const [liveStory, setLiveStory] = useState(story);
  // Building blocks by id, so tags show an option's name even when a story stored its id
  const [paramDefs, setParamDefs] = useState({});
  useEffect(() => {
    let live = true;
    fetchAllParameters()
      .then((res) => {
        if (!live) return;
        const map = {};
        (res?.data || []).forEach((p) => { map[p.id] = p; });
        setParamDefs(map);
      })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  const [imageWaitExpired, setImageWaitExpired] = useState(false);
  const [retryingImage, setRetryingImage] = useState(false);
  const [loadedImageSrc, setLoadedImageSrc] = useState(null);

  useEffect(() => {
    setLiveStory(story);
    setImageWaitExpired(false);
  }, [story]);

  const imageStatus = liveStory?.metadata?.imageStatus;
  const hasImage = Boolean(getStoryImage(liveStory));
  // 'ready' without an image URL happens when the image finished just before the story opened:
  // treat it like pending so the page fetches the URL
  const awaitingImage = imageStatus === 'pending' || imageStatus === 'ready';
  const imagePending = !hasImage && (retryingImage || (awaitingImage && !imageWaitExpired));
  const imageFailed = !hasImage && !imagePending && (imageStatus === 'failed' || (imageStatus === 'pending' && imageWaitExpired));

  useEffect(() => {
    if (!liveStory?.id || hasImage || !awaitingImage || retryingImage) return undefined;
    let cancelled = false;
    const startedAt = Date.now();
    const timer = setInterval(async () => {
      if (Date.now() - startedAt > 3 * 60 * 1000) {
        clearInterval(timer);
        if (!cancelled) setImageWaitExpired(true);
        return;
      }
      try {
        const updated = await fetchStoryById(liveStory.id);
        if (cancelled) return;
        if (updated.image_original_url || updated.metadata?.imageStatus === 'failed') {
          clearInterval(timer);
          setLiveStory(prev => ({ ...prev, ...updated }));
        }
      } catch {
        // keep trying until the time limit
      }
    }, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [liveStory?.id, hasImage, awaitingImage, retryingImage]);

  const handleRetryImage = async () => {
    if (!liveStory?.id || retryingImage) return;
    setRetryingImage(true);
    setImageWaitExpired(false);
    try {
      const updated = await regenerateStoryImage(liveStory.id);
      // New query string so the browser doesn't reuse a failed earlier request
      setLiveStory(prev => ({
        ...prev,
        ...updated,
        image_original_url: updated.image_original_url ? `${updated.image_original_url}?v=${Date.now()}` : undefined
      }));
    } catch (error) {
      console.error('Image retry failed:', error);
      setLiveStory(prev => ({ ...prev, metadata: { ...(prev?.metadata || {}), imageStatus: 'failed' } }));
    } finally {
      setRetryingImage(false);
    }
  };

  // Get the image source
  const imageSource = getStoryImage(liveStory);


  // Wrapper function for download with loading state
  const handleDownload = async () => {
    try {
      setIsPdfGenerating(true);
      await downloadStyledPDF({
        story: { title: story.title, year: story.year, createdAt: story.createdAt, id: storyId },
        imageSource: imageSource,
        contentParagraphs: contentParagraphs,
        instagramData: instagramData
      });
    } catch (error) {
      console.error('Download failed:', error);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setIsPdfGenerating(false);
    }
  };



  //this one works on chrome
  // const handlePrint = async (event) => {
  //   if (isPdfGenerating) return; // guard against double calls

  //   try {
  //     setIsPdfGenerating(true);
  //     await printStyledPDF({
  //       story: { title: story.title, year: story.year, createdAt: story.createdAt, id: storyId },
  //       imageSource,
  //       contentParagraphs,
  //       instagramData
  //     });
  //   } catch (error) {
  //     console.error('Print failed:', error);
  //     if (confirm('Print failed. Would you like to download the PDF instead?')) {
  //       await handleDownload();
  //     }
  //   } finally {
  //     setIsPdfGenerating(false);
  //   }
  // };

  const handlePrint = async (event) => {
    if (isPdfGenerating) return; // guard against double calls

    try {
      setIsPdfGenerating(true);
      await printStyledPDF({
        story: { title: story.title, year: story.year, createdAt: story.createdAt, id: storyId },
        imageSource,
        contentParagraphs,
        instagramData
      });
    } catch (error) {
      console.error('Print failed:', error);
      if (confirm('Print failed. Would you like to download the PDF instead?')) {
        await handleDownload();
      }
    } finally {
      setIsPdfGenerating(false);
    }
  };



  // Touch event handlers for better touch screen support
  // const handlePrintTouch = (event) => {
  //   event.preventDefault();
  //   console.log('Touch event on print button:', event.type);
  //   handlePrint(event);
  // };


  // Handle share button click
  const handleShare = async () => {
    const shareData = {
      title: story.title,
      text: `${story.title} - Year ${story.year}\n\n${story.content.substring(0, 100)}...`,
      url: window.location.href
    };

    // Try to use Web Share API
    const shared = await shareContent(shareData);

    // Fallback to copy to clipboard if sharing fails
    if (!shared) {
      const shareText = `${story.title} - Year ${story.year}\n\n${story.content}`;
      copyToClipboard(shareText);
      // You would need to show a toast/notification here
      alert("Text copied to clipboard for sharing");
    }
  };


  // ---- Layout A: image as hero ----

  // Short labels for what the visitor chose (string values read best; otherwise the parameter name)
  const humanizeId = (id) => String(id).split('-').slice(-2).join(' ').replace(/\b\w/g, c => c.toUpperCase());
  const choiceChips = (() => {
    const chips = [];
    Object.values(liveStory?.parameterValues || {}).forEach(group => {
      if (!group || typeof group !== 'object') return;
      Object.entries(group).forEach(([key, value]) => {
        const def = paramDefs[key];
        if (typeof value === 'string' && value.trim()) {
          // Some stories hold the option's id (like ca02-eco-11-val01); show its name
          const opts = Array.isArray(def?.parameter_values) ? def.parameter_values : [];
          const match = opts.find((o) => o && (o.id === value || o.label === value));
          chips.push(match?.label || value.trim());
        } else if (key && key !== 'undefined') chips.push(def?.name || humanizeId(key));
      });
    });
    return [...new Set(chips)].slice(0, 6);
  })();

  // Whether the story has any building blocks to list under it
  const hasChoices = Object.values(liveStory?.parameterValues || {}).some(
    (group) => group && typeof group === 'object' && Object.keys(group).length > 0
  );

  const scene = liveStory?.metadata?.scene;
  const palette = Array.isArray(liveStory?.metadata?.palette) ? liveStory.metadata.palette : null;
  const storyBlocks = shapeStory(contentParagraphs.filter(p => !p.includes('**Title:')));
  // Phone: how long the story takes to read, and how many choices made it
  const readMinutes = Math.max(1, Math.round(storyBlocks.reduce((n, b) => n + String(b.text || '').split(/\s+/).filter(Boolean).length, 0) / 200));
  const choiceCount = Object.values(liveStory?.parameterValues || {}).reduce(
    (n, group) => n + (group && typeof group === 'object' ? Object.keys(group).length : 0), 0
  ) + (liveStory?.year ? 1 : 0);
  // Phone: the whole picture, full screen
  const [viewerOpen, setViewerOpen] = useState(false);
  useEffect(() => {
    if (!viewerOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setViewerOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewerOpen]);

  // The image "develops" (blocks to sharp) only when it arrives while the visitor is watching.
  // Stories opened from the Archive just fade in.
  const sawPendingRef = useRef(false);
  if (imagePending) sawPendingRef.current = true;
  const [developState, setDevelopState] = useState('idle'); // idle | running | done
  useEffect(() => {
    if (imageSource && sawPendingRef.current && developState === 'idle') {
      setDevelopState(prefersReducedMotion() ? 'done' : 'running');
    }
  }, [imageSource, developState]);
  // A different story: start fresh. Going from the draft (no id yet) to the real story is the
  // same story, so the pixel field and develop effect carry on.
  const previousIdRef = useRef(liveStory?.id);
  useEffect(() => {
    const previous = previousIdRef.current;
    previousIdRef.current = liveStory?.id;
    if (previous && liveStory?.id && previous !== liveStory.id) {
      sawPendingRef.current = false;
      setDevelopState('idle');
    }
  }, [liveStory?.id]);
  const isDraft = Boolean(liveStory?.isDraft) || !liveStory?.id;
  const fieldPalette = isDraft && !scene ? NEUTRAL_PALETTE : palette;
  const developing = developState === 'running';
  const showPixelField = imagePending || developing;
  const archiveNumber = liveStory?.archiveNumber;

  // Fetch the story once for its archive number (not included when it arrives from generation)
  useEffect(() => {
    if (!liveStory?.id || liveStory?.archiveNumber) return undefined;
    let cancelled = false;
    fetchStoryById(liveStory.id)
      .then(updated => {
        if (!cancelled && updated?.archiveNumber) {
          setLiveStory(prev => ({ ...prev, archiveNumber: updated.archiveNumber }));
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [liveStory?.id, liveStory?.archiveNumber]);

  // QR code so visitors can take the story home on their phone
  const [storyQr, setStoryQr] = useState(null);
  useEffect(() => {
    if (!liveStory?.id) return undefined;
    let cancelled = false;
    generateQRCode(`${window.location.origin}/story?id=${liveStory.id}`).then(url => {
      if (!cancelled) setStoryQr(url);
    });
    return () => { cancelled = true; };
  }, [liveStory?.id]);

  return (
    <div className="w-full h-full flex flex-col pb-24" id={'jsx-template'}>
      {viewerOpen && imageSource && (
        <div
          className="fixed inset-0 z-[60] flex flex-col bg-black"
          role="dialog"
          aria-modal="true"
          aria-label="The whole picture"
          onClick={() => setViewerOpen(false)}
        >
          <button
            type="button"
            onClick={() => setViewerOpen(false)}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white"
            aria-label="Close"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
          <div className="flex flex-1 items-center justify-center">
            <img src={imageSource} alt={story.title} className="max-h-full w-full object-contain" style={{ touchAction: 'pinch-zoom' }} />
          </div>
          <div className="px-5 pb-8 text-center text-[13px] text-white/60">Turn your phone for a bigger view</div>
        </div>
      )}
      {/* Hero: the image, with year and title over its lower edge */}
      <section className="relative w-full shrink-0 overflow-hidden bg-muted md:aspect-[3/2] md:max-h-[85vh] md:min-h-[420px] md:rounded-md">
        {/* Phone: the same image, enlarged and blurred, fills the screen behind the whole picture */}
        {imageSource && !imagePending && (
          <img
            src={imageSource}
            alt=""
            aria-hidden="true"
            className="md:hidden absolute inset-0 h-full w-full scale-125 object-cover blur-2xl brightness-75 saturate-150"
          />
        )}

        {/* The picture. On a phone it is shown whole, inset and rounded; on a large screen it fills the hero */}
        <div className="relative mx-4 mt-4 aspect-[3/2] overflow-hidden rounded-xl bg-muted shadow-2xl md:absolute md:inset-0 md:m-0 md:aspect-auto md:rounded-none md:shadow-none">
        {showPixelField && (
          <PixelField palette={fieldPalette} className="absolute inset-0 w-full h-full" />
        )}

        {developing && imageSource && (
          <DevelopImage
            src={imageSource}
            onDone={() => setDevelopState('done')}
            className="absolute inset-0 w-full h-full"
          />
        )}

        {imageSource && (
          <img
            src={imageSource}
            alt={story.title}
            onLoad={() => setLoadedImageSrc(imageSource)}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity ${developState === 'done' ? 'duration-300' : 'duration-1000'} ${loadedImageSrc === imageSource && !developing ? 'opacity-100' : 'opacity-0'}`}
            onError={(e) => {
              console.error("Story image failed to load:", imageSource);
              e.target.style.display = 'none';
            }}
          />
        )}

        {imagePending && (
          <>
            {/* Dark fade across the top so the words stay readable on bright pixels */}
            <div
              className="absolute inset-x-0 top-0 h-[50%] pointer-events-none"
              style={{ background: 'linear-gradient(to bottom, rgba(10,10,10,0.78) 0%, rgba(10,10,10,0.45) 50%, rgba(10,10,10,0) 100%)' }}
            />
            <div className="absolute top-3 md:top-16 left-3 md:left-16 lg:left-28 right-3 md:right-[22%] flex flex-col gap-2 md:gap-5" role="status">
              <span className="self-start flex items-center gap-3 rounded-full bg-black/60 backdrop-blur-sm px-3 py-1.5 md:px-4 md:py-2 text-xs md:text-base text-primary">
                <span className="h-2 w-2 rounded-full bg-primary animate-pulse" aria-hidden="true" />
                {scene
                  ? `A glimpse of ${liveStory?.year || 'the future'} is coming into focus…`
                  : 'Imagining the scene…'}
              </span>
              {scene && (
                <p className="m-0 text-sm md:text-3xl leading-snug italic text-white line-clamp-4 md:line-clamp-none" style={{ textShadow: '0 2px 18px rgba(0,0,0,0.6)' }}>
                  {scene}
                </p>
              )}
            </div>
          </>
        )}

        {imageFailed && (
          <div className="absolute top-3 right-3 md:top-6 md:right-6 flex items-center gap-3 rounded-md bg-background/80 px-3 py-2 md:px-4 md:py-3">
            <span className="text-sm text-muted-foreground">The image couldn't be made.</span>
            <Button variant="outline" size="sm" onClick={handleRetryImage}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Try again
            </Button>
          </div>
        )}

        {/* Phone: open the picture full screen */}
        {imageSource && !imagePending && !developing && (
          <button
            type="button"
            onClick={() => setViewerOpen(true)}
            className="md:hidden absolute right-2.5 bottom-2.5 flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white backdrop-blur-sm"
            aria-label="See the whole picture"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        )}
        </div>

        {/* Phone: fade the blurred copy into the page; large screen: fade the picture behind the title */}
        <div
          className="md:hidden absolute inset-0 pointer-events-none"
          style={{ background: 'linear-gradient(to bottom, hsl(var(--card) / 0.15) 0%, hsl(var(--card) / 0) 40%, hsl(var(--card) / 0.6) 78%, hsl(var(--card)) 100%)' }}
        />
        <div
          className="hidden md:block absolute inset-x-0 bottom-0 h-[70%] pointer-events-none"
          style={{ background: 'linear-gradient(to top, hsl(var(--card)) 0%, hsl(var(--card) / 0.85) 35%, hsl(var(--card) / 0) 100%)' }}
        />

        <div className="relative md:absolute md:inset-x-0 md:bottom-0 px-5 md:px-16 lg:px-28 pt-24 pb-8 md:pt-0 md:pb-14 flex flex-col gap-2.5 md:gap-4">
          {liveStory?.title ? (
            <>
              {archiveNumber && (
                <span className="text-xs md:text-sm uppercase tracking-[0.18em] text-foreground/80">
                  Story #{archiveNumber} in{' '}
                  <a
                    href="/library"
                    onClick={(e) => { if (onBackToLibrary) { e.preventDefault(); onBackToLibrary(); } }}
                    className="text-foreground underline decoration-primary decoration-2 underline-offset-4 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    the Archive
                  </a>
                </span>
              )}
              <div className="flex flex-col md:flex-row md:flex-wrap md:items-baseline gap-x-7 gap-y-1 md:gap-y-2">
                {liveStory?.year && (
                  <span className="text-[64px] md:text-8xl font-extrabold leading-[0.95] tracking-tight text-primary">{liveStory.year}</span>
                )}
                <h1 className="m-0 text-[34px] md:text-6xl font-extrabold leading-[1.08] md:leading-tight tracking-tight">{liveStory.title}</h1>
              </div>
            </>
          ) : (
            <>
              <span className="text-xs md:text-sm uppercase tracking-[0.18em] text-foreground/80">Imagining</span>
              <span className="text-6xl md:text-8xl font-extrabold leading-none text-primary">
                {liveStory?.year || ''}<span className="animate-pulse">…</span>
              </span>
            </>
          )}
          {liveStory?.title && readMinutes > 0 && (
            <span className="md:hidden mt-1 text-[13px] text-foreground/60">
              {readMinutes} min read{choiceCount > 0 ? ` · ${choiceCount} choices` : ''}
            </span>
          )}
          {choiceChips.length > 0 && (
            <div className="hidden md:flex flex-wrap gap-2">
              {choiceChips.map(chip => (
                <span key={chip} className="rounded-full border border-border bg-background/40 px-3 py-1 text-sm text-foreground/80">
                  {chip}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* The story: opening, pull quote, break mark, closing line */}
      <main className="w-full max-w-[760px] mx-auto px-5 md:px-0 pt-4 md:pt-14 text-[18px] leading-[1.7] md:text-lg md:leading-8 text-foreground/80">
        {storyBlocks.length === 0 && isDraft && (
          <div className="flex flex-col gap-4" aria-live="polite">
            <span className="text-sm text-muted-foreground">{scene ? 'Writing the story…' : 'The story will appear here'}</span>
            {['100%', '97%', '100%', '82%', '100%', '94%', '60%'].map((width, i) => (
              <div key={i} className={`h-4 rounded bg-muted animate-pulse ${i === 4 ? 'mt-4' : ''}`} style={{ width }} />
            ))}
          </div>
        )}
        {storyBlocks.map((block, index) => {
          const key = `${block.type}-${index}`;
          if (block.type === 'lead') {
            return (
              <p key={key} className="!mt-0 border-l-4 border-primary pl-5 md:pl-7 text-[21px] md:text-2xl leading-normal md:leading-relaxed text-foreground">
                {renderStoryText(block.text, key)}
              </p>
            );
          }
          if (block.type === 'pull') {
            return (
              <figure key={key} className="my-10 md:my-16 md:-mx-24 flex flex-col md:items-center gap-4 border-l-[3px] border-primary pl-4 md:border-0 md:pl-0 md:text-center">
                <span className="hidden md:block text-6xl leading-[0.5] font-extrabold text-primary" aria-hidden="true">“</span>
                <blockquote className="m-0 border-0 p-0 not-italic text-2xl md:text-4xl leading-snug md:leading-tight font-bold md:font-semibold tracking-tight text-foreground">
                  {block.text}
                </blockquote>
              </figure>
            );
          }
          if (block.type === 'break') {
            return (
              <div key={key} className="my-10 md:my-14 flex justify-center gap-3" aria-hidden="true">
                <span className="h-2 w-2 rounded-full bg-primary" />
                <span className="h-2 w-2 rounded-full bg-primary" />
                <span className="h-2 w-2 rounded-full bg-primary" />
              </div>
            );
          }
          if (block.type === 'closing') {
            return (
              <p key={key} className="!mt-10 md:!mt-14 text-[22px] md:text-2xl leading-snug md:leading-normal font-semibold md:font-medium text-foreground">
                {renderStoryText(block.text, key)}
              </p>
            );
          }
          return (
            <p key={key}>{renderStoryText(block.text, key)}</p>
          );
        })}
      </main>

      {/* The year and every building block behind the story, with what each means */}
      {!isDraft && hasChoices && (
        <StoryChoices parameterValues={liveStory?.parameterValues} year={liveStory?.year} paramDefs={paramDefs} />
      )}

      {/* Take it home and actions (once the story exists) */}
      {!isDraft && (
      <section className={`w-full max-w-[1200px] mx-auto px-5 md:px-6 pt-10 flex ${hasChoices ? 'mt-0' : 'mt-16 border-t'} flex-col md:flex-row gap-5 md:gap-8 md:items-center md:justify-between`}>
        {/* Phone: no QR code to scan, the reader is already on a phone */}
        <div className="md:hidden flex flex-col gap-1">
          <span className="text-2xl font-semibold">Take this story with you</span>
          <span className="text-[15px] text-muted-foreground">Save it to read again, or print it.</span>
        </div>
        <div className="hidden md:flex items-center gap-6">
          {storyQr ? (
            <img src={storyQr} alt="QR code to open this story on your phone" className="w-28 h-28 md:w-32 md:h-32 rounded-lg bg-white p-2" />
          ) : (
            <div className="w-28 h-28 md:w-32 md:h-32 rounded-lg bg-muted" aria-hidden="true" />
          )}
          <div className="flex flex-col gap-1">
            <span className="text-2xl font-semibold">Take this story home</span>
            <span className="text-muted-foreground">Scan with your phone to read it again or share it</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 md:flex md:flex-wrap">
          <Button
            variant="outline"
            onClick={handlePrint}
            disabled={isPdfGenerating || imagePending}
            title={imagePending ? 'Available once the image is ready' : undefined}
            className="h-14 px-6 text-base"
            style={{ touchAction: 'manipulation' }}
          >
            {isPdfGenerating ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Printer className="h-4 w-4 mr-2" />}
            {isPdfGenerating ? 'Preparing...' : 'Print'}
          </Button>
          <Button
            variant="outline"
            onClick={handleDownload}
            disabled={isPdfGenerating || imagePending}
            title={imagePending ? 'Available once the image is ready' : undefined}
            className="h-14 px-6 text-base"
          >
            <Download className="h-4 w-4 mr-2" />
            Download
          </Button>
          <Button onClick={onCreateNew} className="hidden md:inline-flex h-14 px-6 text-base">
            <PlusCircle className="h-4 w-4 mr-2" />
            Imagine another future
          </Button>
          <Button onClick={() => navigate('/', { state: { land: true } })} className="md:hidden col-span-2 h-14 px-6 text-base">
            Land in another future
          </Button>
        </div>
      </section>

      )}

      {!isDraft && story.createdAt && (
        <p className="mt-8 text-center text-sm text-muted-foreground">
          Imagined on {formatDate(story.createdAt)} · Futures of Hope
        </p>
      )}
    </div>
  );
};

export default StoryViewer;

const preload = src =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      console.log('Preload - Image loaded successfully:', src?.substring(0, 50) + '...');
      resolve();
    };
    img.onerror = (error) => {
      console.error('Preload - Image failed to load:', src?.substring(0, 50) + '...', error);
      reject(error);
    };
    img.src = src;
  });

// Wait for all images in a container to load
const waitForAllImages = (container) => {
  const images = container.querySelectorAll('img');
  console.log(`waitForAllImages - Found ${images.length} images to load`);

  const imagePromises = Array.from(images).map((img, index) => {
    return new Promise((resolve) => {
      if (img.complete && img.naturalHeight !== 0) {
        console.log(`waitForAllImages - Image ${index} already loaded`);
        resolve();
      } else {
        img.onload = () => {
          console.log(`waitForAllImages - Image ${index} loaded successfully`);
          resolve();
        };
        img.onerror = () => {
          console.error(`waitForAllImages - Image ${index} failed to load, continuing anyway`);
          resolve(); // Resolve even on error to not block the process
        };
        // Fallback timeout for stuck images
        setTimeout(() => {
          console.warn(`waitForAllImages - Image ${index} load timeout, continuing anyway`);
          resolve();
        }, 5000);
      }
    });
  });

  return Promise.all(imagePromises);
};

const downloadStyledPDF = async ({ story, imageSource, contentParagraphs, instagramData, returnInstance = false }) => {
  const startTime = performance.now();
  console.log('PDF Generation - Starting PDF generation process...');

  // 4R postcard = ~152 x 102 mm, landscape
  const pdf = new jsPDF('l', 'mm', [152, 102]);
  const pageWidth = pdf.internal.pageSize.getWidth();

  // Create off-screen container
  const container = document.createElement('div');
  container.id = 'pdf-postcard-container';
  container.style.position = 'absolute';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '600px';
  container.style.padding = '0';
  container.style.backgroundColor = '#ffffff';
  container.style.color = '#111827';
  document.body.appendChild(container);

  if (imageSource) await preload(imageSource);

  // Debug logging for Instagram data
  console.log('PDF Generation - Instagram data:', instagramData);
  console.log('PDF Generation - Has postId:', !!instagramData?.postId);

  // Generate QR code for Instagram post if available, otherwise use story URL
  let qrCodeDataUrl = null;
  let qrCodeUrl = null;

  if (instagramData?.postId) {
    // Priority 1: Use Instagram post URL if available
    qrCodeUrl = instagramData.carouselUrl || getInstagramPostUrl(instagramData.postId);
    console.log('PDF Generation - Using Instagram URL for QR code:', qrCodeUrl);
  } else if (story?.id) {
    // Priority 2: Use story URL as fallback (dynamic base URL for dev/prod)
    qrCodeUrl = `${window.location.origin}/story?id=${story.id}`;
    console.log('PDF Generation - Using story URL for QR code:', qrCodeUrl);
  }

  if (qrCodeUrl) {
    qrCodeDataUrl = await generateQRCode(qrCodeUrl);
    console.log('PDF Generation - QR code generated:', !!qrCodeDataUrl);
  } else {
    console.log('PDF Generation - No URL available for QR code generation');
  }

  const jsxContent = (
    <div
      style={{
        fontFamily: 'Work Sans, sans-serif',
        color: '#111827',
        position: 'relative',
        width: '100%',
        height: '100%',
      }}
    >
      {imageSource && (
        <div
          style={{
            width: '100%',
            height: '3.5in',
            position: 'relative',
            overflow: 'hidden',
            top: '0',
            left: '0',
          }}
        >
          <img
            src={imageSource}
            alt={story.title}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          />
        </div>
      )}

      <div
        style={{
          flex: '1 0 auto',
          boxSizing: 'border-box',
          height: '0.75in',
        }}
      >

        {qrCodeDataUrl && (
          <div
            style={{
              width: '0.8in',
              height: '1.15in',
              border: '1px solid #000000ff',
              zIndex: '10',
              position: 'absolute',
              top: '2.90in',
              left: '0.2in',
              backgroundColor: '#ffffff',

              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '0.01in',
            }}
          >
            <img
              src={qrCodeDataUrl}
              alt="QR code for Instagram post"
              style={{
                width: '0.75in',
                height: '0.75in',
                backgroundColor: '#ffffff',
                boxSizing: 'border-box',
              }}
              onLoad={() => console.log('PDF Generation - QR code image loaded successfully')}
              onError={(e) => console.error('PDF Generation - QR code image failed to load:', e)}
            />

            <p
              style={{
                margin: '0 0 0 0',
                fontSize: '11px',
                lineHeight: '1.0',
                textAlign: 'left',
                fontWeight: 300,
              }}
            >
              scan to read<br />the future
            </p>
          </div>
        )}
        {!qrCodeDataUrl && instagramData?.postId && (
          <div style={{ display: 'none' }}>
            {console.log('PDF Generation - QR code should render but qrCodeDataUrl is null')}
          </div>
        )}

        <div
          style={{
            width: '4.25in',
            height: '0.60in',
            zIndex: '10',
            position: 'absolute',
            top: '3.45in',
            //left: '1.1in',
            left: qrCodeDataUrl ? '1.1in' : '0.3in',

            display: 'flex',
            flexDirection: 'column',
            alignItems: 'left',
            justifyContent: 'center',
            padding: '0.01in',
          }}
        >
          <h1
            style={{
              margin: 0,
              width: '100%',
              fontSize: '18px',
              fontWeight: 500,
              letterSpacing: '-0.01em',
              color: '#111827',
              lineHeight: '1.0',
            }}
          >
            {story.title}
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: '14px',
              fontWeight: 500,
              letterSpacing: '-0.01em',
              color: '#111827',
            }}
          >
            Year {story.year}
          </p>

        </div>

        <img
          src="/QLO_logo_color.png"
          alt="Quest Learning Observatory Logo"
          style={{
            position: 'absolute',
            marginLeft: '0px',
            marginTop: '14px',
            top: '3.5in',
            left: '5.0in',
            height: '0.33in',
            width: 'auto',
            boxSizing: 'border-box',

          }}
        />
      </div>
    </div>
  );

  const root = ReactDOM.createRoot(container);
  root.render(jsxContent);

  // Wait for React to render and all assets to load
  console.log('PDF Generation - Waiting for React rendering...');
  await new Promise((resolve) => setTimeout(resolve, 100)); // Brief wait for React render

  console.log('PDF Generation - Waiting for all images to load...');
  await waitForAllImages(container);

  // Additional small buffer to ensure everything is stable
  console.log('PDF Generation - Final stability wait...');
  await new Promise((resolve) => setTimeout(resolve, 200));

  console.log('PDF Generation - Starting html2canvas capture...');
  const canvasStartTime = performance.now();

  const canvas = await html2canvas(container, {
    scale: 2,
    useCORS: true,
    scrollY: -window.scrollY,
    backgroundColor: '#ffffff',
    windowWidth: container.scrollWidth,
  });

  const canvasEndTime = performance.now();
  console.log(`PDF Generation - html2canvas completed in ${Math.round(canvasEndTime - canvasStartTime)}ms`);

  const imgData = canvas.toDataURL('image/jpeg', 1.0);

  const scaledWidth = pageWidth;
  const scaledHeight = (canvas.height * scaledWidth) / canvas.width;

  pdf.addImage(imgData, 'JPEG', 0, 0, scaledWidth, scaledHeight);

  root.unmount();
  document.body.removeChild(container);

  const endTime = performance.now();
  console.log(`PDF Generation - Total process completed in ${Math.round(endTime - startTime)}ms`);

  const safeTitle = story.title.replace(/\s+/g, '_').toLowerCase();

  if (returnInstance) {
    return pdf;
  } else {
    pdf.save(`${safeTitle}.pdf`);
  }
};


// const printStyledPDF = async ({ story, imageSource, contentParagraphs, instagramData }) => {
//   const pdf = await downloadStyledPDF({
//     story,
//     imageSource,
//     contentParagraphs,
//     instagramData,
//     returnInstance: true // enable PDF return instead of save
//   });

//   const pdfBlob = pdf.output('blob');
//   const pdfUrl = URL.createObjectURL(pdfBlob);

//   // Create hidden iframe for printing instead of opening new window
//   const iframe = document.createElement('iframe');
//   iframe.style.display = 'none';
//   iframe.src = pdfUrl;
//   document.body.appendChild(iframe);

//   iframe.onload = function () {
//     iframe.contentWindow.focus();
//     iframe.contentWindow.print();
//     // Clean up after printing
//     setTimeout(() => {
//       document.body.removeChild(iframe);
//       URL.revokeObjectURL(pdfUrl);
//     }, 1000);
//   };
// };

const imageToBase64 = (src) => {
  if (!src) return Promise.resolve(null);
  if (src.startsWith('data:')) return Promise.resolve(src);

  // Return cached result if already converted
  if (imageBase64Cache.has(src)) {
    console.log('imageToBase64 - returning cached result for:', src.substring(0, 50));
    return Promise.resolve(imageBase64Cache.get(src));
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext('2d').drawImage(img, 0, 0);
      const base64 = canvas.toDataURL('image/jpeg', 0.95);
      imageBase64Cache.set(src, base64); // cache it
      console.log('imageToBase64 - converted and cached:', src.substring(0, 50));
      resolve(base64);
    };
    img.onerror = () => {
      console.warn('imageToBase64 - failed to convert, will skip image in print');
      resolve(null);
    };
    img.src = src + '?t=' + Date.now(); // cache-bust the API request
  });
};

const printStyledPDF = async ({ story, imageSource, contentParagraphs, instagramData }) => {
  // Convert image to base64 so it works cross-origin in the print window
  const imageBase64 = await imageToBase64(imageSource);

  // Generate QR code — same logic as download
  let qrCodeDataUrl = null;
  let qrCodeUrl = null;

  if (instagramData?.postId) {
    qrCodeUrl = instagramData.carouselUrl || getInstagramPostUrl(instagramData.postId);
  } else if (story?.id) {
    qrCodeUrl = `${window.location.origin}/story?id=${story.id}`;
  }

  if (qrCodeUrl) {
    qrCodeDataUrl = await generateQRCode(qrCodeUrl);
  }

  const logoUrl = `${window.location.origin}/QLO_logo_color.png`;
  const titleBlockLeft = qrCodeDataUrl ? '27.94mm' : '7.62mm';

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Work+Sans:wght@300;400;500;600&display=swap');

    * { margin: 0; padding: 0; box-sizing: border-box; }

    @page {
      size: 152mm 102mm;
      margin: 0;
    }

    html, body {
      width: 152mm;
      height: 102mm;
      overflow: hidden;
      background: white;
    }

    .postcard {
      width: 152mm;
      height: 102mm;
      position: relative;
      background: white;
      font-family: 'Work Sans', sans-serif;
      color: #111827;
      overflow: hidden;
    }

    .story-image {
      width: 100%;
      height: 86mm;
      object-fit: cover;
      display: block;
    }

    .qr-container {
      position: absolute;
      top: 69.66mm;
      left: 5.08mm;
      width: 20.32mm;
      height: 29mm;
      border: 0.3mm solid #000000;
      background: white;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 0.5mm;
    }

    .qr-image {
      width: 18mm;
      height: 18mm;
    }

    .qr-text {
      font-size: 11.5px;
      line-height: 1.2;
      font-weight: 300;
      margin-top: 1mm;
      padding-left: 0.5mm;
      width: 100%;
    }

    .title-block {
      position: absolute;
      top: 86mm;
      left: ${titleBlockLeft};
      right: 28mm;
      height: 15mm;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }

    .story-title {
      font-size: 18px;
      font-weight: 700;
      letter-spacing: -0.01em;
      line-height: 1.1;
    }

    .story-year {
      font-size: 13px;
      font-weight: 500;
      letter-spacing: -0.01em;
      margin-top: 1mm;
    }

    .logo {
      position: absolute;
      top: 88mm;
      right: 5mm;
      height: 8mm;
      width: auto;
    }
  </style>
</head>
<body>
  <div class="postcard">

    ${imageBase64 ? `<img class="story-image" src="${imageBase64}" />` : ''}

    ${qrCodeDataUrl ? `
    <div class="qr-container">
      <img class="qr-image" src="${qrCodeDataUrl}" />
      <div class="qr-text">scan to read<br>the future</div>
    </div>` : ''}

    <div class="title-block">
      <div class="story-title">${story.title}</div>
      <div class="story-year">Year ${story.year}</div>
    </div>

    <img class="logo" src="${logoUrl}" />

  </div>
   <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
        // Poll until window has focus again — means print dialog is closed
        var checkClosed = setInterval(function() {
          if (document.hasFocus()) {
            clearInterval(checkClosed);
            setTimeout(function() { window.close(); }, 500);
          }
        }, 200);
        // Safety fallback — close after 2 minutes no matter what
        setTimeout(function() { 
          clearInterval(checkClosed);
          window.close(); 
        }, 120000);
      }, 800);
    };
  </script>
</body>
</html>`;

  const printWindow = window.open('', '_blank', 'width=800,height=600');

  if (!printWindow) {
    throw new Error('Print window was blocked. Please allow popups for this site.');
  }

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
};