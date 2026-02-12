import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useMarketData } from "./useMarketData";

export interface AssetImage {
  symbol: string;
  name: string;
  logo_url: string;
  favicon_url?: string;
  updated_at: string;
}

export function useAssetImages() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { fetchCompanyProfile } = useMarketData();

  // Fetch asset image from database or API
  const fetchAssetImage = useCallback(async (symbol: string, name: string): Promise<AssetImage | null> => {
    if (!symbol) return null;

    try {
      // First try to logo table (existing table with your structure)
      const { data: logoData, error: logoError } = await supabase
        .from("logo")
        .select("*")
        .eq("symbol", symbol.toUpperCase())
        .single();

      if (logoData && !logoError) {
        // Convert to AssetImage format
        return {
          symbol: logoData.symbol,
          name: logoData.company_name || name,
          logo_url: logoData.logourl,
          favicon_url: logoData.domain,
          updated_at: new Date().toISOString(),
        };
      }

      // Then try to asset_images table (existing table)
      const { data: existingImage, error: fetchError } = await supabase
        .from("asset_images")
        .select("*")
        .eq("symbol", symbol.toUpperCase())
        .single();

      if (existingImage && !fetchError) {
        return existingImage;
      }

      // If not in database, fetch from Finnhub (using fallback data for now)
      const profile = await fetchCompanyProfile(symbol);
      
      if (profile && profile.logo) {
        // Save to database
        const { data: savedImage, error: saveError } = await supabase
          .from("asset_images")
          .upsert({
            symbol: symbol.toUpperCase(),
            name: name || profile.name,
            logo_url: profile.logo,
            favicon_url: profile.weburl,
            updated_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (saveError) {
          console.error("Error saving asset image:", saveError);
        }

        return savedImage;
      }

      // Create a fallback entry with basic data
      const fallbackImage = {
        symbol: symbol.toUpperCase(),
        name: name || symbol.toUpperCase(),
        logo_url: `https://ui-avatars.com/api/?name=${symbol}&background=0d1117&color=ffffff&size=128&bold=true`,
        favicon_url: null,
        updated_at: new Date().toISOString(),
      };

      // Save fallback to database
      const { data: savedFallback, error: fallbackError } = await supabase
        .from("asset_images")
        .upsert(fallbackImage)
        .select()
        .single();

      if (fallbackError) {
        console.error("Error saving fallback image:", fallbackError);
      }

      return savedFallback;
    } catch (err: any) {
      console.error(`Error fetching asset image for ${symbol}:`, err);
      return null;
    }
  }, [fetchCompanyProfile]);

  // Batch fetch images for multiple assets
  const fetchBatchImages = useCallback(async (assets: Array<{ symbol: string; name: string }>): Promise<AssetImage[]> => {
    if (!assets || assets.length === 0) return [];

    setLoading(true);
    setError(null);

    const images: AssetImage[] = [];
    const errors: string[] = [];

    try {
      for (const asset of assets) {
        if (asset.symbol) {
          const image = await fetchAssetImage(asset.symbol, asset.name);
          if (image) {
            images.push(image);
          } else {
            errors.push(asset.symbol);
          }
        }
      }

      if (errors.length > 0) {
        console.warn("Could not fetch images for:", errors);
      }

      return images;
    } catch (err: any) {
      console.error("Error fetching batch images:", err);
      setError(err.message || "Failed to fetch asset images");
      return [];
    } finally {
      setLoading(false);
    }
  }, [fetchAssetImage]);

  // Get image URL for a symbol
  const getImageUrl = useCallback(async (symbol: string): Promise<string | null> => {
    if (!symbol) return null;

    try {
      // First try to logo table (existing table with your structure)
      const { data: logoData, error: logoError } = await supabase
        .from("logo")
        .select("*")
        .eq("symbol", symbol.toUpperCase())
        .single();

      if (logoData && !logoError) {
        return logoData.logourl;
      }

      // Then try to asset_images table (existing table)
      const { data, error } = await supabase
        .from("asset_images")
        .select("logo_url")
        .eq("symbol", symbol.toUpperCase())
        .single();

      if (error || !data) {
        // Try to fetch from API and create fallback
        const image = await fetchAssetImage(symbol, "");
        return image?.logo_url || null;
      }

      return data.logo_url;
    } catch (err: any) {
      console.error(`Error getting image URL for ${symbol}:`, err);
      return null;
    }
  }, [fetchAssetImage]);

  // Export asset images to CSV
  const exportToCSV = useCallback(async (): Promise<string | null> => {
    try {
      const { data: images, error } = await supabase
        .from("asset_images")
        .select("symbol, name, logo_url, favicon_url, updated_at")
        .order("symbol");

      if (error) throw error;

      if (!images || images.length === 0) {
        return null;
      }

      // Create CSV content
      const headers = ["Symbol", "Name", "Logo URL", "Website URL", "Updated At"];
      const csvContent = [
        headers.join(","),
        ...images.map(img => [
          img.symbol,
          `"${img.name}"`,
          img.logo_url,
          img.favicon_url || "",
          img.updated_at
        ].join(","))
      ].join("\n");

      return csvContent;
    } catch (err: any) {
      console.error("Error exporting to CSV:", err);
      setError(err.message || "Failed to export asset images");
      return null;
    }
  }, []);

  return {
    fetchAssetImage,
    fetchBatchImages,
    getImageUrl,
    exportToCSV,
    loading,
    error,
  };
}
