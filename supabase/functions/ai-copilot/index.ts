import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY") || Deno.env.get("EXPO_PUBLIC_GEMINI_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface UserPortfolioData {
  totalAssets: number;
  totalInvested: number;
  currentValue: number;
  totalGain: number;
  gainPercentage: number;
  assets: Array<{
    name: string;
    type: string;
    invested: number;
    current: number;
    gain: number;
  }>;
  subscriptionTier: string;
}

async function getUserPortfolioData(userId: string): Promise<UserPortfolioData | null> {
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    
    // Fetch user's assets
    const { data: assets, error: assetsError } = await supabase
      .from('assets')
      .select('name, type, quantity, invested_amount, current_value, ticker')
      .eq('user_id', userId);

    if (assetsError) {
      console.error('Error fetching assets:', assetsError);
      return null;
    }

    // Fetch subscription status
    const { data: subscription } = await supabase
      .from('subscriptions')
      .select('status, entitlement_id, expiration_date')
      .eq('user_id', userId)
      .single();

    // Calculate portfolio metrics
    const totalInvested = assets?.reduce((sum, asset) => sum + Number(asset.invested_amount || 0), 0) || 0;
    const currentValue = assets?.reduce((sum, asset) => sum + Number(asset.current_value || asset.invested_amount || 0), 0) || 0;
    const totalGain = currentValue - totalInvested;
    const gainPercentage = totalInvested > 0 ? (totalGain / totalInvested) * 100 : 0;

    // Determine subscription tier
    let subscriptionTier = 'Free';
    if (subscription?.status === 'active') {
      const notExpired = !subscription.expiration_date || new Date(subscription.expiration_date) > new Date();
      if (notExpired) {
        subscriptionTier = subscription.entitlement_id === 'pro' ? 'Pro' : 'Premium';
      }
    }

    // Format assets for AI context
    const formattedAssets = assets?.map(asset => ({
      name: asset.name,
      type: asset.type,
      invested: Number(asset.invested_amount || 0),
      current: Number(asset.current_value || asset.invested_amount || 0),
      gain: Number(asset.current_value || asset.invested_amount || 0) - Number(asset.invested_amount || 0),
    })) || [];

    return {
      totalAssets: assets?.length || 0,
      totalInvested,
      currentValue,
      totalGain,
      gainPercentage,
      assets: formattedAssets,
      subscriptionTier,
    };
  } catch (error) {
    console.error('Error in getUserPortfolioData:', error);
    return null;
  }
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Add debug logging
  console.log('Request method:', req.method);
  console.log('Request headers:', Object.fromEntries(req.headers.entries()));

  try {
    const { messages, userId } = await req.json();
    
    console.log('AI Copilot request:', {
      hasMessages: !!messages,
      messageCount: messages?.length,
      hasUserId: !!userId,
      userId: userId ? userId.substring(0, 8) + '...' : 'none'
    });

    if (!messages || !Array.isArray(messages)) {
      console.error('Invalid messages array');
      return new Response(
        JSON.stringify({ error: "Messages array is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!GEMINI_API_KEY) {
      console.error("GEMINI_API_KEY not configured");
      return new Response(
        JSON.stringify({ 
          error: "API key not configured",
          response: "AI service is not configured. Please contact support."
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch user's portfolio data if userId is provided
    let portfolioContext = "";
    if (userId) {
      console.log('Fetching portfolio data for user:', userId);
      const portfolioData = await getUserPortfolioData(userId);
      
      if (portfolioData) {
        portfolioContext = `\n\nUser's Portfolio Information:
- Total Assets: ${portfolioData.totalAssets}
- Total Invested: $${portfolioData.totalInvested.toFixed(2)}
- Current Value: $${portfolioData.currentValue.toFixed(2)}
- Total Gain/Loss: $${portfolioData.totalGain.toFixed(2)} (${portfolioData.gainPercentage.toFixed(2)}%)
- Subscription: ${portfolioData.subscriptionTier}

Assets Breakdown:
${portfolioData.assets.map(asset => 
  `- ${asset.name} (${asset.type}): Invested $${asset.invested.toFixed(2)}, Current $${asset.current.toFixed(2)}, ${asset.gain >= 0 ? 'Gain' : 'Loss'} $${Math.abs(asset.gain).toFixed(2)}`
).join('\n')}

Use this REAL data to provide personalized, specific advice about their actual portfolio. Reference their actual assets, values, and performance when answering.`;
      } else {
        portfolioContext = "\n\nNote: User portfolio data is not available. Provide general investment advice.";
      }
    }

    // Build conversation context with real user data
    const systemPrompt = `You are an AI investment advisor for a portfolio tracking app. You have access to the user's REAL portfolio data below. Provide helpful, personalized advice (under 200 words) based on their ACTUAL investments, performance, and portfolio composition. 

When the user asks about their portfolio, risk, diversification, or performance, use the REAL data provided to give specific, actionable insights. Reference their actual assets by name and provide concrete recommendations.

Always remind users this is general information based on their data, not personalized financial advice from a licensed advisor.${portfolioContext}`;

    // Combine system prompt with user messages
    let conversationText = systemPrompt + "\n\n";
    for (const msg of messages) {
      conversationText += `${msg.role === "user" ? "User" : "Assistant"}: ${msg.content}\n\n`;
    }

    console.log("Calling Gemini API with user portfolio context");

    // Call Gemini API using the REST endpoint
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: conversationText }]
          }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 800,
          }
        })
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Gemini API error:", response.status, errorText);
      
      return new Response(
        JSON.stringify({ 
          error: `API error: ${response.status}`,
          response: "I'm having trouble connecting. Please try again in a moment."
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text || 
                        "I apologize, but I couldn't generate a response. Please try again.";

    return new Response(
      JSON.stringify({ response: responseText }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error:", error);
    const errorMessage = error instanceof Error ? error.message : "An error occurred";
    
    // Always return 200 with error in response body for better client handling
    return new Response(
      JSON.stringify({ 
        error: errorMessage,
        response: "I'm sorry, I encountered an error. Please try again. If the problem persists, check your internet connection."
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
