import OpenAI from 'openai';
import { uploadBase64ToImageKit, generateImageFilename } from './imagekitService';

// Lazy-load OpenAI client to avoid initialization during build
let openai: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!openai) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OpenAI API key not configured');
    }
    
    openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      dangerouslyAllowBrowser: process.env.NODE_ENV === 'test', // Allow browser usage in test environment
    });
  }
  
  return openai;
}

/**
 * Generates an image based on the provided prompt using OpenAI's API
 * Uploads the image to ImageKit and returns the public URL
 * 
 * @param prompt - The text prompt to generate the image from
 * @returns A Promise resolving to the public URL of the generated image hosted on ImageKit
 */
export async function generateImage(prompt: string): Promise<string> {
  try {
    // Log the attempt
    console.log(`Attempting to generate image with prompt: "${prompt}"`);

    // Call OpenAI's image generation API
    const response = await getOpenAIClient().images.generate({
      model: "gpt-image-1",
      prompt: prompt,
      n: 1,
      size: "1024x1024",
      quality: "high",
      output_format: "jpeg", // Use JPEG which is more compressed than PNG
    });

    // Extract the base64 image data from gpt-image-1 response
    const base64Data = response.data?.[0]?.b64_json;
    
    if (!base64Data) {
      console.error("Base64 image data not found in OpenAI response");
      console.error("Response data:", JSON.stringify(response.data, null, 2));
      return getPlaceholderImageUrl();
    }

    console.log(`Successfully generated image with gpt-image-1 (base64 length: ${base64Data.length})`);
    
    // Generate a unique filename for the image
    const filename = generateImageFilename(prompt, 'jpg');
    
    // Upload to ImageKit and get the public URL
    const imageUrl = await uploadBase64ToImageKit(base64Data, filename);
    
    console.log(`✅ Image successfully uploaded to ImageKit: ${imageUrl}`);
    
    return imageUrl;
  } catch (error) {
    // Log the error
    console.error("Error generating or uploading image:", error);
    
    // Return a placeholder image URL if there's an error
    return getPlaceholderImageUrl();
  }
}

/**
 * Returns a placeholder image URL when generation or upload fails
 * Uses a placeholder service that provides a valid image URL
 * 
 * @returns A placeholder image URL
 */
function getPlaceholderImageUrl(): string {
  console.log('Returning placeholder image URL due to generation/upload failure');
  
  // Use placehold.co service for a reliable placeholder image
  const placeholderUrl = 'https://placehold.co/1024x1024/EAEAEA/999999/jpeg?text=Image+Generation+Failed';
  
  return placeholderUrl;
} 