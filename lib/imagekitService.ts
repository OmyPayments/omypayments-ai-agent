import ImageKit from 'imagekit';

// Lazy-load ImageKit client to avoid initialization during build
let imagekit: ImageKit | null = null;

function getImageKitClient(): ImageKit {
  if (!imagekit) {
    if (!process.env.IMAGEKIT_PUBLIC_KEY || !process.env.IMAGEKIT_PRIVATE_KEY || !process.env.IMAGEKIT_URL_ENDPOINT) {
      throw new Error('ImageKit environment variables not configured');
    }
    
    imagekit = new ImageKit({
      publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
      privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
      urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
    });
  }
  
  return imagekit;
}

// Export for testing
export { getImageKitClient };

// Export uploadImage as an alias for compatibility with existing tests
export { uploadBase64ToImageKit as uploadImage };

/**
 * Uploads a base64 image to ImageKit and returns the public URL
 * 
 * @param base64Data - Base64 encoded image data (without data URI prefix)
 * @param filename - Filename for the uploaded image
 * @param folder - Optional folder path in ImageKit
 * @returns Promise resolving to the public URL of the uploaded image
 */
export async function uploadBase64ToImageKit(
  base64Data: string,
  filename: string,
  folder: string = '/fluxo-generated-images'
): Promise<string> {
  try {
    console.log(`📤 Uploading image to ImageKit: ${filename}`);
    
    const uploadResponse = await getImageKitClient().upload({
      file: base64Data, // base64 string
      fileName: filename,
      folder: folder,
      useUniqueFileName: true, // Ensure unique filenames to prevent conflicts
      tags: ['fluxo-v2', 'ai-generated'], // Add tags for organization
    });

    console.log(`✅ Successfully uploaded to ImageKit: ${uploadResponse.url}`);
    console.log(`   - File ID: ${uploadResponse.fileId}`);
    console.log(`   - Size: ${uploadResponse.size} bytes`);
    
    return uploadResponse.url;
  } catch (error) {
    console.error('❌ Failed to upload image to ImageKit:', error);
    throw new Error(`ImageKit upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Uploads a data URI to ImageKit and returns the public URL
 * 
 * @param dataUri - Complete data URI (e.g., "data:image/jpeg;base64,...")
 * @param filename - Filename for the uploaded image
 * @param folder - Optional folder path in ImageKit
 * @returns Promise resolving to the public URL of the uploaded image
 */
export async function uploadDataUriToImageKit(
  dataUri: string,
  filename: string,
  folder: string = '/fluxo-generated-images'
): Promise<string> {
  // Extract base64 data from data URI
  const base64Match = dataUri.match(/^data:image\/[a-z]+;base64,(.+)$/);
  
  if (!base64Match) {
    throw new Error('Invalid data URI format');
  }
  
  const base64Data = base64Match[1];
  return uploadBase64ToImageKit(base64Data, filename, folder);
}

/**
 * Generates a unique filename for image uploads
 * 
 * @param prompt - The original prompt used for generation
 * @param extension - File extension (default: 'jpg')
 * @returns A unique filename
 */
export function generateImageFilename(prompt: string, extension: string = 'jpg'): string {
  // Create a safe filename from the prompt
  const safePrompt = prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .substring(0, 50); // Limit length
  
  // Add timestamp for uniqueness
  const timestamp = Date.now();
  
  return `${safePrompt}-${timestamp}.${extension}`;
} 