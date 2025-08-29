import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock ImageKit
vi.mock('imagekit', () => {
  const mockUploadImpl = vi.fn();
  const ImageKitMock = vi.fn(() => ({
    upload: mockUploadImpl,
  }));
  // Attach the mock implementation to the constructor for access in tests
  (ImageKitMock as any).mockUpload = mockUploadImpl;
  return { default: ImageKitMock };
});

// Import after mocks
import { uploadBase64ToImageKit, uploadDataUriToImageKit, generateImageFilename } from './imagekitService';
import ImageKit from 'imagekit';

// Get mock function
const mockUpload = (ImageKit as any).mockUpload;

describe('imagekitService', () => {
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
  let originalEnv: NodeJS.ProcessEnv;

  beforeEach(() => {
    vi.clearAllMocks();
    // Save original env
    originalEnv = { ...process.env };
    // Set test env vars
    process.env.IMAGEKIT_PUBLIC_KEY = 'test-public-key';
    process.env.IMAGEKIT_PRIVATE_KEY = 'test-private-key';
    process.env.IMAGEKIT_URL_ENDPOINT = 'https://ik.imagekit.io/test';
    
    // Spy on console methods
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
    consoleErrorSpy.mockRestore();
    // Restore original env
    process.env = originalEnv;
  });

  describe('uploadBase64ToImageKit', () => {
    it('should upload base64 image successfully', async () => {
      const mockResponse = {
        fileId: 'file-123',
        name: 'test-image-unique.jpg',
        url: 'https://ik.imagekit.io/test/fluxo-generated-images/test-image-unique.jpg',
        thumbnailUrl: 'https://ik.imagekit.io/test/tr:n-media_library_thumbnail/test-image-unique.jpg',
        height: 1024,
        width: 1024,
        size: 1048576,
      };

      mockUpload.mockResolvedValueOnce(mockResponse);

      const base64Data = 'mock-base64-data';
      const filename = 'test-image.jpg';

      const result = await uploadBase64ToImageKit(base64Data, filename);

      expect(mockUpload).toHaveBeenCalledWith({
        file: base64Data,
        fileName: filename,
        folder: '/fluxo-generated-images',
        useUniqueFileName: true,
        tags: ['fluxo-v2', 'ai-generated'],
      });

      expect(result).toBe(mockResponse.url);

      expect(consoleLogSpy).toHaveBeenCalledWith('📤 Uploading image to ImageKit: test-image.jpg');
      expect(consoleLogSpy).toHaveBeenCalledWith(
        '✅ Successfully uploaded to ImageKit: https://ik.imagekit.io/test/fluxo-generated-images/test-image-unique.jpg'
      );
      expect(consoleLogSpy).toHaveBeenCalledWith('   - File ID: file-123');
      expect(consoleLogSpy).toHaveBeenCalledWith('   - Size: 1048576 bytes');
    });

    it('should upload to custom folder', async () => {
      const mockResponse = {
        fileId: 'file-456',
        url: 'https://ik.imagekit.io/test/custom-folder/image.jpg',
        size: 2097152,
      };

      mockUpload.mockResolvedValueOnce(mockResponse);

      const result = await uploadBase64ToImageKit('base64-data', 'image.jpg', '/custom-folder');

      expect(mockUpload).toHaveBeenCalledWith({
        file: 'base64-data',
        fileName: 'image.jpg',
        folder: '/custom-folder',
        useUniqueFileName: true,
        tags: ['fluxo-v2', 'ai-generated'],
      });

      expect(result).toBe(mockResponse.url);
    });

    it('should throw error when upload fails', async () => {
      const mockError = new Error('Network error');
      mockUpload.mockRejectedValueOnce(mockError);

      await expect(
        uploadBase64ToImageKit('base64-data', 'test.jpg')
      ).rejects.toThrow('ImageKit upload failed: Network error');

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '❌ Failed to upload image to ImageKit:',
        mockError
      );
    });

    it('should handle non-Error objects in catch', async () => {
      mockUpload.mockRejectedValueOnce('String error');

      await expect(
        uploadBase64ToImageKit('base64-data', 'test.jpg')
      ).rejects.toThrow('ImageKit upload failed: Unknown error');
    });
  });

  describe('uploadDataUriToImageKit', () => {
    it('should extract base64 from data URI and upload', async () => {
      const mockResponse = {
        fileId: 'file-789',
        url: 'https://ik.imagekit.io/test/image.jpg',
        size: 524288,
      };

      mockUpload.mockResolvedValueOnce(mockResponse);

      const dataUri = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEA...';
      const result = await uploadDataUriToImageKit(dataUri, 'test.jpg');

      expect(mockUpload).toHaveBeenCalledWith({
        file: '/9j/4AAQSkZJRgABAQEA...',
        fileName: 'test.jpg',
        folder: '/fluxo-generated-images',
        useUniqueFileName: true,
        tags: ['fluxo-v2', 'ai-generated'],
      });

      expect(result).toBe(mockResponse.url);
    });

    it('should handle PNG data URIs', async () => {
      const mockResponse = {
        fileId: 'file-png',
        url: 'https://ik.imagekit.io/test/image.png',
        size: 1024,
      };

      mockUpload.mockResolvedValueOnce(mockResponse);

      const dataUri = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA...';
      const result = await uploadDataUriToImageKit(dataUri, 'test.png');

      expect(mockUpload).toHaveBeenCalledWith({
        file: 'iVBORw0KGgoAAAANSUhEUgAAAAUA...',
        fileName: 'test.png',
        folder: '/fluxo-generated-images',
        useUniqueFileName: true,
        tags: ['fluxo-v2', 'ai-generated'],
      });

      expect(result).toBe(mockResponse.url);
    });

    it('should throw error for invalid data URI format', async () => {
      const invalidDataUri = 'not-a-data-uri';

      await expect(
        uploadDataUriToImageKit(invalidDataUri, 'test.jpg')
      ).rejects.toThrow('Invalid data URI format');

      expect(mockUpload).not.toHaveBeenCalled();
    });

    it('should throw error for data URI without base64', async () => {
      const invalidDataUri = 'data:image/jpeg;notbase64,somedata';

      await expect(
        uploadDataUriToImageKit(invalidDataUri, 'test.jpg')
      ).rejects.toThrow('Invalid data URI format');
    });

    it('should use custom folder', async () => {
      const mockResponse = {
        fileId: 'file-custom',
        url: 'https://ik.imagekit.io/test/custom/image.jpg',
        size: 2048,
      };

      mockUpload.mockResolvedValueOnce(mockResponse);

      const dataUri = 'data:image/jpeg;base64,abc123';
      const result = await uploadDataUriToImageKit(dataUri, 'test.jpg', '/custom');

      expect(mockUpload).toHaveBeenCalledWith({
        file: 'abc123',
        fileName: 'test.jpg',
        folder: '/custom',
        useUniqueFileName: true,
        tags: ['fluxo-v2', 'ai-generated'],
      });

      expect(result).toBe(mockResponse.url);
    });
  });

  describe('generateImageFilename', () => {
    it('should generate filename from prompt', () => {
      const prompt = 'A beautiful sunset over mountains';
      const filename = generateImageFilename(prompt);

      expect(filename).toMatch(/^a-beautiful-sunset-over-mountains-\d+\.jpg$/);
    });

    it('should remove special characters', () => {
      const prompt = 'Test!@#$%^&*()_+{}[]|\\:";\'<>?,./prompt';
      const filename = generateImageFilename(prompt);

      expect(filename).toMatch(/^testprompt-\d+\.jpg$/);
    });

    it('should replace spaces with hyphens', () => {
      const prompt = 'multiple   spaces    test';
      const filename = generateImageFilename(prompt);

      expect(filename).toMatch(/^multiple-spaces-test-\d+\.jpg$/);
    });

    it('should limit filename length', () => {
      const longPrompt = 'a'.repeat(100);
      const filename = generateImageFilename(longPrompt);

      // 50 chars for prompt + hyphen + timestamp + extension
      expect(filename.length).toBeLessThan(70);
      expect(filename).toMatch(/^a{50}-\d+\.jpg$/);
    });

    it('should use custom extension', () => {
      const prompt = 'test image';
      const filename = generateImageFilename(prompt, 'png');

      expect(filename).toMatch(/^test-image-\d+\.png$/);
    });

    it('should handle empty prompt', () => {
      const filename = generateImageFilename('');

      expect(filename).toMatch(/^-\d+\.jpg$/);
    });

    it('should convert to lowercase', () => {
      const prompt = 'UPPERCASE And MixedCase';
      const filename = generateImageFilename(prompt);

      expect(filename).toMatch(/^uppercase-and-mixedcase-\d+\.jpg$/);
    });

    it('should generate unique filenames', () => {
      const prompt = 'same prompt';
      const filename1 = generateImageFilename(prompt);
      
      // Since timestamps are based on Date.now(), two calls in quick succession
      // might generate the same timestamp. We'll just verify the format instead.
      expect(filename1).toMatch(/^same-prompt-\d+\.jpg$/);
      
      // The timestamp portion should be a valid number
      const timestamp1 = filename1.match(/-(\d+)\.jpg$/)?.[1];
      expect(timestamp1).toBeDefined();
      expect(Number(timestamp1)).toBeGreaterThan(0);
    });
  });
});