#!/usr/bin/env node

const GEMINI_API_KEY = 'AIzaSyDhNihWKCVbInYLj9cEvMHnrf0JZ6BqZus';

console.log('\n📋 Listing available Gemini models...\n');

async function listModels() {
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${GEMINI_API_KEY}`
    );

    if (!response.ok) {
      console.log('Error:', response.status, await response.text());
      return;
    }

    const data = await response.json();
    
    console.log('Available models that support generateContent:\n');
    
    data.models
      .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
      .forEach(model => {
        console.log(`  - ${model.name}`);
        console.log(`    Display: ${model.displayName}`);
        console.log(`    Description: ${model.description}`);
        console.log('');
      });

  } catch (error) {
    console.error('Error:', error.message);
  }
}

listModels();
