import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock OpenAI
vi.mock('openai', () => {
  const mockGenerateImpl = vi.fn();
  const OpenAIMock = vi.fn(() => ({
    images: {
      generate: mockGenerateImpl,
    },
  }));
  // Attach the mock implementation to the constructor for access in tests
  (OpenAIMock as any).mockGenerate = mockGenerateImpl;
  return { default: OpenAIMock };
});

// Mock imagekitService
vi.mock('./imagekitService', () => ({
  uploadBase64ToImageKit: vi.fn(),
  generateImageFilename: vi.fn(),
}));

// Import after mocks
import { generateImage } from './imageService';
import { uploadBase64ToImageKit, generateImageFilename } from './imagekitService';
import OpenAI from 'openai';

// Get mock functions
const mockUploadBase64ToImageKit = vi.mocked(uploadBase64ToImageKit);
const mockGenerateImageFilename = vi.mocked(generateImageFilename);
const mockGenerate = (OpenAI as any).mockGenerate;

describe('imageService', () => {
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    // Spy on console methods
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  describe('generateImage', () => {
    it('should generate and upload an image successfully', async () => {
      const mockBase64Data = 'mock-base64-image-data';
      const mockImageUrl = 'https://ik.imagekit.io/test/generated-image.jpg';
      const prompt = 'A beautiful sunset over mountains';

      // Mock OpenAI response
      mockGenerate.mockResolvedValueOnce({
        data: [
          {
            b64_json: mockBase64Data,
          },
        ],
      });

      // Mock filename generation
      mockGenerateImageFilename.mockReturnValueOnce('sunset-mountains-123.jpg');

      // Mock ImageKit upload
      mockUploadBase64ToImageKit.mockResolvedValueOnce(mockImageUrl);

      const result = await generateImage(prompt);

      // Verify OpenAI was called correctly
      expect(mockGenerate).toHaveBeenCalledWith({
        model: 'gpt-image-1',
        prompt: prompt,
        n: 1,
        size: '1024x1024',
        quality: 'high',
        output_format: 'jpeg',
      });

      // Verify filename generation
      expect(mockGenerateImageFilename).toHaveBeenCalledWith(prompt, 'jpg');

      // Verify ImageKit upload
      expect(mockUploadBase64ToImageKit).toHaveBeenCalledWith(
        mockBase64Data,
        'sunset-mountains-123.jpg'
      );

      // Verify result
      expect(result).toBe(mockImageUrl);

      // Verify logging
      expect(consoleLogSpy).toHaveBeenCalledWith(
        `Attempting to generate image with prompt: "${prompt}"`
      );
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Successfully generated image with gpt-image-1')
      );
      expect(consoleLogSpy).toHaveBeenCalledWith(
        `✅ Image successfully uploaded to ImageKit: ${mockImageUrl}`
      );
    });

    it('should return placeholder URL when OpenAI returns no data', async () => {
      const prompt = 'Test prompt';

      // Mock OpenAI response with no data
      mockGenerate.mockResolvedValueOnce({
        data: [],
      });

      const result = await generateImage(prompt);

      expect(result).toBe(
        'https://placehold.co/1024x1024/EAEAEA/999999/jpeg?text=Image+Generation+Failed'
      );
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Base64 image data not found in OpenAI response'
      );
      expect(mockUploadBase64ToImageKit).not.toHaveBeenCalled();
    });

    it('should return placeholder URL when OpenAI throws an error', async () => {
      const prompt = 'Test prompt';
      const mockError = new Error('OpenAI API error');

      // Mock OpenAI to throw an error
      mockGenerate.mockRejectedValueOnce(mockError);

      const result = await generateImage(prompt);

      expect(result).toBe(
        'https://placehold.co/1024x1024/EAEAEA/999999/jpeg?text=Image+Generation+Failed'
      );
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Error generating or uploading image:',
        mockError
      );
      expect(mockUploadBase64ToImageKit).not.toHaveBeenCalled();
    });

    it('should return placeholder URL when ImageKit upload fails', async () => {
      const prompt = 'Test prompt';
      const mockBase64Data = 'mock-base64-data';
      const mockError = new Error('ImageKit upload failed');

      // Mock successful OpenAI response
      mockGenerate.mockResolvedValueOnce({
        data: [
          {
            b64_json: mockBase64Data,
          },
        ],
      });

      // Mock filename generation
      mockGenerateImageFilename.mockReturnValueOnce('test-image.jpg');

      // Mock ImageKit upload failure
      mockUploadBase64ToImageKit.mockRejectedValueOnce(mockError);

      const result = await generateImage(prompt);

      expect(result).toBe(
        'https://placehold.co/1024x1024/EAEAEA/999999/jpeg?text=Image+Generation+Failed'
      );
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Error generating or uploading image:',
        mockError
      );
    });

    it('should handle undefined b64_json in OpenAI response', async () => {
      const prompt = 'Test prompt';

      // Mock OpenAI response with undefined b64_json
      mockGenerate.mockResolvedValueOnce({
        data: [
          {
            url: 'https://example.com/image.jpg', // Different response format
          },
        ],
      });

      const result = await generateImage(prompt);

      expect(result).toBe(
        'https://placehold.co/1024x1024/EAEAEA/999999/jpeg?text=Image+Generation+Failed'
      );
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Base64 image data not found in OpenAI response'
      );
    });

    it('should handle null data in OpenAI response', async () => {
      const prompt = 'Test prompt';

      // Mock OpenAI response with null data
      mockGenerate.mockResolvedValueOnce({
        data: null,
      });

      const result = await generateImage(prompt);

      expect(result).toBe(
        'https://placehold.co/1024x1024/EAEAEA/999999/jpeg?text=Image+Generation+Failed'
      );
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Base64 image data not found in OpenAI response'
      );
    });

    it('should log appropriate messages during successful generation', async () => {
      const prompt = 'A colorful abstract painting';
      const mockBase64Data = 'very-long-base64-string';
      const mockImageUrl = 'https://ik.imagekit.io/test/abstract.jpg';

      mockGenerate.mockResolvedValueOnce({
        data: [
          {
            b64_json: mockBase64Data,
          },
        ],
      });
      mockGenerateImageFilename.mockReturnValueOnce('abstract-123.jpg');
      mockUploadBase64ToImageKit.mockResolvedValueOnce(mockImageUrl);

      await generateImage(prompt);

      // Verify all log messages in order
      expect(consoleLogSpy).toHaveBeenNthCalledWith(
        1,
        'Attempting to generate image with prompt: "A colorful abstract painting"'
      );
      expect(consoleLogSpy).toHaveBeenNthCalledWith(
        2,
        `Successfully generated image with gpt-image-1 (base64 length: ${mockBase64Data.length})`
      );
      expect(consoleLogSpy).toHaveBeenNthCalledWith(
        3,
        `✅ Image successfully uploaded to ImageKit: ${mockImageUrl}`
      );
    });

    it('should use correct OpenAI parameters', async () => {
      const prompt = 'Test image';
      mockGenerate.mockResolvedValueOnce({
        data: [{ b64_json: 'data' }],
      });
      mockGenerateImageFilename.mockReturnValueOnce('test.jpg');
      mockUploadBase64ToImageKit.mockResolvedValueOnce('https://test.com/image.jpg');

      await generateImage(prompt);

      // Verify exact OpenAI parameters
      expect(mockGenerate).toHaveBeenCalledWith({
        model: 'gpt-image-1',
        prompt: prompt,
        n: 1,
        size: '1024x1024',
        quality: 'high',
        output_format: 'jpeg',
      });
    });
  });
});