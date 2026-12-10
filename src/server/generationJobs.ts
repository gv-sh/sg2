/**
 * Scene-first story generation for the kiosk flow.
 *
 * 1. startGenerationJob writes a short scene (2-3 s) and returns it right away.
 * 2. In the background, the story and the image are made in parallel from that scene.
 * 3. The story is saved as soon as its text is ready (metadata.imageStatus = 'pending'),
 *    so the visitor can start reading. The image is attached when it arrives
 *    (imageStatus = 'ready'), or marked 'failed' so the page can offer a retry.
 *
 * Jobs live in memory (the app runs as a single process). A job only matters until
 * its story is saved; after that the page follows the story itself by id.
 */
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { aiService, dataService } from './services.js';
import type { GeneratedContent } from '../types/services.js';

export type JobStatus = 'writing' | 'story_ready' | 'done' | 'failed';

export interface GenerationJob {
  id: string;
  status: JobStatus;
  scene: string | null;
  palette: string[];
  year: number | null;
  story: GeneratedContent | null;
  image: 'pending' | 'ready' | 'failed';
  error: string | null;
  createdAt: number;
}

const jobs = new Map<string, GenerationJob>();
const JOB_TTL_MS = 30 * 60 * 1000;

// Forget old jobs so memory doesn't grow on a kiosk that runs for weeks
setInterval(() => {
  const cutoff = Date.now() - JOB_TTL_MS;
  for (const [id, job] of jobs) {
    if (job.createdAt < cutoff) jobs.delete(id);
  }
}, 5 * 60 * 1000).unref();

export async function makeThumbnail(buffer: Buffer): Promise<Buffer | null> {
  try {
    return await sharp(buffer)
      .resize({ width: 640, withoutEnlargement: true })
      .jpeg({ quality: 75, mozjpeg: true })
      .toBuffer();
  } catch (error) {
    console.warn('Thumbnail generation failed:', (error as Error).message);
    return null;
  }
}

export function getGenerationJob(id: string): GenerationJob | undefined {
  return jobs.get(id);
}

export async function startGenerationJob(parameters: Record<string, any>, year: number | null): Promise<GenerationJob> {
  const started = Date.now();
  const sceneResult = await aiService.generateScene(parameters, year);

  const job: GenerationJob = {
    id: randomUUID(),
    status: 'writing',
    scene: sceneResult?.scene ?? null,
    palette: sceneResult?.palette ?? [],
    year,
    story: null,
    image: 'pending',
    error: null,
    createdAt: started
  };
  jobs.set(job.id, job);

  // Not awaited: the request returns the scene now, the rest happens in the background
  runJob(job, parameters, year, started).catch(error => {
    console.error('Generation job crashed:', error);
    job.status = 'failed';
    job.error = job.error || 'Story generation failed';
  });

  return job;
}

async function runJob(job: GenerationJob, parameters: Record<string, any>, year: number | null, started: number) {
  const storyPromise = (async () => {
    const story = await aiService.generateStoryText(parameters, year, job.scene);
    const saved = await dataService.saveGeneratedContent({
      title: story.title,
      fiction_content: story.content,
      prompt_data: parameters,
      metadata: {
        fiction: story.metadata,
        year,
        scene: job.scene,
        palette: job.palette,
        imageStatus: 'pending'
      }
    } as any);
    job.story = saved;
    job.status = 'story_ready';
    // A short synopsis, written alongside the image; the story never waits for it
    aiService.generateSynopsis(story.title, story.content)
      .then(async (synopsis) => {
        if (!synopsis) return;
        await dataService.setSynopsis(saved.id, synopsis);
        if (job.story) job.story = { ...job.story, synopsis } as any;
      })
      .catch((e) => console.warn('Synopsis not saved:', e?.message));
    console.log(`[timing] story saved at ${Date.now() - started} ms`);
    return saved;
  })();

  // With a scene, the image starts now. Without one (scene step failed), it waits for the story text.
  const imagePromise = (async () => {
    if (job.scene) return aiService.generateImageFrom(year, job.scene, 'scene', job.palette);
    const saved = await storyPromise;
    return aiService.generateImageFrom(year, saved.fiction_content, 'story');
  })();

  let saved: GeneratedContent;
  try {
    saved = await storyPromise;
  } catch (error) {
    imagePromise.catch(() => {}); // the image is useless without a story
    job.status = 'failed';
    job.error = 'Story generation failed';
    return;
  }

  try {
    const image = await imagePromise;
    const thumbnail = await makeThumbnail(image.buffer);
    await dataService.attachImage(
      saved.id,
      { buffer: image.buffer, format: image.format, thumbnail },
      { image: image.metadata, imageStatus: 'ready' }
    );
    job.image = 'ready';
    // has_image makes the status reply include the image URL if the page polls after this point
    if (job.story) job.story = { ...job.story, has_image: 1, metadata: { ...(job.story.metadata || {}), imageStatus: 'ready' } } as any;
    console.log(`[timing] image attached at ${Date.now() - started} ms`);
  } catch (error) {
    job.image = 'failed';
    if (job.story) job.story = { ...job.story, metadata: { ...(job.story.metadata || {}), imageStatus: 'failed' } } as GeneratedContent;
    await dataService
      .mergeContentMetadata(saved.id, { imageStatus: 'failed', imageError: (error as Error).message })
      .catch(() => {});
  }
  job.status = 'done';
}

/** Make (or remake) the image for a saved story, e.g. after a failed attempt. Waits until done. */
export async function regenerateImageForStory(id: string): Promise<GeneratedContent> {
  const story = await dataService.getGeneratedContentById(id);
  const scene: string | undefined = story.metadata?.scene;
  const storedPalette = story.metadata?.palette;
  const palette: string[] = Array.isArray(storedPalette) ? storedPalette : [];
  const year: number | null = story.metadata?.year ?? null;

  await dataService.mergeContentMetadata(id, { imageStatus: 'pending' });
  try {
    const image = scene
      ? await aiService.generateImageFrom(year, scene, 'scene', palette)
      : await aiService.generateImageFrom(year, story.fiction_content, 'story');
    const thumbnail = await makeThumbnail(image.buffer);
    await dataService.attachImage(
      id,
      { buffer: image.buffer, format: image.format, thumbnail },
      { image: image.metadata, imageStatus: 'ready', imageError: null }
    );
  } catch (error) {
    await dataService.mergeContentMetadata(id, { imageStatus: 'failed', imageError: (error as Error).message });
    throw error;
  }
  return dataService.getGeneratedContentById(id);
}
